const mongoose = require('mongoose');
const { FORMATS } = require('./constants');

const { ObjectId } = mongoose.Schema.Types;
const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const cartItemSchema = new mongoose.Schema({
  book: { type: ObjectId, ref: 'Book', required: true },
  format: { type: String, enum: FORMATS, required: true },
  quantity: { type: Number, required: true, min: 1, validate: wholeNumber },
});

const cartSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', default: null },
    guestId: { type: String, default: null, maxlength: 64 },
    items: { type: [cartItemSchema], default: [] },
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

// Partial unique indexes: a plain one would treat every guest cart's user: null as the same value.
cartSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } },
);
cartSchema.index(
  { guestId: 1 },
  { unique: true, partialFilterExpression: { guestId: { $type: 'string' } } },
);
// MongoDB deletes a cart once expiresAt has passed; user carts keep expiresAt null, so they stay.
cartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Cart', cartSchema);
