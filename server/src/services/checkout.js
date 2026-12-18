const Book = require('../models/Book');
const Cart = require('../models/Cart');
const RentalOrder = require('../models/RentalOrder');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const mailer = require('./mailer');
const { env } = require('../config/env');

const DAY_MS = 24 * 60 * 60 * 1000;

function publicOrder(order) {
  return {
    id: String(order._id),
    items: order.items.map((item) => ({
      bookId: String(item.book),
      title: item.title,
      format: item.format,
      quantity: item.quantity,
      feePerCopy: item.feePerCopy,
      lineFee: item.quantity * item.feePerCopy,
    })),
    totalFee: order.totalFee,
    orderDate: order.orderDate,
    dueDate: order.dueDate,
    emailSent: order.emailSent,
  };
}

// Empties the cart in one atomic step and returns what was in it, so a double-click can't make two orders.
async function claimCart(userId) {
  const cart = await Cart.findOneAndUpdate(
    { user: userId, 'items.0': { $exists: true } },
    { $set: { items: [] } },
    { returnDocument: 'before' },
  ).lean();
  if (!cart) {
    throw new AppError(400, 'Your cart is empty');
  }
  return cart.items;
}

async function restoreCart(userId, items) {
  await Cart.updateOne({ user: userId }, { $push: { items: { $each: items } } });
}

// The stock check and the decrement are one update, so two readers can't both take the last copy.
async function takeCopies(line) {
  const result = await Book.updateOne(
    { _id: line.book, formats: { $elemMatch: { format: line.format, copies: { $gte: line.quantity } } } },
    { $inc: { 'formats.$.copies': -line.quantity } },
  );
  return result.modifiedCount === 1;
}

async function giveBackCopies(lines) {
  await Promise.all(
    lines.map((line) =>
      Book.updateOne({ _id: line.book, 'formats.format': line.format }, { $inc: { 'formats.$.copies': line.quantity } }),
    ),
  );
}

async function notEnoughCopiesError(line) {
  const book = await Book.findById(line.book).select('title formats').lean();
  if (!book) {
    return new AppError(409, 'A book in your cart is no longer in the catalog. Please remove it from your cart.', {
      itemId: String(line._id),
    });
  }
  const available = book.formats.find((item) => item.format === line.format)?.copies ?? 0;
  return new AppError(
    409,
    `Not enough copies of "${book.title}" (${line.format}): you asked for ${line.quantity}, ${available} left`,
    { itemId: String(line._id), bookId: String(book._id), title: book.title, format: line.format, requested: line.quantity, available },
  );
}

// Runs after the order is saved: a mail problem is logged and never cancels the order.
async function sendConfirmation(order, userId) {
  try {
    const user = await User.findById(userId).select('name email').lean();
    // Called on the module object, not destructured, so tests can replace it with jest.spyOn.
    await mailer.sendOrderConfirmation(order, user);
    await RentalOrder.updateOne({ _id: order._id }, { emailSent: true });
    return true;
  } catch (err) {
    console.error(`Order ${order._id}: the confirmation email was not sent (${err.message})`);
    return false;
  }
}

async function checkout(userId) {
  const lines = await claimCart(userId);
  const taken = [];

  let order;
  try {
    for (const line of lines) {
      if (!(await takeCopies(line))) {
        throw await notEnoughCopiesError(line);
      }
      taken.push(line);
    }

    const books = await Book.find({ _id: { $in: lines.map((line) => line.book) } }).select('title').lean();
    const titles = new Map(books.map((book) => [String(book._id), book.title]));
    const items = lines.map((line) => ({
      book: line.book,
      title: titles.get(String(line.book)),
      format: line.format,
      quantity: line.quantity,
      feePerCopy: env.rentalFeePerBook,
    }));

    const orderDate = new Date();
    order = await RentalOrder.create({
      user: userId,
      items,
      totalFee: items.reduce((sum, item) => sum + item.quantity * item.feePerCopy, 0),
      orderDate,
      dueDate: new Date(orderDate.getTime() + env.rentalDays * DAY_MS),
    });
  } catch (err) {
    // All-or-nothing without a transaction: return the copies already taken and put the cart back.
    await giveBackCopies(taken);
    await restoreCart(userId, lines);
    throw err;
  }

  order.emailSent = await sendConfirmation(order, userId);
  return publicOrder(order);
}

module.exports = { checkout, publicOrder };
