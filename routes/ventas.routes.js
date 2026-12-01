const express = require('express');
const router = express.Router();
const ventasController = require('../controllers/ventas.controller');
const { verificarToken } = require('../middlewares/auth.middleware');

router.use(verificarToken);

router.get('/', ventasController.listarVentas);
router.get('/corte-caja', ventasController.obtenerCorteCaja);
router.get('/:id', ventasController.obtenerVentaPorId);
router.post('/', ventasController.crearVenta);

module.exports = router;
