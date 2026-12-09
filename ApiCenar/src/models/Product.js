const { Schema, model } = require('mongoose');
module.exports = model('Product', new Schema({
  commerce: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true, index: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  image: { type: String, default: null },
  isActive: { type: Boolean, default: true },
}, { timestamps: true }));
