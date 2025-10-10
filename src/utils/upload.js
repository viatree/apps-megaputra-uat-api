

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_ROOT)) fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const base = (file.originalname || 'file')
      .replace(ext, '')
      .replace(/[^\w\-]+/g, '_')
      .slice(0, 40);
    const stamp = Math.random().toString(36).slice(2, 9);
    cb(null, `${base}-${stamp}${ext}`);
  },
});

const upload = multer({ storage });


function toPublicPath(absPath) {
  const n = String(absPath || '').replace(/\\/g, '/');
  const idx = n.lastIndexOf('/uploads/');
  if (idx >= 0) return n.slice(idx);
  return `/uploads/${n.split('/').pop()}`;
}

module.exports = upload;
module.exports.toPublicPath = toPublicPath;
module.exports.UPLOAD_ROOT = UPLOAD_ROOT;
