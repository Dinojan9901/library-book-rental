const mongoose = require('mongoose');
const { FORMATS } = require('./constants');

const { ObjectId } = mongoose.Schema.Types;
const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

// Each item keeps its own _id, so the client can say
// PATCH /api/cart/items/:itemId or DELETE /api/cart/items/:itemId.
const cartItemSchema = new mongoose.Schema({
  book: { type: ObjectId, ref: 'Book', required: true },
  format: { type: String, enum: FORMATS, required: true },
  quantity: { type: Number, required: true, min: 1, validate: wholeNumber },
});

// A cart belongs to EITHER a logged-in user OR a guest (a random guestId the
// browser keeps in localStorage and sends in the X-Guest-Id header), never both.
const cartSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', default: null },
    guestId: { type: String, default: null, maxlength: 64 },
    items: { type: [cartItemSchema], default: [] },
    // Guest carts only: the time after which MongoDB deletes the cart (see the TTL index).
    // Null for user carts, which are kept.
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true },
);

cartSchema.pre('validate', function checkOwner() {
  const hasUser = Boolean(this.user);
  const hasGuest = Boolean(this.guestId);
  if (hasUser === hasGuest) {
    this.invalidate('user', 'A cart must belong to a user or a guest, not both or neither');
  }
});

// At most one cart per user, and one per guest.
// These are PARTIAL indexes: they only include carts where the field really holds a value.
// A plain unique index would count every guest cart's user: null as the same value,
// so the second guest cart would be rejected as a duplicate.
cartSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } },
);
cartSchema.index(
  { guestId: 1 },
  { unique: true, partialFilterExpression: { guestId: { $type: 'string' } } },
);

// TTL index: MongoDB's background job deletes a cart once expiresAt has passed.
// User carts have expiresAt: null, and TTL ignores documents without a date, so they stay.
cartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Cart', cartSchema);
