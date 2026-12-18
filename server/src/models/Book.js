const mongoose = require('mongoose');
const { CATEGORIES, FORMATS } = require('./constants');

const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const formatStockSchema = new mongoose.Schema(
  {
    // Called "format", not "type": Mongoose reads a "type" key as the field's data type.
    format: { type: String, enum: FORMATS, required: true },
    copies: { type: Number, required: true, min: 0, validate: wholeNumber },
  },
  { _id: false },
);

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    author: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, required: true },
    formats: {
      type: [formatStockSchema],
      validate: [
        { validator: (list) => list.length > 0, message: 'A book needs at least one format' },
        {
          validator: (list) => new Set(list.map((item) => item.format)).size === list.length,
          message: 'Each format can appear only once per book',
        },
      ],
    },
    coverFileId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

// Equality, Sort, Range order; tests/books.catalog.test.js checks them with explain().
bookSchema.index({ title: 1, _id: 1 });
bookSchema.index({ category: 1, title: 1, _id: 1 });
bookSchema.index({ 'formats.format': 1, 'formats.copies': 1 });

module.exports = mongoose.model('Book', bookSchema);
