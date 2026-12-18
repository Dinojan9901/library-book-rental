const fs = require('node:fs/promises');
const path = require('node:path');
const { once } = require('node:events');

const { env, assertEnv } = require('../src/config/env');
const { connectDb, disconnectDb } = require('../src/config/db');
const { createApp } = require('../src/app');
const Book = require('../src/models/Book');
const User = require('../src/models/User');
const { deleteAllCovers } = require('../src/services/coverStorage');
const { registerSchema } = require('../src/validators/auth.schemas');
const { books, coverFileFor } = require('../seed/books');

const COVERS_DIR = path.join(__dirname, '..', 'seed', 'covers');

function adminFromEnv() {
  const result = registerSchema.safeParse({
    name: process.env.ADMIN_NAME || 'Library Admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!result.success) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) in server/.env');
  }
  return result.data;
}

async function callApi(baseUrl, route, { json, form, token, expectedStatus }) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let body = form;
  if (json) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }

  const response = await fetch(`${baseUrl}${route}`, { method: 'POST', headers, body });
  const data = await response.json();
  if (response.status !== expectedStatus) {
    throw new Error(`POST ${route} returned ${response.status}: ${data.error?.message}`);
  }
  return data;
}

async function uploadBook(baseUrl, token, book) {
  const fileName = coverFileFor(book);
  const cover = await fs.readFile(path.join(COVERS_DIR, fileName));

  const form = new FormData();
  form.append('title', book.title);
  form.append('author', book.author);
  form.append('description', book.description);
  form.append('category', book.category);
  form.append('formats', JSON.stringify(book.formats));
  form.append('cover', new Blob([cover], { type: 'image/png' }), fileName);

  await callApi(baseUrl, '/api/books', { form, token, expectedStatus: 201 });
}

async function seed() {
  const admin = adminFromEnv();

  await Book.deleteMany({});
  await deleteAllCovers();
  await User.deleteOne({ email: admin.email });

  // Books go through the real POST /api/books route, so every cover gets the same checks as an admin upload.
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await callApi(baseUrl, '/api/auth/register', { json: admin, expectedStatus: 201 });
    await User.updateOne({ email: admin.email }, { role: 'admin' });
    const { token } = await callApi(baseUrl, '/api/auth/login', {
      json: { email: admin.email, password: admin.password },
      expectedStatus: 200,
    });

    for (const book of books) {
      await uploadBook(baseUrl, token, book);
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }

  return { books: books.length, adminEmail: admin.email };
}

async function main() {
  assertEnv();
  const connection = await connectDb(env.mongoUri);
  console.log(`Seeding database "${connection.name}"...`);
  const result = await seed();
  console.log(`Done: ${result.books} books with covers, admin account ${result.adminEmail}`);
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(`Seed failed: ${err.message}`);
      process.exitCode = 1;
    })
    .finally(() => disconnectDb());
}

module.exports = { seed };
