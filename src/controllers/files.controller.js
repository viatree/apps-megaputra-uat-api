'use strict';

const fs = require('fs');
const path = require('path');
const mime = require('mime-types');

const NAS_ROOT = process.env.NAS_ROOT || '/mnt/nas/mp-apps';
const NAS_FALLBACK = process.env.NAS_FALLBACK || '/var/tmp/mpapps-upload';

function activeRoot() {
  try { fs.accessSync(NAS_ROOT, fs.constants.R_OK); return NAS_ROOT; }
  catch { return NAS_FALLBACK; }
}

exports.streamByRel = async (req, res) => {
  try {
    const rel = (req.params[0] || '').replace(/\.\./g,'').replace(/^\/+/,'');
    const full = path.join(activeRoot(), rel);
    await fs.promises.access(full, fs.constants.R_OK);
    res.setHeader('Content-Type', mime.lookup(full) || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'inline');
    fs.createReadStream(full).pipe(res);
  } catch {
    res.sendStatus(404);
  }
};
