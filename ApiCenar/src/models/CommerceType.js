const { Schema, model } = require('mongoose');
module.exports = model('CommerceType', new Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  icon: { type: String, default: null },
}, { timestamps: true }));
