const { Schema, model } = require('mongoose');
module.exports = model('Address', new Schema({
  client: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, required: true, trim: true },
  street: { type: String, trim: true, default: '' }, // en la Web App aquí se guarda la "descripción"
  sector: { type: String, trim: true, default: '' },
  city: { type: String, trim: true, default: '' },
  reference: { type: String, trim: true, default: '' },
}, { timestamps: true }));
