const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const STORAGE_PATH = process.env.STORAGE_PATH || './storage';
const PDF_DIR = path.join(STORAGE_PATH, 'pdf');

if (!fs.existsSync(PDF_DIR)) {
  fs.mkdirSync(PDF_DIR, { recursive: true });
}

async function generarPdfFactura({ emisor, receptor, venta, detalles, factura, qrCadena }) {
  return new Promise(async (resolve, reject) => {
    try {
      const filename = `CFDI_${factura.uuid}.pdf`;
      const fullPath = path.join(PDF_DIR, filename);

      const doc = new PDFDocument({ margin: 35, size: 'LETTER' });
      const stream = fs.createWriteStream(fullPath);
      doc.pipe(stream);

      // Paleta de colores
      const colorPrimario = '#1A365D';
      const colorGris = '#4A5568';
      const colorLinea = '#CBD5E0';

      // 1. ENCABEZADO: DATOS DEL EMISOR Y COMPROBANTE
      doc.rect(35, 35, 542, 75).fill('#F7FAFC').stroke(colorLinea);

      doc.fillColor(colorPrimario).fontSize(14).font('Helvetica-Bold')
         .text(emisor.razon_social || 'EMISOR', 45, 45, { width: 330 });

      doc.fillColor(colorGris).fontSize(8).font('Helvetica')
         .text(`RFC: ${emisor.rfc_emisor}`, 45, 62)
         .text(`Régimen Fiscal: [${emisor.regimen_fiscal_codigo}] ${emisor.regimen_descripcion || ''}`, 45, 74)
         .text(`Lugar de Expedición: CP ${factura.lugar_expedicion_cp || emisor.codigo_postal}`, 45, 86);

      // Cuadro de Folio y Fecha
      doc.fillColor(colorPrimario).fontSize(10).font('Helvetica-Bold')
         .text(`FACTURA: ${factura.serie || 'F'}-${factura.folio || venta.id}`, 390, 45, { width: 175, align: 'right' })
         .fontSize(8).font('Helvetica')
         .fillColor(colorGris)
         .text(`Tipo Comprobante: I - Ingreso`, 390, 60, { width: 175, align: 'right' })
         .text(`Fecha Emisión: ${new Date(factura.fecha_expedicion).toLocaleString('es-MX')}`, 390, 72, { width: 175, align: 'right' })
         .text(`Moneda: MXN - Peso Mexicano`, 390, 84, { width: 175, align: 'right' });

      // 2. DATOS DEL RECEPTOR (CLIENTE)
      doc.moveDown(2);
      const topReceptor = 120;
      doc.rect(35, topReceptor, 542, 60).fill('#FFFFFF').stroke(colorLinea);

      doc.fillColor(colorPrimario).fontSize(9).font('Helvetica-Bold')
         .text('DATOS DEL RECEPTOR (CLIENTE)', 45, topReceptor + 8);

      doc.fillColor(colorGris).fontSize(8).font('Helvetica')
         .text(`Nombre / Razón Social: ${receptor.razon_social}`, 45, topReceptor + 22)
         .text(`RFC: ${receptor.rfc}`, 45, topReceptor + 34)
         .text(`Código Postal: ${receptor.codigo_postal}`, 45, topReceptor + 46)
         .text(`Régimen Fiscal: [${receptor.regimen_fiscal_codigo}]`, 320, topReceptor + 22)
         .text(`Uso del CFDI: [${receptor.uso_cfdi_codigo}] ${receptor.uso_descripcion || ''}`, 320, topReceptor + 34)
         .text(`Correo Notificación: ${receptor.email || 'N/A'}`, 320, topReceptor + 46);

      // 3. CONDICIONES DE PAGO
      const topPago = 190;
      doc.rect(35, topPago, 542, 28).fill('#EDF2F7').stroke(colorLinea);
      doc.fillColor(colorGris).fontSize(8).font('Helvetica-Bold')
         .text(`Forma de Pago: [${venta.forma_pago_codigo}] ${venta.forma_pago_desc || ''}`, 45, topPago + 9)
         .text(`Método de Pago: [${venta.metodo_pago_codigo}] ${venta.metodo_pago_desc || ''}`, 320, topPago + 9);

      // 4. TABLA DE CONCEPTOS
      let y = 230;
      doc.rect(35, y, 542, 18).fill(colorPrimario);
      doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold')
         .text('Clv SAT', 40, y + 5, { width: 50 })
         .text('Cant', 95, y + 5, { width: 35, align: 'center' })
         .text('Unidad', 135, y + 5, { width: 45 })
         .text('Descripción', 185, y + 5, { width: 200 })
         .text('P. Unitario', 390, y + 5, { width: 60, align: 'right' })
         .text('Importe', 455, y + 5, { width: 60, align: 'right' })
         .text('IVA', 520, y + 5, { width: 50, align: 'right' });

      y += 20;
      doc.font('Helvetica').fontSize(7.5);

      for (const item of detalles) {
        doc.rect(35, y - 2, 542, 18).fill(y % 36 === 0 ? '#F7FAFC' : '#FFFFFF');
        doc.fillColor(colorGris)
           .text(item.clave_sat || '01010101', 40, y, { width: 50 })
           .text(Number(item.cantidad).toFixed(2), 95, y, { width: 35, align: 'center' })
           .text(item.unidad_sat || 'H87', 135, y, { width: 45 })
           .text(item.descripcion, 185, y, { width: 200, lineBreak: false, ellipsis: true })
           .text(`$${Number(item.valor_unitario).toFixed(2)}`, 390, y, { width: 60, align: 'right' })
           .text(`$${Number(item.importe).toFixed(2)}`, 455, y, { width: 60, align: 'right' })
           .text(`$${Number(item.iva_trasladado || 0).toFixed(2)}`, 520, y, { width: 50, align: 'right' });

        y += 18;
      }

      // Línea divisoria
      doc.moveTo(35, y + 5).lineTo(577, y + 5).stroke(colorLinea);
      y += 15;

      // 5. TOTALES
      const boxTotalesY = y;
      doc.rect(370, boxTotalesY, 207, 65).fill('#F7FAFC').stroke(colorLinea);

      doc.fillColor(colorGris).fontSize(8).font('Helvetica-Bold')
         .text('Subtotal:', 380, boxTotalesY + 10)
         .text(`$${Number(venta.subtotal).toFixed(2)}`, 470, boxTotalesY + 10, { width: 95, align: 'right' })
         .text('Impuestos Trasladados (IVA 16%):', 380, boxTotalesY + 25)
         .text(`$${Number(venta.iva).toFixed(2)}`, 470, boxTotalesY + 25, { width: 95, align: 'right' });

      doc.fillColor(colorPrimario).fontSize(9).font('Helvetica-Bold')
         .text('TOTAL NETO:', 380, boxTotalesY + 45)
         .text(`$${Number(venta.total).toFixed(2)} MXN`, 470, boxTotalesY + 45, { width: 95, align: 'right' });

      // 6. CÓDIGO QR Y TIMBRE FISCAL DIGITAL
      y = boxTotalesY + 80;
      doc.rect(35, y, 542, 130).fill('#FFFFFF').stroke(colorLinea);

      // Generar buffer QR
      const qrDataUrl = await QRCode.toDataURL(qrCadena || 'https://sat.gob.mx', { margin: 1 });
      const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

      doc.image(qrBuffer, 45, y + 8, { width: 110 });

      // Datos del Timbre
      const xTfd = 165;
      doc.fillColor(colorPrimario).fontSize(8).font('Helvetica-Bold')
         .text('COMPLEMENTO DE CERTIFICACIÓN DIGITAL DEL SAT (CFDI 4.0)', xTfd, y + 8);

      doc.fillColor(colorGris).fontSize(6.5).font('Helvetica')
         .text(`Folio Fiscal (UUID): ${factura.uuid}`, xTfd, y + 22)
         .text(`No. de Serie del Certificado SAT: ${factura.certificado_sat || '00001000000504465028'}`, xTfd, y + 32)
         .text(`No. de Serie del CSD del Emisor: ${factura.certificado_numero || '30001000000500003416'}`, xTfd, y + 42)
         .text(`Fecha y Hora de Certificación: ${new Date(factura.fecha_expedicion).toISOString()}`, xTfd, y + 52)
         .text(`RFC Proveedor de Certificación: SAT970701NN3`, xTfd, y + 62);

      doc.font('Helvetica-Bold').text('Sello Digital del CFDI:', xTfd, y + 74)
         .font('Helvetica').text((factura.sello_digital_emisor || 'SELLO_EMISOR_MOCK').slice(0, 85) + '...', xTfd, y + 83, { width: 400 });

      doc.font('Helvetica-Bold').text('Sello Digital del SAT:', xTfd, y + 96)
         .font('Helvetica').text((factura.sello_sat || 'SELLO_SAT_MOCK').slice(0, 85) + '...', xTfd, y + 105, { width: 400 });

      // Pie de página
      doc.fontSize(6).fillColor('#A0AEC0')
         .text('Este documento es una representación impresa de un CFDI versión 4.0 emitido por Sistema POS SAT.', 35, y + 135, { align: 'center', width: 542 });

      doc.end();

      stream.on('finish', () => {
        resolve({
          filename,
          fullPath
        });
      });

      stream.on('error', (err) => {
        reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generarPdfFactura
};
