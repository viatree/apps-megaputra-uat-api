const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { User, Role, Division, Position, EmploymentStatus, Technician } = require('../models');

function readPasswordHash(user) {
  if (!user) return null;
  const direct = user.password_hash ?? user.passwordHash ?? null;
  if (direct) return direct;
  if (typeof user.get === 'function') {
    return (user.get('password_hash') ?? user.get('passwordHash') ?? null);
  }
  return null;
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
        'id',
        'username',
        'email',
        'full_name',
        'employee_no',         
        'role_id',
        'is_active',
        'password_hash',
        'division_id',
        'position_id',
        'employment_status_id',
        'avatar_url',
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
    if (!user.is_active)   return res.status(403).json({ error: 'Account is inactive' });

    const ok = await bcrypt.compare(String(password), String(pwdHash));
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const techRow = await Technician.findByPk(user.id).catch(() => null);
    const isTechnician = !!techRow && Number(techRow.is_active) === 1;

    const token = jwt.sign(
      {
        sub: user.id,
        role: user.Role?.code || 'STAFF',
        division_id: user.division_id ?? null,
        is_technician: isTechnician,
      },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.json({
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
    });
  } catch (err) {
    console.error('LOGIN_ERR', err);
    return res.status(500).json({ error: 'Login failed' });
  }
};

exports.me = async function me(req, res) {
  try {
    const u = await User.findByPk(req.user?.id, {
      attributes: [
        'id',
        'username',
        'email',
        'full_name',
        'employee_no',                
        'avatar_url',
        'division_id',
        'position_id',
        'employment_status_id',
      ],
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
    console.error('ME_ERR', e);
    return res.status(500).json({ error: 'Failed' });
  }
};

exports.logout = async function logout(_req, res) {
  return res.json({ ok: true });
};
