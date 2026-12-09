const env = require('../config/env');
const { imageUrl } = require('./images');

const img = (p) => imageUrl(p, env.publicUrl);
const id = (d) => (d ? String(d._id || d) : null);

const userDto = (u) => ({
  id: id(u), firstName: u.firstName, lastName: u.lastName, userName: u.userName, email: u.email,
  phone: u.phone, role: u.role, isActive: u.isActive, profileImage: img(u.profileImage), createdAt: u.createdAt,
});
const commerceDto = (c) => ({
  id: id(c), name: c.name, description: c.description, phone: c.phone, openingTime: c.openingTime, closingTime: c.closingTime,
  logo: img(c.logo), commerceTypeId: id(c.commerceType), commerceTypeName: c.commerceType && c.commerceType.name,
});
const typeDto = (t) => ({ id: id(t), name: t.name, description: t.description, icon: img(t.icon) });
const productDto = (p) => ({
  id: id(p), name: p.name, description: p.description, price: p.price, image: img(p.image), isActive: p.isActive,
  categoryId: id(p.category), categoryName: p.category && p.category.name,
});
const categoryDto = (c, productsCount) => ({
  id: id(c), name: c.name, description: c.description, ...(productsCount !== undefined ? { productsCount } : {}),
});
const addressDto = (a) => ({ id: id(a), label: a.label, street: a.street, sector: a.sector, city: a.city, reference: a.reference });
const itemsDto = (items) => (items || []).map((i) => ({ productId: id(i.product), name: i.name, image: img(i.image), price: i.price, quantity: i.quantity, lineTotal: Math.round(i.price * i.quantity * 100) / 100 }));
const orderDto = (o) => ({
  id: id(o), status: o.status, commerceId: id(o.commerce), clientId: id(o.client), addressId: id(o.address),
  subtotal: o.subtotal, itbisPercentage: o.itbisPercentage, itbisAmount: o.itbisAmount, total: o.total,
  createdAt: o.createdAt, items: itemsDto(o.items),
});

module.exports = { img, id, userDto, commerceDto, typeDto, productDto, categoryDto, addressDto, itemsDto, orderDto };
