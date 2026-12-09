/* Datos de evaluación: 4 comercios, 1 admin (por defecto), 2 deliveries, 2 clientes y 3 pedidos por cliente.
   Es idempotente: si ya existen (usuario "cliente1") no vuelve a crear nada. */
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const connect = require('../config/db');
const { ensureDefaults, getItbis, round2 } = require('../services/defaults');
const { User, CommerceType, Commerce, Category, Product, Address, Order, Image } = require('../models');

const PASSWORD = 'Test@12345';

async function svgImage(emoji, bg) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" rx="24" fill="${bg}"/><text x="50%" y="55%" font-size="110" text-anchor="middle" dominant-baseline="middle">${emoji}</text></svg>`;
  const img = await Image.create({ data: Buffer.from(svg), contentType: 'image/svg+xml', size: svg.length });
  return `/images/${img._id}`;
}

async function seed() {
  await ensureDefaults();
  if (await User.findOne({ userName: 'cliente1' })) {
    console.log('Los datos de prueba ya existen. No se creó nada nuevo.');
    return;
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  const mkUser = async (o) => User.create({ password: hash, isActive: true, ...o });

  // Tipos de comercio
  const typeDefs = [
    ['Restaurantes', 'Comida preparada', '🍔', '#ffb52e'],
    ['Mercados', 'Supermercados y colmados', '🛒', '#9de0f0'],
    ['Bebidas', 'Cervezas, refrescos y más', '🍺', '#ffd27a'],
    ['Café & Postres', 'Dulces, galletas y café', '🍰', '#f5d0d0'],
  ];
  const types = {};
  for (const [name, description, emoji, bg] of typeDefs) types[name] = await CommerceType.create({ name, description, icon: await svgImage(emoji, bg) });

  // Comercios, categorías y productos
  const commerceDefs = [
    { u: 'comercio1', name: 'Frontera Grill', type: 'Restaurantes', emoji: '🥩', bg: '#f3e1c7', open: '10:00', close: '23:00',
      cats: { Entradas: [['Panes rellenos de chorizo', 'Ricos panes rellenos de chorizo', 420], ['Panes rellenos de cerdo a la barbacoa', 'Rellenos de cerdo a la barbacoa', 420]],
              Parrilladas: [['Alitas de pollo a la barbacoa', 'Alitas acompañadas de la guarnición de tu elección', 480], ['Parrilla Fronteras 1-2', '2 piezas de carne, 1 pechuga, 1 chorizo, 1 morcilla', 1550]] } },
    { u: 'comercio2', name: 'Pizca de Sal', type: 'Café & Postres', emoji: '🍪', bg: '#e9d5c5', open: '09:00', close: '21:00',
      cats: { Galletas: [['Galletas de Guayaba', 'Galletas rellenas de guayaba', 235], ['Galletas de Chispas de Chocolate', 'Clásicas con chispas', 235]],
              Postres: [['Tres Leches de Oreo', 'Tres leches con galleta Oreo', 355]] } },
    { u: 'comercio3', name: 'Supermercado Los Ríos', type: 'Mercados', emoji: '🥑', bg: '#cfe8c6', open: '08:00', close: '22:00',
      cats: { Frutas: [['Aguacate', 'Aguacate fresco (unidad)', 90], ['Plátano verde', 'Plátano verde (unidad)', 25]],
              Despensa: [['Arroz 5 lb', 'Arroz selecto 5 libras', 260], ['Habichuelas rojas 1 lb', 'Habichuelas rojas', 75]] } },
    { u: 'comercio4', name: 'Bebidas Express', type: 'Bebidas', emoji: '🍻', bg: '#fbe3a1', open: '11:00', close: '23:59',
      cats: { Cervezas: [['Presidente 12 oz (6 pack)', 'Cerveza Presidente 6 unidades', 480], ['Presidente 40 oz', 'Cerveza Presidente grande', 190]],
              Refrescos: [['Coca-Cola 2 L', 'Refresco Coca-Cola 2 litros', 120], ['Agua 1 galón', 'Agua purificada', 65]] } },
  ];
  const commerces = {};
  const products = {};
  for (const d of commerceDefs) {
    const user = await mkUser({ userName: d.u, email: `${d.u}@appcenar.com`, role: 'Commerce', firstName: d.name, phone: '8095550000' });
    const commerce = await Commerce.create({ user: user._id, name: d.name, description: `${d.name} - ${d.type}`, phone: '8095550000',
      openingTime: d.open, closingTime: d.close, commerceType: types[d.type]._id, logo: await svgImage(d.emoji, d.bg) });
    commerces[d.u] = commerce;
    products[d.u] = [];
    for (const [catName, prods] of Object.entries(d.cats)) {
      const cat = await Category.create({ commerce: commerce._id, name: catName, description: `Categoría ${catName}` });
      for (const [name, description, price] of prods) {
        products[d.u].push(await Product.create({ commerce: commerce._id, category: cat._id, name, description, price, image: await svgImage('🍽️', '#eeeeee') }));
      }
    }
  }

  // Deliveries
  const d1 = await mkUser({ userName: 'delivery1', email: 'delivery1@appcenar.com', role: 'Delivery', firstName: 'Pedro', lastName: 'Martínez', phone: '8095551001', profileImage: await svgImage('🛵', '#d6e4ff') });
  const d2 = await mkUser({ userName: 'delivery2', email: 'delivery2@appcenar.com', role: 'Delivery', firstName: 'Luis', lastName: 'Gómez', phone: '8095551002', profileImage: await svgImage('🏍️', '#d6e4ff') });

  // Clientes y direcciones
  const c1 = await mkUser({ userName: 'cliente1', email: 'cliente1@appcenar.com', role: 'Client', firstName: 'Ana', lastName: 'Pérez', phone: '8095552001', profileImage: await svgImage('🙂', '#ffe0e0') });
  const c2 = await mkUser({ userName: 'cliente2', email: 'cliente2@appcenar.com', role: 'Client', firstName: 'Carlos', lastName: 'Rodríguez', phone: '8095552002', profileImage: await svgImage('😎', '#ffe0e0') });
  const addr = async (client, label, street, sector, city, reference) => Address.create({ client: client._id, label, street, sector, city, reference });
  const a1 = await addr(c1, 'Casa', 'C/ Cerro Mar #12, Apt. 304', 'Los Prados', 'Santo Domingo', 'Frente al parque');
  await addr(c1, 'Oficina', 'Calle 21 #92', 'Piantini', 'Santo Domingo', 'Torre Empresarial');
  const a2 = await addr(c2, 'Casa', 'Calle Puerto Rico #35', 'Mirador Norte', 'Santo Domingo', 'Casa verde');
  await addr(c2, 'Trabajo', 'Av. Winston Churchill #50', 'Evaristo Morales', 'Santo Domingo', 'Piso 2');

  const itbis = await getItbis();
  let day = 1;
  const makeOrder = async (client, address, key, picks, status, delivery) => {
    const lines = picks.map(([i, q]) => { const p = products[key][i]; return { product: p._id, name: p.name, image: p.image, price: p.price, quantity: q }; });
    const subtotal = round2(lines.reduce((s, l) => s + l.price * l.quantity, 0));
    const itbisAmount = round2((subtotal * itbis) / 100);
    const createdAt = new Date(Date.now() - day++ * 36e5 * 7);
    return Order.create({
      client: client._id, commerce: commerces[key]._id, delivery: delivery ? delivery._id : undefined, address: address._id,
      addressInfo: { label: address.label, street: address.street, sector: address.sector, city: address.city, reference: address.reference },
      status, items: lines, subtotal, itbisPercentage: itbis, itbisAmount, total: round2(subtotal + itbisAmount),
      createdAt, updatedAt: createdAt, completedAt: status === 'Completed' ? createdAt : undefined,
    });
  };
  // 3 pedidos por cliente (6 en total)
  await makeOrder(c1, a1, 'comercio1', [[0, 1], [3, 1]], 'Pending');
  await makeOrder(c1, a1, 'comercio2', [[0, 1], [1, 1], [2, 1]], 'Completed', d1);
  await makeOrder(c1, a1, 'comercio3', [[0, 2], [2, 1]], 'Completed', d2);
  await makeOrder(c2, a2, 'comercio2', [[2, 2]], 'Pending');
  await makeOrder(c2, a2, 'comercio4', [[0, 1], [2, 2]], 'InProgress', d2);
  await makeOrder(c2, a2, 'comercio1', [[1, 1], [2, 1]], 'Completed', d1);
  await User.updateOne({ _id: d2._id }, { isAvailable: false }); // d2 tiene un pedido en proceso

  console.log('\n=== DATOS DE PRUEBA CREADOS ===');
  console.log(`Admin por defecto : ${env.defaultAdmin.userName} / ${env.defaultAdmin.password}`);
  console.log(`Comercios         : comercio1..comercio4 / ${PASSWORD}`);
  console.log(`Deliveries        : delivery1, delivery2 / ${PASSWORD}`);
  console.log(`Clientes          : cliente1, cliente2 / ${PASSWORD}`);
}

if (require.main === module) {
  connect().then(seed).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
module.exports = seed;
