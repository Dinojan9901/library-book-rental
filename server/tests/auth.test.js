const express = require('express');
const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { createApp } = require('../src/app');
const User = require('../src/models/User');
const { requireAuth, requireAdmin } = require('../src/middleware/auth');
const { errorHandler } = require('../src/middleware/errorHandler');
const { AUTH_MAX_ATTEMPTS } = require('../src/middleware/rateLimit');

const SECRET = process.env.JWT_SECRET;
const alice = { name: 'Alice', email: 'alice@example.com', password: 'correct-horse-1' };

let app;

beforeAll(async () => {
  await User.init();
});

beforeEach(() => {
  app = createApp();
});

const register = (body = alice) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);
const me = (token) => {
  const req = request(app).get('/api/auth/me');
  return token === undefined ? req : req.set('Authorization', `Bearer ${token}`);
};

describe('POST /api/auth/register', () => {
  test('creates the user and returns 201 with a token and the public user', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
    });
  });

  test('never sends the password or its hash back', async () => {
    const res = await register();
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|correct-horse-1|\$2[aby]\$/);
  });

  test('stores a bcrypt hash, not the password itself', async () => {
    await register();
    const user = await User.findOne({ email: alice.email }).select('+passwordHash');

    expect(user.passwordHash).not.toBe(alice.password);
    expect(await bcrypt.compare(alice.password, user.passwordHash)).toBe(true);
  });

  test('does not load passwordHash in normal queries (select: false)', async () => {
    await register();
    const user = await User.findOne({ email: alice.email });
    expect(user.passwordHash).toBeUndefined();
  });

  test('the token says who the user is (sub) and their role', async () => {
    const res = await register();
    const payload = jwt.verify(res.body.token, SECRET);

    expect(payload.sub).toBe(res.body.user.id);
    expect(payload.role).toBe('user');
    expect(payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  test('cleans the email: trims it and makes it lower case', async () => {
    const res = await register({ ...alice, email: '  Alice@Example.COM ' });
    expect(res.body.user.email).toBe('alice@example.com');
  });

  test('rejects an email that is already registered, whatever its case: 409', async () => {
    await register();
    const res = await register({ ...alice, email: 'ALICE@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Email is already registered');
  });

  test('ignores a role sent by the client (no self-made admins)', async () => {
    const res = await register({ ...alice, role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  test.each([
    ['a missing name', { ...alice, name: '' }],
    ['a bad email', { ...alice, email: 'not-an-email' }],
    ['a 7-character password', { ...alice, password: 'short12' }],
    ['a password over 72 bytes', { ...alice, password: 'é'.repeat(37) }],
    ['no body at all', undefined],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await register();
  });

  test('returns 200 with a token and the public user', async () => {
    const res = await login({ email: alice.email, password: alice.password });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('alice@example.com');
  });

  test('accepts the email in any case', async () => {
    const res = await login({ email: 'ALICE@EXAMPLE.COM', password: alice.password });
    expect(res.status).toBe(200);
  });

  test('wrong password and unknown email get the SAME 401 answer', async () => {
    const wrongPassword = await login({ email: alice.email, password: 'wrong-password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: alice.password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe('Invalid email or password');
    expect(unknownEmail.body.error.message).toBe('Invalid email or password');
  });

  test('rejects a missing password with 400', async () => {
    const res = await login({ email: alice.email });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/auth/me', () => {
  test('returns the logged-in user', async () => {
    const { body } = await register();
    const res = await me(body.token);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(body.user);
  });

  test('401 without an Authorization header', async () => {
    expect((await me()).status).toBe(401);
  });

  test('401 when the header is not "Bearer <token>"', async () => {
    const { body } = await register();
    const res = await request(app).get('/api/auth/me').set('Authorization', body.token);
    expect(res.status).toBe(401);
  });

  test('401 for a garbage token', async () => {
    expect((await me('not.a.real.token')).status).toBe(401);
  });

  test('401 for a token signed with a different secret (a forged token)', async () => {
    const { body } = await register();
    const forged = jwt.sign({ sub: body.user.id, role: 'admin' }, 'some-other-secret-that-is-long-enough!!');
    expect((await me(forged)).status).toBe(401);
  });

  test('401 for an expired token', async () => {
    const { body } = await register();
    const expired = jwt.sign(
      { sub: body.user.id, role: 'user', exp: Math.floor(Date.now() / 1000) - 60 },
      SECRET,
    );
    expect((await me(expired)).status).toBe(401);
  });

  test('401 when the user no longer exists', async () => {
    const { body } = await register();
    await User.deleteOne({ email: alice.email });
    expect((await me(body.token)).status).toBe(401);
  });
});

describe('requireAdmin', () => {
  const adminApp = () => {
    const a = express();
    a.get('/admin-only', requireAuth, requireAdmin, (req, res) => res.json({ ok: true }));
    a.use(errorHandler);
    return a;
  };
  const tokenFor = (role) => jwt.sign({ sub: '507f1f77bcf86cd799439011', role }, SECRET, { expiresIn: '1h' });

  test('lets an admin through', async () => {
    const res = await request(adminApp()).get('/admin-only').set('Authorization', `Bearer ${tokenFor('admin')}`);
    expect(res.status).toBe(200);
  });

  test('403 for a logged-in user who is not an admin', async () => {
    const res = await request(adminApp()).get('/admin-only').set('Authorization', `Bearer ${tokenFor('user')}`);
    expect(res.status).toBe(403);
  });

  test('401 (not 403) when nobody is logged in', async () => {
    const res = await request(adminApp()).get('/admin-only');
    expect(res.status).toBe(401);
  });
});

describe('rate limit on login and register', () => {
  test(`attempt ${AUTH_MAX_ATTEMPTS + 1} from the same IP gets 429`, async () => {
    const attempt = () => login({ email: 'nobody@example.com', password: 'x' });

    for (let i = 0; i < AUTH_MAX_ATTEMPTS; i += 1) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toMatch(/Too many attempts/);
  });

  test('GET /me is not rate limited', async () => {
    const { body } = await register();
    for (let i = 0; i < AUTH_MAX_ATTEMPTS + 1; i += 1) {
      expect((await me(body.token)).status).toBe(200);
    }
  });
});
