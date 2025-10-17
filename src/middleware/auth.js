const jwt = require('jsonwebtoken');

function deviceIdFromReq(req) {
  const fromHeader = req.get('X-Device-Id') || req.get('x-device-id');
  if (fromHeader) return String(fromHeader).slice(0, 128);
  const ua = req.get('user-agent') || '';
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString();
  return Buffer.from(`${ua}|${ip}`).toString('base64').slice(0, 128);
}

function fallbackDeviceId(req) {
  const ua = req.get('user-agent') || '';
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString();
  return Buffer.from(`${ua}|${ip}`).toString('base64').slice(0, 128);
}

async function authRequired(req, res, next) {
  const auth = req.headers.authorization || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return res.status(401).json({ error: 'Missing token' });

  let decoded;
  try {
    decoded = jwt.verify(m[1], process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const id = decoded.sub ?? decoded.userId ?? decoded.id ?? decoded.uid;
  if (!id) return res.status(401).json({ error: 'Invalid token payload' });

  const role = decoded.role ?? decoded.role_code ?? decoded.r ?? null;
  const divisionId = decoded.division_id ?? decoded.divisionId ?? null;
  const isTechnician = decoded.is_technician ?? decoded.isTechnician ?? false;

  const enforce = String(process.env.SESSION_ENFORCE ?? 'false').toLowerCase() === 'true';
  if (!enforce) {
    req.user = { id, role, divisionId, isTechnician, raw: decoded };
    req.session = { id: decoded.jti || null, deviceId: deviceIdFromReq(req) };
    return next();
  }

  let models;
  try { models = require('../models'); } catch { models = null; }
  const Session = models?.Session;
  const User = models?.User;
  if (!Session || !User) {
    req.user = { id, role, divisionId, isTechnician, raw: decoded };
    req.session = { id: decoded.jti || null, deviceId: deviceIdFromReq(req) };
    return next();
  }

  try {
    const user = await User.findByPk(id, { attributes: ['id', 'session_reset_at'] });
    if (!user) return res.status(401).json({ error: 'Invalid token' });

    if (user.session_reset_at) {
      const resetAt = new Date(user.session_reset_at).getTime();
      const iatMs = (decoded.iat || 0) * 1000;
      if (iatMs <= resetAt) {
        console.log('AUTH_ENFORCE_RESET_BLOCK', { userId: id, resetAt, iatMs });
        return res.status(401).json({ error: 'Session reset' });
      }
    }

    const jti = decoded.jti;
    const deviceId = deviceIdFromReq(req);
    const { Op } = require('sequelize');
    const now = new Date();

    console.log('AUTH_ENFORCE_LOOKUP', { jti, userId: id, deviceId });

    let sess = await Session.findOne({
      where: {
        id: jti,
        user_id: id,
        device_id: deviceId,
        revoked_at: { [Op.is]: null },
        expires_at: { [Op.gt]: now },
      },
    });

    if (!sess) {
      const fb = fallbackDeviceId(req);
      console.log('AUTH_ENFORCE_TRY_FALLBACK', { jti, userId: id, fallback: fb });
      const s2 = await Session.findOne({
        where: {
          id: jti,
          user_id: id,
          device_id: fb,
          revoked_at: { [Op.is]: null },
          expires_at: { [Op.gt]: now },
        },
      });
      if (s2) {
        try {
          await Session.update({ device_id: deviceId }, { where: { id: jti } });
          console.log('AUTH_ENFORCE_MIGRATED_DEVICE', { jti, from: fb, to: deviceId });
          sess = s2;
        } catch (e) {
          console.log('AUTH_ENFORCE_MIGRATE_ERR', { jti, message: e?.message });
        }
      }
    }

    if (!sess) {
      console.log('AUTH_ENFORCE_NOT_FOUND', { jti, userId: id, deviceId });
      return res.status(401).json({ error: 'Session invalid' });
    }

    req.user = { id, role, divisionId, isTechnician, raw: decoded };
    req.session = { id: jti, deviceId };
    return next();
  } catch (e) {
    console.log('AUTH_ENFORCE_ERR', { message: e?.message });
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role || !roles.includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

module.exports = { authRequired, allowRoles };
