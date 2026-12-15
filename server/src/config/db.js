const mongoose = require('mongoose');

// options lets the tests choose a database name, e.g. { dbName: 'test_1a2b3c4d' }
async function connectDb(uri, options = {}) {
  await mongoose.connect(uri, options);
  return mongoose.connection;
}

async function disconnectDb() {
  await mongoose.disconnect();
}

module.exports = { connectDb, disconnectDb };
