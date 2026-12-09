const { Schema, model } = require('mongoose');
const s = new Schema({
  client: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  commerce: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true },
}, { timestamps: true });
s.index({ client: 1, commerce: 1 }, { unique: true });
module.exports = model('Favorite', s);
