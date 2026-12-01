const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function verificarToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Acceso no autorizado: No se proporcionó token de autenticación (Header Authorization).'
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({
      ok: false,
      mensaje: 'Formato de token inválido. Debe ser: Bearer <token>'
    });
  }

  const token = parts[1];
  try {
    // 1. Fijar estrictamente el algoritmo en HS256 para prevenir ataques 'alg: none' o confusión criptográfica
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'secreto_seguro_jwt_pos_sat_2026',
      { algorithms: ['HS256'] }
    );

    // 2. Verificación en tiempo real contra la Base de Datos:
    // Si un administrador desactiva a un cajero o cambia su rol, se refleja de inmediato sin esperar 8 horas
    const [rows] = await pool.query(
      'SELECT id, nombre, usuario, rol, estatus FROM usuarios_empleados WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Sesión revocada: El usuario no existe en la base de datos.'
      });
    }

    const usuarioDb = rows[0];
    if (usuarioDb.estatus !== 'ACTIVO') {
      return res.status(403).json({
        ok: false,
        mensaje: 'Acceso denegado: El usuario se encuentra inactivo en el sistema.'
      });
    }

    // Se asigna la identidad y el rol real actual
    req.usuario = {
      id: usuarioDb.id,
      nombre: usuarioDb.nombre,
      usuario: usuarioDb.usuario,
      rol: usuarioDb.rol
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        ok: false,
        mensaje: 'Su sesión ha expirado. Por favor ingrese de nuevo.'
      });
    }
    return res.status(401).json({
      ok: false,
      mensaje: 'Token de acceso inválido, alterado o manipulado.'
    });
  }
}

module.exports = {
  verificarToken
};
