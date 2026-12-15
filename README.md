# Library & Book Rental Management System

A MERN app (MongoDB, Express, React, Node.js) to browse a book catalog, register and log in, keep a rental cart, and check out a mock rental with an email confirmation.

> Work in progress. Sections marked *(coming)* are filled in as each feature is built.

## Project structure

```
library-book-rental/
├── server/              Express + MongoDB API
│   ├── src/
│   │   ├── app.js       builds the Express app (used by server.js and the tests)
│   │   ├── server.js    connects to MongoDB and starts listening
│   │   ├── config/      environment settings and the database connection
│   │   ├── middleware/  validation and error handling
│   │   ├── models/      Mongoose models: Book, Cart, RentalOrder
│   │   └── utils/
│   └── tests/           Jest + Supertest, against an in-memory MongoDB
└── client/              React app (coming)
```

## Requirements

- Node.js 22 or newer
- MongoDB: a local server or a MongoDB Atlas connection string

## Setup

```bash
cd server
npm install
cp .env.example .env      # then fill in the values (see the comments in the file)
npm run dev               # starts the API on http://localhost:5000
```

## Tests

```bash
cd server
npm test
```

The tests start their own in-memory MongoDB, so they don't need a database or a `.env` file. On Windows, `npm install` downloads the MongoDB binary the tests use (a zip of about 900 MB) into `server/node_modules/.cache`, once.

## API

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | none | Health check |

*(More endpoints are added as features are built.)*

All errors use one shape: `{ "error": { "message": "...", "details": ... } }`.

## Assumptions

*(coming)*

## Design decisions

| Decision | Why |
|---|---|
| `createApp()` in `app.js` is separate from `server.js` | The tests pass the app straight to Supertest, so no port is opened and no real database is needed. |
| Express 5 | An error thrown inside an `async` route handler goes to the error handler automatically, so no try/catch wrapper is needed in every route. |
| CommonJS modules (`require`) | Jest's module mocking (`jest.mock`) works on them directly; with ES modules it needs a separate, unstable API. |
| One error shape for every response | The React client reads errors in one way, whatever went wrong. |
| Settings are checked at start-up (`assertEnv`) | A missing `MONGODB_URI` or a short `JWT_SECRET` stops the server with a clear message, instead of failing on the first request. |
| `.env` overrides variables already set on the machine (`override: true`) | Without it, a `MONGODB_URI` left on the machine by another project would silently win, and the app would use the wrong database. |
| Zod validation stores clean values in `req.validated` | In Express 5, `req.query` is read-only, so validated values can't be written back into it. |
| Tests use `mongodb-memory-server`: one in-memory replica set per test run, one fresh database per test file | Tests run against a real MongoDB engine but never touch a real database. Starting the server once keeps the suite fast, and a replica set supports multi-document transactions. |
| A book has several formats, each with its own copy count: `formats: [{ format, copies }]` | The cart lets the user pick a format when a book has more than one, and a hardcover and a paperback are different things on the shelf. |
| E-books have a copy count too | Libraries buy e-book licences that lend to one reader at a time, so one rule covers every format. |
| The format field is called `format`, not `type` | Mongoose reads a key named `type` as the field's data type. |
| A cart belongs to a user or a guest (`guestId`), never both | Guests can add to the cart before logging in (the brief requires it); the model rejects a cart with both owners or neither. |
| One cart per user and per guest, enforced by **partial** unique indexes | A plain unique index would treat every guest cart's `user: null` as the same value and reject the second guest cart. A test proves this. |
| Guest carts expire through a TTL index on `expiresAt` | Abandoned guest carts are deleted by MongoDB itself; user carts have no `expiresAt`, so they stay. |
| Order items copy the book title and the fee at checkout | Old orders and confirmation emails stay correct even if a book is renamed or the fee changes later. |
| Money is stored as whole rupees (integers) | Avoids decimal rounding errors such as `0.1 + 0.2 = 0.30000000000000004`. |
| Index `{ user: 1, orderDate: -1 }` on orders | "My orders, newest first" is answered from the index, without a separate sort. |
| `npm test` runs Jest with Node's `--experimental-vm-modules` flag | MongoDB driver 7 loads Node's `os` module with a dynamic `import()`. Jest's sandbox only allows `import()` with this flag; without it, the driver's handshake is incomplete and MongoDB refuses every connection. |
