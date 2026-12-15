const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/token');

const BEARER_PREFIX = 'Bearer ';

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith(BEARER_PREFIX)) {
    throw new AppError(401, 'Please log in first');
  }

  let payload;
  try {
    payload = verifyToken(header.slice(BEARER_PREFIX.length));
  } catch {
    throw new AppError(401, 'Your session is invalid or has expired. Please log in again.');
  }

  req.user = { id: payload.sub, role: payload.role };
  next();
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    throw new AppError(403, 'Only an admin can do this');
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
