// Runs around every test file (Jest "setupFilesAfterEnv").
// Each test file connects to the shared in-memory MongoDB (started in globalSetup.js)
// but uses its OWN database, so test files can never see each other's data.
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { connectDb, disconnectDb } = require('../src/config/db');

beforeAll(async () => {
  const dbName = `test_${crypto.randomUUID().slice(0, 8)}`;
  await connectDb(process.env.MONGO_TEST_URI, { dbName });
});

// Empty every collection between tests, so one test's data can't affect another.
// deleteMany keeps the indexes (for example a unique email index).
afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDb();
});
