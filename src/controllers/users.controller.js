const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { QueryTypes } = require('sequelize');
const { sequelize, User, Role, Division, Position, EmploymentStatus } = require('../models');
const { UPLOAD_ROOT } = require('../config/uploads');


function mapUserRow(u) {
  if (!u) return null;
  return {
    id: u.id,
    employee_no: u.employee_no ?? null,
    full_name: u.full_name ?? null,
    username: u.username ?? null,
    email: u.email ?? null,
    phone: u.phone ?? null,

    division_id: u.division_id ?? null,
    position_id: u.position_id ?? null,
    employment_status_id: u.employment_status_id ?? null,

    role_id: u.role_id ?? null,
    is_active: !!u.is_active,

    avatar_url: u.avatar_url ?? null,

    location: u.location_city ?? null,
    address: u.address ?? null,
    join_date: u.join_date ?? null,
    birth_place: u.birth_place ?? null,
    birth_date: u.birth_date ?? null,
    gender: u.gender ?? null,
    marital_status_id: u.marital_status ?? null,
    religion_id: u.religion ?? null,
    last_seen: u.last_login_at ?? null,

    Role: u.Role ? { code: u.Role.code, name: u.Role.name } : null,
    Division: u.Division ? { id: u.Division.id, name: u.Division.name } : null,
    Position: u.Position ? { id: u.Position.id, name: u.Position.name } : null,
    EmploymentStatus: u.EmploymentStatus ? { id: u.EmploymentStatus.id, name: u.EmploymentStatus.name } : null,
  };
}

function mapPayloadToDb(body = {}) {
  const p = {};
  if (body.employee_no !== undefined) p.employee_no = body.employee_no || null;

  if (body.full_name !== undefined) p.full_name = body.full_name;
  if (body.username !== undefined) p.username = body.username;
  if (body.email !== undefined) p.email = body.email;
  if (body.phone !== undefined) p.phone = body.phone;

  if (body.division_id !== undefined) p.division_id = body.division_id || null;
  if (body.position_id !== undefined) p.position_id = body.position_id || null;
  if (body.employment_status_id !== undefined) p.employment_status_id = body.employment_status_id || null;

  if (body.role_id !== undefined) p.role_id = body.role_id || null;

  if (body.status !== undefined) p.is_active = String(body.status).toLowerCase() === 'active' ? 1 : 0;
  if (body.is_active !== undefined) p.is_active = body.is_active ? 1 : 0;

  if (body.location !== undefined) p.location_city = body.location || null;
  if (body.location_city !== undefined) p.location_city = body.location_city || null;

  if (body.address !== undefined) p.address = body.address || null;
  if (body.join_date !== undefined) p.join_date = body.join_date || null;
  if (body.birth_place !== undefined) p.birth_place = body.birth_place || null;
  if (body.birth_date !== undefined) p.birth_date = body.birth_date || null;
  if (body.gender !== undefined) p.gender = body.gender || null;

  if (body.marital_status_id !== undefined) p.marital_status = body.marital_status_id || null;
  if (body.marital_status !== undefined) p.marital_status = body.marital_status || null;

  if (body.religion_id !== undefined) p.religion = body.religion_id || null;
  if (body.religion !== undefined) p.religion = body.religion || null;

  if (body.last_seen !== undefined) p.last_login_at = body.last_seen || null;
  if (body.last_login_at !== undefined) p.last_login_at = body.last_login_at || null;

  if (body.avatar_url !== undefined) p.avatar_url = body.avatar_url || null;

  delete p.password; 
  return p;
}

function quoteId(id) {
  const qi = sequelize.getQueryInterface();
  return qi.queryGenerator.quoteIdentifier
    ? qi.queryGenerator.quoteIdentifier(id)
    : '`' + String(id).replace(/`/g, '``') + '`';
}
function quoteTable(tbl) {
  const qi = sequelize.getQueryInterface();
  const gen = qi.queryGenerator;
  return gen.quoteTable ? gen.quoteTable(tbl) : quoteId(typeof tbl === 'object' ? tbl.tableName : tbl);
}
const Q_TABLE = quoteTable(User.getTableName());
const Q_PWD   = quoteId('password_hash');

async function readPasswordHashById(id) {
  const rows = await sequelize.query(
    `SELECT ${Q_PWD} AS h FROM ${Q_TABLE} WHERE id = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );
  return rows?.length ? String(rows[0].h ?? '') : '';
}
async function writePasswordHashById(id, hash) {
  await sequelize.query(
    `UPDATE ${Q_TABLE} SET ${Q_PWD} = :hash WHERE id = :id`,
    { replacements: { hash, id }, type: QueryTypes.UPDATE }
  );
}


async function me(req, res) {
  const id = req.user.id;
  const u = await User.findByPk(id, {
    attributes: [
      'id','employee_no','full_name','username','email','phone',
      'division_id','position_id','employment_status_id','role_id','is_active',
      'avatar_url','location_city','address','join_date','birth_place','birth_date','gender',
      'marital_status','religion','last_login_at',
    ],
    include: [
      { model: Role, as: 'Role', attributes: ['code','name'] },
      { model: Division, as: 'Division', attributes: ['id','name'] },
      { model: Position, as: 'Position', attributes: ['id','name'] },
      { model: EmploymentStatus, as: 'EmploymentStatus', attributes: ['id','name'] },
    ],
  });
  if (!u) return res.status(404).json({ error: 'User not found' });
  return res.json(mapUserRow(u));
}

async function updateMe(req, res) {
  const id = req.user.id;
  const payload = mapPayloadToDb(req.body);
  const [n] = await User.update(payload, { where: { id } });
  if (n === 0) return res.status(404).json({ error: 'User not found or nothing changed' });
  return res.json({ ok: true });
}

async function updateMyPassword(req, res) {
  try {
    const id = req.user.id;
    const { old_password, new_password } = req.body || {};
    if (!old_password || !new_password) {
      return res.status(400).json({ error: 'old_password & new_password required' });
    }
    if (String(new_password).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    const currentHash = await readPasswordHashById(id);
    if (!currentHash) return res.status(401).json({ error: 'Invalid current password' });
    const ok = await bcrypt.compare(String(old_password), currentHash);
    if (!ok) return res.status(401).json({ error: 'Old password is incorrect' });

    const hash = await bcrypt.hash(String(new_password), 10);
    await writePasswordHashById(id, hash);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to change password', detail: e.message });
  }
}

async function list(_req, res) {
  const rows = await User.findAll({
    attributes: [
      'id','employee_no','full_name','username','email','phone',
      'division_id','position_id','employment_status_id','role_id',
      'is_active','avatar_url',
      'location_city','address','join_date','birth_place','birth_date',
      'gender','marital_status','religion','last_login_at',
    ],
    include: [
      { model: Role, as: 'Role', attributes: ['code','name'] },
      { model: Division, as: 'Division', attributes: ['id','name'] },
      { model: Position, as: 'Position', attributes: ['id','name'] },
      { model: EmploymentStatus, as: 'EmploymentStatus', attributes: ['id','name'] },
    ],
    order: [['full_name','ASC'], ['id','ASC']],
    limit: 500,
  });
  res.json(rows.map(mapUserRow));
}

async function getById(req, res) {
  const u = await User.findByPk(req.params.id, {
    attributes: [
      'id','employee_no','full_name','username','email','phone',
      'division_id','position_id','employment_status_id','role_id',
      'is_active','avatar_url',
      'location_city','address','join_date','birth_place','birth_date',
      'gender','marital_status','religion','last_login_at',
    ],
    include: [
      { model: Role, as: 'Role', attributes: ['code','name'] },
      { model: Division, as: 'Division', attributes: ['id','name'] },
      { model: Position, as: 'Position', attributes: ['id','name'] },
      { model: EmploymentStatus, as: 'EmploymentStatus', attributes: ['id','name'] },
    ],
  });
  if (!u) return res.status(404).json({ error: 'Not found' });
  res.json(mapUserRow(u));
}

async function create(req, res) {
  try {
    const b = req.body || {};
    if (!b.full_name || !b.username) {
      return res.status(400).json({ error: 'full_name and username are required' });
    }

    
    let roleId = b.role_id ?? null;
    if (!roleId) {
      const staff = await Role.findOne({ where: { code: 'STAFF' } });
      roleId = staff ? staff.id : (await Role.findOne({ order: [['id','ASC']] }))?.id ?? null;
    }
    if (!roleId) return res.status(400).json({ error: 'role_id is required' });

    const payload = mapPayloadToDb(b);
    payload.role_id = roleId;

    
    const plainPwd = b.password ? String(b.password) : 'mp123$';
    payload.password_hash = await bcrypt.hash(plainPwd, 10);

    const created = await User.create(payload);

    const u = await User.findByPk(created.id, {
      attributes: [
        'id','employee_no','full_name','username','email','phone',
        'division_id','position_id','employment_status_id','role_id','is_active',
        'avatar_url','location_city','address','join_date','birth_place','birth_date','gender',
        'marital_status','religion','last_login_at',
      ],
      include: [
        { model: Role, as: 'Role', attributes: ['code','name'] },
        { model: Division, as: 'Division', attributes: ['id','name'] },
        { model: Position, as: 'Position', attributes: ['id','name'] },
        { model: EmploymentStatus, as: 'EmploymentStatus', attributes: ['id','name'] },
      ],
    });

    return res.status(201).json(mapUserRow(u));
  } catch (e) {
    console.error('USERS_CREATE_ERR', e);
    return res.status(500).json({ error: 'Failed to create user', detail: e.message });
  }
}


async function updateById(req, res) {
  try {
    const id = req.params.id;
    const payload = mapPayloadToDb(req.body);

    if (req.body.password !== undefined) {
      const pwd = String(req.body.password || '');
      if (pwd.length < 6) {
        return res.status(400).json({ error: 'password must be at least 6 characters' });
      }
      const hash = await bcrypt.hash(pwd, 10);
      await writePasswordHashById(id, hash);
    }

    const [n] = await User.update(payload, { where: { id } });
    if (n === 0 && Object.keys(payload).length > 0) {
      return res.status(404).json({ error: 'Not found or nothing changed' });
    }
    res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to update user', detail: e.message });
  }
}

async function remove(req, res) {
  const n = await User.destroy({ where: { id: req.params.id } });
  if (n === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
}

async function updatePasswordById(req, res) {
  try {
    const { id } = req.params;
    const { password } = req.body || {};
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'password required (min 6 chars)' });
    }
    const hash = await bcrypt.hash(String(password), 10);
    await writePasswordHashById(id, hash);
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to update password', detail: e.message });
  }
}

async function suspend(req, res) {
  const [n] = await User.update({ is_active: 0 }, { where: { id: req.params.id } });
  if (n === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
}
async function unsuspend(req, res) {
  const [n] = await User.update({ is_active: 1 }, { where: { id: req.params.id } });
  if (n === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
}

async function updateMyAvatar(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const u = await User.findByPk(req.user.id);
    if (!u) return res.status(404).json({ error: 'User not found' });

    const filename = path.basename(req.file.path);
    const publicUrl = `/uploads/avatars/${filename}`;

    try {
      const old = String(u.avatar_url || '');
      if (old.startsWith('/uploads/')) {
        const absOld = path.join(UPLOAD_ROOT, old.replace('/uploads/', ''));
        if (fs.existsSync(absOld)) fs.unlinkSync(absOld);
      }
    } catch {}

    u.avatar_url = publicUrl;
    await u.save();

    return res.json({ avatar_url: publicUrl });
  } catch (e) {
    return res.status(500).json({ error: 'Upload failed', detail: e.message });
  }
}


module.exports = {
  
  me,
  updateMe,
  updateMyPassword,
  updateMyAvatar,

  list,
  getById,
  create,
  updateById,
  remove,
  updatePasswordById,
  suspend,
  unsuspend,
};
