const mongoose = require('mongoose');
const env = require('./env');

module.exports = async function connect() {
  if (!env.mongoUri) throw new Error('MONGO_URI no está definido (revise su archivo .env.<entorno> o las variables de Railway)');
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  console.log(`MongoDB conectado (${env.nodeEnv}): ${mongoose.connection.name}`);
};
