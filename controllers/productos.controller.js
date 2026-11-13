const { pool } = require('../config/db');
const { 
  validarClaveProdServ, 
  validarUnidadMedida, 
  validarObjetoImpuesto 
} = require('../utils/satValidator');
const { registrarBitacora } = require('../utils/auditLogger');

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
    if (!categoria_id || !proveedor_id || !clave_sat || !unidad_sat || !codigo_interno || !descripcion || precio_venta === undefined) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Campos requeridos: categoria_id, proveedor_id, clave_sat, unidad_sat, codigo_interno, descripcion, precio_venta.'
      });
    }

    // Verificar unicidad de codigo_interno
    const [exist] = await pool.query('SELECT id FROM productos_servicios WHERE codigo_interno = ?', [codigo_interno.trim()]);
    if (exist.length > 0) {
      return res.status(409).json({ ok: false, mensaje: `El código interno '${codigo_interno}' ya existe.` });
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
