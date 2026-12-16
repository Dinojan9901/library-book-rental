const AppError = require('../utils/AppError');
const { readUser } = require('./auth');
const { guestIdSchema } = require('../validators/cart.schemas');

const GUEST_HEADER = 'X-Guest-Id';

function readGuestId(req) {
  const raw = req.get(GUEST_HEADER);
  if (!raw) {
    return null;
  }
  const result = guestIdSchema.safeParse(raw);
  if (!result.success) {
    throw new AppError(400, 'X-Guest-Id must be a UUID');
  }
  return result.data;
}

function identifyCartOwner(req, res, next) {
  const user = readUser(req);
  if (user) {
    req.user = user;
    req.cartOwner = { user: user.id };
    return next();
  }

  const guestId = readGuestId(req);
  if (!guestId) {
    throw new AppError(401, 'Log in, or send an X-Guest-Id header to use a guest cart');
  }
  req.cartOwner = { guestId };
  next();
}

function requireGuestId(req, res, next) {
  const guestId = readGuestId(req);
  if (!guestId) {
    throw new AppError(400, 'Send the guest cart id in the X-Guest-Id header');
  }
  req.guestId = guestId;
  next();
}

module.exports = { identifyCartOwner, requireGuestId, GUEST_HEADER };
