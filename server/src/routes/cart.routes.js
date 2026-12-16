const express = require('express');

const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { identifyCartOwner, requireGuestId } = require('../middleware/cartOwner');
const { getCart, addItem, updateItem, removeItem, mergeGuestCart } = require('../services/cart');
const { addItemSchema, updateItemSchema, itemParams } = require('../validators/cart.schemas');

const router = express.Router();

router.get('/', identifyCartOwner, async (req, res) => {
  res.json({ cart: await getCart(req.cartOwner) });
});

router.post('/items', identifyCartOwner, validate({ body: addItemSchema }), async (req, res) => {
  res.json({ cart: await addItem(req.cartOwner, req.validated.body) });
});

router.patch(
  '/items/:itemId',
  identifyCartOwner,
  validate({ params: itemParams, body: updateItemSchema }),
  async (req, res) => {
    const { itemId } = req.validated.params;
    res.json({ cart: await updateItem(req.cartOwner, itemId, req.validated.body.quantity) });
  },
);

router.delete('/items/:itemId', identifyCartOwner, validate({ params: itemParams }), async (req, res) => {
  res.json({ cart: await removeItem(req.cartOwner, req.validated.params.itemId) });
});

router.post('/merge', requireAuth, requireGuestId, async (req, res) => {
  res.json({ cart: await mergeGuestCart(req.user.id, req.guestId) });
});

module.exports = router;
