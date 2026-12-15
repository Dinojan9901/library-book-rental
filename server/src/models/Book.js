const mongoose = require('mongoose');
const { CATEGORIES, FORMATS } = require('./constants');

const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

// One entry per format the library holds, each with its OWN copy count:
// a hardcover and a paperback are different things on the shelf.
// E-books have copies too: libraries buy e-book licences that lend to one reader at a time.
//
// The field is called "format", not "type", because Mongoose reads a key named
// "type" as the field's data type.
const formatStockSchema = new mongoose.Schema(
  {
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
    // The id of the cover image file in GridFS (the image bytes live there, not here).
    // The API serves it at GET /api/books/:id/cover.
    coverFileId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

// Indexes for search, filters and sorting are designed on Day 2, together with
// the catalog query, and checked with explain().

module.exports = mongoose.model('Book', bookSchema);
