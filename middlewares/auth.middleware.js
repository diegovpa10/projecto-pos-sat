const jwt = require('jsonwebtoken');

function verificarToken(req, res, next) {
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
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secreto_seguro_jwt_pos_sat_2026');
    req.usuario = decoded; // { id, usuario, nombre, rol }
    next();
  } catch (error) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Token inválido o expirado.',
      error: error.message
    });
  }
}

module.exports = {
  verificarToken
};
