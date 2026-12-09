const env = require('./config/env');
const connect = require('./config/db');
const { ensureDefaults } = require('./services/defaults');
const app = require('./app');

(async () => {
  await connect();
  await ensureDefaults();
  app.listen(env.port, () => console.log(`ApiCenar (${env.nodeEnv}) escuchando en el puerto ${env.port}`));
})().catch((e) => { console.error(e); process.exit(1); });
