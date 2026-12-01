const { pool } = require('../config/db');
const { validarRFC } = require('../utils/rfcValidator');
const { validarRegimenFiscal } = require('../utils/satValidator');
const { registrarBitacora } = require('../utils/auditLogger');

async function obtenerConfiguracion(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, rf.descripcion AS regimen_descripcion
       FROM configuracion_emisor_csd c
       LEFT JOIN regimenes_fiscales rf ON c.regimen_fiscal_codigo = rf.codigo
       LIMIT 1`
    );

    if (rows.length === 0) {
      // Valores por defecto si la tabla está vacía
      return res.json({
        ok: true,
        data: {
          id: null,
          rfc_emisor: 'XAXX010101000',
          razon_social: 'MI EMPRESA TIENDA SA DE CV',
          codigo_postal: '06000',
          regimen_fiscal_codigo: '601',
          regimen_descripcion: 'General de Ley Personas Morales',
          pac_url_endpoint: 'https://sat.gob.mx/simulador'
        }
      });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    next(error);
  }
}

async function actualizarConfiguracion(req, res, next) {
  try {
    const {
      rfc_emisor,
      razon_social,
      codigo_postal,
      regimen_fiscal_codigo,
      ruta_cer,
      ruta_key,
      pac_url_endpoint
    } = req.body;

    if (!rfc_emisor || !razon_social || !codigo_postal || !regimen_fiscal_codigo) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Campos requeridos: rfc_emisor, razon_social, codigo_postal, regimen_fiscal_codigo.'
      });
    }

    const rfcCheck = validarRFC(rfc_emisor);
    if (!rfcCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: `RFC de Emisor inválido: ${rfcCheck.mensaje}` });
    }

    if (!/^\d{5}$/.test(String(codigo_postal).trim())) {
      return res.status(400).json({ ok: false, mensaje: 'El código postal debe contener exactamente 5 dígitos numéricos.' });
    }

    const regimen = await validarRegimenFiscal(regimen_fiscal_codigo);
    if (!regimen) {
      return res.status(400).json({ ok: false, mensaje: `El régimen fiscal '${regimen_fiscal_codigo}' no es válido en el SAT.` });
    }

    const [exist] = await pool.query('SELECT * FROM configuracion_emisor_csd LIMIT 1');

    const cleanRfc = rfcCheck.rfc;
    const cleanRazon = razon_social.trim().toUpperCase();

    if (exist.length === 0) {
      const [insertRes] = await pool.query(
        `INSERT INTO configuracion_emisor_csd 
          (rfc_emisor, razon_social, codigo_postal, regimen_fiscal_codigo, ruta_cer, ruta_key, pac_url_endpoint)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          cleanRfc,
          cleanRazon,
          codigo_postal.trim(),
          regimen_fiscal_codigo.trim(),
          ruta_cer || null,
          ruta_key || null,
          pac_url_endpoint || null
        ]
      );

      await registrarBitacora({
        usuario_id: req.usuario ? req.usuario.id : null,
        tabla_modificada: 'configuracion_emisor_csd',
        operacion: 'INSERT',
        datos_nuevos: { id: insertRes.insertId, rfc_emisor: cleanRfc, razon_social: cleanRazon }
      });

      return res.status(201).json({
        ok: true,
        mensaje: 'Configuración del emisor guardada con éxito.',
        data: { id: insertRes.insertId, rfc_emisor: cleanRfc, razon_social: cleanRazon }
      });
    }

    const prev = exist[0];
    await pool.query(
      `UPDATE configuracion_emisor_csd SET
        rfc_emisor = ?,
        razon_social = ?,
        codigo_postal = ?,
        regimen_fiscal_codigo = ?,
        ruta_cer = ?,
        ruta_key = ?,
        pac_url_endpoint = ?
       WHERE id = ?`,
      [
        cleanRfc,
        cleanRazon,
        codigo_postal.trim(),
        regimen_fiscal_codigo.trim(),
        ruta_cer !== undefined ? ruta_cer : prev.ruta_cer,
        ruta_key !== undefined ? ruta_key : prev.ruta_key,
        pac_url_endpoint !== undefined ? pac_url_endpoint : prev.pac_url_endpoint,
        prev.id
      ]
    );

    const updated = {
      id: prev.id,
      rfc_emisor: cleanRfc,
      razon_social: cleanRazon,
      codigo_postal: codigo_postal.trim(),
      regimen_fiscal_codigo: regimen_fiscal_codigo.trim()
    };

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'configuracion_emisor_csd',
      operacion: 'UPDATE',
      datos_anteriores: prev,
      datos_nuevos: updated
    });

    res.json({
      ok: true,
      mensaje: 'Configuración del emisor actualizada con éxito.',
      data: updated
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  obtenerConfiguracion,
  actualizarConfiguracion
};
