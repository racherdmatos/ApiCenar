const { Order, Product, Address, Commerce, User } = require('../models');
const { ApiError, asyncHandler, paging, pageResult } = require('../utils/http');
const { getItbis, round2 } = require('../services/defaults');
const { orderDto, itemsDto, img, id } = require('../utils/presenters');

const SORT = ['createdAt', 'total', 'status'];
const countItems = (o) => (o.items || []).reduce((s, i) => s + (i.quantity || 0), 0);
const addrDto = (a) => (a ? { label: a.label, street: a.street, sector: a.sector, city: a.city, reference: a.reference } : null);
const commerceMini = (c) => (c ? { id: id(c), name: c.name, logo: img(c.logo) } : null);

const summaryDto = (o) => ({
  id: id(o), status: o.status, commerce: commerceMini(o.commerce), total: o.total, productsCount: countItems(o), createdAt: o.createdAt,
});
const detailDto = (o, extra = {}) => ({
  id: id(o), status: o.status, commerce: commerceMini(o.commerce), createdAt: o.createdAt, items: itemsDto(o.items),
  subtotal: o.subtotal, itbisPercentage: o.itbisPercentage, itbisAmount: o.itbisAmount, total: o.total, ...extra,
});

async function list(req, res, filter, populate) {
  const p = paging(req, SORT);
  if (req.query.status) filter.status = req.query.status;
  const [orders, total] = await Promise.all([
    Order.find(filter).populate(populate).sort(p.sort).skip(p.skip).limit(p.pageSize).lean(), Order.countDocuments(filter),
  ]);
  return { orders, total, p };
}

// ---------------- CLIENT ----------------
exports.create = asyncHandler(async (req, res) => {
  const { addressId, items } = req.body;
  const address = await Address.findById(addressId);
  if (!address) throw new ApiError(404, 'Address not found');
  if (String(address.client) !== String(req.user._id)) throw new ApiError(403, 'The address does not belong to the authenticated client');

  const merged = new Map();
  items.forEach((i) => merged.set(String(i.productId), (merged.get(String(i.productId)) || 0) + Number(i.quantity)));
  const products = await Product.find({ _id: { $in: [...merged.keys()] } });
  if (products.length !== merged.size) throw new ApiError(404, 'One or more products were not found');
  if (new Set(products.map((p) => String(p.commerce))).size > 1) throw new ApiError(400, 'All products must belong to the same commerce');
  const commerce = await Commerce.findById(products[0].commerce).populate('user', 'isActive');
  if (!commerce || !commerce.user || !commerce.user.isActive) throw new ApiError(400, 'The commerce is not active');
  if (products.some((p) => !p.isActive)) throw new ApiError(400, 'One or more products are not available');

  const lines = products.map((p) => ({ product: p._id, name: p.name, image: p.image, price: p.price, quantity: merged.get(String(p._id)) }));
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.quantity, 0));
  const itbisPercentage = await getItbis();
  const itbisAmount = round2((subtotal * itbisPercentage) / 100);
  const order = await Order.create({
    client: req.user._id, commerce: commerce._id, address: address._id, addressInfo: addrDto(address), status: 'Pending',
    items: lines, subtotal, itbisPercentage, itbisAmount, total: round2(subtotal + itbisAmount),
  });
  res.status(201).json(orderDto(order));
});

exports.myOrders = asyncHandler(async (req, res) => {
  const { orders, total, p } = await list(req, res, { client: req.user._id }, { path: 'commerce', select: 'name logo' });
  res.json(pageResult(orders.map(summaryDto), total, p));
});

exports.myOrderDetail = asyncHandler(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, client: req.user._id }).populate('commerce', 'name logo').lean();
  if (!o) throw new ApiError(404, 'Order not found');
  res.json(detailDto(o));
});

// ---------------- COMMERCE ----------------
exports.commerceOrders = asyncHandler(async (req, res) => {
  const { orders, total, p } = await list(req, res, { commerce: req.commerce._id }, { path: 'commerce', select: 'name logo' });
  res.json(pageResult(orders.map(summaryDto), total, p));
});

exports.commerceOrderDetail = asyncHandler(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, commerce: req.commerce._id })
    .populate('commerce', 'name logo').populate('client', 'firstName lastName').populate('delivery', 'firstName lastName').lean();
  if (!o) throw new ApiError(404, 'Order not found');
  res.json(detailDto(o, {
    client: o.client ? { id: id(o.client), name: `${o.client.firstName} ${o.client.lastName}`.trim() } : null,
    delivery: o.delivery ? { id: id(o.delivery), name: `${o.delivery.firstName} ${o.delivery.lastName}`.trim() } : null,
    canAssignDelivery: o.status === 'Pending',
  }));
});

exports.assignDelivery = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (String(order.commerce) !== String(req.commerce._id)) throw new ApiError(403, 'Only the commerce that owns the order can assign a delivery');
  if (order.status !== 'Pending') throw new ApiError(400, 'Only Pending orders can be assigned');
  // Reserva atómica del primer delivery activo y disponible
  const delivery = await User.findOneAndUpdate(
    { role: 'Delivery', isActive: true, isAvailable: true }, { isAvailable: false }, { sort: { createdAt: 1 }, new: true },
  );
  if (!delivery) throw new ApiError(409, 'There are no deliveries available at this moment. Try again later');
  try {
    order.status = 'InProgress';
    order.delivery = delivery._id;
    await order.save();
  } catch (e) { await User.updateOne({ _id: delivery._id }, { isAvailable: true }); throw e; }
  res.json({ ...orderDto(order), deliveryId: String(delivery._id), deliveryName: `${delivery.firstName} ${delivery.lastName}`.trim() });
});

// ---------------- DELIVERY ----------------
exports.deliveryOrders = asyncHandler(async (req, res) => {
  const { orders, total, p } = await list(req, res, { delivery: req.user._id }, { path: 'commerce', select: 'name logo' });
  res.json(pageResult(orders.map(summaryDto), total, p));
});

exports.deliveryOrderDetail = asyncHandler(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, delivery: req.user._id }).populate('commerce', 'name logo').lean();
  if (!o) throw new ApiError(404, 'Order not found');
  // La dirección solo se muestra mientras el pedido está en proceso
  res.json(detailDto(o, o.status === 'InProgress' ? { deliveryAddress: addrDto(o.addressInfo) } : {}));
});

exports.complete = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (!order.delivery || String(order.delivery) !== String(req.user._id)) throw new ApiError(403, 'Only the assigned delivery can complete the order');
  if (order.status !== 'InProgress') throw new ApiError(400, 'Only InProgress orders can be completed');
  order.status = 'Completed';
  order.completedAt = new Date();
  await order.save();
  await User.updateOne({ _id: req.user._id }, { isAvailable: true });
  res.json(orderDto(order));
});
