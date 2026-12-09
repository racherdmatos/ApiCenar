const { User, Commerce, CommerceType, Category, Product, Favorite } = require('../models');
const { ApiError, asyncHandler, esc, paging, pageResult } = require('../utils/http');
const { commerceDto, typeDto, productDto } = require('../utils/presenters');

exports.types = asyncHandler(async (req, res) => {
  const p = paging(req, ['name', 'createdAt'], 'name', 'asc');
  const f = {};
  if (req.query.search) f.name = new RegExp(esc(req.query.search), 'i');
  const [items, total] = await Promise.all([
    CommerceType.find(f).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), CommerceType.countDocuments(f),
  ]);
  res.json(pageResult(items.map(typeDto), total, p));
});

exports.commerces = asyncHandler(async (req, res) => {
  const p = paging(req, ['name', 'createdAt'], 'name', 'asc');
  const activeUsers = await User.find({ role: 'Commerce', isActive: true }).distinct('_id');
  const f = { user: { $in: activeUsers } };
  if (req.query.commerceTypeId) f.commerceType = req.query.commerceTypeId;
  if (req.query.search) f.name = new RegExp(esc(req.query.search), 'i');
  const [items, total] = await Promise.all([
    Commerce.find(f).populate('commerceType', 'name').sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), Commerce.countDocuments(f),
  ]);
  const favs = new Set((await Favorite.distinct('commerce', { client: req.user._id, commerce: { $in: items.map((c) => c._id) } })).map(String));
  res.json(pageResult(items.map((c) => ({ ...commerceDto(c), isFavorite: favs.has(String(c._id)) })), total, p));
});

exports.catalog = asyncHandler(async (req, res) => {
  const c = await Commerce.findById(req.params.commerceId).populate('user', 'isActive').populate('commerceType', 'name');
  if (!c || !c.user || !c.user.isActive) throw new ApiError(404, 'Commerce not found');
  const [cats, prods] = await Promise.all([
    Category.find({ commerce: c._id }).sort({ name: 1 }).lean(),
    Product.find({ commerce: c._id, isActive: true }).sort({ name: 1 }).lean(),
  ]);
  res.json({
    commerce: commerceDto(c),
    categories: cats
      .map((cat) => ({
        id: String(cat._id), name: cat.name, description: cat.description,
        products: prods.filter((p) => String(p.category) === String(cat._id)).map(productDto),
      }))
      .filter((cat) => cat.products.length),
  });
});
