const bcrypt = require('bcryptjs');
const { User, Commerce, CommerceType, Product, Order, Configuration } = require('../models');
const { ApiError, asyncHandler, esc, paging, pageResult } = require('../utils/http');
const { userDto, typeDto, img, id } = require('../utils/presenters');
const { deleteCommerceTypeCascade } = require('../services/cascade');
const { saveImage, removeImage } = require('../utils/images');

// ---------------- DASHBOARD ----------------
exports.dashboard = asyncHandler(async (req, res) => {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const split = async (role) => {
    const [active, inactive] = await Promise.all([User.countDocuments({ role, isActive: true }), User.countDocuments({ role, isActive: false })]);
    return { active, inactive };
  };
  const [total, today, commerces, clients, deliveries, products] = await Promise.all([
    Order.countDocuments(), Order.countDocuments({ createdAt: { $gte: start } }),
    split('Commerce'), split('Client'), split('Delivery'), Product.countDocuments(),
  ]);
  res.json({ orders: { total, today }, commerces, clients, deliveries, products: { total: products } });
});

// ---------------- USERS ----------------
const counts = async (matchField, ids, extra = {}) => {
  const rows = await Order.aggregate([{ $match: { [matchField]: { $in: ids }, ...extra } }, { $group: { _id: `$${matchField}`, n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
};
const userFilter = (req, role) => {
  const f = { role };
  if (req.query.isActive !== undefined) f.isActive = req.query.isActive === 'true';
  if (req.query.search) { const rx = new RegExp(esc(req.query.search), 'i'); f.$or = ['firstName', 'lastName', 'userName', 'email', 'phone'].map((k) => ({ [k]: rx })); }
  return f;
};
const SORT = ['firstName', 'lastName', 'userName', 'email', 'createdAt', 'isActive'];

exports.clients = asyncHandler(async (req, res) => {
  const p = paging(req, SORT); const f = userFilter(req, 'Client');
  const [users, total] = await Promise.all([User.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), User.countDocuments(f)]);
  const c = await counts('client', users.map((u) => u._id));
  res.json(pageResult(users.map((u) => ({ ...userDto(u), ordersCount: c.get(String(u._id)) || 0 })), total, p));
});

exports.deliveries = asyncHandler(async (req, res) => {
  const p = paging(req, SORT); const f = userFilter(req, 'Delivery');
  if (req.query.isAvailable !== undefined) f.isAvailable = req.query.isAvailable === 'true';
  const [users, total] = await Promise.all([User.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), User.countDocuments(f)]);
  const c = await counts('delivery', users.map((u) => u._id), { status: 'Completed' });
  res.json(pageResult(users.map((u) => ({ ...userDto(u), isAvailable: u.isAvailable, deliveredOrdersCount: c.get(String(u._id)) || 0 })), total, p));
});

exports.commerces = asyncHandler(async (req, res) => {
  const p = paging(req, ['name', 'createdAt', 'openingTime', 'closingTime'], 'name', 'asc');
  const f = {};
  if (req.query.search) f.name = new RegExp(esc(req.query.search), 'i');
  if (req.query.commerceTypeId) f.commerceType = req.query.commerceTypeId;
  if (req.query.isActive !== undefined) f.user = { $in: await User.find({ role: 'Commerce', isActive: req.query.isActive === 'true' }).distinct('_id') };
  const [items, total] = await Promise.all([
    Commerce.find(f).populate('user', 'email isActive phone').sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), Commerce.countDocuments(f),
  ]);
  const c = await counts('commerce', items.map((x) => x._id));
  res.json(pageResult(items.map((x) => ({
    id: id(x.user), commerceId: id(x), name: x.name, logo: img(x.logo), ordersCount: c.get(String(x._id)) || 0, phone: x.phone,
    openingTime: x.openingTime, closingTime: x.closingTime, email: x.user && x.user.email, isActive: !!(x.user && x.user.isActive),
  })), total, p));
});

exports.admins = asyncHandler(async (req, res) => {
  const p = paging(req, SORT); const f = userFilter(req, 'Admin');
  const [users, total] = await Promise.all([User.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), User.countDocuments(f)]);
  res.json(pageResult(users.map((u) => ({ ...userDto(u), isDefaultAdmin: u.isDefaultAdmin, isCurrentUser: String(u._id) === String(req.user._id) })), total, p));
});

const uniqueCheck = async (userName, email, excludeId) => {
  const q = { $or: [{ userName: userName.toLowerCase() }, { email: email.toLowerCase() }] };
  if (excludeId) q._id = { $ne: excludeId };
  if (await User.exists(q)) throw new ApiError(409, 'userName or email already exists');
};

exports.createAdmin = asyncHandler(async (req, res) => {
  const b = req.body;
  await uniqueCheck(b.userName, b.email);
  const u = await User.create({
    firstName: b.firstName, lastName: b.lastName, userName: b.userName, email: b.email, phone: b.phone, cedula: b.cedula || '',
    password: await bcrypt.hash(b.password, 10), role: 'Admin', isActive: true,
  });
  res.status(201).json(userDto(u));
});

async function editableTarget(req) {
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, 'User not found');
  if (u.isDefaultAdmin) throw new ApiError(403, 'The default administrator cannot be modified');
  if (String(u._id) === String(req.user._id)) throw new ApiError(403, 'You cannot modify your own account');
  return u;
}

exports.updateAdmin = asyncHandler(async (req, res) => {
  const u = await editableTarget(req);
  if (u.role !== 'Admin') throw new ApiError(400, 'The user is not an administrator');
  const b = req.body;
  await uniqueCheck(b.userName, b.email, u._id);
  Object.assign(u, { firstName: b.firstName, lastName: b.lastName, userName: b.userName, email: b.email, phone: b.phone });
  if (b.cedula !== undefined) u.cedula = b.cedula;
  if (b.password) u.password = await bcrypt.hash(b.password, 10);
  await u.save();
  res.json(userDto(u));
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const u = await editableTarget(req);
  u.isActive = req.body.isActive === true || req.body.isActive === 'true';
  await u.save();
  res.json(userDto(u));
});

// ---------------- CONFIGURATIONS ----------------
const CONFIG_RULES = { ITBIS: (v) => Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100 };
const cfgDto = (c) => ({ key: c.key, value: c.value, description: c.description });
exports.configs = {
  list: asyncHandler(async (req, res) => res.json((await Configuration.find().sort({ key: 1 }).lean()).map(cfgDto))),
  get: asyncHandler(async (req, res) => {
    const c = await Configuration.findOne({ key: req.params.key });
    if (!c) throw new ApiError(404, 'Configuration not found');
    res.json(cfgDto(c));
  }),
  update: asyncHandler(async (req, res) => {
    const c = await Configuration.findOne({ key: req.params.key });
    if (!c) throw new ApiError(404, 'Configuration not found');
    if (req.body.key && req.body.key !== c.key) throw new ApiError(400, 'key in body does not match the route');
    const rule = CONFIG_RULES[c.key];
    if (rule && !rule(req.body.value)) throw new ApiError(400, c.key === 'ITBIS' ? 'ITBIS must be a number between 0 and 100' : 'Invalid value');
    c.value = String(req.body.value).trim();
    await c.save();
    res.json(cfgDto(c));
  }),
};

// ---------------- COMMERCE TYPES (Admin) ----------------
const typeCounts = async (ids) => {
  const rows = await Commerce.aggregate([{ $match: { commerceType: { $in: ids } } }, { $group: { _id: '$commerceType', n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
};
exports.types = {
  list: asyncHandler(async (req, res) => {
    const p = paging(req, ['name', 'createdAt'], 'name', 'asc');
    const f = {};
    if (req.query.search) f.name = new RegExp(esc(req.query.search), 'i');
    const [items, total] = await Promise.all([CommerceType.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), CommerceType.countDocuments(f)]);
    const c = await typeCounts(items.map((t) => t._id));
    res.json(pageResult(items.map((t) => ({ ...typeDto(t), commercesCount: c.get(String(t._id)) || 0 })), total, p));
  }),
  get: asyncHandler(async (req, res) => {
    const t = await CommerceType.findById(req.params.id).lean();
    if (!t) throw new ApiError(404, 'Commerce type not found');
    res.json({ ...typeDto(t), commercesCount: (await typeCounts([t._id])).get(String(t._id)) || 0 });
  }),
  create: asyncHandler(async (req, res) => {
    const name = req.body.name.trim();
    if (await CommerceType.exists({ name: new RegExp(`^${esc(name)}$`, 'i') })) throw new ApiError(409, 'A commerce type with that name already exists');
    const t = await CommerceType.create({ name, description: req.body.description || '', icon: await saveImage(req.file) });
    res.status(201).json(typeDto(t));
  }),
  update: asyncHandler(async (req, res) => {
    const t = await CommerceType.findById(req.params.id);
    if (!t) throw new ApiError(404, 'Commerce type not found');
    const name = req.body.name.trim();
    if (await CommerceType.exists({ name: new RegExp(`^${esc(name)}$`, 'i'), _id: { $ne: t._id } })) throw new ApiError(409, 'A commerce type with that name already exists');
    t.name = name;
    if (req.body.description !== undefined) t.description = req.body.description;
    if (req.file) { const old = t.icon; t.icon = await saveImage(req.file); await removeImage(old); }
    await t.save();
    res.json(typeDto(t));
  }),
  remove: asyncHandler(async (req, res) => {
    if (!(await deleteCommerceTypeCascade(req.params.id))) throw new ApiError(404, 'Commerce type not found');
    res.status(204).end();
  }),
};
