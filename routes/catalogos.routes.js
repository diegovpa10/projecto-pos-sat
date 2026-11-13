const express = require('express');
const router = express.Router();
const catController = require('../controllers/catalogos.controller');

// Los catálogos SAT son públicos para que el cliente (frontend) pueda poblar selects fácilmente
router.get('/regimenes-fiscales', catController.getRegimenesFiscales);
router.get('/usos-cfdi', catController.getUsosCFDI);
router.get('/formas-pago', catController.getFormasPago);
router.get('/metodos-pago', catController.getMetodosPago);
router.get('/unidades-medida', catController.getUnidadesMedida);
router.get('/claves-prodserv', catController.getClavesProdServ);
router.get('/objetos-impuesto', catController.getObjetosImpuesto);
router.get('/motivos-cancelacion', catController.getMotivosCancelacion);

module.exports = router;
