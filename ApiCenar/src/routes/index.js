const router = require('express').Router();
const v = require('../validators');
const validate = require('../middlewares/validate');
const upload = require('../middlewares/upload');
const { authenticate, authorize, loadCommerce } = require('../middlewares/auth');
const auth = require('../controllers/authController');
const account = require('../controllers/accountController');
const catalog = require('../controllers/catalogController');
const orders = require('../controllers/ordersController');
const crud = require('../controllers/crudController');
const admin = require('../controllers/adminController');

const as = (...roles) => [authenticate, authorize(...roles)];
const file = (f) => upload.single(f);
const needFile = validate.requireFile;

// ---- Auth (público) ----
router.post('/auth/login', v.login, validate, auth.login);
router.post('/auth/register-client', file('profileImage'), v.registerUser, validate, needFile('profileImage'), auth.registerClient);
router.post('/auth/register-delivery', file('profileImage'), v.registerUser, validate, needFile('profileImage'), auth.registerDelivery);
router.post('/auth/register-commerce', file('logo'), v.registerCommerce, validate, needFile('logo'), auth.registerCommerce);
router.post('/auth/confirm-email', v.confirmEmail, validate, auth.confirmEmail);
router.get('/auth/confirm-email', auth.confirmEmailLink);
router.post('/auth/forgot-password', v.forgot, validate, auth.forgotPassword);
router.post('/auth/reset-password', v.reset, validate, auth.resetPassword);

// ---- Account (cualquier usuario autenticado) ----
router.get('/account/me', authenticate, account.me);
router.patch('/account/me', authenticate, (req, res, next) => upload.single(req.user.role === 'Commerce' ? 'logo' : 'profileImage')(req, res, next), v.updateProfile, validate, account.update);

// ---- Catálogo para Client ----
router.get('/commerce-types', as('Client'), v.catalogTypes, validate, catalog.types);
router.get('/commerce', as('Client'), v.catalogCommerces, validate, catalog.commerces);
router.get('/commerce/:commerceId/catalog', as('Client'), v.idParam('commerceId'), validate, catalog.catalog);

// ---- Orders ----
router.post('/orders', as('Client'), v.createOrder, validate, orders.create);
router.get('/orders/my-orders', as('Client'), v.orderList, validate, orders.myOrders);
router.get('/orders/my-orders/:id', as('Client'), v.id, validate, orders.myOrderDetail);
router.get('/orders/commerce', as('Commerce'), loadCommerce, v.orderList, validate, orders.commerceOrders);
router.get('/orders/commerce/:id', as('Commerce'), loadCommerce, v.id, validate, orders.commerceOrderDetail);
router.patch('/orders/:id/assign-delivery', as('Commerce'), loadCommerce, v.id, validate, orders.assignDelivery);
router.get('/orders/delivery', as('Delivery'), v.orderList, validate, orders.deliveryOrders);
router.get('/orders/delivery/:id', as('Delivery'), v.id, validate, orders.deliveryOrderDetail);
router.patch('/orders/:id/complete', as('Delivery'), v.id, validate, orders.complete);

// ---- Addresses ----
router.get('/addresses', as('Client'), v.paging, validate, crud.addresses.list);
router.get('/addresses/:id', as('Client'), v.id, validate, crud.addresses.get);
router.post('/addresses', as('Client'), v.address, validate, crud.addresses.create);
router.put('/addresses/:id', as('Client'), v.id, v.address, validate, crud.addresses.update);
router.delete('/addresses/:id', as('Client'), v.id, validate, crud.addresses.remove);

// ---- Favorites ----
router.get('/favorites', as('Client'), v.paging, validate, crud.favorites.list);
router.post('/favorites', as('Client'), v.favorite, validate, crud.favorites.add);
router.delete('/favorites/:commerceId', as('Client'), v.idParam('commerceId'), validate, crud.favorites.remove);

// ---- Categories ----
router.get('/categories', as('Commerce'), loadCommerce, v.paging, validate, crud.categories.list);
router.get('/categories/:id', as('Commerce'), loadCommerce, v.id, validate, crud.categories.get);
router.post('/categories', as('Commerce'), loadCommerce, v.category, validate, crud.categories.create);
router.put('/categories/:id', as('Commerce'), loadCommerce, v.id, v.category, validate, crud.categories.update);
router.delete('/categories/:id', as('Commerce'), loadCommerce, v.id, validate, crud.categories.remove);

// ---- Products ----
router.get('/products', as('Commerce'), loadCommerce, v.paging, validate, crud.products.list);
router.get('/products/:id', as('Commerce'), loadCommerce, v.id, validate, crud.products.get);
router.post('/products', as('Commerce'), loadCommerce, file('image'), v.product, validate, crud.products.create);
router.put('/products/:id', as('Commerce'), loadCommerce, file('image'), v.id, v.product, validate, crud.products.update);
router.delete('/products/:id', as('Commerce'), loadCommerce, v.id, validate, crud.products.remove);

// ---- Admin ----
router.get('/admin/dashboard', as('Admin'), admin.dashboard);
router.get('/admin/users/clients', as('Admin'), v.adminList, validate, admin.clients);
router.get('/admin/users/deliveries', as('Admin'), v.adminList, validate, admin.deliveries);
router.get('/admin/users/commerces', as('Admin'), v.adminList, validate, admin.commerces);
router.get('/admin/users/admins', as('Admin'), v.adminList, validate, admin.admins);
router.post('/admin/users/admins', as('Admin'), v.adminCreate, validate, admin.createAdmin);
router.put('/admin/users/admins/:id', as('Admin'), v.id, v.adminUpdate, validate, admin.updateAdmin);
router.patch('/admin/users/:id/status', as('Admin'), v.id, v.userStatus, validate, admin.updateStatus);

router.get('/configurations', as('Admin'), admin.configs.list);
router.get('/configurations/:key', as('Admin'), admin.configs.get);
router.put('/configurations/:key', as('Admin'), v.configUpdate, validate, admin.configs.update);

router.get('/admin/commerce-types', as('Admin'), v.paging, validate, admin.types.list);
router.get('/admin/commerce-types/:id', as('Admin'), v.id, validate, admin.types.get);
router.post('/admin/commerce-types', as('Admin'), file('icon'), v.commerceTypeCreate, validate, needFile('icon'), admin.types.create);
router.put('/admin/commerce-types/:id', as('Admin'), file('icon'), v.id, v.commerceTypeUpdate, validate, admin.types.update);
router.delete('/admin/commerce-types/:id', as('Admin'), v.id, validate, admin.types.remove);

module.exports = router;
