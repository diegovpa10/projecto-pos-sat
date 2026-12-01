const { pool } = require('../config/db');

const catalogos = {
  regimenes_fiscales: [
    ['601', 'General de Ley Personas Morales'],
    ['603', 'Personas Morales con Fines no Lucrativos'],
    ['605', 'Sueldos y Salarios e Ingresos Asimilados a Salarios'],
    ['606', 'Arrendamiento'],
    ['612', 'Personas Físicas con Actividades Empresariales y Profesionales'],
    ['616', 'Sin obligaciones fiscales'],
    ['621', 'Incorporación Fiscal'],
    ['625', 'Régimen de las Actividades Empresariales con ingresos a través de Plataformas Tecnológicas'],
    ['626', 'Régimen Simplificado de Confianza (RESICO)']
  ],
  usos_cfdi: [
    ['CN01', 'Nómina'],
    ['CP01', 'Pagos'],
    ['G01', 'Adquisición de mercancías'],
    ['G02', 'Devoluciones, descuentos o bonificaciones'],
    ['G03', 'Gastos en general'],
    ['I01', 'Construcciones'],
    ['I04', 'Equipo de computo y accesorios'],
    ['P01', 'Por definir (No válido en CFDI 4.0 salvo casos especiales)'],
    ['S01', 'Sin efectos fiscales']
  ],
  formas_pago: [
    ['01', 'Efectivo'],
    ['02', 'Cheque nominativo'],
    ['03', 'Transferencia electrónica de fondos'],
    ['04', 'Tarjeta de crédito'],
    ['28', 'Tarjeta de débito'],
    ['99', 'Por definir']
  ],
  metodos_pago: [
    ['PUE', 'Pago en una sola exhibición'],
    ['PPD', 'Pago en parcialidades o diferido']
  ],
  objetos_impuesto: [
    ['01', 'No objeto de impuesto'],
    ['02', 'Sí objeto de impuesto'],
    ['03', 'Sí objeto del impuesto y no obligado al desglose'],
    ['04', 'Sí objeto del impuesto y no causa impuesto']
  ],
  motivos_cancelacion: [
    ['01', 'Comprobante emitido con errores con relación'],
    ['02', 'Comprobante emitido con errores sin relación'],
    ['03', 'No se llevó a cabo la operación'],
    ['04', 'Operación nominativa relacionada en una factura global']
  ],
  unidades_medida: [
    ['H87', 'Pieza'],
    ['KGM', 'Kilogramo'],
    ['LTR', 'Litro'],
    ['E48', 'Unidad de servicio'],
    ['ACT', 'Actividad'],
    ['XBX', 'Caja']
  ],
  claves_productos_sat: [
    ['01010101', 'No existe en el catálogo'],
    ['50192100', 'Dulces y golosinas'],
    ['50202300', 'Bebidas no alcohólicas'],
    ['43211500', 'Computadores'],
    ['80141600', 'Actividades de ventas y comercialización']
  ]
};

async function verificarYSanitizarCatalogos() {
  try {
    const [test] = await pool.query("SELECT descripcion FROM regimenes_fiscales WHERE codigo = '612' LIMIT 1");
    if (test.length > 0 && test[0].descripcion.includes('??')) {
      console.log('[UTF-8] Corrigiendo caracteres con acentos en los catálogos del SAT...');
      for (const [codigo, desc] of catalogos.regimenes_fiscales) {
        await pool.query('UPDATE regimenes_fiscales SET descripcion = ? WHERE codigo = ?', [desc, codigo]);
      }
      for (const [codigo, desc] of catalogos.usos_cfdi) {
        await pool.query('UPDATE usos_cfdi SET descripcion = ? WHERE codigo = ?', [desc, codigo]);
      }
      for (const [codigo, desc] of catalogos.formas_pago) {
        await pool.query('UPDATE formas_pago SET descripcion = ? WHERE codigo = ?', [desc, codigo]);
      }
      for (const [codigo, desc] of catalogos.metodos_pago) {
        await pool.query('UPDATE metodos_pago SET descripcion = ? WHERE codigo = ?', [desc, codigo]);
      }
      for (const [codigo, desc] of catalogos.objetos_impuesto) {
        await pool.query('UPDATE objetos_impuesto SET descripcion = ? WHERE codigo = ?', [desc, codigo]);
      }
      for (const [codigo, desc] of catalogos.motivos_cancelacion) {
        await pool.query('UPDATE motivos_cancelacion SET descripcion = ? WHERE codigo = ?', [desc, codigo]);
      }
      for (const [codigo, nombre] of catalogos.unidades_medida) {
        await pool.query('UPDATE unidades_medida SET nombre = ? WHERE codigo_sat = ?', [nombre, codigo]);
      }
      for (const [codigo, desc] of catalogos.claves_productos_sat) {
        await pool.query('UPDATE claves_productos_sat SET descripcion = ? WHERE codigo_sat = ?', [desc, codigo]);
      }
      console.log('[UTF-8] Catálogos SAT reparados y normalizados a UTF-8 exitosamente.');
    }
  } catch (err) {
    // Si la BD aún no tiene tablas, no frenar el arranque
  }
}

module.exports = {
  verificarYSanitizarCatalogos
};
