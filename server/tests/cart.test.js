const crypto = require('node:crypto');
const request = require('supertest');

const { createApp } = require('../src/app');
const Book = require('../src/models/Book');
const Cart = require('../src/models/Cart');
const User = require('../src/models/User');
const { env } = require('../src/config/env');
const { signToken } = require('../src/utils/token');

const FEE = env.rentalFeePerBook;
const DAY_MS = 24 * 60 * 60 * 1000;

let app;
let books;
let reader;
let guestId;

async function makeUser(name) {
  const user = await User.create({
    name,
    email: `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@example.com`,
    passwordHash: 'not-a-real-hash',
  });
  return { user, auth: `Bearer ${signToken(user)}` };
}

const asGuest = (req, id = guestId) => req.set('X-Guest-Id', id);
const asUser = (req, who = reader) => req.set('Authorization', who.auth);

const getCart = (as) => as(request(app).get('/api/cart'));
const addItem = (as, body) => as(request(app).post('/api/cart/items')).send(body);
const updateItem = (as, itemId, body) => as(request(app).patch(`/api/cart/items/${itemId}`)).send(body);
const removeItem = (as, itemId) => as(request(app).delete(`/api/cart/items/${itemId}`));
const merge = (req) => req(request(app).post('/api/cart/merge'));

beforeEach(async () => {
  app = createApp();
  guestId = crypto.randomUUID();
  reader = await makeUser('Reader');
  const [maus, dune] = await Book.create([
    {
      title: 'Maus',
      author: 'Art Spiegelman',
      description: 'A Holocaust story drawn as a comic.',
      category: 'Comics',
      formats: [
        { format: 'Hardcover', copies: 2 },
        { format: 'Paperback', copies: 0 },
      ],
    },
    {
      title: 'Dune',
      author: 'Frank Herbert',
      description: 'A desert planet and a fight over spice.',
      category: 'Fiction',
      formats: [
        { format: 'Paperback', copies: 3 },
        { format: 'E-Book', copies: 1 },
      ],
    },
  ]);
  books = { maus: maus.id, dune: dune.id };
});

describe('who owns the cart', () => {
  test('401 with neither a token nor an X-Guest-Id', async () => {
    const res = await request(app).get('/api/cart');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/X-Guest-Id/);
  });

  test('400 when X-Guest-Id is not a UUID', async () => {
    expect((await getCart((req) => asGuest(req, '12345'))).status).toBe(400);
  });

  test('a bad token is 401, even with an X-Guest-Id (no silent switch to the guest cart)', async () => {
    const res = await getCart((req) => asGuest(req).set('Authorization', 'Bearer not-a-token'));
    expect(res.status).toBe(401);
  });

  test('a guest and a user have separate carts', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback' });
    expect((await getCart(asGuest)).body.cart.items).toHaveLength(1);
    expect((await getCart(asUser)).body.cart.items).toHaveLength(0);
  });

  test('the guest id is not case-sensitive', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback' });
    const res = await getCart((req) => asGuest(req, guestId.toUpperCase()));
    expect(res.body.cart.items).toHaveLength(1);
  });
});

describe('GET /api/cart', () => {
  test('an empty cart before anything is added, without creating a cart', async () => {
    const res = await getCart(asGuest);
    expect(res.status).toBe(200);
    expect(res.body.cart).toEqual({ items: [], totalQuantity: 0, totalFee: 0 });
    expect(await Cart.countDocuments()).toBe(0);
  });
});

describe('POST /api/cart/items', () => {
  test('adds a book in the chosen format, with the fee and totals', async () => {
    const res = await addItem(asGuest, { bookId: books.dune, format: 'Paperback', quantity: 2 });

    expect(res.status).toBe(200);
    expect(res.body.cart.items).toEqual([
      {
        id: expect.any(String),
        bookId: books.dune,
        title: 'Dune',
        author: 'Frank Herbert',
        coverUrl: null,
        format: 'Paperback',
        quantity: 2,
        copiesAvailable: 3,
        feePerCopy: FEE,
        lineFee: 2 * FEE,
      },
    ]);
    expect(res.body.cart).toMatchObject({ totalQuantity: 2, totalFee: 2 * FEE });
  });

  test('quantity defaults to 1', async () => {
    const res = await addItem(asGuest, { bookId: books.dune, format: 'Paperback' });
    expect(res.body.cart.items[0].quantity).toBe(1);
  });

  test('adding the same book and format again adds to the same line', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback' });
    const res = await addItem(asGuest, { bookId: books.dune, format: 'Paperback', quantity: 2 });
    expect(res.body.cart.items).toHaveLength(1);
    expect(res.body.cart.items[0].quantity).toBe(3);
  });

  test('the same book in another format is a separate line', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback' });
    const res = await addItem(asGuest, { bookId: books.dune, format: 'E-Book' });
    expect(res.body.cart.items.map((item) => item.format)).toEqual(['Paperback', 'E-Book']);
  });

  test('404 for a book that does not exist', async () => {
    const res = await addItem(asGuest, { bookId: '000000000000000000000000', format: 'Paperback' });
    expect(res.status).toBe(404);
  });

  test('400 when the book does not come in that format', async () => {
    const res = await addItem(asGuest, { bookId: books.maus, format: 'E-Book' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('"Maus" is not available as E-Book');
  });

  test.each([
    ['no format', { quantity: 1 }],
    ['an unknown format', { format: 'Audiobook' }],
    ['quantity 0', { format: 'Paperback', quantity: 0 }],
    ['quantity 1.5', { format: 'Paperback', quantity: 1.5 }],
  ])('400 for %s', async (_label, body) => {
    const res = await addItem(asGuest, { bookId: books.dune, ...body });
    expect(res.status).toBe(400);
  });

  test('400 for a bookId that is not an id', async () => {
    expect((await addItem(asGuest, { bookId: 'abc', format: 'Paperback' })).status).toBe(400);
  });

  test('409 when asking for more copies than exist, counting what is already in the cart', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback', quantity: 2 });
    const res = await addItem(asGuest, { bookId: books.dune, format: 'Paperback', quantity: 2 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Only 3 copies of "Dune" (Paperback) left');
    expect(res.body.error.details).toMatchObject({ requested: 4, available: 3 });
    expect((await getCart(asGuest)).body.cart.items[0].quantity).toBe(2);
  });

  test('409 when that format has no copies left', async () => {
    const res = await addItem(asGuest, { bookId: books.maus, format: 'Paperback' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('No copies of "Maus" (Paperback) are left');
  });

  test('a guest cart expires 7 days after its last change; a user cart never expires', async () => {
    const before = Date.now();
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback' });
    await addItem(asUser, { bookId: books.dune, format: 'Paperback' });

    const guestCart = await Cart.findOne({ guestId });
    const expiresIn = guestCart.expiresAt.getTime() - before;
    expect(expiresIn).toBeGreaterThanOrEqual(7 * DAY_MS);
    expect(expiresIn).toBeLessThan(7 * DAY_MS + 60_000);
    expect((await Cart.findOne({ user: reader.user.id })).expiresAt).toBeNull();
  });
});

describe('PATCH /api/cart/items/:itemId', () => {
  let itemId;
  beforeEach(async () => {
    itemId = (await addItem(asGuest, { bookId: books.dune, format: 'Paperback' })).body.cart.items[0].id;
  });

  test('sets the quantity', async () => {
    const res = await updateItem(asGuest, itemId, { quantity: 3 });
    expect(res.status).toBe(200);
    expect(res.body.cart).toMatchObject({ totalQuantity: 3, totalFee: 3 * FEE });
  });

  test('409 above the copies available', async () => {
    expect((await updateItem(asGuest, itemId, { quantity: 4 })).status).toBe(409);
  });

  test('400 for quantity 0 (remove the item instead)', async () => {
    expect((await updateItem(asGuest, itemId, { quantity: 0 })).status).toBe(400);
  });

  test("404 for an item in someone else's cart", async () => {
    expect((await updateItem(asUser, itemId, { quantity: 2 })).status).toBe(404);
  });

  test('400 for an item id that is not an id', async () => {
    expect((await updateItem(asGuest, 'abc', { quantity: 2 })).status).toBe(400);
  });
});

describe('DELETE /api/cart/items/:itemId', () => {
  test('removes the line; removing it again is 404', async () => {
    await addItem(asGuest, { bookId: books.maus, format: 'Hardcover' });
    const cart = (await addItem(asGuest, { bookId: books.dune, format: 'Paperback' })).body.cart;
    const duneLine = cart.items.find((item) => item.title === 'Dune');

    const res = await removeItem(asGuest, duneLine.id);
    expect(res.status).toBe(200);
    expect(res.body.cart.items.map((item) => item.title)).toEqual(['Maus']);
    expect((await removeItem(asGuest, duneLine.id)).status).toBe(404);
  });
});

describe('POST /api/cart/merge', () => {
  test('401 when not logged in, 400 without an X-Guest-Id', async () => {
    expect((await merge(asGuest)).status).toBe(401);
    expect((await merge(asUser)).status).toBe(400);
  });

  test('adds the guest items to the user cart, sums the same book and format, caps at the copies, deletes the guest cart', async () => {
    await addItem(asUser, { bookId: books.dune, format: 'Paperback', quantity: 2 });
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback', quantity: 2 });
    await addItem(asGuest, { bookId: books.maus, format: 'Hardcover', quantity: 1 });

    const res = await merge((req) => asUser(asGuest(req)));

    expect(res.status).toBe(200);
    const quantities = Object.fromEntries(res.body.cart.items.map((item) => [`${item.title} ${item.format}`, item.quantity]));
    expect(quantities).toEqual({ 'Dune Paperback': 3, 'Maus Hardcover': 1 });
    expect(await Cart.countDocuments({ guestId })).toBe(0);
  });

  test('running it twice changes nothing the second time', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'Paperback', quantity: 2 });
    const first = await merge((req) => asUser(asGuest(req)));
    const second = await merge((req) => asUser(asGuest(req)));
    expect(second.body.cart).toEqual(first.body.cart);
  });

  test('with no guest cart, it returns the user cart as it is', async () => {
    await addItem(asUser, { bookId: books.maus, format: 'Hardcover' });
    const res = await merge((req) => asUser(asGuest(req)));
    expect(res.body.cart.items.map((item) => item.title)).toEqual(['Maus']);
  });

  test('a book whose copies ran out after the guest added it is left out', async () => {
    await addItem(asGuest, { bookId: books.dune, format: 'E-Book' });
    await Book.updateOne({ _id: books.dune, 'formats.format': 'E-Book' }, { $set: { 'formats.$.copies': 0 } });

    const res = await merge((req) => asUser(asGuest(req)));
    expect(res.body.cart.items).toEqual([]);
  });
});
