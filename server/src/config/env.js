const path = require('node:path');

// Tests never read the real .env file: tests/setupEnv.js sets what they need.
// override: true makes this project's .env win over a variable with the same name
// that is already set on the machine (e.g. a MONGODB_URI left over from another project).
if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true, override: true });
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};

// Called once by server.js at start-up, so a missing setting stops the app
// with a clear message instead of failing later on the first request.
function assertEnv() {
  const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(', ')}. Copy server/.env.example to server/.env and fill it in.`,
    );
  }
  if (env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long.');
  }
}

module.exports = { env, assertEnv };
