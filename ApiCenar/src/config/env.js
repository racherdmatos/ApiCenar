const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const nodeEnv = process.env.NODE_ENV || 'development';
const root = path.resolve(__dirname, '../..');
// 1) .env.<entorno> (development | qa)  2) .env  (las variables ya definidas, p.ej. en Railway, NO se sobreescriben)
const specific = path.join(root, `.env.${nodeEnv}`);
if (fs.existsSync(specific)) dotenv.config({ path: specific });
dotenv.config({ path: path.join(root, '.env') });

const trim = (u) => (u || '').replace(/\/$/, '');

module.exports = {
  nodeEnv,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGO_URI || process.env.MONGO_URL,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret-change-me',
  publicUrl: trim(process.env.PUBLIC_URL),
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'AppCenar <no-reply@appcenar.com>',
  },
  defaultAdmin: {
    userName: (process.env.DEFAULT_ADMIN_USERNAME || 'admin').toLowerCase(),
    email: (process.env.DEFAULT_ADMIN_EMAIL || 'admin@appcenar.com').toLowerCase(),
    password: process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@12345',
  },
};
