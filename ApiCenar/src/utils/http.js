class ApiError extends Error {
  constructor(status, message, errors) { super(message); this.status = status; this.errors = errors; }
}
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function paging(req, sortable, defSort = 'createdAt', defDir = 'desc') {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize, 10) || 10, 1), 100);
  const sortBy = sortable.includes(req.query.sortBy) ? req.query.sortBy : defSort;
  const dir = String(req.query.sortDirection || defDir).toLowerCase() === 'asc' ? 1 : -1;
  return { page, pageSize, skip: (page - 1) * pageSize, sort: { [sortBy]: dir, _id: 1 } };
}
const pageResult = (items, total, p) => ({ items, page: p.page, pageSize: p.pageSize, totalItems: total, totalPages: Math.ceil(total / p.pageSize) });

module.exports = { ApiError, asyncHandler, esc, paging, pageResult };
