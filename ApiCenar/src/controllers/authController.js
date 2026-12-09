const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Commerce, CommerceType } = require('../models');
const { ApiError, asyncHandler } = require('../utils/http');
const { saveImage } = require('../utils/images');
const { sendMail } = require('../services/mailer');
const { userDto } = require('../utils/presenters');

const newToken = () => crypto.randomBytes(32).toString('hex');
const base = (req) => env.publicUrl || `${req.protocol}://${req.get('host')}`;

exports.login = asyncHandler(async (req, res) => {
  const id = String(req.body.userNameOrEmail).trim().toLowerCase();
  const user = await User.findOne({ $or: [{ userName: id }, { email: id }] });
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) throw new ApiError(401, 'Invalid credentials');
  if (!user.isActive) throw new ApiError(401, 'Account is inactive. Confirm your email or contact an administrator');
  const token = jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  const { exp } = jwt.decode(token);
  res.json({
    token, expiresAt: new Date(exp * 1000).toISOString(),
    user: { id: String(user._id), userName: user.userName, email: user.email, role: user.role },
  });
});

async function createUser(req, role, { firstName, lastName, image } = {}) {
  const userName = req.body.userName.trim().toLowerCase();
  const email = req.body.email.trim().toLowerCase();
  if (await User.findOne({ $or: [{ userName }, { email }] })) throw new ApiError(409, 'userName or email already exists');
  return User.create({
    firstName: firstName !== undefined ? firstName : req.body.firstName, lastName: lastName !== undefined ? lastName : req.body.lastName,
    phone: req.body.phone, userName, email, password: await bcrypt.hash(req.body.password, 10), role,
    isActive: false, isAvailable: true,
    activationToken: newToken(), activationTokenExpires: new Date(Date.now() + 24 * 36e5),
    profileImage: image ? await saveImage(image) : null,
  });
}

function sendActivation(req, user) {
  const url = `${base(req)}/api/auth/confirm-email?token=${user.activationToken}`;
  return sendMail({
    to: user.email, subject: 'Activa tu cuenta en ApiCenar',
    html: `<p>Hola ${user.firstName},</p><p>Tu token de activación es: <b>${user.activationToken}</b></p><p>También puedes activar tu cuenta haciendo clic <a href="${url}">aquí</a>.</p>`,
  });
}

const registerSimple = (role) => asyncHandler(async (req, res) => {
  const user = await createUser(req, role, { image: req.file });
  await sendActivation(req, user);
  res.status(201).json({ message: 'User created. Check your email to activate the account.', user: userDto(user) });
});
exports.registerClient = registerSimple('Client');
exports.registerDelivery = registerSimple('Delivery');

exports.registerCommerce = asyncHandler(async (req, res) => {
  if (!(await CommerceType.exists({ _id: req.body.commerceTypeId }))) throw new ApiError(400, 'commerceTypeId does not exist');
  const user = await createUser(req, 'Commerce', { firstName: req.body.name, lastName: '' });
  try {
    await Commerce.create({
      user: user._id, name: req.body.name.trim(), description: req.body.description || '', phone: req.body.phone,
      openingTime: req.body.openingTime, closingTime: req.body.closingTime, commerceType: req.body.commerceTypeId,
      logo: await saveImage(req.file),
    });
  } catch (e) { await user.deleteOne(); throw e; }
  await sendActivation(req, user);
  res.status(201).json({ message: 'Commerce created. Check your email to activate the account.', user: userDto(user) });
});

async function activate(token) {
  if (!token) throw new ApiError(400, 'token is required');
  const user = await User.findOne({ activationToken: String(token) });
  if (!user) throw new ApiError(404, 'Token not found');
  if (user.activationTokenExpires && user.activationTokenExpires < new Date()) throw new ApiError(400, 'Token is invalid or expired');
  user.isActive = true;
  user.activationToken = undefined;
  user.activationTokenExpires = undefined;
  await user.save();
}
exports.confirmEmail = asyncHandler(async (req, res) => { await activate(req.body.token); res.json({ message: 'Account activated successfully' }); });
// Enlace clicable desde el correo
exports.confirmEmailLink = asyncHandler(async (req, res) => {
  await activate(req.query.token);
  res.type('html').send('<h2>Cuenta activada correctamente ✅</h2><p>Ya puedes iniciar sesión.</p>');
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const id = String(req.body.userNameOrEmail).trim().toLowerCase();
  const user = await User.findOne({ $or: [{ userName: id }, { email: id }] });
  if (user) {
    user.resetToken = newToken();
    user.resetTokenExpires = new Date(Date.now() + 36e5);
    await user.save();
    await sendMail({
      to: user.email, subject: 'Restablece tu contraseña - ApiCenar',
      html: `<p>Hola ${user.firstName},</p><p>Tu token para restablecer la contraseña es: <b>${user.resetToken}</b></p><p>Envíalo a <code>POST ${base(req)}/api/auth/reset-password</code> junto con la nueva contraseña. Expira en 1 hora.</p>`,
    });
  }
  res.json({ message: 'If the user exists, an email with instructions has been sent' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetToken: String(req.body.token), resetTokenExpires: { $gt: new Date() } });
  if (!user) throw new ApiError(400, 'Token is invalid or expired');
  user.password = await bcrypt.hash(req.body.password, 10);
  user.resetToken = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
  res.json({ message: 'Password updated successfully' });
});
