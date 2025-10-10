const jwt = require('jsonwebtoken');

function authRequired(req, res, next) {
  const auth = req.headers.authorization || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return res.status(401).json({ error: 'Missing token' });

  try {
    const decoded = jwt.verify(m[1], process.env.JWT_SECRET);

    const id =
      decoded.sub ?? decoded.userId ?? decoded.id ?? decoded.uid;

    const role =
      decoded.role ?? decoded.role_code ?? decoded.r;

    const divisionId =
      decoded.division_id ?? decoded.divisionId ?? null;

    const isTechnician =
      decoded.is_technician ?? decoded.isTechnician ?? false;

    if (!id) return res.status(401).json({ error: 'Invalid token payload' });

    req.user = { id, role: role || null, divisionId, isTechnician, raw: decoded };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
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
