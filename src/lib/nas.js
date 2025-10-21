const fs = require('fs');
const path = require('path');

const NAS_ROOT = process.env.NAS_ROOT || '/mnt/nas/mp-apps';
const NAS_FALLBACK = process.env.NAS_FALLBACK || '/var/tmp/mpapps-upload';

function activeRoot() {
  try { fs.accessSync(NAS_ROOT, fs.constants.W_OK); return NAS_ROOT; } catch { return NAS_FALLBACK; }
}

function moduleDir(mod) {
  const d = new Date();
  return path.join(activeRoot(), mod, String(d.getFullYear()), String(d.getMonth()+1).padStart(2,'0'));
}

function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); return p; }

function toRel(abs) {
  const n = String(abs).replace(/\\/g,'/');
  for (const base of [NAS_ROOT, NAS_FALLBACK]) {
    const b = base.replace(/\\/g,'/');
    if (n.startsWith(b)) return n.slice(b.length).replace(/^\/+/,'');
  }
  return n; 
}

function toApiUrl(rel) { return `/api/files/${String(rel).replace(/^\/+/,'')}`; }

module.exports = { NAS_ROOT, NAS_FALLBACK, activeRoot, moduleDir, ensureDir, toRel, toApiUrl };
