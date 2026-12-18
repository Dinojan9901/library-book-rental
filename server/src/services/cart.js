const Book = require('../models/Book');
const Cart = require('../models/Cart');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');
const { coverUrlFor } = require('./catalog');

const GUEST_CART_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

function ownerFilter(owner) {
  return owner.user ? { user: owner.user } : { guestId: owner.guestId };
}

function findCart(owner) {
  return Cart.findOne(ownerFilter(owner));
}

function keepGuestCartAlive(cart) {
  if (cart.guestId) {
    cart.expiresAt = new Date(Date.now() + GUEST_CART_DAYS * DAY_MS);
  }
}

function findLine(cart, bookId, format) {
  return cart.items.find((item) => item.book.equals(bookId) && item.format === format);
}

function copiesOf(book, format) {
  return book?.formats.find((item) => item.format === format)?.copies ?? 0;
}

async function loadStock(bookId, format) {
  const book = await Book.findById(bookId).select('title formats').lean();
  if (!book) {
    throw new AppError(404, 'Book not found');
  }
  if (!book.formats.some((item) => item.format === format)) {
    throw new AppError(400, `"${book.title}" is not available as ${format}`);
  }
  return { book, copies: copiesOf(book, format) };
}

function assertEnoughCopies(book, format, requested, available) {
  if (requested <= available) {
    return;
  }
  const message =
    available === 0
      ? `No copies of "${book.title}" (${format}) are left`
      : `Only ${available} ${available === 1 ? 'copy' : 'copies'} of "${book.title}" (${format}) left`;
  throw new AppError(409, message, { bookId: String(book._id), format, requested, available });
}

async function cartView(cart) {
  const lines = cart?.items ?? [];
  const books = await Book.find({ _id: { $in: lines.map((line) => line.book) } })
    .select('title author formats coverFileId')
    .lean();
  const booksById = new Map(books.map((book) => [String(book._id), book]));

  const items = [];
  for (const line of lines) {
    const book = booksById.get(String(line.book));
    if (!book) {
      continue;
    }
    items.push({
      id: String(line._id),
      bookId: String(book._id),
      title: book.title,
      author: book.author,
      coverUrl: coverUrlFor(book),
      format: line.format,
      quantity: line.quantity,
      copiesAvailable: copiesOf(book, line.format),
      feePerCopy: env.rentalFeePerBook,
      lineFee: line.quantity * env.rentalFeePerBook,
    });
  }

  return {
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalFee: items.reduce((sum, item) => sum + item.lineFee, 0),
  };
}

async function getCart(owner) {
  return cartView(await findCart(owner));
}

async function addItem(owner, { bookId, format, quantity }) {
  const { book, copies } = await loadStock(bookId, format);
  const cart = (await findCart(owner)) || new Cart(ownerFilter(owner));

  const line = findLine(cart, bookId, format);
  const requested = (line?.quantity ?? 0) + quantity;
  assertEnoughCopies(book, format, requested, copies);

  if (line) {
    line.quantity = requested;
  } else {
    cart.items.push({ book: bookId, format, quantity });
  }
  keepGuestCartAlive(cart);
  await cart.save();
  return cartView(cart);
}

async function findCartWithLine(owner, itemId) {
  const cart = await findCart(owner);
  const line = cart?.items.id(itemId);
  if (!line) {
    throw new AppError(404, 'Cart item not found');
  }
  return { cart, line };
}

async function updateItem(owner, itemId, quantity) {
  const { cart, line } = await findCartWithLine(owner, itemId);
  const { book, copies } = await loadStock(line.book, line.format);
  assertEnoughCopies(book, line.format, quantity, copies);

  line.quantity = quantity;
  keepGuestCartAlive(cart);
  await cart.save();
  return cartView(cart);
}

async function removeItem(owner, itemId) {
  const { cart, line } = await findCartWithLine(owner, itemId);
  cart.items.pull(line._id);
  keepGuestCartAlive(cart);
  await cart.save();
  return cartView(cart);
}

async function mergeGuestCart(userId, guestId) {
  const guestCart = await Cart.findOne({ guestId });
  const userCart = (await Cart.findOne({ user: userId })) || new Cart({ user: userId });

  if (guestCart && guestCart.items.length > 0) {
    const books = await Book.find({ _id: { $in: guestCart.items.map((line) => line.book) } })
      .select('formats')
      .lean();
    const booksById = new Map(books.map((book) => [String(book._id), book]));

    for (const guestLine of guestCart.items) {
      const line = findLine(userCart, guestLine.book, guestLine.format);
      const current = line?.quantity ?? 0;
      const available = copiesOf(booksById.get(String(guestLine.book)), guestLine.format);
      // Add the guest's copies, but never past the copies left, and never lower what the user already had.
      const merged = Math.min(current + guestLine.quantity, available);
      if (merged <= current) {
        continue;
      }
      if (line) {
        line.quantity = merged;
      } else {
        userCart.items.push({ book: guestLine.book, format: guestLine.format, quantity: merged });
      }
    }
    await userCart.save();
  }

  if (guestCart) {
    // Once the guest cart is gone, calling merge again changes nothing.
    await guestCart.deleteOne();
  }
  return cartView(userCart);
}

module.exports = { getCart, addItem, updateItem, removeItem, mergeGuestCart, GUEST_CART_DAYS };
