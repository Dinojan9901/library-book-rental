const { z } = require('zod');
const { CATEGORIES, FORMATS } = require('../models/constants');

const formatStock = z.object({
  format: z.enum(FORMATS),
  copies: z.number().int().min(0),
});

// multipart/form-data fields are always text, so formats arrives as a JSON string.
const formatsJson = z
  .string()
  .transform((value, ctx) => {
    try {
      return JSON.parse(value);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'formats must be valid JSON' });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(formatStock)
      .min(1, 'A book needs at least one format')
      .refine(
        (list) => new Set(list.map((item) => item.format)).size === list.length,
        'Each format can appear only once per book',
      ),
  );

const createBookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  category: z.enum(CATEGORIES),
  formats: formatsJson,
});

const listBooksQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional(),
  format: z.enum(FORMATS).optional(),
  availability: z.enum(['all', 'available']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = { createBookSchema, listBooksQuery };
