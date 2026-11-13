const { pool } = require('../config/db');
const { validarFormaPago, validarMetodoPago } = require('../utils/satValidator');
const { registrarBitacora } = require('../utils/auditLogger');
const { emitirFacturaInterna } = require('./facturas.controller');

async function listarVentas(req, res, next) {
  try {
    const { fecha_inicio, fecha_fin, cliente_id, estatus_facturacion } = req.query;
    let sql = `
      SELECT 
        v.id, v.fecha, v.subtotal, v.iva, v.total, v.estatus_facturacion,
        v.forma_pago_codigo, fp.descripcion AS forma_pago_desc,
        v.metodo_pago_codigo, mp.descripcion AS metodo_pago_desc,
        v.empleado_id, u.nombre AS empleado_nombre,
        v.cliente_id, c.razon_social AS cliente_nombre, c.rfc AS cliente_rfc,
        f.id AS factura_id, f.uuid AS factura_uuid, f.serie AS factura_serie, f.folio AS factura_folio, f.estatus AS factura_estatus
      FROM ventas v
      INNER JOIN usuarios_empleados u ON v.empleado_id = u.id
      INNER JOIN clientes c ON v.cliente_id = c.id
      INNER JOIN formas_pago fp ON v.forma_pago_codigo = fp.codigo
      INNER JOIN metodos_pago mp ON v.metodo_pago_codigo = mp.codigo
      LEFT JOIN facturas_cfdi f ON v.id = f.venta_id
      WHERE 1=1
    `;
    const params = [];

    if (cliente_id) {
      sql += ' AND v.cliente_id = ?';
      params.push(cliente_id);
    }

    if (estatus_facturacion) {
      sql += ' AND v.estatus_facturacion = ?';
      params.push(estatus_facturacion);
    }

    if (fecha_inicio) {
      sql += ' AND v.fecha >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      sql += ' AND v.fecha <= ?';
      params.push(`${fecha_fin} 23:59:59`);
    }

    sql += ' ORDER BY v.id DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    next(error);
  }
}

async function obtenerVentaPorId(req, res, next) {
  try {
    const { id } = req.params;
    const [ventas] = await pool.query(
      `SELECT v.*, fp.descripcion AS forma_pago_desc, mp.descripcion AS metodo_pago_desc,
              u.nombre AS empleado_nombre, c.razon_social AS cliente_nombre, c.rfc AS cliente_rfc,
              c.email AS cliente_email, c.codigo_postal AS cliente_cp, c.regimen_fiscal_codigo AS cliente_regimen,
              c.uso_cfdi_codigo AS cliente_uso,
              f.id AS factura_id, f.uuid, f.folio, f.serie, f.estatus AS factura_estatus, f.ruta_xml, f.ruta_pdf
       FROM ventas v
       INNER JOIN usuarios_empleados u ON v.empleado_id = u.id
       INNER JOIN clientes c ON v.cliente_id = c.id
       INNER JOIN formas_pago fp ON v.forma_pago_codigo = fp.codigo
       INNER JOIN metodos_pago mp ON v.metodo_pago_codigo = mp.codigo
       LEFT JOIN facturas_cfdi f ON v.id = f.venta_id
       WHERE v.id = ?`,
      [id]
    );

    if (ventas.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Venta no encontrada.' });
    }

    const venta = ventas[0];

    const [detalles] = await pool.query(
      `SELECT vd.*, p.codigo_interno, p.descripcion, p.clave_sat, p.unidad_sat, p.objeto_imp_codigo,
              p.tasa_iva, um.nombre AS unidad_nombre
       FROM ventas_detalle vd
       INNER JOIN productos_servicios p ON vd.producto_id = p.id
       INNER JOIN unidades_medida um ON p.unidad_sat = um.codigo_sat
       WHERE vd.venta_id = ?`,
      [id]
    );

    res.json({
      ok: true,
      data: {
        ...venta,
        detalles
      }
    });
  } catch (error) {
    next(error);
  }
}

async function crearVenta(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const {
      cliente_id,
      forma_pago_codigo,
      metodo_pago_codigo,
      items, // [{ producto_id, cantidad, valor_unitario }]
      generar_factura = false
    } = req.body;

    const empleado_id = req.usuario ? req.usuario.id : 1;

    if (!cliente_id || !forma_pago_codigo || !metodo_pago_codigo || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Campos requeridos: cliente_id, forma_pago_codigo, metodo_pago_codigo, items (arreglo no vacío).'
      });
    }

    // 1. Validar cliente
    const [clienteRows] = await connection.query('SELECT * FROM clientes WHERE id = ?', [cliente_id]);
    if (clienteRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado.' });
    }
    const cliente = clienteRows[0];
    if (cliente.estatus !== 'ACTIVO') {
      return res.status(400).json({ ok: false, mensaje: 'El cliente seleccionado está dado de baja.' });
    }

    // 2. Validar catálogos SAT
    const satForma = await validarFormaPago(forma_pago_codigo, connection);
    if (!satForma) {
      return res.status(400).json({ ok: false, mensaje: `Forma de pago SAT '${forma_pago_codigo}' inválida.` });
    }

    const satMetodo = await validarMetodoPago(metodo_pago_codigo, connection);
    if (!satMetodo) {
      return res.status(400).json({ ok: false, mensaje: `Método de pago SAT '${metodo_pago_codigo}' inválido.` });
    }

    await connection.beginTransaction();

    let subtotal = 0;
    let totalIva = 0;
    const itemsProcesados = [];

    // 3. Procesar y calcular cada línea
    for (const item of items) {
      const cant = Number(item.cantidad);
      if (!cant || cant <= 0) {
        throw new Error(`Cantidad inválida para producto_id ${item.producto_id}: debe ser mayor a 0.`);
      }

      const [prodRows] = await connection.query('SELECT * FROM productos_servicios WHERE id = ?', [item.producto_id]);
      if (prodRows.length === 0) {
        throw new Error(`Producto con ID ${item.producto_id} no existe.`);
      }

      const prod = prodRows[0];
      if (prod.estatus !== 'ACTIVO') {
        throw new Error(`El producto '${prod.descripcion}' no está activo.`);
      }

      const valorUnitario = item.valor_unitario !== undefined ? Number(item.valor_unitario) : Number(prod.precio_venta);
      const importe = Math.round(cant * valorUnitario * 100) / 100;

      let ivaTrasladado = 0;
      if (prod.objeto_imp_codigo === '02') {
        const tasa = Number(prod.tasa_iva || 0.16);
        ivaTrasladado = Math.round(importe * tasa * 100) / 100;
      }

      subtotal += importe;
      totalIva += ivaTrasladado;

      itemsProcesados.push({
        producto_id: prod.id,
        cantidad: cant,
        valor_unitario: valorUnitario,
        importe,
        iva_trasladado: ivaTrasladado
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    totalIva = Math.round(totalIva * 100) / 100;
    const total = Math.round((subtotal + totalIva) * 100) / 100;

    // 4. Insertar cabecera de venta
    const [ventaResult] = await connection.query(
      `INSERT INTO ventas 
        (empleado_id, cliente_id, fecha, forma_pago_codigo, metodo_pago_codigo, subtotal, iva, total, estatus_facturacion)
       VALUES 
        (?, ?, NOW(), ?, ?, ?, ?, ?, ?)`,
      [
        empleado_id,
        cliente_id,
        forma_pago_codigo,
        metodo_pago_codigo,
        subtotal,
        totalIva,
        total,
        generar_factura ? 'FACTURADA' : 'PENDIENTE'
      ]
    );

    const ventaId = ventaResult.insertId;

    // 5. Insertar detalles
    for (const item of itemsProcesados) {
      await connection.query(
        `INSERT INTO ventas_detalle 
          (venta_id, producto_id, cantidad, valor_unitario, importe, iva_trasladado)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [ventaId, item.producto_id, item.cantidad, item.valor_unitario, item.importe, item.iva_trasladado]
      );
    }

    // Auditoría
    await registrarBitacora({
      usuario_id: empleado_id,
      tabla_modificada: 'ventas',
      operacion: 'INSERT',
      datos_nuevos: { id: ventaId, cliente_id, total, items_count: itemsProcesados.length },
      connection
    });

    await connection.commit();

    // 6. Si se solicitó timbrado inmediato
    let facturaEmitida = null;
    if (generar_factura) {
      try {
        facturaEmitida = await emitirFacturaInterna({
          ventaId,
          usuarioId: empleado_id
        });
      } catch (errFact) {
        console.error('[AVISO TIMBRADO] Venta registrada pero falló la emisión de factura:', errFact.message);
      }
    }

    res.status(201).json({
      ok: true,
      mensaje: 'Venta registrada con éxito.',
      venta: {
        id: ventaId,
        subtotal,
        iva: totalIva,
        total,
        estatus_facturacion: facturaEmitida ? 'FACTURADA' : 'PENDIENTE',
        factura: facturaEmitida
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  listarVentas,
  obtenerVentaPorId,
  crearVenta
};
