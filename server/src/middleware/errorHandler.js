const multer = require('multer');
const { ZodError } = require('zod');
const AppError = require('../utils/AppError');
const { MAX_COVER_BYTES } = require('./uploadCover');

function notFound(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl}` } });
}

function errorHandler(err, req, res, next) {
  // A streamed cover may have sent its headers already; then only Express can end the response.
  if (res.headersSent) {
    return next(err);
  }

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

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = MAX_COVER_BYTES / (1024 * 1024);
      return res.status(413).json({ error: { message: `The cover image must be ${maxMb} MB or smaller` } });
    }
    return res.status(400).json({ error: { message: err.message, details: { field: err.field } } });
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
