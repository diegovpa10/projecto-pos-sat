const rateLimit = require('express-rate-limit');

// 1. Rate Limiter Global para todas las rutas API
const globalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 300, // máximo 300 peticiones por minuto por IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    mensaje: 'Demasiadas solicitudes enviadas al servidor. Por favor modere la frecuencia de peticiones.'
  }
});

// 2. Rate Limiter por IP para el endpoint de Login
const loginLimiterIp = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutos
  max: 15, // máx 15 intentos por IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    mensaje: 'Demasiados intentos de acceso desde esta IP. Bloqueo temporal por seguridad (OWASP A07). Intente nuevamente en 5 minutos.'
  }
});

// 3. Bloqueo temporal por cuenta (usuario) para mitigar ataques de fuerza bruta distribuidos
const intentosPorCuenta = new Map();

function registrarFalloCuenta(usuario) {
  if (!usuario || typeof usuario !== 'string') return;
  const key = usuario.trim().toLowerCase();
  const ahora = Date.now();
  const reg = intentosPorCuenta.get(key) || { fallos: 0, primerFallo: ahora, bloqueadoHasta: 0 };

  if (ahora < reg.bloqueadoHasta) return;

  if (ahora - reg.primerFallo > 5 * 60 * 1000) {
    reg.fallos = 1;
    reg.primerFallo = ahora;
    reg.bloqueadoHasta = 0;
  } else {
    reg.fallos += 1;
    if (reg.fallos >= 5) {
      // 5 fallos consecutivos bloquean la cuenta por 3 minutos
      reg.bloqueadoHasta = ahora + 3 * 60 * 1000;
    }
  }
  intentosPorCuenta.set(key, reg);
}

function limpiarFalloCuenta(usuario) {
  if (!usuario || typeof usuario !== 'string') return;
  intentosPorCuenta.delete(usuario.trim().toLowerCase());
}

function verificarBloqueoCuenta(req, res, next) {
  const usuario = req.body?.usuario;
  if (!usuario || typeof usuario !== 'string') return next();

  const key = usuario.trim().toLowerCase();
  const reg = intentosPorCuenta.get(key);
  const ahora = Date.now();

  if (reg && ahora < reg.bloqueadoHasta) {
    const segundosRestantes = Math.ceil((reg.bloqueadoHasta - ahora) / 1000);
    return res.status(429).json({
      ok: false,
      mensaje: `La cuenta '${usuario}' se encuentra temporalmente bloqueada por exceso de intentos fallidos. Intente nuevamente en ${segundosRestantes} segundos.`
    });
  }

  next();
}

module.exports = {
  globalLimiter,
  loginLimiterIp,
  verificarBloqueoCuenta,
  registrarFalloCuenta,
  limpiarFalloCuenta
};
