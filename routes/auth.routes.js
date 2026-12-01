const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');
const { loginLimiterIp, verificarBloqueoCuenta } = require('../middlewares/rateLimit.middleware');

router.post('/login', loginLimiterIp, verificarBloqueoCuenta, authController.login);
router.get('/perfil', verificarToken, authController.obtenerPerfil);
router.post('/usuarios', verificarToken, permitirRoles('ADMIN'), authController.crearUsuario);

module.exports = router;
