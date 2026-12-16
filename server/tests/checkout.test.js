const crypto = require('node:crypto');
const request = require('supertest');

const { createApp } = require('../src/app');
const Book = require('../src/models/Book');
const Cart = require('../src/models/Cart');
const RentalOrder = require('../src/models/RentalOrder');
const User = require('../src/models/User');
const mailer = require('../src/services/mailer');
const { env } = require('../src/config/env');
const { signToken } = require('../src/utils/token');

const FEE = env.rentalFeePerBook;
const DAY_MS = 24 * 60 * 60 * 1000;

let app;
let books;

async function makeUser(name = 'Reader') {
  const user = await User.create({
    name,
    email: `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@example.com`,
    passwordHash: 'not-a-real-hash',
  });
  return { user, auth: `Bearer ${signToken(user)}` };
}

const addItem = (who, bookId, format, quantity = 1) =>
  request(app).post('/api/cart/items').set('Authorization', who.auth).send({ bookId, format, quantity });
const checkout = (who) => request(app).post('/api/orders').set('Authorization', who.auth);
const copiesLeft = async (bookId, format) =>
  (await Book.findById(bookId).lean()).formats.find((item) => item.format === format).copies;

beforeEach(async () => {
  app = createApp();
  const [dune, maus, lastCopy] = await Book.create([
    {
      title: 'Dune',
      author: 'Frank Herbert',
      description: 'A desert planet and a fight over spice.',
      category: 'Fiction',
      formats: [
        { format: 'Paperback', copies: 3 },
        { format: 'E-Book', copies: 2 },
      ],
    },
    {
      title: 'Maus',
      author: 'Art Spiegelman',
      description: 'A Holocaust story drawn as a comic.',
      category: 'Comics',
      formats: [{ format: 'Hardcover', copies: 2 }],
    },
    {
      title: 'The Last Copy',
      author: 'A. Writer',
      description: 'Only one copy is left in the library.',
      category: 'Fiction',
      formats: [{ format: 'Paperback', copies: 1 }],
    },
  ]);
  books = { dune: dune.id, maus: maus.id, lastCopy: lastCopy.id };
});

describe('POST /api/orders (checkout)', () => {
  test('401 when not logged in', async () => {
    expect((await request(app).post('/api/orders')).status).toBe(401);
  });

  test('400 when the cart is empty', async () => {
    const res = await checkout(await makeUser());
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Your cart is empty');
  });

  test('creates the order, takes the copies, empties the cart and sends the email', async () => {
    const reader = await makeUser();
    await addItem(reader, books.dune, 'Paperback', 2);
    await addItem(reader, books.maus, 'Hardcover', 1);

    const res = await checkout(reader);

    expect(res.status).toBe(201);
    const { order } = res.body;
    expect(order.items).toEqual([
      { bookId: books.dune, title: 'Dune', format: 'Paperback', quantity: 2, feePerCopy: FEE, lineFee: 2 * FEE },
      { bookId: books.maus, title: 'Maus', format: 'Hardcover', quantity: 1, feePerCopy: FEE, lineFee: FEE },
    ]);
    expect(order.totalFee).toBe(3 * FEE);
    expect(new Date(order.dueDate) - new Date(order.orderDate)).toBe(env.rentalDays * DAY_MS);
    expect(order.emailSent).toBe(true);

    expect(await copiesLeft(books.dune, 'Paperback')).toBe(1);
    expect(await copiesLeft(books.maus, 'Hardcover')).toBe(1);
    expect((await Cart.findOne({ user: reader.user.id })).items).toHaveLength(0);

    const saved = await RentalOrder.findById(order.id);
    expect(String(saved.user)).toBe(reader.user.id);
    expect(saved.emailSent).toBe(true);
  });

  test('is all-or-nothing: one short item means a 409 naming it, and nothing is taken', async () => {
    const reader = await makeUser();
    await addItem(reader, books.dune, 'Paperback', 2);
    await addItem(reader, books.maus, 'Hardcover', 2);
    await Book.updateOne({ _id: books.maus }, { $set: { 'formats.0.copies': 1 } });

    const res = await checkout(reader);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Not enough copies of "Maus" (Hardcover): you asked for 2, 1 left');
    expect(res.body.error.details).toMatchObject({ title: 'Maus', requested: 2, available: 1 });
    expect(await copiesLeft(books.dune, 'Paperback')).toBe(3);
    expect(await copiesLeft(books.maus, 'Hardcover')).toBe(1);
    expect(await RentalOrder.countDocuments()).toBe(0);
    expect((await Cart.findOne({ user: reader.user.id })).items).toHaveLength(2);
  });

  test('five readers race for the last copy: exactly one gets it', async () => {
    const readers = await Promise.all([1, 2, 3, 4, 5].map((n) => makeUser(`Reader${n}`)));
    for (const reader of readers) {
      await addItem(reader, books.lastCopy, 'Paperback');
    }

    const results = await Promise.all(readers.map(checkout));

    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(await copiesLeft(books.lastCopy, 'Paperback')).toBe(0);
    expect(await RentalOrder.countDocuments()).toBe(1);
  });

  test('two checkouts of the same cart at once make only one order', async () => {
    const reader = await makeUser();
    await addItem(reader, books.dune, 'Paperback', 1);

    const results = await Promise.all([checkout(reader), checkout(reader)]);

    expect(results.map((res) => res.status).sort()).toEqual([201, 400]);
    expect(await copiesLeft(books.dune, 'Paperback')).toBe(2);
    expect(await RentalOrder.countDocuments()).toBe(1);
  });

  test('a failed email does not fail the order', async () => {
    const sendSpy = jest.spyOn(mailer, 'sendOrderConfirmation').mockRejectedValueOnce(new Error('SMTP is down'));
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const reader = await makeUser();
    await addItem(reader, books.dune, 'E-Book', 1);

    const res = await checkout(reader);

    expect(res.status).toBe(201);
    expect(res.body.order.emailSent).toBe(false);
    expect((await RentalOrder.findById(res.body.order.id)).emailSent).toBe(false);
    expect(await copiesLeft(books.dune, 'E-Book')).toBe(1);
    sendSpy.mockRestore();
    errorSpy.mockRestore();
  });

  test('the email goes to the reader, with the saved order', async () => {
    const sendSpy = jest.spyOn(mailer, 'sendOrderConfirmation');
    const reader = await makeUser('Nimal');
    await addItem(reader, books.maus, 'Hardcover', 1);

    const res = await checkout(reader);

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const [order, user] = sendSpy.mock.calls[0];
    expect(String(order._id)).toBe(res.body.order.id);
    expect(user).toMatchObject({ name: 'Nimal', email: reader.user.email });
    sendSpy.mockRestore();
  });

  test('the order keeps the title it was rented under, even if the book is renamed later', async () => {
    const reader = await makeUser();
    await addItem(reader, books.dune, 'Paperback', 1);
    const { order } = (await checkout(reader)).body;

    await Book.updateOne({ _id: books.dune }, { title: 'Dune (New Edition)' });

    const res = await request(app).get(`/api/orders/${order.id}`).set('Authorization', reader.auth);
    expect(res.body.order.items[0].title).toBe('Dune');
  });
});

describe('GET /api/orders', () => {
  test('lists only my orders, newest first', async () => {
    const reader = await makeUser();
    const other = await makeUser('Other');
    await addItem(reader, books.dune, 'Paperback', 1);
    const first = (await checkout(reader)).body.order;
    await addItem(reader, books.maus, 'Hardcover', 1);
    const second = (await checkout(reader)).body.order;
    await addItem(other, books.dune, 'E-Book', 1);
    await checkout(other);

    const res = await request(app).get('/api/orders').set('Authorization', reader.auth);

    expect(res.status).toBe(200);
    expect(res.body.orders.map((order) => order.id)).toEqual([second.id, first.id]);
  });

  test("one order: mine is 200, someone else's is 404, a bad id is 400", async () => {
    const reader = await makeUser();
    const other = await makeUser('Other');
    await addItem(reader, books.dune, 'Paperback', 1);
    const { order } = (await checkout(reader)).body;

    const mine = await request(app).get(`/api/orders/${order.id}`).set('Authorization', reader.auth);
    const theirs = await request(app).get(`/api/orders/${order.id}`).set('Authorization', other.auth);
    const bad = await request(app).get('/api/orders/abc').set('Authorization', reader.auth);

    expect(mine.status).toBe(200);
    expect(mine.body.order).toEqual(order);
    expect(theirs.status).toBe(404);
    expect(bad.status).toBe(400);
  });
});
