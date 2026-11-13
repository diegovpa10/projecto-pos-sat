function permitirRoles(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Sesión no identificada.'
      });
    }

    const rolUsuario = (req.usuario.rol || '').toUpperCase();
    const permitidos = rolesPermitidos.map(r => r.toUpperCase());

    if (!permitidos.includes(rolUsuario) && rolUsuario !== 'ADMIN') {
      return res.status(403).json({
        ok: false,
        mensaje: `Acceso denegado: El rol '${rolUsuario}' no tiene permisos para realizar esta acción. Requiere uno de: [${permitidos.join(', ')}]`
      });
    }

    next();
  };
}

module.exports = {
  permitirRoles
};
