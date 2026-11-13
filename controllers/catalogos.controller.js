const { pool } = require('../config/db');

async function getRegimenesFiscales(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM regimenes_fiscales ORDER BY codigo ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getUsosCFDI(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM usos_cfdi ORDER BY codigo ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getFormasPago(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM formas_pago ORDER BY codigo ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getMetodosPago(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM metodos_pago ORDER BY codigo ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getUnidadesMedida(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM unidades_medida ORDER BY nombre ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getClavesProdServ(req, res, next) {
  try {
    const { busqueda } = req.query;
    let sql = 'SELECT * FROM claves_productos_sat';
    const params = [];
    if (busqueda) {
      sql += ' WHERE codigo_sat LIKE ? OR descripcion LIKE ?';
      const term = `%${busqueda}%`;
      params.push(term, term);
    }
    sql += ' ORDER BY codigo_sat ASC LIMIT 50';
    const [rows] = await pool.query(sql, params);
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getObjetosImpuesto(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM objetos_impuesto ORDER BY codigo ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

async function getMotivosCancelacion(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM motivos_cancelacion ORDER BY codigo ASC');
    res.json({ ok: true, data: rows });
  } catch (err) { next(err); }
}

module.exports = {
  getRegimenesFiscales,
  getUsosCFDI,
  getFormasPago,
  getMetodosPago,
  getUnidadesMedida,
  getClavesProdServ,
  getObjetosImpuesto,
  getMotivosCancelacion
};
