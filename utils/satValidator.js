/**
 * Validador contra los catálogos del SAT en Base de Datos
 */
const { pool } = require('../config/db');

async function validarRegimenFiscal(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo, descripcion FROM regimenes_fiscales WHERE codigo = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarUsoCFDI(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo, descripcion FROM usos_cfdi WHERE codigo = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarCompatibilidadRegimenUso(regimenCodigo, usoCodigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query(
    'SELECT id FROM regimen_uso_cfdi WHERE regimen_codigo = ? AND uso_cfdi_codigo = ?',
    [regimenCodigo, usoCodigo]
  );
  return rows.length > 0;
}

async function validarFormaPago(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo, descripcion FROM formas_pago WHERE codigo = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarMetodoPago(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo, descripcion FROM metodos_pago WHERE codigo = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarClaveProdServ(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo_sat, descripcion FROM claves_productos_sat WHERE codigo_sat = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarUnidadMedida(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo_sat, nombre FROM unidades_medida WHERE codigo_sat = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarObjetoImpuesto(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo, descripcion FROM objetos_impuesto WHERE codigo = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

async function validarMotivoCancelacion(codigo, connection = null) {
  const db = connection || pool;
  const [rows] = await db.query('SELECT codigo, descripcion FROM motivos_cancelacion WHERE codigo = ?', [codigo]);
  return rows.length > 0 ? rows[0] : null;
}

module.exports = {
  validarRegimenFiscal,
  validarUsoCFDI,
  validarCompatibilidadRegimenUso,
  validarFormaPago,
  validarMetodoPago,
  validarClaveProdServ,
  validarUnidadMedida,
  validarObjetoImpuesto,
  validarMotivoCancelacion
};
