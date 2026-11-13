function errorHandler(err, req, res, next) {
  console.error('[SERVER ERROR]', err);

  const status = err.status || err.statusCode || 500;
  const mensaje = err.message || 'Error interno del servidor';

  res.status(status).json({
    ok: false,
    mensaje,
    detalle: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
}

module.exports = {
  errorHandler
};
