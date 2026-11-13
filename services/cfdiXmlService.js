const { create } = require('xmlbuilder2');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const STORAGE_PATH = process.env.STORAGE_PATH || './storage';
const XML_DIR = path.join(STORAGE_PATH, 'xml');

// Asegurar directorio
if (!fs.existsSync(XML_DIR)) {
  fs.mkdirSync(XML_DIR, { recursive: true });
}

/**
 * Genera el documento XML conforme al estándar CFDI 4.0 del SAT
 */
function generarXmlCfdi({ emisor, receptor, venta, detalles, factura }) {
  const fechaStr = new Date(factura.fecha_expedicion || Date.now()).toISOString().split('.')[0];
  const uuid = factura.uuid || crypto.randomUUID();

  // Simulación de sellos digitales y certificados en entorno de desarrollo/pruebas
  const selloSimulado = factura.sello_digital_emisor || 
    crypto.createHash('sha256').update(`${emisor.rfc_emisor}|${receptor.rfc}|${factura.folio}|${venta.total}`).digest('base64');
  const selloSatSimulado = factura.sello_sat || 
    crypto.createHash('sha256').update(`SAT|${uuid}|${fechaStr}`).digest('base64');
  const noCertificado = factura.certificado_numero || '30001000000500003416';
  const noCertificadoSAT = '00001000000504465028';

  const doc = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('cfdi:Comprobante', {
      'xmlns:cfdi': 'http://www.sat.gob.mx/cfd/4',
      'xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance',
      'xmlns:tfd': 'http://www.sat.gob.mx/TimbreFiscalDigital',
      'xsi:schemaLocation': 'http://www.sat.gob.mx/cfd/4 http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd http://www.sat.gob.mx/TimbreFiscalDigital http://www.sat.gob.mx/sitio_internet/cfd/TimbreFiscalDigital/TimbreFiscalDigitalv11.xsd',
      'Version': '4.0',
      'Serie': factura.serie || 'F',
      'Folio': String(factura.folio || venta.id),
      'Fecha': fechaStr,
      'Sello': selloSimulado,
      'FormaPago': venta.forma_pago_codigo,
      'NoCertificado': noCertificado,
      'Certificado': Buffer.from('CERTIFICADO_SIMULADO_CSD_CFDI_40').toString('base64'),
      'SubTotal': Number(venta.subtotal).toFixed(2),
      'Moneda': 'MXN',
      'Total': Number(venta.total).toFixed(2),
      'TipoDeComprobante': factura.tipo_cfdi || 'I',
      'Exportacion': '01',
      'MetodoPago': venta.metodo_pago_codigo,
      'LugarExpedicion': factura.lugar_expedicion_cp || emisor.codigo_postal
    });

  // Emisor
  doc.ele('cfdi:Emisor', {
    'Rfc': emisor.rfc_emisor,
    'Nombre': emisor.razon_social,
    'RegimenFiscal': emisor.regimen_fiscal_codigo
  });

  // Receptor
  const receptorNode = {
    'Rfc': receptor.rfc,
    'Nombre': receptor.razon_social,
    'DomicilioFiscalReceptor': receptor.codigo_postal,
    'RegimenFiscalReceptor': receptor.regimen_fiscal_codigo,
    'UsoCFDI': receptor.uso_cfdi_codigo
  };
  if (receptor.num_registro_tributario) {
    receptorNode['NumRegIdTrib'] = receptor.num_registro_tributario;
  }
  doc.ele('cfdi:Receptor', receptorNode);

  // Conceptos
  const conceptosEle = doc.ele('cfdi:Conceptos');
  let sumaIva = 0;

  for (const item of detalles) {
    const cant = Number(item.cantidad);
    const unit = Number(item.valor_unitario);
    const imp = Number(item.importe);
    const iva = Number(item.iva_trasladado || 0);
    sumaIva += iva;

    const concepto = conceptosEle.ele('cfdi:Concepto', {
      'ClaveProdServ': item.clave_sat || '01010101',
      'NoIdentificacion': item.codigo_interno || 'PROD',
      'Cantidad': cant.toFixed(2),
      'ClaveUnidad': item.unidad_sat || 'H87',
      'Unidad': item.unidad_nombre || 'Pieza',
      'Descripcion': item.descripcion,
      'ValorUnitario': unit.toFixed(2),
      'Importe': imp.toFixed(2),
      'ObjetoImp': item.objeto_imp_codigo || '02'
    });

    if (item.objeto_imp_codigo === '02') {
      concepto
        .ele('cfdi:Impuestos')
          .ele('cfdi:Traslados')
            .ele('cfdi:Traslado', {
              'Base': imp.toFixed(2),
              'Impuesto': '002',
              'TipoFactor': 'Tasa',
              'TasaOCuota': Number(item.tasa_iva || 0.16).toFixed(6),
              'Importe': iva.toFixed(2)
            });
    }
  }

  // Impuestos globales
  doc.ele('cfdi:Impuestos', {
    'TotalImpuestosTrasladados': sumaIva.toFixed(2)
  })
    .ele('cfdi:Traslados')
      .ele('cfdi:Traslado', {
        'Base': Number(venta.subtotal).toFixed(2),
        'Impuesto': '002',
        'TipoFactor': 'Tasa',
        'TasaOCuota': '0.160000',
        'Importe': sumaIva.toFixed(2)
      });

  // Complemento Timbre Fiscal Digital (TFD)
  doc.ele('cfdi:Complemento')
    .ele('tfd:TimbreFiscalDigital', {
      'xmlns:tfd': 'http://www.sat.gob.mx/TimbreFiscalDigital',
      'xsi:schemaLocation': 'http://www.sat.gob.mx/TimbreFiscalDigital http://www.sat.gob.mx/sitio_internet/cfd/TimbreFiscalDigital/TimbreFiscalDigitalv11.xsd',
      'Version': '1.1',
      'UUID': uuid,
      'FechaTimbrado': fechaStr,
      'RfcProvCertif': 'SAT970701NN3',
      'SelloCFD': selloSimulado,
      'NoCertificadoSAT': noCertificadoSAT,
      'SelloSAT': selloSatSimulado
    });

  const xmlString = doc.end({ prettyPrint: true });
  const filename = `CFDI_${uuid}.xml`;
  const fullPath = path.join(XML_DIR, filename);

  fs.writeFileSync(fullPath, xmlString, 'utf8');

  // Cadena QR oficial SAT: https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=...&re=...&rr=...&tt=...&fe=...
  const ultimos8Sello = selloSimulado.slice(-8);
  const qrCadena = `https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=${uuid}&re=${emisor.rfc_emisor}&rr=${receptor.rfc}&tt=${Number(venta.total).toFixed(6)}&fe=${ultimos8Sello}`;

  return {
    uuid,
    xmlString,
    filename,
    fullPath,
    qrCadena,
    selloSimulado,
    selloSatSimulado,
    noCertificado
  };
}

module.exports = {
  generarXmlCfdi
};
