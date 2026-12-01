require('dotenv').config();
require('express-async-errors'); // Asegura que errores en rutas async lleguen al errorHandler
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { testConnection, pool } = require('./config/db');
const { errorHandler } = require('./middlewares/error.middleware');
const { verificarYSanitizarCatalogos } = require('./utils/sanitizarCatalogos');
const { globalLimiter } = require('./middlewares/rateLimit.middleware');

// Rutas
const authRoutes = require('./routes/auth.routes');
const clientesRoutes = require('./routes/clientes.routes');
const proveedoresRoutes = require('./routes/proveedores.routes');
const categoriasRoutes = require('./routes/categorias.routes');
const productosRoutes = require('./routes/productos.routes');
const ventasRoutes = require('./routes/ventas.routes');
const facturasRoutes = require('./routes/facturas.routes');
const catalogosRoutes = require('./routes/catalogos.routes');
const bitacoraRoutes = require('./routes/bitacora.routes');
const configuracionRoutes = require('./routes/configuracion.routes');

let serverInstance = null;

// Manejo seguro de excepciones no controladas:
// En producción, uncaughtException deja el proceso en estado inconsistente.
// Se registra el error, se cierra ordenadamente y se termina el proceso para que un supervisor (PM2) lo reinicie.
process.on('uncaughtException', (err) => {
  console.error('[CRITICAL UNCAUGHT EXCEPTION]:', err);
  if (serverInstance && serverInstance.close) {
    serverInstance.close(() => process.exit(1));
  } else {
    process.exit(1);
  }
  setTimeout(() => process.exit(1), 3000).unref();
});

process.on('unhandledRejection', (reason) => {
  console.error('[CRITICAL UNHANDLED REJECTION]:', reason);
});

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Cabeceras de seguridad profesionales con Helmet (OWASP A05)
app.use(helmet({
  contentSecurityPolicy: false, // Permite recursos locales de Vite/React sin bloqueo
  crossOriginEmbedderPolicy: false
}));

// 2. Política CORS estricta con Lista Blanca (OWASP A05)
const origenesPermitidos = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

app.use(cors({
  origin: (origin, callback) => {
    // Permitir peticiones sin origen (mismo origen, Postman, scripts internos locales)
    if (!origin || origenesPermitidos.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Acceso denegado por política CORS: El origen '${origin}' no está autorizado.`));
  },
  credentials: true
}));

// 3. Middlewares globales con límite de carga para prevenir denegación de servicio (DoS)
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Directorio estático para almacenamiento de comprobantes
const STORAGE_PATH = process.env.STORAGE_PATH || './storage';
app.use('/storage', express.static(path.resolve(STORAGE_PATH)));

// Ruta de estado del servicio
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    servicio: 'API REST - Sistema POS SAT CFDI 4.0',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// 4. Rate Limiter Global para todas las rutas API
app.use('/api/', globalLimiter);

// Registro de Rutas
app.use('/api/auth', authRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/proveedores', proveedoresRoutes);
app.use('/api/categorias', categoriasRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/ventas', ventasRoutes);
app.use('/api/facturas', facturasRoutes);
app.use('/api/catalogos', catalogosRoutes);
app.use('/api/bitacora', bitacoraRoutes);
app.use('/api/configuracion-emisor', configuracionRoutes);

// Servir Frontend compilado (React SPA) si existe
const frontendDist = path.join(__dirname, 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/storage')) {
      return next();
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Manejador 404 para rutas de API no encontradas
app.use((req, res) => {
  res.status(404).json({
    ok: false,
    mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  });
});

// Manejador centralizado de errores
app.use(errorHandler);

// Inicializar Administrador por defecto si la base de datos está completamente vacía
async function inicializarAdminDefault() {
  try {
    const [rows] = await pool.query('SELECT id FROM usuarios_empleados LIMIT 1');
    if (rows.length === 0) {
      const defaultPass = process.env.INITIAL_ADMIN_PASSWORD || 'admin123';
      const hash = await bcrypt.hash(defaultPass, 10);
      await pool.query(
        'INSERT INTO usuarios_empleados (nombre, usuario, password_hash, rol, estatus) VALUES (?, ?, ?, ?, ?)',
        ['Administrador General', 'admin', hash, 'ADMIN', 'ACTIVO']
      );
      console.log('⚠️ [SEGURIDAD - CUENTA INICIAL] Creado usuario administrador base: admin');
      if (defaultPass === 'admin123') {
        console.warn('⚠️ [ADVERTENCIA AUDITORÍA] Se utilizó la contraseña predeterminada para entorno de pruebas. Cambie la contraseña en producción vía INITIAL_ADMIN_PASSWORD en .env.');
      }
    }
  } catch (error) {
    console.log('[AVISO] Verificación de usuario admin omitida (BD aún no migrada o desconectada).');
  }
}

// Iniciar servidor con timeouts defensivos contra Slowloris
const server = app.listen(PORT, async () => {
  console.log('====================================================');
  console.log(`🚀 Servidor POS SAT ejecutándose en el puerto: ${PORT}`);
  console.log(`📡 URL Base de la API: http://localhost:${PORT}/api`);
  console.log('====================================================');

  const bdConectada = await testConnection();
  if (bdConectada) {
    await inicializarAdminDefault();
    await verificarYSanitizarCatalogos();
  } else {
    console.warn('⚠️  Nota: Asegúrate de que MySQL esté activo e importa "database/schema.sql"');
  }
});

// Tiempos de espera defensivos
server.headersTimeout = 65000;
server.requestTimeout = 60000;
serverInstance = server;

module.exports = app;
