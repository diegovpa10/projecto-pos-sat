const { pool } = require('../config/db');
const { generarXmlCfdi } = require('../services/cfdiXmlService');
const { generarPdfFactura } = require('../services/pdfService');
const { enviarFacturaPorCorreo } = require('../services/emailService');
const { validarMotivoCancelacion } = require('../utils/satValidator');
const { registrarBitacora } = require('../utils/auditLogger');
const crypto = require('crypto');
const fs = require('fs');

/**
 * Lógica interna reusable para emitir factura CFDI 4.0
 */
async function emitirFacturaInterna({ ventaId, usuarioId = null }) {
  // 1. Obtener datos de venta
  const [ventas] = await pool.query(
    `SELECT v.*, fp.descripcion AS forma_pago_desc, mp.descripcion AS metodo_pago_desc
     FROM ventas v
     INNER JOIN formas_pago fp ON v.forma_pago_codigo = fp.codigo
     INNER JOIN metodos_pago mp ON v.metodo_pago_codigo = mp.codigo
     WHERE v.id = ?`,
    [ventaId]
  );

  if (ventas.length === 0) {
    throw new Error(`La venta #${ventaId} no existe.`);
  }
  const venta = ventas[0];

  // 2. Verificar que no tenga ya factura (Relación 1 a 1)
  const [factExist] = await pool.query('SELECT id, uuid, estatus FROM facturas_cfdi WHERE venta_id = ?', [ventaId]);
  if (factExist.length > 0) {
    throw new Error(`La venta #${ventaId} ya cuenta con una factura emitida (UUID: ${factExist[0].uuid}, Estatus: ${factExist[0].estatus}).`);
  }

  // 3. Obtener Emisor (configuracion_emisor_csd)
  const [emisores] = await pool.query(
    `SELECT c.*, rf.descripcion AS regimen_descripcion 
     FROM configuracion_emisor_csd c
     LEFT JOIN regimenes_fiscales rf ON c.regimen_fiscal_codigo = rf.codigo
     LIMIT 1`
  );

  const emisor = emisores.length > 0 ? emisores[0] : {
    rfc_emisor: 'XAXX010101000',
    razon_social: 'SISTEMA POS SAT EMISOR DEMO SA DE CV',
    codigo_postal: '06000',
    regimen_fiscal_codigo: '601',
    regimen_descripcion: 'General de Ley Personas Morales'
  };

  // 4. Obtener Receptor (cliente)
  const [clientes] = await pool.query(
    `SELECT c.*, rf.descripcion AS regimen_descripcion, uc.descripcion AS uso_descripcion
     FROM clientes c
     LEFT JOIN regimenes_fiscales rf ON c.regimen_fiscal_codigo = rf.codigo
     LEFT JOIN usos_cfdi uc ON c.uso_cfdi_codigo = uc.codigo
     WHERE c.id = ?`,
    [venta.cliente_id]
  );

  if (clientes.length === 0) {
    throw new Error(`El cliente asociado a la venta #${ventaId} no existe.`);
  }
  const receptor = clientes[0];

  // 5. Obtener Detalles
  const [detalles] = await pool.query(
    `SELECT vd.*, p.codigo_interno, p.descripcion, p.clave_sat, p.unidad_sat, p.objeto_imp_codigo,
            p.tasa_iva, um.nombre AS unidad_nombre
     FROM ventas_detalle vd
     INNER JOIN productos_servicios p ON vd.producto_id = p.id
     INNER JOIN unidades_medida um ON p.unidad_sat = um.codigo_sat
     WHERE vd.venta_id = ?`,
    [ventaId]
  );

  if (detalles.length === 0) {
    throw new Error(`La venta #${ventaId} no contiene artículos para facturar.`);
  }

  // 6. Asignar Folio consecutivo y UUID
  const [ultFolio] = await pool.query('SELECT COALESCE(MAX(folio), 0) + 1 AS siguiente FROM facturas_cfdi');
  const folio = ultFolio[0].siguiente;
  const serie = 'F';
  const uuid = crypto.randomUUID();
  const fechaExpedicion = new Date();

  const facturaDatos = {
    uuid,
    serie,
    folio,
    fecha_expedicion: fechaExpedicion,
    lugar_expedicion_cp: emisor.codigo_postal,
    tipo_cfdi: 'I'
  };

  // 7. Generar XML CFDI 4.0
  const xmlResult = generarXmlCfdi({
    emisor,
    receptor,
    venta,
    detalles,
    factura: facturaDatos
  });

  // 8. Renderizar PDF
  const pdfResult = await generarPdfFactura({
    emisor,
    receptor,
    venta,
    detalles,
    factura: {
      ...facturaDatos,
      sello_digital_emisor: xmlResult.selloSimulado,
      sello_sat: xmlResult.selloSatSimulado,
      certificado_numero: xmlResult.noCertificado
    },
    qrCadena: xmlResult.qrCadena
  });

  // 9. Enviar por correo electrónico
  let correoEnviado = false;
  if (receptor.email) {
    const envioMail = await enviarFacturaPorCorreo({
      emailDestino: receptor.email,
      razonSocial: receptor.razon_social,
      folio,
      serie,
      xmlPath: xmlResult.fullPath,
      pdfPath: pdfResult.fullPath
    });
    correoEnviado = envioMail.ok;
  }

  // 10. Guardar factura en Base de Datos
  const insertSql = `
    INSERT INTO facturas_cfdi 
      (venta_id, tipo_cfdi, uuid, folio, serie, fecha_expedicion, lugar_expedicion_cp,
       sello_digital_emisor, sello_sat, certificado_numero, estatus,
       ruta_xml, ruta_pdf, qr_cadena, correo_enviado)
    VALUES 
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TIMBRADA', ?, ?, ?, ?)
  `;

  const [insertRes] = await pool.query(insertSql, [
    ventaId,
    facturaDatos.tipo_cfdi,
    uuid,
    folio,
    serie,
    fechaExpedicion,
    facturaDatos.lugar_expedicion_cp,
    xmlResult.selloSimulado,
    xmlResult.selloSatSimulado,
    xmlResult.noCertificado,
    xmlResult.fullPath,
    pdfResult.fullPath,
    xmlResult.qrCadena,
    correoEnviado
  ]);

  const facturaId = insertRes.insertId;

  // Actualizar venta a FACTURADA
  await pool.query('UPDATE ventas SET estatus_facturacion = "FACTURADA" WHERE id = ?', [ventaId]);

  // Auditoría
  await registrarBitacora({
    usuario_id: usuarioId,
    tabla_modificada: 'facturas_cfdi',
    operacion: 'INSERT',
    datos_nuevos: { id: facturaId, venta_id: ventaId, uuid, folio, serie, total: venta.total }
  });

  return {
    id: facturaId,
    venta_id: ventaId,
    uuid,
    folio,
    serie,
    estatus: 'TIMBRADA',
    fecha_expedicion: fechaExpedicion,
    ruta_xml: xmlResult.fullPath,
    ruta_pdf: pdfResult.fullPath,
    correo_enviado: correoEnviado
  };
}

// Handler de endpoint para emitir
async function emitirFactura(req, res, next) {
  try {
    const { venta_id } = req.params;
    const usuarioId = req.usuario ? req.usuario.id : null;

    // Idempotencia ante doble clic: Si la venta ya tiene factura emitida, retorna la existente
    const [exist] = await pool.query(
      'SELECT id, venta_id, uuid, folio, serie, estatus, ruta_xml, ruta_pdf, fecha_expedicion FROM facturas_cfdi WHERE venta_id = ?',
      [venta_id]
    );

    if (exist.length > 0) {
      return res.status(200).json({
        ok: true,
        mensaje: 'La venta ya cuenta con factura emitida (Comprobante recuperado de manera idempotente).',
        data: exist[0]
      });
    }

    const factura = await emitirFacturaInterna({
      ventaId: venta_id,
      usuarioId
    });

    res.status(201).json({
      ok: true,
      mensaje: 'Comprobante Fiscal Digital (CFDI 4.0) emitido y generado exitosamente.',
      data: factura
    });
  } catch (error) {
    next(error);
  }
}

// Listar facturas con paginación defensiva
async function listarFacturas(req, res, next) {
  try {
    const { estatus, rfc_receptor, fecha_inicio, fecha_fin, page, limit } = req.query;
    let sql = `
      SELECT 
        f.id, f.venta_id, f.uuid, f.folio, f.serie, f.tipo_cfdi, f.fecha_expedicion,
        f.lugar_expedicion_cp, f.estatus, f.correo_enviado,
        f.motivo_cancelacion_codigo, mc.descripcion AS motivo_cancelacion_desc,
        v.total, v.subtotal, v.iva,
        c.rfc AS receptor_rfc, c.razon_social AS receptor_razon_social
      FROM facturas_cfdi f
      INNER JOIN ventas v ON f.venta_id = v.id
      INNER JOIN clientes c ON v.cliente_id = c.id
      LEFT JOIN motivos_cancelacion mc ON f.motivo_cancelacion_codigo = mc.codigo
      WHERE 1=1
    `;
    const params = [];

    if (estatus) {
      sql += ' AND f.estatus = ?';
      params.push(estatus);
    }
    if (rfc_receptor) {
      sql += ' AND c.rfc = ?';
      params.push(rfc_receptor.trim().toUpperCase());
    }
    if (fecha_inicio) {
      sql += ' AND f.fecha_expedicion >= ?';
      params.push(fecha_inicio);
    }
    if (fecha_fin) {
      sql += ' AND f.fecha_expedicion <= ?';
      params.push(`${fecha_fin} 23:59:59`);
    }

    // Paginación defensiva con tope máximo de 100 registros
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeOffset = (safePage - 1) * safeLimit;

    sql += ` ORDER BY f.id DESC LIMIT ${safeLimit} OFFSET ${safeOffset}`;
    const [rows] = await pool.query(sql, params);
    res.json({ ok: true, data: rows, paginacion: { pagina: safePage, limite: safeLimit } });
  } catch (error) {
    next(error);
  }
}

// Obtener detalle de factura
async function obtenerFacturaPorId(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT f.*, v.subtotal, v.iva, v.total, v.forma_pago_codigo, v.metodo_pago_codigo,
              c.rfc AS receptor_rfc, c.razon_social AS receptor_razon_social, c.email AS receptor_email
       FROM facturas_cfdi f
       INNER JOIN ventas v ON f.venta_id = v.id
       INNER JOIN clientes c ON v.cliente_id = c.id
       WHERE f.id = ? OR f.uuid = ?`,
      [id, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Factura no encontrada.' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    next(error);
  }
}

// Descargar archivo XML
async function descargarXml(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT uuid, ruta_xml FROM facturas_cfdi WHERE id = ? OR uuid = ?', [id, id]);
    if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: 'Factura no encontrada.' });

    const { ruta_xml, uuid } = rows[0];
    if (!ruta_xml || !fs.existsSync(ruta_xml)) {
      return res.status(404).json({ ok: false, mensaje: 'El archivo XML no existe físicamente en el servidor.' });
    }

    res.download(ruta_xml, `CFDI_${uuid}.xml`);
  } catch (error) {
    next(error);
  }
}

// Descargar archivo PDF
async function descargarPdf(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT uuid, ruta_pdf FROM facturas_cfdi WHERE id = ? OR uuid = ?', [id, id]);
    if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: 'Factura no encontrada.' });

    const { ruta_pdf, uuid } = rows[0];
    if (!ruta_pdf || !fs.existsSync(ruta_pdf)) {
      return res.status(404).json({ ok: false, mensaje: 'El archivo PDF no existe físicamente en el servidor.' });
    }

    res.download(ruta_pdf, `CFDI_${uuid}.pdf`);
  } catch (error) {
    next(error);
  }
}

// Reenviar comprobante por correo
async function reenviarCorreo(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT f.id, f.uuid, f.folio, f.serie, f.ruta_xml, f.ruta_pdf, c.email, c.razon_social
       FROM facturas_cfdi f
       INNER JOIN ventas v ON f.venta_id = v.id
       INNER JOIN clientes c ON v.cliente_id = c.id
       WHERE f.id = ? OR f.uuid = ?`,
      [id, id]
    );

    if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: 'Factura no encontrada.' });

    const fact = rows[0];
    const emailDestino = req.body.email || fact.email;

    if (!emailDestino) {
      return res.status(400).json({ ok: false, mensaje: 'No hay correo destino especificado ni registrado en el cliente.' });
    }

    const resultado = await enviarFacturaPorCorreo({
      emailDestino,
      razonSocial: fact.razon_social,
      folio: fact.folio,
      serie: fact.serie,
      xmlPath: fact.ruta_xml,
      pdfPath: fact.ruta_pdf
    });

    if (resultado.ok) {
      await pool.query('UPDATE facturas_cfdi SET correo_enviado = TRUE WHERE id = ?', [fact.id]);
      let mensajeExito = `Comprobante reenviado exitosamente a ${emailDestino}.`;
      if (resultado.simulado) {
        mensajeExito = `Comprobante procesado exitosamente para ${emailDestino}. Buzón de prueba generado.`;
      }
      return res.json({ 
        ok: true, 
        mensaje: mensajeExito,
        previewUrl: resultado.previewUrl 
      });
    } else {
      return res.status(500).json({ ok: false, mensaje: `Fallo al enviar correo: ${resultado.error}` });
    }
  } catch (error) {
    next(error);
  }
}

// Cancelación de Factura ante el SAT
async function cancelarFactura(req, res, next) {
  try {
    const { id } = req.params;
    const { motivo_cancelacion_codigo, uuid_sustitucion } = req.body;

    if (!motivo_cancelacion_codigo) {
      return res.status(400).json({ ok: false, mensaje: 'El motivo de cancelación SAT (01, 02, 03, 04) es obligatorio.' });
    }

    const satMotivo = await validarMotivoCancelacion(motivo_cancelacion_codigo);
    if (!satMotivo) {
      return res.status(400).json({ ok: false, mensaje: `Motivo de cancelación SAT '${motivo_cancelacion_codigo}' inválido.` });
    }

    if (motivo_cancelacion_codigo === '01' && !uuid_sustitucion) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El motivo "01" (Comprobante emitido con errores con relación) requiere obligatoriamente el UUID de sustitución.'
      });
    }

    const [rows] = await pool.query('SELECT * FROM facturas_cfdi WHERE id = ? OR uuid = ?', [id, id]);
    if (rows.length === 0) return res.status(404).json({ ok: false, mensaje: 'Factura no encontrada.' });

    const prev = rows[0];
    if (prev.estatus === 'CANCELADA') {
      return res.status(200).json({
        ok: true,
        mensaje: `La factura ${prev.uuid} ya se encuentra registrada como CANCELADA (Operación idempotente).`
      });
    }

    await pool.query(
      `UPDATE facturas_cfdi SET
        estatus = "CANCELADA",
        motivo_cancelacion_codigo = ?,
        uuid_sustitucion = ?
       WHERE id = ?`,
      [motivo_cancelacion_codigo, uuid_sustitucion || null, prev.id]
    );

    // Actualizar estatus de venta
    await pool.query('UPDATE ventas SET estatus_facturacion = "CANCELADA" WHERE id = ?', [prev.venta_id]);

    // Auditoría
    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'facturas_cfdi',
      operacion: 'CANCEL',
      datos_anteriores: { estatus: prev.estatus },
      datos_nuevos: { estatus: 'CANCELADA', motivo_cancelacion_codigo, uuid_sustitucion }
    });

    res.json({
      ok: true,
      mensaje: `Factura ${prev.uuid} cancelada exitosamente con motivo [${motivo_cancelacion_codigo}] ${satMotivo.descripcion}.`
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  emitirFacturaInterna,
  emitirFactura,
  listarFacturas,
  obtenerFacturaPorId,
  descargarXml,
  descargarPdf,
  reenviarCorreo,
  cancelarFactura
};
