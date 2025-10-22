'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');

let nas;
try { nas = require('../src/lib/nas'); } catch { nas = require('../lib/nas'); }
const { activeRoot } = nas;

const router = express.Router();

function resolveAbs(req) {
  const rel = String(req.params[0] || '').replace(/^\/+/, '').replace(/\.\./g, '');
  const root = activeRoot();
  const abs  = path.normalize(path.join(root, rel));
  const rootNorm = path.normalize(root + path.sep);
  if (!abs.startsWith(rootNorm)) return { ok: false };   
  return { ok: true, rel, abs, root };
}

function setHeaders(res, absPath) {
  const stat = fs.statSync(absPath);
  const ct   = mime.lookup(absPath) || 'application/octet-stream';
  res.setHeader('Content-Type', ct);
  res.setHeader('Content-Length', String(stat.size));
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
}

router.head('/api/files/*', (req, res) => {
  const r = resolveAbs(req);
  if (!r.ok) return res.sendStatus(403);
  if (!fs.existsSync(r.abs) || !fs.statSync(r.abs).isFile()) return res.sendStatus(404);
  setHeaders(res, r.abs);
  return res.end();
});

router.get('/api/files/*', (req, res) => {
  const r = resolveAbs(req);
  if (!r.ok) return res.sendStatus(403);
  if (!fs.existsSync(r.abs) || !fs.statSync(r.abs).isFile()) return res.sendStatus(404);
  setHeaders(res, r.abs);
  return res.sendFile(r.abs);
});

module.exports = router;
