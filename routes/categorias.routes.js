const express = require('express');
const router = express.Router();
const catController = require('../controllers/categorias.controller');
const { verificarToken } = require('../middlewares/auth.middleware');
const { permitirRoles } = require('../middlewares/role.middleware');

router.use(verificarToken);

router.get('/', catController.listarCategorias);
router.post('/', permitirRoles('ADMIN', 'SUPERVISOR'), catController.crearCategoria);
router.put('/:id', permitirRoles('ADMIN', 'SUPERVISOR'), catController.actualizarCategoria);
router.delete('/:id', permitirRoles('ADMIN', 'SUPERVISOR'), catController.eliminarCategoriaLogico);

module.exports = router;
