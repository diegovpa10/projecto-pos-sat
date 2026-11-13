const express = require('express');
const router = express.Router();
const bitacoraController = require('../controllers/bitacora.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');

router.use(verificarToken);
router.use(permitirRoles('ADMIN', 'SUPERVISOR'));

router.get('/', bitacoraController.listarBitacora);

module.exports = router;
