
const jwt = require('jsonwebtoken');

function signToken(uid) {
  const id = typeof uid === 'object' ? uid.id : uid;
  if (!id && id !== 0) throw new Error('signToken: missing uid/id');

  const secret = process.env.JWT_SECRET || 'dev_secret';
  const expiresIn = process.env.JWT_EXPIRES || '1d';
  return jwt.sign({ uid: Number(id) }, secret, { expiresIn });
}

module.exports = { signToken };
