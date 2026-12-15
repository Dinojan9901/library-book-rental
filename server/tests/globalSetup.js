// Runs ONCE before all test files (Jest "globalSetup").
// Starts one throw-away MongoDB in memory for the whole test run; each test file
// then uses its own fresh database on it (see setupDb.js).
//
// It is a one-node *replica set*, not a plain server, because only a replica set
// supports multi-document transactions. That keeps the option open for checkout.
const { MongoMemoryReplSet } = require('mongodb-memory-server');

module.exports = async function globalSetup() {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  globalThis.__MONGO_REPLSET__ = replSet; // so globalTeardown can stop it
  process.env.MONGO_TEST_URI = replSet.getUri(); // test files read this
};
