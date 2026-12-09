const { Schema, model } = require('mongoose');
module.exports = model('Commerce', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  openingTime: { type: String, required: true },
  closingTime: { type: String, required: true },
  commerceType: { type: Schema.Types.ObjectId, ref: 'CommerceType', required: true, index: true },
  logo: { type: String, default: null },
}, { timestamps: true }));
