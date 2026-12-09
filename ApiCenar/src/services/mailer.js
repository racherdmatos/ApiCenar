const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter;
function getTransporter() {
  if (transporter !== undefined) return transporter;
  transporter = env.smtp.host
    ? nodemailer.createTransport({
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.port === 465,
        auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
      })
    : null;
  return transporter;
}

// Nunca rompe el flujo de la app: si falla el envío solo lo registra en consola.
async function sendMail({ to, subject, html }) {
  const t = getTransporter();
  if (!t) {
    console.log(`[mail deshabilitado] Para: ${to} | Asunto: ${subject}\n${html.replace(/<[^>]+>/g, ' ')}`);
    return false;
  }
  try {
    await t.sendMail({ from: env.smtp.from, to, subject, html });
    return true;
  } catch (e) {
    console.error('[mail error]', e.message);
    return false;
  }
}

module.exports = { sendMail };
