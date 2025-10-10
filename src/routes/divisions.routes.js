const router = require('express').Router();
const ctrl = require('../controllers/divisions.controller');
const { authRequired, allowRoles } = require('../middleware/auth');


router.get('/', ctrl.list);


router.get('/assigned', authRequired, ctrl.listAssigned);


router.get('/:id', ctrl.get);


router.post('/',     authRequired, allowRoles('ADMINISTRATOR'),                 ctrl.create);
router.put('/:id',   authRequired, allowRoles('ADMIN_DIVISI','ADMINISTRATOR'),  ctrl.update);
router.delete('/:id',authRequired, allowRoles('ADMINISTRATOR'),                 ctrl.remove);

module.exports = router;
