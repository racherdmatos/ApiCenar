const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { Role, Configuration, User } = require('../models');

const ROLES = ['Admin', 'Client', 'Delivery', 'Commerce'];

// Crea roles por defecto, la configuración ITBIS y el administrador por defecto (no modificable)
async function ensureDefaults() {
  for (const name of ROLES) await Role.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  await Configuration.updateOne(
    { key: 'ITBIS' },
    { $setOnInsert: { key: 'ITBIS', value: '18', description: 'Porcentaje de ITBIS aplicado a los pedidos' } },
    { upsert: true },
  );
  const exists = await User.findOne({ isDefaultAdmin: true });
  if (!exists) {
    const a = env.defaultAdmin;
    await User.create({
      firstName: 'Admin', lastName: 'Default', userName: a.userName, email: a.email,
      password: await bcrypt.hash(a.password, 10), role: 'Admin', isActive: true, isDefaultAdmin: true,
    });
    console.log(`Administrador por defecto creado: ${a.userName} / ${a.password}`);
  }
}

async function getItbis() {
  const c = await Configuration.findOne({ key: 'ITBIS' });
  const n = Number(c && c.value);
  return Number.isFinite(n) ? n : 18;
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

module.exports = { ensureDefaults, getItbis, round2, ROLES };
