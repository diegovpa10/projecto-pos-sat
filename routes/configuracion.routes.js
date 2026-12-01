const express = require('express');
const router = express.Router();
const configController = require('../controllers/configuracion.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');

router.get('/', configController.obtenerConfiguracion);
router.put('/', verificarToken, permitirRoles('ADMIN'), configController.actualizarConfiguracion);

module.exports = router;
