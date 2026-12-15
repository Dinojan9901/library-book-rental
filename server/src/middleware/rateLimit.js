const { rateLimit } = require('express-rate-limit');

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;

function createAuthLimiter() {
  return rateLimit({
    windowMs: AUTH_WINDOW_MS,
    limit: AUTH_MAX_ATTEMPTS,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { message: 'Too many attempts. Please try again in 15 minutes.' } },
  });
}

module.exports = { createAuthLimiter, AUTH_MAX_ATTEMPTS };
