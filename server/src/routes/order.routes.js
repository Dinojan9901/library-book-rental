const express = require('express');

const RentalOrder = require('../models/RentalOrder');
const AppError = require('../utils/AppError');
const { requireAuth } = require('../middleware/auth');
const { checkout, publicOrder } = require('../services/checkout');

const router = express.Router();

router.use(requireAuth);

router.post('/', async (req, res) => {
  res.status(201).json({ order: await checkout(req.user.id) });
});

router.get('/', async (req, res) => {
  const orders = await RentalOrder.find({ user: req.user.id }).sort({ orderDate: -1 }).lean();
  res.json({ orders: orders.map(publicOrder) });
});

router.get('/:id', async (req, res) => {
  const order = await RentalOrder.findOne({ _id: req.params.id, user: req.user.id }).lean();
  if (!order) {
    throw new AppError(404, 'Order not found');
  }
  res.json({ order: publicOrder(order) });
});

module.exports = router;
