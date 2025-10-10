const crypto = require('crypto');

const { VIEW_LINK_SECRET = 'change_me', VIEW_LINK_TTL = '86400' } = process.env;

function b64url(x) {
  return Buffer.from(JSON.stringify(x)).toString('base64').replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}
function sign(data) {
  return crypto.createHmac('sha256', VIEW_LINK_SECRET).update(data).digest('base64')
    .replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}

function makeViewToken(wid) {
  const header = { alg: 'HS256', typ: 'WO-VIEW' };
  const exp = Math.floor(Date.now()/1000) + Number(VIEW_LINK_TTL || 86400);
  const payload = { wid: String(wid), exp };
  const seg = `${b64url(header)}.${b64url(payload)}`;
  const sig = sign(seg);
  return `${seg}.${sig}`;
}

function verifyViewToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  const sig = sign(`${h}.${p}`);
  if (sig !== s) return null;
  const json = Buffer.from(p.replace(/-/g,'+').replace(/_/g,'/'), 'base64').toString('utf8');
  const payload = JSON.parse(json);
  if (!payload?.wid || !payload?.exp) return null;
  if (payload.exp < Math.floor(Date.now()/1000)) return null; 
  return { wid: String(payload.wid) };
}

module.exports = { makeViewToken, verifyViewToken };
