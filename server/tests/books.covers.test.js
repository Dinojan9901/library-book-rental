const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const { createApp } = require('../src/app');
const Book = require('../src/models/Book');
const { MAX_COVER_BYTES } = require('../src/middleware/uploadCover');
const { detectImageType } = require('../src/utils/imageType');
const { BUCKET_NAME } = require('../src/services/coverStorage');

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const tokenFor = (role) =>
  jwt.sign({ sub: new mongoose.Types.ObjectId().toString(), role }, process.env.JWT_SECRET, { expiresIn: '1h' });

const bookFields = {
  title: 'Dune',
  author: 'Frank Herbert',
  description: 'A desert planet and a fight over its spice.',
  category: 'Fiction',
  formats: JSON.stringify([
    { format: 'Paperback', copies: 2 },
    { format: 'E-Book', copies: 1 },
  ]),
};

let app;

beforeAll(async () => {
  await Book.init();
});

beforeEach(() => {
  app = createApp();
});

function postBook({ token = tokenFor('admin'), cover = PNG_1X1, contentType = 'image/png', fields = {} } = {}) {
  const req = request(app).post('/api/books');
  if (token) req.set('Authorization', `Bearer ${token}`);
  for (const [name, value] of Object.entries({ ...bookFields, ...fields })) {
    if (value !== undefined) req.field(name, value);
  }
  if (cover) req.attach('cover', cover, { filename: 'cover.png', contentType });
  return req;
}

const storedCovers = () => mongoose.connection.db.collection(`${BUCKET_NAME}.files`).find().toArray();

describe('POST /api/books (admin upload with a cover)', () => {
  test('creates the book and stores the cover in GridFS', async () => {
    const res = await postBook();

    expect(res.status).toBe(201);
    expect(res.body.book).toMatchObject({
      title: 'Dune',
      category: 'Fiction',
      formats: [
        { format: 'Paperback', copies: 2 },
        { format: 'E-Book', copies: 1 },
      ],
      available: true,
      coverUrl: `/api/books/${res.body.book.id}/cover`,
    });

    const covers = await storedCovers();
    expect(covers).toHaveLength(1);
    expect(covers[0].metadata.contentType).toBe('image/png');
    expect(covers[0].length).toBe(PNG_1X1.length);
  });

  test('401 without a token, 403 for a non-admin, and nothing is stored', async () => {
    expect((await postBook({ token: null })).status).toBe(401);
    expect((await postBook({ token: tokenFor('user') })).status).toBe(403);
    expect(await storedCovers()).toHaveLength(0);
  });

  test('400 when the cover is missing', async () => {
    const res = await postBook({ cover: null });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/cover image is required/);
  });

  test('400 when the file only pretends to be an image', async () => {
    const res = await postBook({ cover: Buffer.from('this is not an image'), contentType: 'image/png' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/JPEG, PNG or WebP/);
    expect(await storedCovers()).toHaveLength(0);
  });

  test('413 when the cover is over 2 MB', async () => {
    const tooBig = Buffer.concat([PNG_1X1, Buffer.alloc(MAX_COVER_BYTES)]);
    const res = await postBook({ cover: tooBig });

    expect(res.status).toBe(413);
    expect(res.body.error.message).toMatch(/2 MB or smaller/);
    expect(await storedCovers()).toHaveLength(0);
  });

  test.each([
    ['formats that are not JSON', { formats: '[oops' }],
    ['the same format twice', { formats: JSON.stringify([{ format: 'Paperback', copies: 1 }, { format: 'Paperback', copies: 2 }]) }],
    ['negative copies', { formats: JSON.stringify([{ format: 'Paperback', copies: -1 }]) }],
    ['an unknown category', { category: 'Poetry' }],
    ['a missing title', { title: undefined }],
  ])('400 for %s, and nothing is stored', async (_label, fields) => {
    const res = await postBook({ fields });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
    expect(await storedCovers()).toHaveLength(0);
  });

  test('if saving the book fails, the stored cover is deleted (no orphan files)', async () => {
    const createSpy = jest.spyOn(Book, 'create').mockRejectedValueOnce(new Error('database down'));
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await postBook();

    expect(res.status).toBe(500);
    expect(await storedCovers()).toHaveLength(0);
    createSpy.mockRestore();
    errorSpy.mockRestore();
  });
});

describe('GET /api/books/:id/cover', () => {
  test('streams the exact image back with the right headers', async () => {
    const { body } = await postBook();
    const res = await request(app).get(body.book.coverUrl);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['content-length']).toBe(String(PNG_1X1.length));
    expect(res.headers['cache-control']).toBe('public, max-age=86400');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(Buffer.compare(res.body, PNG_1X1)).toBe(0);
  });

  test('404 for a book that does not exist', async () => {
    const res = await request(app).get(`/api/books/${new mongoose.Types.ObjectId()}/cover`);
    expect(res.status).toBe(404);
  });

  test('404 for a book without a cover', async () => {
    const book = await Book.create({
      title: 'No Cover',
      author: 'Someone',
      description: 'No picture.',
      category: 'Academic',
      formats: [{ format: 'Hardcover', copies: 1 }],
    });
    const res = await request(app).get(`/api/books/${book.id}/cover`);
    expect(res.status).toBe(404);
  });

  test('400 for an id that is not a MongoDB id', async () => {
    expect((await request(app).get('/api/books/not-an-id/cover')).status).toBe(400);
  });
});

describe('GET /api/books/:id', () => {
  test('returns the book', async () => {
    const { body } = await postBook();
    const res = await request(app).get(`/api/books/${body.book.id}`);

    expect(res.status).toBe(200);
    expect(res.body.book).toEqual(body.book);
  });

  test('404 when it does not exist, 400 for a bad id', async () => {
    expect((await request(app).get(`/api/books/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
    expect((await request(app).get('/api/books/not-an-id')).status).toBe(400);
  });
});

describe('detectImageType (checks the file bytes, not the name)', () => {
  test.each([
    ['JPEG', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'],
    ['PNG', PNG_1X1, 'image/png'],
    ['WebP', Buffer.from('RIFF0000WEBPVP8 ', 'ascii'), 'image/webp'],
    ['GIF (not allowed)', Buffer.from('GIF89a', 'ascii'), null],
    ['SVG text (not allowed)', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), null],
    ['an empty file', Buffer.alloc(0), null],
  ])('%s', (_label, bytes, expected) => {
    expect(detectImageType(bytes)).toBe(expected);
  });
});
