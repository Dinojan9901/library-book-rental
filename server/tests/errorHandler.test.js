// The error handler turns known errors into the right status code, in the standard shape.
const express = require('express');
const request = require('supertest');
const Book = require('../src/models/Book');
const { errorHandler } = require('../src/middleware/errorHandler');

// A tiny app with routes that fail on purpose, so each error type can be tested.
function appThatThrows() {
  const app = express();
  app.get('/mongoose-validation', async () => {
    await Book.create({ title: 'x', author: 'y', description: 'z', category: 'Poetry', formats: [] });
  });
  app.get('/bad-id', async () => {
    await Book.findById('not-an-id');
  });
  app.get('/bug', () => {
    throw new Error('something unexpected');
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  test('a Mongoose validation error becomes 400 with details, not 500', async () => {
    const res = await request(appThatThrows()).get('/mongoose-validation');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
    expect(res.body.error.details.map((d) => d.path)).toEqual(expect.arrayContaining(['category', 'formats']));
  });

  test('an invalid id becomes 400', async () => {
    const res = await request(appThatThrows()).get('/bad-id');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid _id');
  });

  test('an unexpected error becomes 500 without leaking its message', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(appThatThrows()).get('/bug');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Something went wrong');
    spy.mockRestore();
  });
});
