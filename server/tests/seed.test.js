const request = require('supertest');
const mongoose = require('mongoose');

const { createApp } = require('../src/app');
const Book = require('../src/models/Book');
const User = require('../src/models/User');
const { BUCKET_NAME } = require('../src/services/coverStorage');
const { CATEGORIES } = require('../src/models/constants');
const { books } = require('../seed/books');
const { seed } = require('../scripts/seed');

const coverCount = () => mongoose.connection.db.collection(`${BUCKET_NAME}.files`).countDocuments();

beforeAll(async () => {
  await Promise.all([Book.init(), User.init()]);
});

beforeEach(() => {
  process.env.ADMIN_EMAIL = 'admin@example.com';
  process.env.ADMIN_PASSWORD = 'admin-password-1';
});

describe('seed script', () => {
  test('the seed data has 20+ books covering every category', () => {
    expect(books.length).toBeGreaterThanOrEqual(20);
    expect(new Set(books.map((book) => book.category))).toEqual(new Set(CATEGORIES));
  });

  test('stores every book with a PNG cover in GridFS, plus an admin account', async () => {
    const result = await seed();

    expect(result.books).toBe(books.length);
    expect(await Book.countDocuments()).toBe(books.length);
    expect(await Book.countDocuments({ coverFileId: null })).toBe(0);
    expect(await coverCount()).toBe(books.length);

    const admin = await User.findOne({ email: 'admin@example.com' });
    expect(admin.role).toBe('admin');
  }, 120_000);

  test('a seeded cover can be downloaded as an image', async () => {
    await seed();
    const book = await Book.findOne({ title: 'Maus' });

    const res = await request(createApp()).get(`/api/books/${book.id}/cover`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
  }, 120_000);

  test('running it twice gives the same result, not duplicates', async () => {
    await seed();
    await seed();

    expect(await Book.countDocuments()).toBe(books.length);
    expect(await coverCount()).toBe(books.length);
    expect(await User.countDocuments({ email: 'admin@example.com' })).toBe(1);
  }, 120_000);

  test('stops with a clear message when the admin settings are missing', async () => {
    delete process.env.ADMIN_PASSWORD;
    await expect(seed()).rejects.toThrow(/Set ADMIN_EMAIL and ADMIN_PASSWORD/);
  });
});
