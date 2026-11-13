/**
 * Utilidad para registrar acciones críticas en la tabla bitacora
 */
const { pool } = require('../config/db');

async function registrarBitacora({
  usuario_id = null,
  tabla_modificada,
  operacion,
  datos_anteriores = null,
  datos_nuevos = null,
  connection = null
}) {
  const db = connection || pool;
  const sql = `
    INSERT INTO bitacora 
      (usuario_id, tabla_modificada, operacion, fecha_hora, datos_anteriores, datos_nuevos)
    VALUES 
      (?, ?, ?, NOW(), ?, ?)
  `;

  const prevText = datos_anteriores ? JSON.stringify(datos_anteriores) : null;
  const newText = datos_nuevos ? JSON.stringify(datos_nuevos) : null;

  try {
    await db.query(sql, [
      usuario_id,
      tabla_modificada,
      operacion,
      prevText,
      newText
    ]);
  } catch (err) {
    console.error(`[AUDITORIA ERROR] Error al registrar en bitácora (${tabla_modificada} - ${operacion}):`, err.message);
  }
}

module.exports = {
  registrarBitacora
};
