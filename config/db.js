const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'pos_sat_db',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 50,
  connectTimeout: 10000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  decimalNumbers: true,
  dateStrings: true
});

// Prueba rápida de conexión
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log(`[BD] Conectado exitosamente a MySQL: ${process.env.DB_NAME || 'pos_sat_db'}`);
    connection.release();
    return true;
  } catch (error) {
    console.error(`[BD ERROR] No se pudo conectar a MySQL: ${error.message}`);
    return false;
  }
}

module.exports = {
  pool,
  testConnection
};
