const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

let transporter = null;

function obtenerTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
      }
    });
  }
  return transporter;
}

/**
 * Envía por correo electrónico la Factura CFDI (XML + PDF adjuntos)
 */
async function enviarFacturaPorCorreo({ emailDestino, razonSocial, folio, serie, xmlPath, pdfPath }) {
  if (!emailDestino) {
    throw new Error('El cliente no tiene un correo electrónico registrado.');
  }

  const attachments = [];
  if (xmlPath && fs.existsSync(xmlPath)) {
    attachments.push({
      filename: path.basename(xmlPath),
      path: xmlPath
    });
  }

  if (pdfPath && fs.existsSync(pdfPath)) {
    attachments.push({
      filename: path.basename(pdfPath),
      path: pdfPath
    });
  }

  const mailOptions = {
    from: process.env.SMTP_FROM || '"Sistema POS SAT" <facturacion@sistema-pos.com>',
    to: emailDestino,
    subject: `Comprobante Fiscal Digital (CFDI 4.0) - Factura ${serie || 'F'}-${folio}`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
        <h2 style="color: #1A365D;">Estimado(a) ${razonSocial}:</h2>
        <p>Adjunto a este correo electrónico encontrará su <strong>Comprobante Fiscal Digital por Internet (CFDI versión 4.0)</strong> correspondiente a su compra.</p>
        <div style="background-color: #F7FAFC; border-left: 4px solid #1A365D; padding: 12px; margin: 15px 0;">
          <p style="margin: 0;"><strong>Serie / Folio:</strong> ${serie || 'F'}-${folio}</p>
          <p style="margin: 0;"><strong>Archivos adjuntos:</strong> Formato XML oficial y Representación impresa PDF.</p>
        </div>
        <p>Agradecemos su preferencia.</p>
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;" />
        <small style="color: #718096;">Este correo fue generado automáticamente por el Sistema POS SAT. Por favor no responda a este mensaje.</small>
      </div>
    `,
    attachments
  };

  try {
    const info = await obtenerTransporter().sendMail(mailOptions);
    console.log(`[EMAIL] Comprobante enviado a ${emailDestino}. MessageId: ${info.messageId}`);
    return { ok: true, messageId: info.messageId };
  } catch (error) {
    console.warn(`[EMAIL AVISO] No se pudo enviar el correo SMTP a ${emailDestino}: ${error.message}`);
    // No rompemos la transacción fiscal si falla el SMTP, pero notificamos el estatus
    return { ok: false, error: error.message };
  }
}

module.exports = {
  enviarFacturaPorCorreo
};
