const express = require('express');
const router = express.Router();
const provController = require('../controllers/proveedores.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');

router.use(verificarToken);

router.get('/', provController.listarProveedores);
router.get('/:id', provController.obtenerProveedorPorId);
router.post('/', provController.crearProveedor);
router.put('/:id', provController.actualizarProveedor);
router.delete('/:id', permitirRoles('ADMIN', 'SUPERVISOR'), provController.eliminarProveedorLogico);

module.exports = router;
