// Checks the rules built into the models: validation and indexes.
const mongoose = require('mongoose');
const Book = require('../src/models/Book');
const Cart = require('../src/models/Cart');
const RentalOrder = require('../src/models/RentalOrder');

const validBook = () => ({
  title: 'Test Book',
  author: 'Test Author',
  description: 'A book used in tests.',
  category: 'Fiction',
  formats: [
    { format: 'Paperback', copies: 3 },
    { format: 'E-Book', copies: 1 },
  ],
});

// Wait until MongoDB has built every index, so the unique checks below are real.
beforeAll(async () => {
  await Promise.all([Book.init(), Cart.init(), RentalOrder.init()]);
});

describe('Book model', () => {
  test('a valid book with several formats saves', async () => {
    const book = await Book.create(validBook());
    expect(book.formats).toHaveLength(2);
  });

  test.each([
    ['no formats', { formats: [] }],
    ['the same format twice', { formats: [{ format: 'Paperback', copies: 1 }, { format: 'Paperback', copies: 2 }] }],
    ['negative copies', { formats: [{ format: 'Paperback', copies: -1 }] }],
    ['fractional copies', { formats: [{ format: 'Paperback', copies: 1.5 }] }],
    ['an unknown format', { formats: [{ format: 'Audiobook', copies: 1 }] }],
    ['an unknown category', { category: 'Poetry' }],
  ])('rejects %s', async (_label, change) => {
    await expect(Book.create({ ...validBook(), ...change })).rejects.toThrow(mongoose.Error.ValidationError);
  });
});

describe('Cart model', () => {
  const userId = () => new mongoose.Types.ObjectId();

  test('rejects a cart with no owner', async () => {
    await expect(Cart.create({})).rejects.toThrow(/user or a guest/);
  });

  test('rejects a cart with both a user and a guestId', async () => {
    await expect(Cart.create({ user: userId(), guestId: 'guest-1' })).rejects.toThrow(/user or a guest/);
  });

  test('many guest carts can exist (the partial index ignores user: null)', async () => {
    await Cart.create({ guestId: 'guest-1' });
    await expect(Cart.create({ guestId: 'guest-2' })).resolves.toBeDefined();
  });

  test('a user can have only one cart', async () => {
    const user = userId();
    await Cart.create({ user });
    await expect(Cart.create({ user })).rejects.toMatchObject({ code: 11000 });
  });

  test('a guest can have only one cart', async () => {
    await Cart.create({ guestId: 'guest-1' });
    await expect(Cart.create({ guestId: 'guest-1' })).rejects.toMatchObject({ code: 11000 });
  });

  test('a TTL index deletes guest carts after expiresAt', async () => {
    const indexes = await Cart.collection.indexes();
    const ttl = indexes.find((index) => index.key.expiresAt === 1);
    expect(ttl.expireAfterSeconds).toBe(0);
  });
});

describe('RentalOrder model', () => {
  test('rejects an order with no items', async () => {
    const order = {
      user: new mongoose.Types.ObjectId(),
      items: [],
      totalFee: 0,
      dueDate: new Date(),
    };
    await expect(RentalOrder.create(order)).rejects.toThrow(/at least one item/);
  });

  test('has an index for "my orders, newest first"', async () => {
    const indexes = await RentalOrder.collection.indexes();
    expect(indexes.some((index) => index.key.user === 1 && index.key.orderDate === -1)).toBe(true);
  });
});
