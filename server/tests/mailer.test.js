const mongoose = require('mongoose');
const { buildOrderEmail, sendOrderConfirmation } = require('../src/services/mailer');

const order = {
  _id: new mongoose.Types.ObjectId('6760a1b2c3d4e5f601234567'),
  items: [
    { title: 'Dune', format: 'Paperback', quantity: 2, feePerCopy: 100 },
    { title: 'Tom & Jerry <Comics>', format: 'E-Book', quantity: 1, feePerCopy: 100 },
  ],
  totalFee: 300,
  orderDate: new Date('2026-12-16T20:00:00Z'),
  dueDate: new Date('2026-12-30T20:00:00Z'),
};
const user = { name: 'Nimal <b>', email: 'nimal@example.com' };

describe('buildOrderEmail', () => {
  test('the text has the titles, formats, quantities, total, order ID, rental date and due date', () => {
    const { subject, text } = buildOrderEmail(order, user);

    expect(subject).toBe('Your rental order 6760a1b2c3d4e5f601234567');
    expect(text).toContain('Order ID: 6760a1b2c3d4e5f601234567');
    expect(text).toContain('- Dune (Paperback) x 2: LKR 200');
    expect(text).toContain('- Tom & Jerry <Comics> (E-Book) x 1: LKR 100');
    expect(text).toContain('Total: LKR 300');
    expect(text).toContain('Rental date: 17 December 2026');
    expect(text).toContain('Due date: 31 December 2026');
  });

  test('dates are shown in Sri Lanka time (UTC+5:30), not UTC', () => {
    const { text } = buildOrderEmail(order, user);
    expect(text).not.toContain('16 December 2026');
  });

  test('the HTML has the same details, with titles and names escaped', () => {
    const { html } = buildOrderEmail(order, user);

    expect(html).toContain('<td>Tom &amp; Jerry &lt;Comics&gt;</td><td>E-Book</td><td>1</td><td>LKR 100</td>');
    expect(html).toContain('Hello Nimal &lt;b&gt;,');
    expect(html).not.toContain('<Comics>');
    expect(html).toContain('Total: LKR 300');
  });
});

describe('sendOrderConfirmation', () => {
  test('sends to the reader (tests use a JSON transport, so nothing leaves the machine)', async () => {
    const info = await sendOrderConfirmation(order, user);
    const message = JSON.parse(info.message);

    expect(message.to).toEqual([{ address: 'nimal@example.com', name: '' }]);
    expect(message.subject).toBe('Your rental order 6760a1b2c3d4e5f601234567');
    expect(message.text).toContain('Total: LKR 300');
  });
});
