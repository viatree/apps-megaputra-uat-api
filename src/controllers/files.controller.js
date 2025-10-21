const fs = require('fs');
const path = require('path');
const mime = require('mime-types');
const { activeRoot } = require('../lib/nas');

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
