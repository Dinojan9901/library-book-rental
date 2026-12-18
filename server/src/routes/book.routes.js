const express = require('express');
const { pipeline } = require('node:stream/promises');

const Book = require('../models/Book');
const AppError = require('../utils/AppError');
const validate = require('../middleware/validate');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { uploadCover } = require('../middleware/uploadCover');
const { detectImageType } = require('../utils/imageType');
const { saveCover, findCover, openCoverStream, deleteCover } = require('../services/coverStorage');
const { listBooks, publicBook } = require('../services/catalog');
const { createBookSchema, listBooksQuery } = require('../validators/book.schemas');

const router = express.Router();

router.get('/', validate({ query: listBooksQuery }), async (req, res) => {
  res.json(await listBooks(req.validated.query));
});

router.get('/:id', async (req, res) => {
  const book = await Book.findById(req.params.id).lean();
  if (!book) {
    throw new AppError(404, 'Book not found');
  }
  res.json({ book: publicBook(book) });
});

router.get('/:id/cover', async (req, res) => {
  const book = await Book.findById(req.params.id).select('coverFileId').lean();
  const file = book?.coverFileId ? await findCover(book.coverFileId) : null;
  if (!file) {
    throw new AppError(404, 'Cover not found');
  }

  res.set({
    'Content-Type': file.metadata.contentType,
    'Content-Length': String(file.length),
    'Cache-Control': 'public, max-age=86400',
    // Helmet blocks cross-origin images by default, and the React app runs on another port.
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  await pipeline(openCoverStream(file._id), res);
});

router.post(
  '/',
  requireAuth,
  requireAdmin,
  uploadCover,
  validate({ body: createBookSchema }),
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'A cover image is required (form field "cover")');
    }
    const contentType = detectImageType(req.file.buffer);
    if (!contentType) {
      throw new AppError(400, 'The cover must be a JPEG, PNG or WebP image');
    }

    const coverFileId = await saveCover({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      contentType,
    });

    try {
      const book = await Book.create({ ...req.validated.body, coverFileId });
      res.status(201).json({ book: publicBook(book) });
    } catch (err) {
      // Don't leave an orphan cover in GridFS when the book can't be saved.
      await deleteCover(coverFileId);
      throw err;
    }
  },
);

module.exports = router;
