const path = require('node:path');

// Tests set their own variables (tests/setupEnv.js), so .env is not read there.
// override: a MONGODB_URI already set on this computer must not win over this project's .env.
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
  rentalFeePerBook: Number(process.env.RENTAL_FEE_PER_BOOK || 100),
  rentalDays: Number(process.env.RENTAL_DAYS || 14),
  mailFrom: process.env.MAIL_FROM || 'Library Book Rental <no-reply@example.com>',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};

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
  if (!Number.isInteger(env.rentalFeePerBook) || env.rentalFeePerBook < 0) {
    throw new Error('RENTAL_FEE_PER_BOOK must be a whole number of rupees (0 or more).');
  }
  if (!Number.isInteger(env.rentalDays) || env.rentalDays < 1) {
    throw new Error('RENTAL_DAYS must be a whole number of days (1 or more).');
  }
  if (env.smtp.host && (!env.smtp.user || !env.smtp.pass)) {
    throw new Error('SMTP_USER and SMTP_PASS are needed when SMTP_HOST is set.');
  }
}

module.exports = { env, assertEnv };
