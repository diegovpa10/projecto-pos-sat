const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { registrarBitacora } = require('../utils/auditLogger');
const { registrarFalloCuenta, limpiarFalloCuenta } = require('../middlewares/rateLimit.middleware');

async function login(req, res, next) {
  try {
    const { usuario, password } = req.body;

    if (!usuario || !password) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Debe ingresar usuario y contraseña.'
      });
    }

    const [rows] = await pool.query(
      'SELECT id, nombre, usuario, password_hash, rol, estatus FROM usuarios_empleados WHERE usuario = ?',
      [usuario]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Credenciales inválidas: usuario o contraseña incorrectos.'
      });
    }

    const empleado = rows[0];

    if (empleado.estatus !== 'ACTIVO') {
      return res.status(403).json({
        ok: false,
        mensaje: 'El usuario se encuentra inactivo. Comuníquese con el administrador.'
      });
    }

    const match = await bcrypt.compare(password, empleado.password_hash);
    if (!match) {
      registrarFalloCuenta(usuario);
      return res.status(401).json({
        ok: false,
        mensaje: 'Credenciales inválidas: usuario o contraseña incorrectos.'
      });
    }

    limpiarFalloCuenta(usuario);

    const payload = {
      id: empleado.id,
      nombre: empleado.nombre,
      usuario: empleado.usuario,
      rol: empleado.rol
    };

    const token = jwt.sign(
      payload,
      process.env.JWT_SECRET || 'secreto_seguro_jwt_pos_sat_2026',
      { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    // Registro en auditoría
    await registrarBitacora({
      usuario_id: empleado.id,
      tabla_modificada: 'usuarios_empleados',
      operacion: 'LOGIN',
      datos_nuevos: { ip: req.ip, fecha: new Date().toISOString() }
    });

    res.json({
      ok: true,
      mensaje: 'Autenticación exitosa.',
      token,
      usuario: payload
    });
  } catch (error) {
    next(error);
  }
}

async function obtenerPerfil(req, res) {
  res.json({
    ok: true,
    usuario: req.usuario
  });
}

async function crearUsuario(req, res, next) {
  try {
    const { nombre, usuario, password, rol = 'CAJERO' } = req.body;

    if (!nombre || !usuario || !password) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Campos obligatorios: nombre, usuario y password.'
      });
    }

    const [exist] = await pool.query('SELECT id FROM usuarios_empleados WHERE usuario = ?', [usuario]);
    if (exist.length > 0) {
      return res.status(409).json({
        ok: false,
        mensaje: `El nombre de usuario '${usuario}' ya se encuentra registrado.`
      });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      'INSERT INTO usuarios_empleados (nombre, usuario, password_hash, rol, estatus) VALUES (?, ?, ?, ?, "ACTIVO")',
      [nombre, usuario, password_hash, rol.toUpperCase()]
    );

    const nuevoId = result.insertId;

    await registrarBitacora({
      usuario_id: req.usuario ? req.usuario.id : null,
      tabla_modificada: 'usuarios_empleados',
      operacion: 'INSERT',
      datos_nuevos: { id: nuevoId, nombre, usuario, rol: rol.toUpperCase() }
    });

    res.status(201).json({
      ok: true,
      mensaje: 'Usuario registrado exitosamente.',
      usuario: { id: nuevoId, nombre, usuario, rol: rol.toUpperCase() }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  login,
  obtenerPerfil,
  crearUsuario
};
