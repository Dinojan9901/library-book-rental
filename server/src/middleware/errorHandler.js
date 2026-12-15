const { ZodError } = require('zod');
const AppError = require('../utils/AppError');

function notFound(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl}` } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { message: err.message, details: err.details } });
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    return res.status(400).json({ error: { message: 'Validation failed', details } });
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((issue) => ({ path: issue.path, message: issue.message }));
    return res.status(400).json({ error: { message: 'Validation failed', details } });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: { message: `Invalid ${err.path}` } });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: { message: 'Duplicate value', details: err.keyValue } });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON' } });
  }

  console.error(err);
  return res.status(500).json({ error: { message: 'Something went wrong' } });
}

module.exports = { notFound, errorHandler };
