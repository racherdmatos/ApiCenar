const { body, param, query } = require('express-validator');

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const required = (f) => body(f).trim().notEmpty().withMessage(`${f} is required`);
const str = (f) => body(f).isString().withMessage(`${f} must be a string`).bail().trim().notEmpty().withMessage(`${f} is required`);
const mongoBody = (f) => body(f).trim().notEmpty().withMessage(`${f} is required`).bail().isMongoId().withMessage(`${f} must be a valid id`);
const mongoParam = (f = 'id') => param(f).isMongoId().withMessage(`${f} must be a valid id`);
const emailRule = (opt = false) => {
  const b = body('email');
  return (opt ? b.optional() : b).trim().notEmpty().withMessage('email is required').bail().isEmail().withMessage('email is not valid');
};
const passwordMatch = (optional = false) => [
  optional
    ? body('password').optional({ checkFalsy: true }).isLength({ min: 6 }).withMessage('password must have at least 6 characters')
    : body('password').notEmpty().withMessage('password is required').bail().isLength({ min: 6 }).withMessage('password must have at least 6 characters'),
  body('confirmPassword').custom((v, { req }) => {
    if (optional && !req.body.password) return true;
    if (!v) throw new Error('confirmPassword is required');
    if (v !== req.body.password) throw new Error('password and confirmPassword do not match');
    return true;
  }),
];
const timeRule = (f, opt = false) => (opt ? body(f).optional() : body(f)).trim().notEmpty().withMessage(`${f} is required`).bail().matches(TIME).withMessage(`${f} must have HH:mm format`);
const paging = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1'),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).withMessage('pageSize must be between 1 and 100'),
  query('sortDirection').optional().isIn(['asc', 'desc', 'ASC', 'DESC']).withMessage('sortDirection must be asc or desc'),
];

exports.paging = paging;
exports.id = [mongoParam('id')];
exports.idParam = (n) => [mongoParam(n)];

exports.login = [
  body('userNameOrEmail').isString().withMessage('userNameOrEmail is required').bail().trim().notEmpty().withMessage('userNameOrEmail is required'),
  body('password').isString().withMessage('password is required').bail().notEmpty().withMessage('password is required'),
];
const userBase = [required('firstName'), required('lastName'), required('userName'), emailRule(), required('phone'), ...passwordMatch()];
exports.registerUser = userBase;
exports.registerCommerce = [
  required('userName'), emailRule(), ...passwordMatch(), required('name'), required('phone'),
  timeRule('openingTime'), timeRule('closingTime'), mongoBody('commerceTypeId'),
];
exports.confirmEmail = [body('token').trim().notEmpty().withMessage('token is required')];
exports.forgot = [body('userNameOrEmail').trim().notEmpty().withMessage('userNameOrEmail is required')];
exports.reset = [body('token').trim().notEmpty().withMessage('token is required'), ...passwordMatch()];

exports.updateProfile = [
  body('firstName').optional().trim().notEmpty().withMessage('firstName cannot be empty'),
  body('lastName').optional().trim().notEmpty().withMessage('lastName cannot be empty'),
  body('phone').optional().trim().notEmpty().withMessage('phone cannot be empty'),
  emailRule(true),
  timeRule('openingTime', true),
  timeRule('closingTime', true),
];

exports.catalogTypes = paging;
exports.catalogCommerces = [...paging, query('commerceTypeId').optional().isMongoId().withMessage('commerceTypeId must be a valid id')];

exports.createOrder = [
  mongoBody('addressId'),
  body('items').isArray({ min: 1 }).withMessage('items must contain at least one item'),
  body('items.*.productId').isMongoId().withMessage('items.productId must be a valid id'),
  body('items.*.quantity').isInt({ gt: 0 }).withMessage('items.quantity must be greater than 0'),
];
exports.orderList = [...paging, query('status').optional().isIn(['Pending', 'InProgress', 'Completed']).withMessage('status must be Pending, InProgress or Completed')];

exports.address = [required('label'), required('street'), required('sector'), required('city'), required('reference')];
exports.favorite = [mongoBody('commerceId')];
exports.category = [required('name'), required('description')];
exports.product = [
  required('name'), required('description'),
  body('price').trim().notEmpty().withMessage('price is required').bail().isFloat({ gt: 0 }).withMessage('price must be a number greater than 0'),
  mongoBody('categoryId'),
];
exports.adminCreate = [required('firstName'), required('lastName'), required('userName'), emailRule(), required('phone'), ...passwordMatch()];
exports.adminUpdate = [required('firstName'), required('lastName'), required('userName'), emailRule(), required('phone'), ...passwordMatch(true)];
exports.userStatus = [body('isActive').isBoolean().withMessage('isActive must be a boolean')];
exports.adminList = [...paging, query('isActive').optional().isBoolean().withMessage('isActive must be a boolean')];
exports.configUpdate = [body('value').custom((v) => v !== undefined && v !== null && String(v).trim() !== '').withMessage('value is required')];
exports.commerceTypeCreate = [required('name')];
exports.commerceTypeUpdate = [required('name')];
