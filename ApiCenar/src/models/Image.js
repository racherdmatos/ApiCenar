const { Schema, model } = require('mongoose');
// Las imágenes se guardan en MongoDB para que persistan en Railway (el disco del contenedor es efímero)
module.exports = model('Image', new Schema({
  data: { type: Buffer, required: true },
  contentType: { type: String, required: true },
  size: Number,
}, { timestamps: true }));
