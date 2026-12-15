const express = require('express');
const bcrypt = require('bcrypt');

const User = require('../models/User');
const AppError = require('../utils/AppError');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { signToken } = require('../utils/token');
const { registerSchema, loginSchema } = require('../validators/auth.schemas');

const router = express.Router();

const BCRYPT_COST = 10;

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

router.post('/register', validate({ body: registerSchema }), async (req, res) => {
  const { name, email, password } = req.validated.body;
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'Email is already registered');
    }
    throw err;
  }

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  const passwordMatches = user !== null && (await bcrypt.compare(password, user.passwordHash));
  if (!passwordMatches) {
    throw new AppError(401, 'Invalid email or password');
  }

  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError(401, 'This account no longer exists');
  }
  res.json({ user: publicUser(user) });
});

module.exports = router;
