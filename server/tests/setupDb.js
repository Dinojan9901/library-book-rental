const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { connectDb, disconnectDb } = require('../src/config/db');

beforeAll(async () => {
  const dbName = `test_${crypto.randomUUID().slice(0, 8)}`;
  await connectDb(process.env.MONGO_TEST_URI, { dbName });
});

afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDb();
});
