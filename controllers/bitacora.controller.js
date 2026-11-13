const { pool } = require('../config/db');

async function listarBitacora(req, res, next) {
  try {
    const { tabla, operacion, usuario_id, limite = 100 } = req.query;
    let sql = `
      SELECT b.*, u.nombre AS usuario_nombre, u.usuario AS usuario_login, u.rol AS usuario_rol
      FROM bitacora b
      LEFT JOIN usuarios_empleados u ON b.usuario_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (tabla) {
      sql += ' AND b.tabla_modificada = ?';
      params.push(tabla);
    }

    if (operacion) {
      sql += ' AND b.operacion = ?';
      params.push(operacion.toUpperCase());
    }

    if (usuario_id) {
      sql += ' AND b.usuario_id = ?';
      params.push(usuario_id);
    }

    sql += ' ORDER BY b.id DESC LIMIT ?';
    params.push(parseInt(limite, 10) || 100);

    const [rows] = await pool.query(sql, params);

    // Formatear JSONs si existen
    const data = rows.map(r => ({
      ...r,
      datos_anteriores: r.datos_anteriores ? JSON.parse(r.datos_anteriores) : null,
      datos_nuevos: r.datos_nuevos ? JSON.parse(r.datos_nuevos) : null
    }));

    res.json({ ok: true, data });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarBitacora
};
