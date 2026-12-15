const { env, assertEnv } = require('./config/env');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  assertEnv();
  const connection = await connectDb(env.mongoUri);
  console.log(`MongoDB connected: ${connection.name}`);

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
