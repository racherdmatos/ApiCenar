const { validationResult } = require('express-validator');

function validate(req, res, next) {
  const r = validationResult(req);
  if (r.isEmpty()) return next();
  res.status(400).json({ message: 'Validation failed', errors: r.array().map((e) => ({ field: e.path, message: e.msg })) });
}
validate.requireFile = (field) => (req, res, next) =>
  (req.file ? next() : res.status(400).json({ message: 'Validation failed', errors: [{ field, message: `${field} is required` }] }));

module.exports = validate;
