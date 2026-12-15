// Runs ONCE after all test files: stops the in-memory MongoDB and deletes its temp files.
module.exports = async function globalTeardown() {
  await globalThis.__MONGO_REPLSET__?.stop();
};
