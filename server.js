require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const { testConnection, pool } = require('./config/db');
const { errorHandler } = require('./middlewares/error.middleware');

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

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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

// Manejador 404
app.use((req, res) => {
  res.status(404).json({
    ok: false,
    mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  });
});

// Manejador centralizado de errores
app.use(errorHandler);

// Inicializar Administrador por defecto si no existe ninguno
async function inicializarAdminDefault() {
  try {
    const [rows] = await pool.query('SELECT id FROM usuarios_empleados LIMIT 1');
    if (rows.length === 0) {
      const hash = await bcrypt.hash('admin123', 10);
      await pool.query(
        'INSERT INTO usuarios_empleados (nombre, usuario, password_hash, rol, estatus) VALUES (?, ?, ?, ?, ?)',
        ['Administrador General', 'admin', hash, 'ADMIN', 'ACTIVO']
      );
      console.log('[INIT] Usuario administrador inicial creado: admin / admin123');
    }
  } catch (error) {
    // Si la tabla aún no ha sido migrada, no frenar el servidor
    console.log('[AVISO] Verificación de usuario admin omitida (BD aún no migrada o desconectada).');
  }
}

// Iniciar servidor
app.listen(PORT, async () => {
  console.log('====================================================');
  console.log(`🚀 Servidor POS SAT ejecutándose en el puerto: ${PORT}`);
  console.log(`📡 URL Base de la API: http://localhost:${PORT}/api`);
  console.log('====================================================');

  const bdConectada = await testConnection();
  if (bdConectada) {
    await inicializarAdminDefault();
  } else {
    console.warn('⚠️  Nota: Asegúrate de que MySQL esté activo e importa "database/schema.sql"');
  }
});

module.exports = app;
