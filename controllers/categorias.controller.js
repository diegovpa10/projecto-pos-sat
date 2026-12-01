const { pool } = require('../config/db');
const { registrarBitacora } = require('../utils/auditLogger');
const { validarTextoComercial } = require('../utils/inputValidator');

async function listarCategorias(req, res, next) {
  try {
    const { estatus = 'ACTIVO' } = req.query;
    let sql = 'SELECT * FROM categorias WHERE 1=1';
    const params = [];

    if (estatus && estatus !== 'TODOS') {
      sql += ' AND estatus = ?';
      params.push(estatus);
    }

    sql += ' ORDER BY nombre ASC';
    const [rows] = await pool.query(sql, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    next(error);
  }
}

async function crearCategoria(req, res, next) {
  try {
    const { nombre, descripcion } = req.body;
    const nombreCheck = validarTextoComercial(nombre, 'Nombre de categoría', { min: 2, max: 60 });
    if (!nombreCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: nombreCheck.mensaje });
    }

    const descCheck = validarTextoComercial(descripcion, 'Descripción', { min: 3, max: 150, requerido: false });
    if (!descCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: descCheck.mensaje });
    }

    const [result] = await pool.query(
      'INSERT INTO categorias (nombre, descripcion, estatus) VALUES (?, ?, "ACTIVO")',
      [nombre.trim(), descripcion ? descripcion.trim() : null]
    );

    const nueva = { id: result.insertId, nombre: nombre.trim(), descripcion, estatus: 'ACTIVO' };

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'categorias',
      operacion: 'INSERT',
      datos_nuevos: nueva
    });

    res.status(201).json({ ok: true, mensaje: 'Categoría creada con éxito.', data: nueva });
  } catch (error) {
    next(error);
  }
}

async function actualizarCategoria(req, res, next) {
  try {
    const { id } = req.params;
    const { nombre, descripcion, estatus } = req.body;

    const [prevRows] = await pool.query('SELECT * FROM categorias WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Categoría no encontrada.' });
    }

    if (nombre !== undefined) {
      const nombreCheck = validarTextoComercial(nombre, 'Nombre de categoría', { min: 2, max: 60 });
      if (!nombreCheck.valido) return res.status(400).json({ ok: false, mensaje: nombreCheck.mensaje });
    }
    if (descripcion !== undefined) {
      const descCheck = validarTextoComercial(descripcion, 'Descripción', { min: 3, max: 150, requerido: false });
      if (!descCheck.valido) return res.status(400).json({ ok: false, mensaje: descCheck.mensaje });
    }

    const prev = prevRows[0];
    const updated = {
      nombre: nombre ? nombre.trim() : prev.nombre,
      descripcion: descripcion !== undefined ? descripcion : prev.descripcion,
      estatus: estatus ? estatus.toUpperCase() : prev.estatus
    };

    await pool.query(
      'UPDATE categorias SET nombre = ?, descripcion = ?, estatus = ? WHERE id = ?',
      [updated.nombre, updated.descripcion, updated.estatus, id]
    );

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'categorias',
      operacion: 'UPDATE',
      datos_anteriores: prev,
      datos_nuevos: updated
    });

    res.json({ ok: true, mensaje: 'Categoría actualizada.', data: { id, ...updated } });
  } catch (error) {
    next(error);
  }
}

async function eliminarCategoriaLogico(req, res, next) {
  try {
    const { id } = req.params;
    const [prevRows] = await pool.query('SELECT * FROM categorias WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Categoría no encontrada.' });
    }

    await pool.query('UPDATE categorias SET estatus = "BAJA" WHERE id = ?', [id]);

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'categorias',
      operacion: 'SOFT_DELETE',
      datos_anteriores: prevRows[0],
      datos_nuevos: { estatus: 'BAJA' }
    });

    res.json({ ok: true, mensaje: 'Categoría dada de baja lógicamente.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarCategorias,
  crearCategoria,
  actualizarCategoria,
  eliminarCategoriaLogico
};
