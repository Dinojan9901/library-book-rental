# Library & Book Rental Management System

A MERN app (MongoDB, Express, React, Node.js) to browse a book catalog, register and log in, keep a rental cart, and check out a mock rental with an email confirmation.

## Project structure

```
library-book-rental/
├── server/              Express + MongoDB API
│   ├── src/
│   │   ├── app.js       builds the Express app (used by server.js and the tests)
│   │   ├── server.js    connects to MongoDB and starts listening
│   │   ├── config/      environment settings and the database connection
│   │   ├── middleware/  auth, cart owner, rate limit, cover upload, validation, errors
│   │   ├── models/      Mongoose models: User, Book, Cart, RentalOrder
│   │   ├── routes/      Express routers (auth, books, cart, orders)
│   │   ├── services/    catalog, GridFS covers, cart, checkout, email
│   │   ├── validators/  Zod schemas for request bodies and queries
│   │   └── utils/       AppError, JWT helpers, image type check
│   ├── seed/            26 sample books and their cover images
│   ├── scripts/         seed.js (fills the database), generate-covers.js
│   └── tests/           Jest + Supertest, against an in-memory MongoDB
├── client/              React app (Vite + React Router)
│   └── src/
│       ├── api.js       one fetch helper for every API call (token, guest id, errors)
│       ├── auth/        login state (AuthContext)
│       ├── cart/        cart state (CartContext)
│       ├── components/  layout, book card, pagination, error message, route guard
│       └── pages/       catalog, book, cart, login, register, orders, add a book
└── postman/             Postman collection for every endpoint
```

## Requirements

- Node.js 22.22 or newer (React Router 8 needs it)
- MongoDB: a local server or a MongoDB Atlas connection string

## Setup

```bash
cd server
npm install
cp .env.example .env      # then fill in JWT_SECRET and ADMIN_PASSWORD (see Configuration)
npm run seed              # adds the admin account and 26 books with covers
npm run dev               # starts the API on http://localhost:5000
```

`npm run seed` needs `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. It deletes all books and covers first, so it can be run again safely. The seed goes through the real API (`POST /api/books`), so every cover is uploaded through Multer into GridFS, exactly as an admin would upload it.

The cover images in `server/seed/covers/` are plain placeholder PNGs made by `npm run covers` (pure Node, no image library, no downloads).

Then, in a second terminal, start the React app:

```bash
cd client
npm install
npm run dev               # runs on http://localhost:5173
```

The client calls the API at `http://localhost:5000`. If your API runs elsewhere, copy `client/.env.example` to `client/.env` and change `VITE_API_URL`. The API only accepts browser requests from `CLIENT_ORIGIN` in `server/.env` (default `http://localhost:5173`), so the client dev server is set to fail rather than move to another port if 5173 is busy.

Log in as the admin from `server/.env` to see **Add a book**, which uploads a cover through the same Multer + GridFS route as the seed.

## Configuration

`server/.env` (copied from `server/.env.example`; git ignores `.env`):

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `5000` | Port the API listens on |
| `MONGODB_URI` | none, required | MongoDB connection string, for example `mongodb://127.0.0.1:27017/library_rental` |
| `JWT_SECRET` | none, required | Signs login tokens; at least 32 characters. Make one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `1d` | How long a login lasts |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only website the API accepts browser requests from (CORS) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `Library Admin`, none, none | The admin account `npm run seed` creates (password: at least 8 characters) |
| `RENTAL_FEE_PER_BOOK` | `100` | Fee per copy, in whole rupees |
| `RENTAL_DAYS` | `14` | Days from the order date to the due date |
| `MAIL_FROM` | `Library Book Rental <no-reply@example.com>` | Sender of the confirmation email |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | empty, `587`, empty, empty | Mail server. Empty `SMTP_HOST` sends emails to an Ethereal test inbox. Port `465` uses TLS from the start |

The server checks these when it starts and stops with a clear message if one is missing or wrong.

`client/.env` (optional, copied from `client/.env.example`): `VITE_API_URL`, the API address, default `http://localhost:5000`.

## Tests

```bash
cd server
npm test
```

The tests start their own in-memory MongoDB, so they don't need a database or a `.env` file. On Windows, `npm install` downloads the MongoDB binary the tests use (a zip of about 900 MB) into `server/node_modules/.cache`, once.

`npm install` in `server/` reports some moderate `npm audit` warnings. They all come from Jest's own dependencies (`glob` and `minimatch`), which only run during tests: `npm audit --omit=dev` finds 0 vulnerabilities in the packages the API runs with.

## Frontend

Basic on purpose (the brief asks for a simple UI; the focus is the API):

- **Catalog** (`/`): search box, category, format and availability filters, and pagination. They all live in the URL (`/?search=habits&category=Non-Fiction`, `/?availability=available&page=2`), so the Back button and shared links work. Typing in the search box waits 400 ms after the last key before it asks the API.
- **Book page** (`/books/:id`): cover, description, copies left per format; choose a format and a quantity and add to the cart.
- **Cart** (`/cart`): works without logging in. Change quantities, remove lines, and check out (log in first). Logging in or registering from here comes back to the cart, with the guest cart merged into the account.
- **Order confirmation** (`/orders/:id`): rental date, due date, each item with its fee, the total, and whether the email was sent.
- **My orders** (`/orders`): every order, newest first, with a link to each one.
- **Add a book** (`/admin/books/new`, admin only): the form, the formats with their copies, and the cover upload.

## Try it with Postman

Import `postman/library-book-rental.postman_collection.json` into the Postman desktop app. Run `npm run seed` and `npm run dev` first, then set the collection variable `adminPassword` to your `ADMIN_PASSWORD` (as a current value, so it isn't saved into the collection). Send the requests from top to bottom: the login requests save the token into a variable, and each request has a small test. The cover upload needs a file chosen in its `cover` field, for example `server/seed/covers/maus.png`.

## API

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | none | Health check |
| POST | `/api/auth/register` | none | Body `{ name, email, password }`. Returns `201 { token, user }`; `409` if the email is taken |
| POST | `/api/auth/login` | none | Body `{ email, password }`. Returns `200 { token, user }`; `401` for a wrong email or password |
| GET | `/api/auth/me` | Bearer token | Returns `{ user }` for the logged-in user |
| GET | `/api/books` | none | The catalog, a page at a time. Query: `search`, `category`, `format`, `availability` (`all` or `available`), `page` (default 1), `limit` (default 10, max 50). Returns `{ data, page, limit, total, totalPages, hasNext, hasPrev }` |
| GET | `/api/books/:id` | none | Returns `{ book }`; `404` if there is no such book |
| GET | `/api/books/:id/cover` | none | The cover image, streamed from GridFS with its own `Content-Type` |
| POST | `/api/books` | Bearer token, admin | `multipart/form-data` with `title`, `author`, `description`, `category`, `formats` (a JSON string such as `[{"format":"Paperback","copies":3}]`) and the image file in `cover` (JPEG, PNG or WebP, up to 2 MB). Returns `201 { book }` |
| GET | `/api/cart` | Bearer token or `X-Guest-Id` | Returns `{ cart }` |
| POST | `/api/cart/items` | Bearer token or `X-Guest-Id` | Body `{ bookId, format, quantity }` (quantity defaults to 1). Adds to the line if that book and format are already in the cart. `409` if that would be more than the copies available |
| PATCH | `/api/cart/items/:itemId` | Bearer token or `X-Guest-Id` | Body `{ quantity }`. Sets the quantity of one line |
| DELETE | `/api/cart/items/:itemId` | Bearer token or `X-Guest-Id` | Removes one line |
| POST | `/api/cart/merge` | Bearer token **and** `X-Guest-Id` | Moves the guest cart into the user's cart after login (see below) |
| POST | `/api/orders` | Bearer token | Mock checkout of the whole cart. Returns `201 { order }`; `400` if the cart is empty; `409` naming the item if there aren't enough copies |
| GET | `/api/orders` | Bearer token | My orders, newest first: `{ orders }` |
| GET | `/api/orders/:id` | Bearer token | One of my orders; `404` for someone else's |

Protected routes need the header `Authorization: Bearer <token>`. `user` is always `{ id, name, email, role }`; the password hash is never returned. Login and register share one limit of 20 attempts per 15 minutes per IP (`429` after that).

A `book` is `{ id, title, author, description, category, formats: [{ format, copies }], available, coverUrl }`. Categories: `Fiction`, `Non-Fiction`, `Academic`, `Comics`. Formats: `Hardcover`, `Paperback`, `E-Book`. Search, category, format and availability can be combined, for example `/api/books?search=history&category=Non-Fiction&format=Paperback&availability=available&page=1&limit=5`.

All errors use one shape: `{ "error": { "message": "...", "details": ... } }`.

### Cart, guests and checkout

- **Guests** keep a cart too. The browser makes a random id once (`crypto.randomUUID()`), stores it in `localStorage` and sends it as the `X-Guest-Id` header. A guest cart is deleted automatically 7 days after its last change.
- **After login**, the client calls `POST /api/cart/merge` with both the token and the `X-Guest-Id`. Lines for the same book and format are added together, but never past the copies available; the guest cart is then deleted, so calling it twice is safe.
- A `cart` is `{ items: [{ id, bookId, title, author, coverUrl, format, quantity, copiesAvailable, feePerCopy, lineFee }], totalQuantity, totalFee }`.
- **Checkout** charges a flat fee per copy (`RENTAL_FEE_PER_BOOK`, default LKR 100) and sets the due date `RENTAL_DAYS` (default 14) days after the order date. It is all-or-nothing: if any item doesn't have enough copies, nothing is rented and the cart stays as it was.
- An `order` is `{ id, items: [{ bookId, title, format, quantity, feePerCopy, lineFee }], totalFee, orderDate, dueDate, emailSent }`.

### Confirmation email

After checkout the reader gets an email with the order ID, rental date, due date, each title with its format, quantity and fee, and the total. With `SMTP_HOST` empty (the default in development), emails go to a free [Ethereal](https://ethereal.email) test inbox and the server prints a preview link for each one. To send real emails, set the `SMTP_*` values in `.env` (see `.env.example`; for Gmail, use an app password). If the email can't be sent, the order still succeeds and `emailSent` is `false`.

## Assumptions

- Only an admin adds books. The admin account is created by `npm run seed`; there is no public way to become an admin.
- Every book needs a cover image when it is added.
- A book is "available" when at least one of its formats has a copy left. With a format filter, availability is checked for that format only.
- Search looks for the text anywhere in the title, author or description, ignoring upper and lower case.
- Guests can fill a cart, but must log in to check out, because an order belongs to a user.
- Adding to the cart doesn't hold a copy. Copies are taken at checkout, so whoever checks out first gets the last copy.
- The fee is the same for every format, and it is per copy: 2 copies cost 2 fees.
- Returning books, late fees and payments are out of scope (the checkout is a mock).
- Dates in the email are shown in Sri Lanka time.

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
| Tests use `mongodb-memory-server`: one in-memory replica set per test run, one fresh database per test file | Tests run against a real MongoDB engine but never touch a real database. Starting the server once keeps the suite fast. A replica set is what multi-document transactions need, so the tests are ready for the transaction upgrade described under checkout below. |
| A book has several formats, each with its own copy count: `formats: [{ format, copies }]` | The cart lets the user pick a format when a book has more than one, and a hardcover and a paperback are different things on the shelf. |
| E-books have a copy count too | Libraries buy e-book licences that lend to one reader at a time, so one rule covers every format. |
| The format field is called `format`, not `type` | Mongoose reads a key named `type` as the field's data type. |
| A cart belongs to a user or a guest (`guestId`), never both | Guests can add to the cart before logging in (the brief requires it); the model rejects a cart with both owners or neither. |
| One cart per user and per guest, enforced by **partial** unique indexes | A plain unique index would treat every guest cart's `user: null` as the same value and reject the second guest cart. A test proves this. |
| Guest carts expire through a TTL index on `expiresAt` | Abandoned guest carts are deleted by MongoDB itself; user carts have no `expiresAt`, so they stay. |
| Order items copy the book title and the fee at checkout | Old orders and confirmation emails stay correct even if a book is renamed or the fee changes later. |
| Money is stored as whole rupees (integers) | Avoids decimal rounding errors such as `0.1 + 0.2 = 0.30000000000000004`. |
| Index `{ user: 1, orderDate: -1 }` on orders | "My orders, newest first" is answered from the index, without a separate sort. |
| Emails are trimmed and lower-cased before they are checked or saved | `Test@x.com` and `test@x.com` can't become two accounts, and login works whatever case the user types. |
| Passwords: at least 8 characters and at most 72 **bytes** | bcrypt only reads the first 72 bytes and silently ignores the rest; counting bytes (not characters) matters because a letter like `é` takes 2 bytes. |
| Request bodies are parsed with `z.object()`, which drops unknown keys | A client can't send `role: "admin"` at sign-up and make itself an admin (mass assignment). |
| Passwords are hashed with bcrypt at cost 10 | OWASP recommends a cost of at least 10. Each hash takes deliberate work, so a stolen database can only be guessed at slowly, and bcrypt adds a random salt to every hash. On the development laptop, cost 12 took about 1.2 seconds per hash and cost 10 about 0.3 seconds, so 10 keeps login responsive. |
| `passwordHash` has `select: false` | Normal queries never load it, so it can't leak into a response by accident. Login asks for it explicitly. |
| Register inserts and handles the duplicate-key error (code 11000), instead of checking "does this email exist?" first | Two sign-ups at the same moment could both pass a check; the unique index on `email` is the real guard. |
| Login gives the same `401` for an unknown email and a wrong password | The login form can't be used to find out which emails have accounts. |
| JWT payload is `{ sub: userId, role }`, signed with HS256; verification only accepts HS256 | Pinning the algorithm stops a token signed some other way from being accepted. |
| `401` for "not logged in or bad token", `403` for "logged in but not an admin" | The client can tell "log in again" apart from "you're not allowed". |
| `GET /api/auth/me` reads the user from the database | The name and email are always current, and a deleted account gets `401` even with a valid token. |
| Rate limit: 20 attempts per 15 minutes per IP, shared by login and register, and only on those two | Slows down password guessing and mass sign-ups; alternating between the two routes doesn't give extra attempts. `GET /api/auth/me` is left out because the React app calls it on every page load. |
| Covers are kept in memory by Multer (`memoryStorage`), then written to a GridFS bucket named `covers` | The brief asks for GridFS and no external URLs. Keeping the file in memory first lets the server check it before anything is stored. The 2 MB limit keeps memory use small. |
| The image type is read from the file's first bytes ("magic bytes"), not from the name or the browser's `Content-Type` | Both of those come from the client and can lie. Only JPEG, PNG and WebP pass; SVG is refused because it can carry JavaScript. |
| If saving the book fails after the cover is stored, the cover is deleted | No orphan files are left in GridFS. A test proves it. |
| Covers are streamed to the client with `pipeline`, with `Cache-Control` and `Cross-Origin-Resource-Policy: cross-origin` | The whole image is never loaded into memory. Helmet blocks cross-origin images by default, and the React app runs on another port. |
| The error handler hands off to Express when the response has already started (`res.headersSent`) | A stream that fails halfway can't get a JSON error after the image headers were sent. |
| Search escapes regex special characters before building the pattern | A search such as `.*` or `(a+)+` is treated as plain text, so users can't run their own regular expressions (a ReDoS risk). |
| Format + availability use `$elemMatch` | Without it, a book with a Hardcover at 0 copies and a Paperback at 3 would wrongly match "Hardcover, available". A test covers this case. |
| Pagination uses `skip`/`limit`, sorted by `title` then `_id` | `_id` breaks ties between books with the same title, so no book shows up on two pages or on none. The page and the total are fetched together with `Promise.all`. |
| Indexes `{ title, _id }`, `{ category, title, _id }` and `{ formats.format, formats.copies }` | They follow the ESR rule (Equality, Sort, Range). Tests run `explain()` to prove MongoDB uses them instead of scanning every book. |
| The seed calls the real `POST /api/books` route | Seeded covers go through the same checks as an admin upload, so the seed also tests the upload path. |
| The cart owner is a logged-in user (from the token) or a guest (`X-Guest-Id`, which must be a UUID) | One cart API for both. A UUID can't be guessed, so a guest can't read someone else's cart by trying ids. A bad token is a `401`; it never falls back to the guest cart. |
| Merge is a separate call, not part of login | Login keeps one job. The merge can be retried safely, because the guest cart is deleted after it. |
| Checkout first empties the cart in one atomic step (`findOneAndUpdate`) and works on what it took out | A double-click can't create two orders from one cart: the second request finds an empty cart. A test sends two checkouts at once. |
| Stock is taken with one conditional update per item: `copies >= quantity` is part of the filter, and `$inc` subtracts | The check and the change happen in one step inside MongoDB, so two readers can't both take the last copy. A test makes five readers race for one copy: exactly one succeeds. |
| If a later item fails, the copies already taken are given back and the cart is restored | All-or-nothing without a transaction, so it works on a single local `mongod`. A multi-document transaction (which needs a replica set) is the upgrade. |
| The email is sent after the order is saved, inside a `try/catch`, with SMTP timeouts | A slow or broken mail server can't cancel an order or hang the request for minutes. `emailSent` records what happened. A queue with retries would be the next step. |
| Titles and names are HTML-escaped in the email | A book title such as `<script>` shows as text, not code. |
| Tests use Nodemailer's JSON transport | The real email code runs in tests, but nothing leaves the machine. |
| The client keeps the JWT and the guest id in `localStorage` | Simple, and it survives a page reload. The trade-off: JavaScript on the page can read it, so an XSS bug could steal it. An `httpOnly` cookie is safer from XSS but needs CSRF protection; React escapes what it renders, which lowers the XSS risk here. |
| After login, the client merges the guest cart **before** it marks the user as logged in | The cart is then fetched once, already merged, instead of showing the old cart first. |
| Catalog filters and the page number are stored in the URL | Back, refresh and shared links show the same results. |
| Filter changes start from the live URL (`window.location.search`), not React Router's last-render copy | React Router's `setSearchParams(fn)` hands the function the params from the last render, unlike React's `setState`, so two quick changes could overwrite each other. A browser test caught this. |
| Each page ignores answers to requests it no longer needs (a `current` flag in the effect cleanup) | A slow answer for an old search can't replace the results of a newer one. |
| `npm test` runs Jest with Node's `--experimental-vm-modules` flag | MongoDB driver 7 loads Node's `os` module with a dynamic `import()`. Jest's sandbox only allows `import()` with this flag; without it, the driver's handshake is incomplete and MongoDB refuses every connection. |
