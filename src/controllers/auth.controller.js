const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { User, Role, Division, Position, EmploymentStatus, Technician, Session } = require('../models');

function readPasswordHash(user) {
  if (!user) return null;
  const direct = user.password_hash ?? user.passwordHash ?? null;
  if (direct) return direct;
  if (typeof user.get === 'function') return (user.get('password_hash') ?? user.get('passwordHash') ?? null);
  return null;
}

function deviceIdFromReq(req) {
  const fromHeader = req.get('X-Device-Id') || req.get('x-device-id');
  if (fromHeader) return String(fromHeader).slice(0, 128);
  const ua = req.get('user-agent') || '';
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString();
  return Buffer.from(`${ua}|${ip}`).toString('base64').slice(0, 128);
}

function parseDurToMs(s, defMs) {
  if (!s) return defMs;
  const m = String(s).trim().match(/^(\d+)\s*([smhd])$/i);
  if (!m) return defMs;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  const mul = u === 's' ? 1000 : u === 'm' ? 60000 : u === 'h' ? 3600000 : 86400000;
  return n * mul;
}

function jwtExpiresStr() {
  return process.env.JWT_EXPIRES || '12h';
}

exports.login = async function login(req, res) {
  try {
    const { emailOrUsername, username, email, password } = req.body || {};
    if (!password || (!emailOrUsername && !username && !email)) {
      return res.status(400).json({ error: 'username/email dan password wajib diisi' });
    }

    const eu = String(emailOrUsername ?? username ?? email).trim();
    const orConds = [];
    if (emailOrUsername) {
      orConds.push({ username: eu });
      orConds.push(sqlWhere(fn('LOWER', col('email')), eu.toLowerCase()));
    } else if (username) {
      orConds.push({ username });
    } else if (email) {
      orConds.push(sqlWhere(fn('LOWER', col('email')), String(email).toLowerCase()));
    }

    const user = await User.findOne({
      where: { [Op.or]: orConds },
      attributes: [
        'id','username','email','full_name','employee_no','role_id','is_active',
        'password_hash','division_id','position_id','employment_status_id','avatar_url','session_reset_at',
      ],
      include: [
        { model: Role, as: 'Role', attributes: ['code', 'name'] },
        { model: Division, as: 'Division', attributes: ['id', 'name'] },
        { model: Position, as: 'Position', attributes: ['id', 'name'] },
        { model: EmploymentStatus, as: 'EmploymentStatus', attributes: ['id', 'name'] },
      ],
    });

    const pwdHash = readPasswordHash(user);
    if (!user || !pwdHash) return res.status(401).json({ error: 'Invalid credentials' });
    if (!user.is_active) return res.status(403).json({ error: 'Account is inactive' });

    const ok = await bcrypt.compare(String(password), String(pwdHash));
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const techRow = await Technician.findByPk(user.id).catch(() => null);
    const isTechnician = !!techRow && Number(techRow.is_active) === 1;

    const deviceId = deviceIdFromReq(req);
    const now = new Date();
    const expStr = jwtExpiresStr();
    const ttlMs = parseDurToMs(expStr, 43200000);
    const expiresAt = new Date(now.getTime() + ttlMs);
    const jti = uuidv4();

    // console.log('LOGIN_START', { userId: user.id, deviceId, expStr, ttlMs });

    const limitOn = String(process.env.SESSION_LIMIT_ENABLED ?? 'false').toLowerCase() === 'true';
    if (Session && typeof Session.count === 'function' && typeof Session.create === 'function') {
      if (limitOn) {
        const activeCount = await Session.count({
          where: { user_id: user.id, revoked_at: { [Op.is]: null }, expires_at: { [Op.gt]: now } },
        });
        // console.log('LOGIN_ACTIVE_SESSION_COUNT', { userId: user.id, activeCount });
        const maxDevices = Number(process.env.SESSION_MAX_DEVICES || 2);
        if (activeCount >= maxDevices) {
          await Session.update(
            { revoked_at: now },
            { where: { user_id: user.id, revoked_at: { [Op.is]: null } } }
          );
          await user.update({ session_reset_at: now });
          // console.log('LOGIN_RESET_DUE_TO_LIMIT', { userId: user.id, maxDevices });
          return res.status(409).json({ error: 'TOO_MANY_DEVICES_RESET' });
        }
      }

      await Session.create({
        id: jti,
        user_id: user.id,
        device_id: deviceId,
        issued_at: now,
        expires_at: expiresAt,
        revoked_at: null,
      });
      // console.log('LOGIN_SESSION_CREATED', {
      //   jti,
      //   userId: user.id,
      //   deviceId,
      //   issuedAt: now.toISOString(),
      //   expiresAt: expiresAt.toISOString(),
      // });

      if (user.session_reset_at) {
        await user.update({ session_reset_at: null });
        // console.log('LOGIN_SESSION_RESET_CLEARED', { userId: user.id });
      }
    } else {
      // console.log('LOGIN_SESSION_SKIPPED', { reason: 'Session model unavailable' });
    }

    const token = jwt.sign(
      { sub: user.id, role: user.Role?.code || 'STAFF', division_id: user.division_id ?? null, is_technician: isTechnician, jti },
      process.env.JWT_SECRET,
      { expiresIn: expStr }
    );

    const payload = {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        employee_no: user.employee_no ?? null,
        avatar_url: user.avatar_url ?? null,
        division_id: user.division_id ?? null,
        division_name: user.Division?.name ?? null,
        position_id: user.position_id ?? null,
        position_name: user.Position?.name ?? null,
        employment_status_id: user.employment_status_id ?? null,
        employment_status_name: user.EmploymentStatus?.name ?? null,
        role: user.Role?.code || 'STAFF',
        is_technician: isTechnician,
      },
      expiresAt: expiresAt.toISOString(),
      sessionId: jti,
      deviceId,
    };

    // console.log('LOGIN_RESPONSE', { userId: user.id, sessionId: jti, deviceId, expiresAt: payload.expiresAt });
    return res.json(payload);
  } catch (e) {
    // console.log('LOGIN_ERR', { message: e?.message });
    return res.status(500).json({ error: 'Login failed' });
  }
};

exports.me = async function me(req, res) {
  try {
    const u = await User.findByPk(req.user?.id, {
      attributes: ['id','username','email','full_name','employee_no','avatar_url','division_id','position_id','employment_status_id'],
      include: [
        { model: Role, as: 'Role', attributes: ['code', 'name'] },
        { model: Division, as: 'Division', attributes: ['id', 'name'] },
        { model: Position, as: 'Position', attributes: ['id', 'name'] },
        { model: EmploymentStatus, as: 'EmploymentStatus', attributes: ['id', 'name'] },
      ],
    });
    if (!u) return res.status(404).json({ error: 'Not found' });
    const techRow = await Technician.findByPk(u.id).catch(() => null);
    return res.json({
      id: u.id,
      username: u.username,
      email: u.email,
      full_name: u.full_name,
      employee_no: u.employee_no ?? null,
      avatar_url: u.avatar_url ?? null,
      division_id: u.division_id ?? null,
      division_name: u.Division?.name ?? null,
      position_id: u.position_id ?? null,
      position_name: u.Position?.name ?? null,
      employment_status_id: u.employment_status_id ?? null,
      employment_status_name: u.EmploymentStatus?.name ?? null,
      role: u.Role?.code || 'STAFF',
      is_technician: !!techRow && Number(techRow.is_active) === 1,
    });
  } catch (e) {
    // console.log('ME_ERR', { message: e?.message });
    return res.status(500).json({ error: 'Failed' });
  }
};

exports.logout = async function logout(req, res) {
  try {
    const jti = req.session?.id || null;
    if (jti && Session && typeof Session.update === 'function') {
      await Session.update({ revoked_at: new Date() }, { where: { id: jti } });
      // console.log('LOGOUT_REVOKED', { sessionId: jti });
    }
    return res.json({ ok: true });
  } catch (e) {
    // console.log('LOGOUT_ERR', { message: e?.message });
    return res.json({ ok: true });
  }
};
