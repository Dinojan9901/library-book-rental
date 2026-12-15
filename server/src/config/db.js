const mongoose = require('mongoose');

async function connectDb(uri, options = {}) {
  await mongoose.connect(uri, options);
  return mongoose.connection;
}

async function disconnectDb() {
  await mongoose.disconnect();
}

module.exports = { connectDb, disconnectDb };
