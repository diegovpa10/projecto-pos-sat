function errorHandler(err, req, res, next) {
  console.error('[SERVER ERROR INTERCEPTADO]', err.code || '', err.message || err);

  // 1. Manejo de JSON malformado (evita error 500 por payload corrupto)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      ok: false,
      mensaje: 'La petición contiene una estructura JSON inválida o malformada.'
    });
  }

  // 2. Errores de MySQL comunes interceptados con mensajes limpios
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      ok: false,
      mensaje: 'Conflicto de unicidad: Ya existe un registro con ese valor (código interno, RFC o usuario duplicado).'
    });
  }

  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      ok: false,
      mensaje: 'Integridad referencial: No es posible eliminar o modificar este registro porque está vinculado a operaciones activas (ventas, facturas o compras).'
    });
  }

  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      ok: false,
      mensaje: 'Integridad referencial: Uno de los registros relacionados especificados no existe en el catálogo.'
    });
  }

  if (err.code === 'ER_DATA_TOO_LONG') {
    return res.status(400).json({
      ok: false,
      mensaje: 'Uno de los campos de texto enviados supera la longitud máxima permitida en la base de datos.'
    });
  }

  if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    return res.status(503).json({
      ok: false,
      mensaje: 'Error de comunicación con el motor MySQL. Verifique que el servicio de base de datos en XAMPP esté activo.'
    });
  }

  const status = err.status || err.statusCode || 500;
  const mensaje = err.message || 'Error interno procesando la solicitud.';

  res.status(status).json({
    ok: false,
    mensaje
  });
}

module.exports = {
  errorHandler
};
