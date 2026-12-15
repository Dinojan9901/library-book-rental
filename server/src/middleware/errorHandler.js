const { ZodError } = require('zod');
const AppError = require('../utils/AppError');

// Every error response has the same shape: { error: { message, details? } }

function notFound(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl}` } });
}

// Express knows this is the error handler because it has 4 arguments.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { message: err.message, details: err.details } });
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    return res.status(400).json({ error: { message: 'Validation failed', details } });
  }

  // A Mongoose model rule was broken, e.g. copies: 1.5 (Zod normally catches bad input first)
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((issue) => ({ path: issue.path, message: issue.message }));
    return res.status(400).json({ error: { message: 'Validation failed', details } });
  }

  // A bad MongoDB id, e.g. GET /api/books/not-an-id
  if (err.name === 'CastError') {
    return res.status(400).json({ error: { message: `Invalid ${err.path}` } });
  }

  // A unique index was broken, e.g. registering the same email twice
  if (err.code === 11000) {
    return res.status(409).json({ error: { message: 'Duplicate value', details: err.keyValue } });
  }

  // Broken JSON in the request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON' } });
  }

  // Anything else is a bug: log it, but don't leak details to the client.
  console.error(err);
  return res.status(500).json({ error: { message: 'Something went wrong' } });
}

module.exports = { notFound, errorHandler };
