const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ROOT_UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';
const AVATAR_DIR = path.join(process.cwd(), ROOT_UPLOAD_DIR, 'avatars');
const { moduleDir, ensureDir } = require('../lib/nas');

fs.mkdirSync(AVATAR_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => { const dir = moduleDir('Avatars'); ensureDir(dir); cb(null, dir); },
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname || '') || '.png').toLowerCase();
    const uid = req.user?.id || 'anon';
    cb(null, `u${uid}-${Date.now()}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  if (!/^image\/(png|jpe?g|gif|webp)$/i.test(file.mimetype)) {
    return cb(new Error('Only image files are allowed'), false);
  }
  cb(null, true);
}

const uploadAvatar = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 },
}).single('file');

module.exports = { uploadAvatar, AVATAR_DIR };
