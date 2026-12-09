const { Schema, model } = require('mongoose');

const STATUSES = ['Pending', 'InProgress', 'Completed'];

const itemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product' },
  name: String,
  image: String,
  price: Number,
  quantity: { type: Number, default: 1 },
}, { _id: false });

const orderSchema = new Schema({
  client: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  commerce: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true, index: true },
  delivery: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  address: { type: Schema.Types.ObjectId, ref: 'Address' },
  addressInfo: { label: String, street: String, sector: String, city: String, reference: String }, // copia de la dirección al momento del pedido
  status: { type: String, enum: STATUSES, default: 'Pending', index: true },
  items: [itemSchema],
  subtotal: { type: Number, required: true },
  itbisPercentage: { type: Number, required: true },
  itbisAmount: { type: Number, required: true },
  total: { type: Number, required: true },
  completedAt: Date,
}, { timestamps: true });

orderSchema.statics.STATUSES = STATUSES;
module.exports = model('Order', orderSchema);
