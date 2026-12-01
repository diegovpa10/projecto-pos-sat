const { pool } = require('../config/db');
const { 
  validarClaveProdServ, 
  validarUnidadMedida, 
  validarObjetoImpuesto 
} = require('../utils/satValidator');
const { registrarBitacora } = require('../utils/auditLogger');
const { validarTextoComercial, validarCodigoInterno } = require('../utils/inputValidator');

async function listarProductos(req, res, next) {
  try {
    const { busqueda, categoria_id, estatus = 'ACTIVO' } = req.query;
    let sql = `
      SELECT 
        p.id, p.codigo_interno, p.descripcion, 
        p.categoria_id, c.nombre AS categoria_nombre,
        p.proveedor_id, prov.nombre_comercial AS proveedor_nombre,
        p.clave_sat, cps.descripcion AS clave_sat_desc,
        p.unidad_sat, um.nombre AS unidad_sat_nombre,
        p.objeto_imp_codigo, oi.descripcion AS objeto_imp_desc,
        p.precio_compra, p.precio_venta, p.tasa_iva, p.estatus
      FROM productos_servicios p
      LEFT JOIN categorias c ON p.categoria_id = c.id
      LEFT JOIN proveedores prov ON p.proveedor_id = prov.id
      LEFT JOIN claves_productos_sat cps ON p.clave_sat = cps.codigo_sat
      LEFT JOIN unidades_medida um ON p.unidad_sat = um.codigo_sat
      LEFT JOIN objetos_impuesto oi ON p.objeto_imp_codigo = oi.codigo
      WHERE 1=1
    `;
    const params = [];

    if (estatus && estatus !== 'TODOS') {
      sql += ' AND p.estatus = ?';
      params.push(estatus);
    }

    if (categoria_id) {
      sql += ' AND p.categoria_id = ?';
      params.push(categoria_id);
    }

    if (busqueda) {
      sql += ' AND (p.codigo_interno LIKE ? OR p.descripcion LIKE ?)';
      const term = `%${busqueda}%`;
      params.push(term, term);
    }

    sql += ' ORDER BY p.descripcion ASC';
    const [rows] = await pool.query(sql, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    next(error);
  }
}

async function obtenerProductoPorId(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT p.*, c.nombre AS categoria_nombre, prov.nombre_comercial AS proveedor_nombre,
              cps.descripcion AS clave_sat_desc, um.nombre AS unidad_sat_nombre, oi.descripcion AS objeto_imp_desc
       FROM productos_servicios p
       LEFT JOIN categorias c ON p.categoria_id = c.id
       LEFT JOIN proveedores prov ON p.proveedor_id = prov.id
       LEFT JOIN claves_productos_sat cps ON p.clave_sat = cps.codigo_sat
       LEFT JOIN unidades_medida um ON p.unidad_sat = um.codigo_sat
       LEFT JOIN objetos_impuesto oi ON p.objeto_imp_codigo = oi.codigo
       WHERE p.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Producto o servicio no encontrado.' });
    }
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    next(error);
  }
}

async function crearProducto(req, res, next) {
  try {
    const {
      categoria_id,
      proveedor_id,
      clave_sat,
      unidad_sat,
      objeto_imp_codigo = '02',
      codigo_interno,
      descripcion,
      precio_compra = 0,
      precio_venta,
      tasa_iva = 0.16
    } = req.body;

    // Validaciones
    if (!categoria_id || !proveedor_id || !clave_sat || !unidad_sat || !codigo_interno || !descripcion || precio_venta === undefined || precio_venta === '' || precio_compra === undefined || precio_compra === '') {
      return res.status(400).json({
        ok: false,
        mensaje: 'Campos requeridos: categoria_id, proveedor_id, clave_sat, unidad_sat, codigo_interno, descripcion, precio_compra, precio_venta.'
      });
    }

    const codCheck = validarCodigoInterno(codigo_interno);
    if (!codCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: codCheck.mensaje });
    }

    const descCheck = validarTextoComercial(descripcion, 'Descripción del producto', { min: 3, max: 120 });
    if (!descCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: descCheck.mensaje });
    }

    // Validación rigurosa de precios y tasas
    const numPrecioVenta = Number(precio_venta);
    if (isNaN(numPrecioVenta) || numPrecioVenta <= 0 || !Number.isFinite(numPrecioVenta)) {
      return res.status(400).json({ ok: false, mensaje: 'El precio de venta debe ser un número válido mayor a 0.' });
    }

    const numPrecioCompra = Number(precio_compra);
    if (isNaN(numPrecioCompra) || numPrecioCompra <= 0 || !Number.isFinite(numPrecioCompra)) {
      return res.status(400).json({ ok: false, mensaje: 'El precio de compra debe ser un número válido mayor a 0.' });
    }

    const numTasaIva = tasa_iva !== undefined ? Number(tasa_iva) : 0.16;
    if (isNaN(numTasaIva) || numTasaIva < 0 || numTasaIva > 1 || !Number.isFinite(numTasaIva)) {
      return res.status(400).json({ ok: false, mensaje: 'La tasa de IVA debe ser un valor decimal válido entre 0 y 1 (ejemplo: 0.16).' });
    }

    // Verificar unicidad de codigo_interno
    const [exist] = await pool.query('SELECT id FROM productos_servicios WHERE codigo_interno = ?', [codCheck.valor]);
    if (exist.length > 0) {
      return res.status(409).json({ ok: false, mensaje: `El código interno '${codCheck.valor}' ya existe.` });
    }

    // Validaciones SAT
    const satClave = await validarClaveProdServ(clave_sat);
    if (!satClave) {
      return res.status(400).json({ ok: false, mensaje: `La clave Prod/Serv SAT '${clave_sat}' no es válida en el catálogo.` });
    }

    const satUnidad = await validarUnidadMedida(unidad_sat);
    if (!satUnidad) {
      return res.status(400).json({ ok: false, mensaje: `La clave de unidad SAT '${unidad_sat}' no es válida en el catálogo.` });
    }

    const satObjeto = await validarObjetoImpuesto(objeto_imp_codigo);
    if (!satObjeto) {
      return res.status(400).json({ ok: false, mensaje: `El objeto de impuesto '${objeto_imp_codigo}' no es válido en el catálogo.` });
    }

    const sql = `
      INSERT INTO productos_servicios 
        (categoria_id, proveedor_id, clave_sat, unidad_sat, objeto_imp_codigo,
         codigo_interno, descripcion, precio_compra, precio_venta, tasa_iva, estatus)
      VALUES 
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVO')
    `;

    const [result] = await pool.query(sql, [
      categoria_id,
      proveedor_id,
      clave_sat.trim(),
      unidad_sat.trim(),
      objeto_imp_codigo.trim(),
      codigo_interno.trim().toUpperCase(),
      descripcion.trim(),
      Number(precio_compra) || 0,
      Number(precio_venta),
      Number(tasa_iva) !== undefined ? Number(tasa_iva) : 0.16
    ]);

    const nuevoProd = {
      id: result.insertId,
      codigo_interno: codigo_interno.trim().toUpperCase(),
      descripcion: descripcion.trim(),
      precio_venta: Number(precio_venta),
      precio_compra: Number(precio_compra) || 0,
      estatus: 'ACTIVO'
    };

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'productos_servicios',
      operacion: 'INSERT',
      datos_nuevos: nuevoProd
    });

    res.status(201).json({ ok: true, mensaje: 'Producto registrado exitosamente.', data: nuevoProd });
  } catch (error) {
    next(error);
  }
}

async function actualizarProducto(req, res, next) {
  try {
    const { id } = req.params;
    const [prevRows] = await pool.query('SELECT * FROM productos_servicios WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    }
    const prev = prevRows[0];

    const {
      categoria_id,
      proveedor_id,
      clave_sat,
      unidad_sat,
      objeto_imp_codigo,
      codigo_interno,
      descripcion,
      precio_compra,
      precio_venta,
      tasa_iva,
      estatus
    } = req.body;

    if (clave_sat) {
      const satClave = await validarClaveProdServ(clave_sat);
      if (!satClave) return res.status(400).json({ ok: false, mensaje: `Clave Prod/Serv SAT '${clave_sat}' no válida.` });
    }

    if (unidad_sat) {
      const satUnidad = await validarUnidadMedida(unidad_sat);
      if (!satUnidad) return res.status(400).json({ ok: false, mensaje: `Unidad SAT '${unidad_sat}' no válida.` });
    }

    if (objeto_imp_codigo) {
      const satObjeto = await validarObjetoImpuesto(objeto_imp_codigo);
      if (!satObjeto) return res.status(400).json({ ok: false, mensaje: `Objeto Impuesto '${objeto_imp_codigo}' no válido.` });
    }

    if (codigo_interno !== undefined) {
      const codCheck = validarCodigoInterno(codigo_interno);
      if (!codCheck.valido) return res.status(400).json({ ok: false, mensaje: codCheck.mensaje });
    }

    if (descripcion !== undefined) {
      const descCheck = validarTextoComercial(descripcion, 'Descripción del producto', { min: 3, max: 120 });
      if (!descCheck.valido) return res.status(400).json({ ok: false, mensaje: descCheck.mensaje });
    }

    if (precio_venta !== undefined) {
      const pVenta = Number(precio_venta);
      if (isNaN(pVenta) || pVenta <= 0 || !Number.isFinite(pVenta)) {
        return res.status(400).json({ ok: false, mensaje: 'El precio de venta debe ser un número mayor a 0.' });
      }
    }

    if (precio_compra !== undefined) {
      const pCompra = Number(precio_compra);
      if (isNaN(pCompra) || pCompra <= 0 || !Number.isFinite(pCompra)) {
        return res.status(400).json({ ok: false, mensaje: 'El precio de compra debe ser un número mayor a 0.' });
      }
    }

    if (tasa_iva !== undefined) {
      const tIva = Number(tasa_iva);
      if (isNaN(tIva) || tIva < 0 || tIva > 1 || !Number.isFinite(tIva)) {
        return res.status(400).json({ ok: false, mensaje: 'La tasa de IVA debe estar en el rango de 0 a 1.' });
      }
    }

    const updated = {
      categoria_id: categoria_id || prev.categoria_id,
      proveedor_id: proveedor_id || prev.proveedor_id,
      clave_sat: clave_sat ? clave_sat.trim() : prev.clave_sat,
      unidad_sat: unidad_sat ? unidad_sat.trim() : prev.unidad_sat,
      objeto_imp_codigo: objeto_imp_codigo ? objeto_imp_codigo.trim() : prev.objeto_imp_codigo,
      codigo_interno: codigo_interno ? codigo_interno.trim().toUpperCase() : prev.codigo_interno,
      descripcion: descripcion ? descripcion.trim() : prev.descripcion,
      precio_compra: precio_compra !== undefined ? Number(precio_compra) : prev.precio_compra,
      precio_venta: precio_venta !== undefined ? Number(precio_venta) : prev.precio_venta,
      tasa_iva: tasa_iva !== undefined ? Number(tasa_iva) : prev.tasa_iva,
      estatus: estatus ? estatus.toUpperCase() : prev.estatus
    };

    const sql = `
      UPDATE productos_servicios SET
        categoria_id = ?, proveedor_id = ?, clave_sat = ?, unidad_sat = ?, objeto_imp_codigo = ?,
        codigo_interno = ?, descripcion = ?, precio_compra = ?, precio_venta = ?, tasa_iva = ?, estatus = ?
      WHERE id = ?
    `;

    await pool.query(sql, [
      updated.categoria_id,
      updated.proveedor_id,
      updated.clave_sat,
      updated.unidad_sat,
      updated.objeto_imp_codigo,
      updated.codigo_interno,
      updated.descripcion,
      updated.precio_compra,
      updated.precio_venta,
      updated.tasa_iva,
      updated.estatus,
      id
    ]);

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'productos_servicios',
      operacion: 'UPDATE',
      datos_anteriores: prev,
      datos_nuevos: updated
    });

    res.json({ ok: true, mensaje: 'Producto actualizado.', data: { id, ...updated } });
  } catch (error) {
    next(error);
  }
}

async function eliminarProductoLogico(req, res, next) {
  try {
    const { id } = req.params;
    const [prevRows] = await pool.query('SELECT * FROM productos_servicios WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    }

    await pool.query('UPDATE productos_servicios SET estatus = "BAJA" WHERE id = ?', [id]);

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'productos_servicios',
      operacion: 'SOFT_DELETE',
      datos_anteriores: prevRows[0],
      datos_nuevos: { estatus: 'BAJA' }
    });

    res.json({ ok: true, mensaje: 'Producto dado de baja lógicamente con éxito.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarProductos,
  obtenerProductoPorId,
  crearProducto,
  actualizarProducto,
  eliminarProductoLogico
};
