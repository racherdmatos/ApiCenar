const { CommerceType, Commerce, Product, Category, Order, Favorite, User } = require('../models');
const { removeImage } = require('../utils/images');

// Hard delete en cascada de un tipo de comercio: comercios, usuarios del comercio, categorías,
// productos, pedidos y favoritos asociados. Libera a los deliveries con pedidos en proceso.
async function deleteCommerceTypeCascade(typeId) {
  const type = await CommerceType.findById(typeId);
  if (!type) return false;

  const commerces = await Commerce.find({ commerceType: type._id });
  const ids = commerces.map((c) => c._id);
  const userIds = commerces.map((c) => c.user);

  const products = await Product.find({ commerce: { $in: ids } }).select('image');
  const inProgress = await Order.find({ commerce: { $in: ids }, status: 'InProgress' }).select('delivery');
  const deliveryIds = inProgress.map((o) => o.delivery).filter(Boolean);
  if (deliveryIds.length) await User.updateMany({ _id: { $in: deliveryIds } }, { isAvailable: true });

  await Promise.all([
    Order.deleteMany({ commerce: { $in: ids } }),
    Favorite.deleteMany({ commerce: { $in: ids } }),
    Product.deleteMany({ commerce: { $in: ids } }),
    Category.deleteMany({ commerce: { $in: ids } }),
  ]);
  await Promise.all([...products.map((p) => removeImage(p.image)), ...commerces.map((c) => removeImage(c.logo))]);
  await Commerce.deleteMany({ _id: { $in: ids } });
  await User.deleteMany({ _id: { $in: userIds } });
  await removeImage(type.icon);
  await type.deleteOne();
  return true;
}

module.exports = { deleteCommerceTypeCascade };
