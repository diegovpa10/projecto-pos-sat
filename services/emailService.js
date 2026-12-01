const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

let etherealTransporter = null;

function esCredencialPlaceholder(user, pass) {
  if (!user || !pass) return true;
  const userLower = user.toLowerCase();
  return (
    userLower.includes('example.com') ||
    userLower.includes('tu_correo') ||
    pass === 'secret' ||
    pass === 'tu_password_de_aplicacion'
  );
}

function crearTransporterConfigurado() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';

  // Configuración especial para Gmail
  if (host.includes('gmail')) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass }
    });
  }

  return nodemailer.createTransport({
    host,
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass }
  });
}

async function obtenerEtherealTransporter() {
  if (!etherealTransporter) {
    const testAccount = await nodemailer.createTestAccount();
    etherealTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    console.log(`[EMAIL ACADEMICO] Buzón virtual Ethereal creado: ${testAccount.user}`);
  }
  return etherealTransporter;
}

/**
 * Envía por correo electrónico la Factura CFDI (XML + PDF adjuntos)
 */
async function enviarFacturaPorCorreo({ emailDestino, razonSocial, folio, serie, xmlPath, pdfPath }) {
  if (!emailDestino || typeof emailDestino !== 'string') {
    throw new Error('El cliente no tiene un correo electrónico registrado.');
  }

  // BLINDAJE DE SEGURIDAD (Prevención de Email Header Injection / Spam Relay):
  // 1. Eliminar saltos de línea (CRLF \r \n) que pudieran inyectar cabeceras adicionales (Bcc/Cc)
  const cleanEmail = emailDestino.replace(/[\r\n]/g, '').trim();
  const cleanRazon = (razonSocial || 'Cliente').replace(/[\r\n]/g, '').trim();
  const cleanFolio = String(folio || '').replace(/[\r\n]/g, '').trim();
  const cleanSerie = String(serie || 'F').replace(/[\r\n]/g, '').trim();

  // 2. Validación de formato de email
  const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new Error(`Dirección de correo electrónico inválida: '${cleanEmail}'.`);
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
    to: cleanEmail,
    subject: `Comprobante Fiscal Digital (CFDI 4.0) - Factura ${cleanSerie}-${cleanFolio}`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
        <h2 style="color: #1A365D;">Estimado(a) ${cleanRazon}:</h2>
        <p>Adjunto a este correo electrónico encontrará su <strong>Comprobante Fiscal Digital por Internet (CFDI versión 4.0)</strong> correspondiente a su compra.</p>
        <div style="background-color: #F7FAFC; border-left: 4px solid #1A365D; padding: 12px; margin: 15px 0;">
          <p style="margin: 0;"><strong>Serie / Folio:</strong> ${cleanSerie}-${cleanFolio}</p>
          <p style="margin: 0;"><strong>Archivos adjuntos:</strong> Formato XML oficial y Representación impresa PDF.</p>
        </div>
        <p>Agradecemos su preferencia.</p>
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;" />
        <small style="color: #718096;">Este correo fue generado automáticamente por el Sistema POS SAT. Por favor no responda a este mensaje.</small>
      </div>
    `,
    attachments
  };

  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';

  // 1. Si las credenciales en .env son de prueba / placeholders, usar Ethereal dinámico de inmediato
  if (esCredencialPlaceholder(user, pass)) {
    try {
      const ethereal = await obtenerEtherealTransporter();
      const info = await ethereal.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`[EMAIL ACADEMICO] Factura enviada a buzón de pruebas Ethereal para: ${emailDestino}`);
      if (previewUrl) {
        console.log(`[EMAIL URL DE VISUALIZACION] 👉 Abre este enlace en tu navegador para ver el correo y descargar los adjuntos: ${previewUrl}`);
      }
      return {
        ok: true,
        simulado: true,
        messageId: info.messageId,
        previewUrl
      };
    } catch (etherealErr) {
      console.warn('[EMAIL ERROR] Error en Ethereal:', etherealErr.message);
      return { ok: false, error: etherealErr.message };
    }
  }

  // 2. Si hay credenciales reales configuradas, intentar envío real
  try {
    const transporter = crearTransporterConfigurado();
    const info = await transporter.sendMail(mailOptions);
    console.log(`[EMAIL REAL] Comprobante enviado a ${emailDestino}. MessageId: ${info.messageId}`);
    return { ok: true, simulado: false, messageId: info.messageId };
  } catch (error) {
    console.warn(`[EMAIL AVISO] Falló el servidor SMTP configurado (${error.message}). Conectando con servidor de pruebas Ethereal...`);
    
    // Fallback elegante a Ethereal para no romper la entrega académica
    try {
      const ethereal = await obtenerEtherealTransporter();
      const info = await ethereal.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`[EMAIL ACADEMICO] Entregado vía Ethereal: ${previewUrl}`);
      return {
        ok: true,
        simulado: true,
        messageId: info.messageId,
        previewUrl,
        avisoSmtpReal: error.message
      };
    } catch (fallbackErr) {
      return { ok: false, error: `Error SMTP: ${error.message}` };
    }
  }
}

module.exports = {
  enviarFacturaPorCorreo
};
