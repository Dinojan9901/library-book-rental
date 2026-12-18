const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/token');

const BEARER_PREFIX = 'Bearer ';

// null means no Authorization header. A bad or expired token is a 401, never "no user",
// so a broken login can't quietly fall back to a guest cart.
function readUser(req) {
  const header = req.headers.authorization;
  if (!header) {
    return null;
  }
  if (!header.startsWith(BEARER_PREFIX)) {
    throw new AppError(401, 'Please log in first');
  }

  let payload;
  try {
    payload = verifyToken(header.slice(BEARER_PREFIX.length));
  } catch {
    throw new AppError(401, 'Your session is invalid or has expired. Please log in again.');
  }
  return { id: payload.sub, role: payload.role };
}

function requireAuth(req, res, next) {
  const user = readUser(req);
  if (!user) {
    throw new AppError(401, 'Please log in first');
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    throw new AppError(403, 'Only an admin can do this');
  }
  next();
}

module.exports = { readUser, requireAuth, requireAdmin };
