const { Schema, model } = require('mongoose');

const ROLES = ['Admin', 'Client', 'Delivery', 'Commerce'];

const userSchema = new Schema({
  firstName: { type: String, trim: true, default: '' },
  lastName: { type: String, trim: true, default: '' },
  userName: { type: String, required: true, unique: true, trim: true, lowercase: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  phone: { type: String, trim: true, default: '' },
  cedula: { type: String, trim: true, default: '' },
  profileImage: { type: String, default: null },
  role: { type: String, enum: ROLES, required: true, index: true },
  isActive: { type: Boolean, default: false },
  isDefaultAdmin: { type: Boolean, default: false },
  isAvailable: { type: Boolean, default: true }, // solo aplica a Delivery
  activationToken: { type: String, index: true, sparse: true },
  activationTokenExpires: Date,
  resetToken: { type: String, index: true, sparse: true },
  resetTokenExpires: Date,
}, { timestamps: true });

userSchema.statics.ROLES = ROLES;
module.exports = model('User', userSchema);
