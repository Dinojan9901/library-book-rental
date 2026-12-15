const mongoose = require('mongoose');
const { FORMATS } = require('./constants');

const { ObjectId } = mongoose.Schema.Types;
const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

// The title and fee are COPIED into the order at checkout (a "snapshot").
// If a book is renamed or the fee changes later, old orders and emails still
// show what the user actually rented and paid.
const orderItemSchema = new mongoose.Schema(
  {
    book: { type: ObjectId, ref: 'Book', required: true },
    title: { type: String, required: true },
    format: { type: String, enum: FORMATS, required: true },
    quantity: { type: Number, required: true, min: 1, validate: wholeNumber },
    feePerCopy: { type: Number, required: true, min: 0, validate: wholeNumber }, // whole rupees (LKR)
  },
  { _id: false },
);

const rentalOrderSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      validate: { validator: (list) => list.length > 0, message: 'An order needs at least one item' },
    },
    totalFee: { type: Number, required: true, min: 0, validate: wholeNumber }, // whole rupees (LKR)
    orderDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    // Set to true once the confirmation email is sent. A failed email never fails the order.
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// "My orders, newest first": find by user, sorted by orderDate, in one index.
rentalOrderSchema.index({ user: 1, orderDate: -1 });

module.exports = mongoose.model('RentalOrder', rentalOrderSchema);
