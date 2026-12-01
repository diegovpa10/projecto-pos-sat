const { pool } = require('../config/db');
const { validarRFC } = require('../utils/rfcValidator');
const { registrarBitacora } = require('../utils/auditLogger');
const { validarTextoComercial, validarEmailOpcional, validarTelefonoOpcional } = require('../utils/inputValidator');

async function listarProveedores(req, res, next) {
  try {
    const { busqueda, estatus = 'ACTIVO' } = req.query;
    let sql = 'SELECT * FROM proveedores WHERE 1=1';
    const params = [];

    if (estatus && estatus !== 'TODOS') {
      sql += ' AND estatus = ?';
      params.push(estatus);
    }

    if (busqueda) {
      sql += ' AND (nombre_comercial LIKE ? OR rfc LIKE ? OR contacto LIKE ?)';
      const term = `%${busqueda}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY nombre_comercial ASC';
    const [rows] = await pool.query(sql, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    next(error);
  }
}

async function obtenerProveedorPorId(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM proveedores WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado.' });
    }
    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    next(error);
  }
}

async function crearProveedor(req, res, next) {
  try {
    const { rfc, nombre_comercial, contacto, telefono, email } = req.body;

    const nombreCheck = validarTextoComercial(nombre_comercial, 'Nombre comercial', { min: 3, max: 120 });
    if (!nombreCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: nombreCheck.mensaje });
    }

    const contactoCheck = validarTextoComercial(contacto, 'Persona de contacto', { min: 2, max: 80, requerido: false });
    if (!contactoCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: contactoCheck.mensaje });
    }

    const telCheck = validarTelefonoOpcional(telefono);
    if (!telCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: telCheck.mensaje });
    }

    const emailCheck = validarEmailOpcional(email);
    if (!emailCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: emailCheck.mensaje });
    }

    let cleanRfc = null;
    if (rfc) {
      const rfcCheck = validarRFC(rfc);
      if (!rfcCheck.valido) {
        return res.status(400).json({ ok: false, mensaje: `RFC de proveedor inválido: ${rfcCheck.mensaje}` });
      }
      cleanRfc = rfcCheck.rfc;
    }

    const sql = `
      INSERT INTO proveedores (rfc, nombre_comercial, contacto, telefono, email, estatus)
      VALUES (?, ?, ?, ?, ?, 'ACTIVO')
    `;

    const [result] = await pool.query(sql, [
      cleanRfc,
      nombre_comercial.trim(),
      contacto ? contacto.trim() : null,
      telefono ? telefono.trim() : null,
      email ? email.trim().toLowerCase() : null
    ]);

    const nuevoProv = {
      id: result.insertId,
      rfc: cleanRfc,
      nombre_comercial: nombre_comercial.trim(),
      contacto,
      telefono,
      email,
      estatus: 'ACTIVO'
    };

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'proveedores',
      operacion: 'INSERT',
      datos_nuevos: nuevoProv
    });

    res.status(201).json({ ok: true, mensaje: 'Proveedor creado exitosamente.', data: nuevoProv });
  } catch (error) {
    next(error);
  }
}

async function actualizarProveedor(req, res, next) {
  try {
    const { id } = req.params;
    const { rfc, nombre_comercial, contacto, telefono, email, estatus } = req.body;

    const [prevRows] = await pool.query('SELECT * FROM proveedores WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado.' });
    }
    const provAnterior = prevRows[0];

    if (nombre_comercial !== undefined) {
      const nombreCheck = validarTextoComercial(nombre_comercial, 'Nombre comercial', { min: 3, max: 120 });
      if (!nombreCheck.valido) return res.status(400).json({ ok: false, mensaje: nombreCheck.mensaje });
    }
    if (contacto !== undefined) {
      const contactoCheck = validarTextoComercial(contacto, 'Persona de contacto', { min: 2, max: 80, requerido: false });
      if (!contactoCheck.valido) return res.status(400).json({ ok: false, mensaje: contactoCheck.mensaje });
    }
    if (telefono !== undefined) {
      const telCheck = validarTelefonoOpcional(telefono);
      if (!telCheck.valido) return res.status(400).json({ ok: false, mensaje: telCheck.mensaje });
    }
    if (email !== undefined) {
      const emailCheck = validarEmailOpcional(email);
      if (!emailCheck.valido) return res.status(400).json({ ok: false, mensaje: emailCheck.mensaje });
    }

    let cleanRfc = provAnterior.rfc;
    if (rfc) {
      const rfcCheck = validarRFC(rfc);
      if (!rfcCheck.valido) {
        return res.status(400).json({ ok: false, mensaje: rfcCheck.mensaje });
      }
      cleanRfc = rfcCheck.rfc;
    }

    const updated = {
      rfc: cleanRfc,
      nombre_comercial: nombre_comercial ? nombre_comercial.trim() : provAnterior.nombre_comercial,
      contacto: contacto !== undefined ? contacto : provAnterior.contacto,
      telefono: telefono !== undefined ? telefono : provAnterior.telefono,
      email: email !== undefined ? email : provAnterior.email,
      estatus: estatus ? estatus.toUpperCase() : provAnterior.estatus
    };

    await pool.query(
      `UPDATE proveedores SET rfc = ?, nombre_comercial = ?, contacto = ?, telefono = ?, email = ?, estatus = ? WHERE id = ?`,
      [updated.rfc, updated.nombre_comercial, updated.contacto, updated.telefono, updated.email, updated.estatus, id]
    );

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'proveedores',
      operacion: 'UPDATE',
      datos_anteriores: provAnterior,
      datos_nuevos: updated
    });

    res.json({ ok: true, mensaje: 'Proveedor actualizado.', data: { id, ...updated } });
  } catch (error) {
    next(error);
  }
}

async function eliminarProveedorLogico(req, res, next) {
  try {
    const { id } = req.params;
    const [prevRows] = await pool.query('SELECT * FROM proveedores WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado.' });
    }

    await pool.query('UPDATE proveedores SET estatus = "BAJA" WHERE id = ?', [id]);

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'proveedores',
      operacion: 'SOFT_DELETE',
      datos_anteriores: prevRows[0],
      datos_nuevos: { estatus: 'BAJA' }
    });

    res.json({ ok: true, mensaje: 'Proveedor dado de baja lógicamente.' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarProveedores,
  obtenerProveedorPorId,
  crearProveedor,
  actualizarProveedor,
  eliminarProveedorLogico
};
