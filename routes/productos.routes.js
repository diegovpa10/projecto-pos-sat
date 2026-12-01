const express = require('express');
const router = express.Router();
const prodController = require('../controllers/productos.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');

router.use(verificarToken);

router.get('/', prodController.listarProductos);
router.get('/:id', prodController.obtenerProductoPorId);
router.post('/', permitirRoles('ADMIN', 'SUPERVISOR'), prodController.crearProducto);
router.put('/:id', permitirRoles('ADMIN', 'SUPERVISOR'), prodController.actualizarProducto);
router.delete('/:id', permitirRoles('ADMIN', 'SUPERVISOR'), prodController.eliminarProductoLogico);

module.exports = router;
