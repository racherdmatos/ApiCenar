const { Address, Favorite, Commerce, Category, Product, User } = require('../models');
const { ApiError, asyncHandler, esc, paging, pageResult } = require('../utils/http');
const { addressDto, categoryDto, productDto, commerceDto } = require('../utils/presenters');
const { saveImage, removeImage } = require('../utils/images');

const owned = async (Model, id, field, ownerId, label) => {
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, `${label} not found`);
  if (String(doc[field]) !== String(ownerId)) throw new ApiError(403, `The ${label.toLowerCase()} does not belong to the authenticated user`);
  return doc;
};

// ---------------- ADDRESSES (Client) ----------------
const pickAddress = (b) => ({ label: b.label, street: b.street, sector: b.sector, city: b.city, reference: b.reference });
exports.addresses = {
  list: asyncHandler(async (req, res) => {
    const p = paging(req, ['label', 'city', 'sector', 'createdAt']);
    const f = { client: req.user._id };
    if (req.query.search) { const rx = new RegExp(esc(req.query.search), 'i'); f.$or = ['label', 'street', 'sector', 'city', 'reference'].map((k) => ({ [k]: rx })); }
    if (req.query.city) f.city = new RegExp(esc(req.query.city), 'i');
    const [items, total] = await Promise.all([Address.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), Address.countDocuments(f)]);
    res.json(pageResult(items.map(addressDto), total, p));
  }),
  get: asyncHandler(async (req, res) => res.json(addressDto(await owned(Address, req.params.id, 'client', req.user._id, 'Address')))),
  create: asyncHandler(async (req, res) => res.status(201).json(addressDto(await Address.create({ client: req.user._id, ...pickAddress(req.body) })))),
  update: asyncHandler(async (req, res) => {
    const a = await owned(Address, req.params.id, 'client', req.user._id, 'Address');
    Object.assign(a, pickAddress(req.body));
    await a.save();
    res.json(addressDto(a));
  }),
  remove: asyncHandler(async (req, res) => {
    const a = await owned(Address, req.params.id, 'client', req.user._id, 'Address');
    await a.deleteOne();
    res.status(204).end();
  }),
};

// ---------------- FAVORITES (Client) ----------------
exports.favorites = {
  list: asyncHandler(async (req, res) => {
    const p = paging(req, ['createdAt']);
    const f = { client: req.user._id };
    if (req.query.search) f.commerce = { $in: await Commerce.find({ name: new RegExp(esc(req.query.search), 'i') }).distinct('_id') };
    const [favs, total] = await Promise.all([
      Favorite.find(f).populate({ path: 'commerce', populate: { path: 'commerceType', select: 'name' } }).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(),
      Favorite.countDocuments(f),
    ]);
    res.json(pageResult(favs.filter((x) => x.commerce).map((x) => ({ ...commerceDto(x.commerce), isFavorite: true, addedAt: x.createdAt })), total, p));
  }),
  add: asyncHandler(async (req, res) => {
    const c = await Commerce.findById(req.body.commerceId).populate('user', 'isActive');
    if (!c) throw new ApiError(404, 'Commerce not found. Only commerces can be added to favorites');
    if (!c.user || !c.user.isActive) throw new ApiError(400, 'The commerce is not active');
    if (await Favorite.exists({ client: req.user._id, commerce: c._id })) throw new ApiError(409, 'The commerce is already in favorites');
    await Favorite.create({ client: req.user._id, commerce: c._id });
    res.status(201).json({ commerceId: String(c._id), isFavorite: true });
  }),
  remove: asyncHandler(async (req, res) => {
    const r = await Favorite.deleteOne({ client: req.user._id, commerce: req.params.commerceId });
    if (!r.deletedCount) throw new ApiError(404, 'Favorite not found');
    res.status(204).end();
  }),
};

// ---------------- CATEGORIES (Commerce) ----------------
const countByCategory = async (ids) => {
  const rows = await Product.aggregate([{ $match: { category: { $in: ids } } }, { $group: { _id: '$category', n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
};
exports.categories = {
  list: asyncHandler(async (req, res) => {
    const p = paging(req, ['name', 'createdAt'], 'name', 'asc');
    const f = { commerce: req.commerce._id };
    if (req.query.search) { const rx = new RegExp(esc(req.query.search), 'i'); f.$or = [{ name: rx }, { description: rx }]; }
    const [items, total] = await Promise.all([Category.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), Category.countDocuments(f)]);
    const counts = await countByCategory(items.map((c) => c._id));
    res.json(pageResult(items.map((c) => categoryDto(c, counts.get(String(c._id)) || 0)), total, p));
  }),
  get: asyncHandler(async (req, res) => {
    const c = await owned(Category, req.params.id, 'commerce', req.commerce._id, 'Category');
    res.json(categoryDto(c, await Product.countDocuments({ category: c._id })));
  }),
  create: asyncHandler(async (req, res) => {
    const c = await Category.create({ commerce: req.commerce._id, name: req.body.name, description: req.body.description });
    res.status(201).json(categoryDto(c, 0));
  }),
  update: asyncHandler(async (req, res) => {
    const c = await owned(Category, req.params.id, 'commerce', req.commerce._id, 'Category');
    c.name = req.body.name; c.description = req.body.description;
    await c.save();
    res.json(categoryDto(c, await Product.countDocuments({ category: c._id })));
  }),
  // Al eliminar una categoría se eliminan también sus productos (integridad de datos)
  remove: asyncHandler(async (req, res) => {
    const c = await owned(Category, req.params.id, 'commerce', req.commerce._id, 'Category');
    const prods = await Product.find({ category: c._id }).select('image');
    await Promise.all(prods.map((p) => removeImage(p.image)));
    await Product.deleteMany({ category: c._id });
    await c.deleteOne();
    res.status(204).end();
  }),
};

// ---------------- PRODUCTS (Commerce) ----------------
const ownCategory = async (req) => {
  const cat = await Category.findOne({ _id: req.body.categoryId, commerce: req.commerce._id });
  if (!cat) throw new ApiError(400, 'categoryId must belong to the authenticated commerce');
  return cat;
};
exports.products = {
  list: asyncHandler(async (req, res) => {
    const p = paging(req, ['name', 'price', 'createdAt'], 'name', 'asc');
    const f = { commerce: req.commerce._id };
    if (req.query.categoryId) f.category = req.query.categoryId;
    if (req.query.search) { const rx = new RegExp(esc(req.query.search), 'i'); f.$or = [{ name: rx }, { description: rx }]; }
    if (req.query.isActive !== undefined) f.isActive = req.query.isActive === 'true';
    const [items, total] = await Promise.all([
      Product.find(f).populate('category', 'name').sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), Product.countDocuments(f),
    ]);
    res.json(pageResult(items.map(productDto), total, p));
  }),
  get: asyncHandler(async (req, res) => {
    const pr = await owned(Product, req.params.id, 'commerce', req.commerce._id, 'Product');
    res.json(productDto(await pr.populate('category', 'name')));
  }),
  create: asyncHandler(async (req, res) => {
    const cat = await ownCategory(req);
    const pr = await Product.create({
      commerce: req.commerce._id, category: cat._id, name: req.body.name, description: req.body.description,
      price: Number(req.body.price), image: await saveImage(req.file),
    });
    res.status(201).json(productDto(await pr.populate('category', 'name')));
  }),
  update: asyncHandler(async (req, res) => {
    const pr = await owned(Product, req.params.id, 'commerce', req.commerce._id, 'Product');
    const cat = await ownCategory(req);
    pr.name = req.body.name; pr.description = req.body.description; pr.price = Number(req.body.price); pr.category = cat._id;
    if (req.file) { const old = pr.image; pr.image = await saveImage(req.file); await removeImage(old); }
    await pr.save();
    res.json(productDto(await pr.populate('category', 'name')));
  }),
  remove: asyncHandler(async (req, res) => {
    const pr = await owned(Product, req.params.id, 'commerce', req.commerce._id, 'Product');
    await removeImage(pr.image);
    await pr.deleteOne();
    res.status(204).end();
  }),
};
void User;
