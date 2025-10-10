const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const ctrl = require('../controllers/users.controller');
const { authRequired, allowRoles } = require('../middleware/auth');
const { UPLOAD_ROOT } = require('../config/uploads');

const AVATAR_DIR = path.join(UPLOAD_ROOT, 'avatars');
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AVATAR_DIR),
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
  storage, fileFilter, limits: { fileSize: 2 * 1024 * 1024 },
}).single('file');


router.get('/me', authRequired, ctrl.me);
router.patch('/me', authRequired, ctrl.updateMe);
router.patch('/me/password', authRequired, ctrl.updateMyPassword);
router.post('/me/avatar', authRequired, (req, res, next) => {
  uploadAvatar(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload error' });
    next();
  });
}, ctrl.updateMyAvatar);


router.get('/', authRequired, allowRoles('ADMINISTRATOR'), ctrl.list);
router.get('/:id', authRequired, allowRoles('ADMINISTRATOR'), ctrl.getById);


router.post('/', authRequired, allowRoles('ADMINISTRATOR'), ctrl.create);

router.put('/:id', authRequired, allowRoles('ADMINISTRATOR'), ctrl.updateById);
router.delete('/:id', authRequired, allowRoles('ADMINISTRATOR'), ctrl.remove);

router.put('/:id/password', authRequired, allowRoles('ADMINISTRATOR'), ctrl.updatePasswordById);
router.patch('/:id/password', authRequired, allowRoles('ADMINISTRATOR'), ctrl.updatePasswordById);

router.post('/:id/suspend', authRequired, allowRoles('ADMINISTRATOR'), ctrl.suspend);
router.post('/:id/unsuspend', authRequired, allowRoles('ADMINISTRATOR'), ctrl.unsuspend);

module.exports = router;
