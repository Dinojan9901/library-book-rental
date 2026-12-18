const mongoose = require('mongoose');
const { FORMATS } = require('./constants');

const { ObjectId } = mongoose.Schema.Types;
const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const orderItemSchema = new mongoose.Schema(
  {
    book: { type: ObjectId, ref: 'Book', required: true },
    // title and feePerCopy are copied at checkout, so old orders stay right if a book or the fee changes later.
    title: { type: String, required: true },
    format: { type: String, enum: FORMATS, required: true },
    quantity: { type: Number, required: true, min: 1, validate: wholeNumber },
    feePerCopy: { type: Number, required: true, min: 0, validate: wholeNumber },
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
    totalFee: { type: Number, required: true, min: 0, validate: wholeNumber },
    orderDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true },
);

rentalOrderSchema.index({ user: 1, orderDate: -1 });

module.exports = mongoose.model('RentalOrder', rentalOrderSchema);
