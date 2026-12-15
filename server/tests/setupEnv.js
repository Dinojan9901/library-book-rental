// Runs before each test file loads any app code (Jest "setupFiles").
// Tests use these fake values, never the real .env.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters-long';
process.env.JWT_EXPIRES_IN = '1h';
