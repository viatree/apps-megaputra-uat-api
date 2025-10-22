'use strict';

const fs = require('fs');
const path = require('path');

function activeRoot() {
  return process.env.NAS_ROOT || path.join(process.cwd(), 'uploads');
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
  return p;
}

function dateFolder(d = new Date()) {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear());
  return `${dd}-${mm}-${yy}`;
}

function workorderDirByDate(d = new Date()) {
  return ensureDir(path.join(activeRoot(), 'Workorder', dateFolder(d)));
}
function patrolDirByDate(d = new Date()) {
  return ensureDir(path.join(activeRoot(), 'Patrol', dateFolder(d)));
}
function draftDirByDate(d = new Date()) {
  return ensureDir(path.join(activeRoot(), 'Drafts', dateFolder(d)));
}

function toRel(abs) {
  const root = activeRoot().replace(/\\/g, '/');
  const n = String(abs || '').replace(/\\/g, '/');
  return n.startsWith(root) ? n.slice(root.length + (root.endsWith('/') ? 0 : 1)) : n;
}

function toApiUrl(relOrAbs) {
  const rel = String(relOrAbs).replace(/\\/g, '/').replace(/^\/+/, '');
  return `/api/files/${rel}`;
}

module.exports = {
  activeRoot,
  ensureDir,
  dateFolder,
  workorderDirByDate,
  patrolDirByDate,
  draftDirByDate,
  toRel,
  toApiUrl,
};
