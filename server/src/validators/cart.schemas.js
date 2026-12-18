const { z } = require('zod');
const { FORMATS } = require('../models/constants');

const objectId = (label) => z.string().regex(/^[0-9a-fA-F]{24}$/, `${label} must be a valid id`);

// A random UUID can't be guessed, so one guest can't open another guest's cart.
const guestIdSchema = z.string().trim().toLowerCase().pipe(z.uuid('X-Guest-Id must be a UUID'));

const addItemSchema = z.object({
  bookId: objectId('bookId'),
  format: z.enum(FORMATS),
  quantity: z.number().int().min(1).default(1),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(1),
});

const itemParams = z.object({
  itemId: objectId('itemId'),
});

module.exports = { guestIdSchema, addItemSchema, updateItemSchema, itemParams, objectId };
