const { pool } = require('../config/db');
const { validarRFC } = require('../utils/rfcValidator');
const { validarRegimenFiscal, validarUsoCFDI, validarCompatibilidadRegimenUso } = require('../utils/satValidator');
const { registrarBitacora } = require('../utils/auditLogger');
const { validarTextoComercial, validarEmailOpcional } = require('../utils/inputValidator');

async function listarClientes(req, res, next) {
  try {
    const { busqueda, estatus = 'ACTIVO' } = req.query;
    let query = `
      SELECT 
        c.id, c.rfc, c.razon_social, c.codigo_postal, 
        c.regimen_fiscal_codigo, rf.descripcion AS regimen_descripcion,
        c.uso_cfdi_codigo, uc.descripcion AS uso_descripcion,
        c.num_registro_tributario, c.email, c.estatus
      FROM clientes c
      LEFT JOIN regimenes_fiscales rf ON c.regimen_fiscal_codigo = rf.codigo
      LEFT JOIN usos_cfdi uc ON c.uso_cfdi_codigo = uc.codigo
      WHERE 1=1
    `;
    const params = [];

    if (estatus && estatus !== 'TODOS') {
      query += ' AND c.estatus = ?';
      params.push(estatus);
    }

    if (busqueda) {
      query += ' AND (c.rfc LIKE ? OR c.razon_social LIKE ? OR c.email LIKE ?)';
      const term = `%${busqueda}%`;
      params.push(term, term, term);
    }

    query += ' ORDER BY c.razon_social ASC';

    const [rows] = await pool.query(query, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    next(error);
  }
}

async function obtenerClientePorId(req, res, next) {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT c.*, rf.descripcion AS regimen_descripcion, uc.descripcion AS uso_descripcion
       FROM clientes c
       LEFT JOIN regimenes_fiscales rf ON c.regimen_fiscal_codigo = rf.codigo
       LEFT JOIN usos_cfdi uc ON c.uso_cfdi_codigo = uc.codigo
       WHERE c.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado.' });
    }

    res.json({ ok: true, data: rows[0] });
  } catch (error) {
    next(error);
  }
}

async function crearCliente(req, res, next) {
  try {
    const {
      rfc,
      razon_social,
      codigo_postal,
      regimen_fiscal_codigo,
      uso_cfdi_codigo,
      num_registro_tributario,
      email
    } = req.body;

    // 1. Validaciones básicas
    if (!rfc || !razon_social || !codigo_postal || !regimen_fiscal_codigo || !uso_cfdi_codigo) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Campos requeridos: rfc, razon_social, codigo_postal, regimen_fiscal_codigo, uso_cfdi_codigo.'
      });
    }

    // 2. Validación de Razón Social y Email
    const razonCheck = validarTextoComercial(razon_social, 'Razón Social', { min: 3, max: 150 });
    if (!razonCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: razonCheck.mensaje });
    }

    const emailCheck = validarEmailOpcional(email);
    if (!emailCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: emailCheck.mensaje });
    }

    // 3. Validación SAT de RFC
    const rfcCheck = validarRFC(rfc);
    if (!rfcCheck.valido) {
      return res.status(400).json({ ok: false, mensaje: rfcCheck.mensaje });
    }

    // 3. Validación de Código Postal (5 dígitos)
    if (!/^\d{5}$/.test(String(codigo_postal).trim())) {
      return res.status(400).json({ ok: false, mensaje: 'El código postal debe contener exactamente 5 dígitos numéricos.' });
    }

    // 4. Validación de catálogos SAT
    const regimen = await validarRegimenFiscal(regimen_fiscal_codigo);
    if (!regimen) {
      return res.status(400).json({ ok: false, mensaje: `El régimen fiscal '${regimen_fiscal_codigo}' no es válido en el catálogo del SAT.` });
    }

    const uso = await validarUsoCFDI(uso_cfdi_codigo);
    if (!uso) {
      return res.status(400).json({ ok: false, mensaje: `El uso de CFDI '${uso_cfdi_codigo}' no es válido en el catálogo del SAT.` });
    }

    // 5. Inserción
    const sql = `
      INSERT INTO clientes 
        (rfc, razon_social, codigo_postal, regimen_fiscal_codigo, uso_cfdi_codigo, num_registro_tributario, email, estatus)
      VALUES 
        (?, ?, ?, ?, ?, ?, ?, 'ACTIVO')
    `;

    const cleanRfc = rfcCheck.rfc;
    const cleanRazon = razon_social.trim().toUpperCase();

    const [result] = await pool.query(sql, [
      cleanRfc,
      cleanRazon,
      codigo_postal.trim(),
      regimen_fiscal_codigo.trim(),
      uso_cfdi_codigo.trim(),
      num_registro_tributario ? num_registro_tributario.trim() : null,
      email ? email.trim().toLowerCase() : null
    ]);

    const clienteCreado = {
      id: result.insertId,
      rfc: cleanRfc,
      razon_social: cleanRazon,
      codigo_postal: codigo_postal.trim(),
      regimen_fiscal_codigo,
      uso_cfdi_codigo,
      email
    };

    // Auditoría
    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'clientes',
      operacion: 'INSERT',
      datos_nuevos: clienteCreado
    });

    res.status(201).json({
      ok: true,
      mensaje: 'Cliente registrado con éxito.',
      data: clienteCreado
    });
  } catch (error) {
    next(error);
  }
}

async function actualizarCliente(req, res, next) {
  try {
    const { id } = req.params;
    const {
      rfc,
      razon_social,
      codigo_postal,
      regimen_fiscal_codigo,
      uso_cfdi_codigo,
      num_registro_tributario,
      email,
      estatus
    } = req.body;

    const [prevRows] = await pool.query('SELECT * FROM clientes WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado.' });
    }
    const clienteAnterior = prevRows[0];

    if (razon_social !== undefined) {
      const razonCheck = validarTextoComercial(razon_social, 'Razón Social', { min: 3, max: 150 });
      if (!razonCheck.valido) return res.status(400).json({ ok: false, mensaje: razonCheck.mensaje });
    }

    if (email !== undefined) {
      const emailCheck = validarEmailOpcional(email);
      if (!emailCheck.valido) return res.status(400).json({ ok: false, mensaje: emailCheck.mensaje });
    }

    // Validar RFC si se modifica
    let cleanRfc = clienteAnterior.rfc;
    if (rfc) {
      const rfcCheck = validarRFC(rfc);
      if (!rfcCheck.valido) {
        return res.status(400).json({ ok: false, mensaje: rfcCheck.mensaje });
      }
      cleanRfc = rfcCheck.rfc;
    }

    if (codigo_postal && !/^\d{5}$/.test(String(codigo_postal).trim())) {
      return res.status(400).json({ ok: false, mensaje: 'El código postal debe contener 5 dígitos numéricos.' });
    }

    if (regimen_fiscal_codigo) {
      const regimen = await validarRegimenFiscal(regimen_fiscal_codigo);
      if (!regimen) {
        return res.status(400).json({ ok: false, mensaje: `Régimen fiscal '${regimen_fiscal_codigo}' no existe en el SAT.` });
      }
    }

    if (uso_cfdi_codigo) {
      const uso = await validarUsoCFDI(uso_cfdi_codigo);
      if (!uso) {
        return res.status(400).json({ ok: false, mensaje: `Uso CFDI '${uso_cfdi_codigo}' no existe en el SAT.` });
      }
    }

    const updatedData = {
      rfc: cleanRfc,
      razon_social: razon_social ? razon_social.trim().toUpperCase() : clienteAnterior.razon_social,
      codigo_postal: codigo_postal ? codigo_postal.trim() : clienteAnterior.codigo_postal,
      regimen_fiscal_codigo: regimen_fiscal_codigo ? regimen_fiscal_codigo.trim() : clienteAnterior.regimen_fiscal_codigo,
      uso_cfdi_codigo: uso_cfdi_codigo ? uso_cfdi_codigo.trim() : clienteAnterior.uso_cfdi_codigo,
      num_registro_tributario: num_registro_tributario !== undefined ? num_registro_tributario : clienteAnterior.num_registro_tributario,
      email: email !== undefined ? (email ? email.trim().toLowerCase() : null) : clienteAnterior.email,
      estatus: estatus ? estatus.toUpperCase() : clienteAnterior.estatus
    };

    const sql = `
      UPDATE clientes SET
        rfc = ?, razon_social = ?, codigo_postal = ?, regimen_fiscal_codigo = ?,
        uso_cfdi_codigo = ?, num_registro_tributario = ?, email = ?, estatus = ?
      WHERE id = ?
    `;

    await pool.query(sql, [
      updatedData.rfc,
      updatedData.razon_social,
      updatedData.codigo_postal,
      updatedData.regimen_fiscal_codigo,
      updatedData.uso_cfdi_codigo,
      updatedData.num_registro_tributario,
      updatedData.email,
      updatedData.estatus,
      id
    ]);

    // Auditoría
    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'clientes',
      operacion: 'UPDATE',
      datos_anteriores: clienteAnterior,
      datos_nuevos: updatedData
    });

    res.json({
      ok: true,
      mensaje: 'Cliente actualizado exitosamente.',
      data: { id, ...updatedData }
    });
  } catch (error) {
    next(error);
  }
}

async function eliminarClienteLogico(req, res, next) {
  try {
    const { id } = req.params;
    const [prevRows] = await pool.query('SELECT * FROM clientes WHERE id = ?', [id]);
    if (prevRows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado.' });
    }

    const clienteAnterior = prevRows[0];
    await pool.query('UPDATE clientes SET estatus = "BAJA" WHERE id = ?', [id]);

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'clientes',
      operacion: 'SOFT_DELETE',
      datos_anteriores: clienteAnterior,
      datos_nuevos: { estatus: 'BAJA' }
    });

    res.json({
      ok: true,
      mensaje: 'Cliente dado de baja lógicamente con éxito.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarClientes,
  obtenerClientePorId,
  crearCliente,
  actualizarCliente,
  eliminarClienteLogico
};
