const fs = require('fs');
const path = require('path');

const NAS_ROOT = process.env.NAS_ROOT || '/mnt/nas/mp-apps';
const NAS_FALLBACK = process.env.NAS_FALLBACK || '/var/tmp/mpapps-upload';

function activeRoot() {
  try { fs.accessSync(NAS_ROOT, fs.constants.W_OK); return NAS_ROOT; }
  catch { return NAS_FALLBACK; }
}
function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }

function workorderDir(woId) { return path.join(activeRoot(), 'Workorder', String(woId)); }
function patrolDir(id)      { return path.join(activeRoot(), 'Patrol', String(id)); }

function toRel(abs) {
  const n = String(abs).replace(/\\/g,'/');
  for (const base of [NAS_ROOT, NAS_FALLBACK]) {
    const b = base.replace(/\\/g,'/');
    if (n.startsWith(b)) return n.slice(b.length).replace(/^\/+/,'');
  }
  return n;
}
function toApiUrl(rel) { return `/api/files/${String(rel).replace(/^\/+/,'')}`; }

module.exports = { activeRoot, ensureDir, workorderDir, patrolDir, toRel, toApiUrl, NAS_ROOT, NAS_FALLBACK };   