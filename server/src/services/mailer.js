const nodemailer = require('nodemailer');
const { env } = require('../config/env');

// Dates in the email are in Sri Lanka time, whatever time zone the server runs in.
const TIME_ZONE = 'Asia/Colombo';
// Without timeouts, a dead mail server could hold the checkout request for minutes.
const SMTP_TIMEOUTS = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };

let transportPromise = null;

function formatDate(date) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE }).format(
    date,
  );
}

function formatFee(rupees) {
  return `LKR ${rupees.toLocaleString('en-US')}`;
}

// Titles and names go into HTML: escaped, a title like "<script>" shows as text.
function escapeHtml(text) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text).replace(/[&<>"']/g, (char) => entities[char]);
}

function buildOrderEmail(order, user) {
  const orderId = String(order._id);
  const rentalDate = formatDate(order.orderDate);
  const dueDate = formatDate(order.dueDate);
  const lineFee = (item) => formatFee(item.quantity * item.feePerCopy);

  const text = [
    `Hello ${user.name},`,
    '',
    'Thank you for your rental. Here are your order details.',
    '',
    `Order ID: ${orderId}`,
    `Rental date: ${rentalDate}`,
    `Due date: ${dueDate}`,
    '',
    ...order.items.map((item) => `- ${item.title} (${item.format}) x ${item.quantity}: ${lineFee(item)}`),
    '',
    `Total: ${formatFee(order.totalFee)}`,
    '',
    'Please return the books by the due date.',
  ].join('\n');

  const rows = order.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.format)}</td><td>${item.quantity}</td><td>${lineFee(item)}</td></tr>`,
    )
    .join('');

  const html = [
    `<p>Hello ${escapeHtml(user.name)},</p>`,
    '<p>Thank you for your rental. Here are your order details.</p>',
    `<p><strong>Order ID:</strong> ${orderId}<br><strong>Rental date:</strong> ${rentalDate}<br><strong>Due date:</strong> ${dueDate}</p>`,
    '<table border="1" cellpadding="6" cellspacing="0">',
    '<thead><tr><th>Title</th><th>Format</th><th>Quantity</th><th>Fee</th></tr></thead>',
    `<tbody>${rows}</tbody>`,
    '</table>',
    `<p><strong>Total: ${formatFee(order.totalFee)}</strong></p>`,
    '<p>Please return the books by the due date.</p>',
  ].join('\n');

  return { subject: `Your rental order ${orderId}`, text, html };
}

async function createTransport() {
  if (env.smtp.host) {
    return nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      ...SMTP_TIMEOUTS,
    });
  }
  // Tests run the real email code, but nothing leaves the machine.
  if (env.nodeEnv === 'test') {
    return nodemailer.createTransport({ jsonTransport: true });
  }

  const account = await nodemailer.createTestAccount();
  console.log(`Email: SMTP_HOST is not set, so emails go to an Ethereal test inbox (${account.user})`);
  return nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
    ...SMTP_TIMEOUTS,
  });
}

// One transport for the whole app. If creating it failed, forget it so the next email tries again.
function getTransport() {
  transportPromise ??= createTransport().catch((err) => {
    transportPromise = null;
    throw err;
  });
  return transportPromise;
}

async function sendOrderConfirmation(order, user) {
  const transport = await getTransport();
  const { subject, text, html } = buildOrderEmail(order, user);
  const info = await transport.sendMail({ from: env.mailFrom, to: user.email, subject, text, html });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`Email preview: ${previewUrl}`);
  }
  return info;
}

module.exports = { buildOrderEmail, sendOrderConfirmation, escapeHtml, formatDate };
