const mongoose = require('mongoose');
const { Image } = require('../models');

// Guarda un archivo de Multer (memoryStorage) en MongoDB y devuelve la ruta relativa /images/<id>
async function saveImage(file) {
  if (!file) return null;
  const img = await Image.create({ data: file.buffer, contentType: file.mimetype, size: file.size });
  return `/images/${img._id}`;
}

async function removeImage(p) {
  const m = /^\/images\/([a-f0-9]{24})$/.exec(p || '');
  if (m) await Image.deleteOne({ _id: m[1] }).catch(() => {});
}

const imageUrl = (p, base = '') => (p ? (/^https?:/.test(p) ? p : `${base}${p}`) : null);

async function serveImage(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const img = await Image.findById(req.params.id);
    if (!img) return res.status(404).end();
    res.set('Content-Type', img.contentType);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(img.data);
  } catch (e) { next(e); }
}

module.exports = { saveImage, removeImage, imageUrl, serveImage };
