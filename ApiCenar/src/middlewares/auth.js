const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Commerce } = require('../models');
const { ApiError, asyncHandler } = require('../utils/http');

// 401 si no hay token / es inválido / el usuario está inactivo
exports.authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(token, env.jwtSecret); } catch (e) { throw new ApiError(401, 'Invalid or expired token'); }
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new ApiError(401, 'Invalid token');
  req.user = user;
  next();
});

// 403 si el rol no tiene permiso
exports.authorize = (...roles) => (req, res, next) =>
  (roles.includes(req.user.role) ? next() : next(new ApiError(403, 'You do not have permission to access this resource')));

exports.loadCommerce = asyncHandler(async (req, res, next) => {
  req.commerce = await Commerce.findOne({ user: req.user._id });
  if (!req.commerce) throw new ApiError(403, 'Commerce profile not found');
  next();
});
