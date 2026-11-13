const express = require('express');
const router = express.Router();
const factController = require('../controllers/facturas.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');

// Rutas públicas o protegidas según necesidad
router.get('/:id/xml', factController.descargarXml);
router.get('/:id/pdf', factController.descargarPdf);

// Rutas protegidas
router.use(verificarToken);

router.get('/', factController.listarFacturas);
router.get('/:id', factController.obtenerFacturaPorId);
router.post('/emitir/:venta_id', factController.emitirFactura);
router.post('/:id/reenviar-correo', factController.reenviarCorreo);
router.post('/:id/cancelar', permitirRoles('ADMIN', 'SUPERVISOR'), factController.cancelarFactura);

module.exports = router;
