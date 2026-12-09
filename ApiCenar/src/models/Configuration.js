const { Schema, model } = require('mongoose');
module.exports = model('Configuration', new Schema({
  key: { type: String, required: true, unique: true, trim: true },
  value: { type: String, required: true },
  description: { type: String, default: '' },
}, { timestamps: true }));
