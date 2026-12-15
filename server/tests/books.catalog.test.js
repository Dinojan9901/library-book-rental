const request = require('supertest');

const { createApp } = require('../src/app');
const Book = require('../src/models/Book');
const { buildCatalogFilter } = require('../src/services/catalog');

const fixtures = [
  {
    title: "Harry Potter and the Philosopher's Stone",
    author: 'J. K. Rowling',
    description: 'A boy finds out he is a wizard.',
    category: 'Fiction',
    formats: [
      { format: 'Paperback', copies: 2 },
      { format: 'E-Book', copies: 0 },
    ],
  },
  {
    title: 'The Hobbit',
    author: 'J. R. R. Tolkien',
    description: 'Bilbo goes on an adventure with dwarves.',
    category: 'Fiction',
    formats: [{ format: 'Hardcover', copies: 0 }],
  },
  {
    title: 'Clean Code',
    author: 'Robert C. Martin',
    description: 'A handbook for writing readable code.',
    category: 'Academic',
    formats: [
      { format: 'Paperback', copies: 0 },
      { format: 'E-Book', copies: 3 },
    ],
  },
  {
    title: 'Atomic Habits',
    author: 'James Clear',
    description: 'Small habits, big results.',
    category: 'Non-Fiction',
    formats: [{ format: 'Paperback', copies: 4 }],
  },
  {
    title: 'Maus',
    author: 'Art Spiegelman',
    description: 'A Holocaust story drawn as a comic.',
    category: 'Comics',
    formats: [{ format: 'Hardcover', copies: 1 }],
  },
  {
    title: 'Sapiens',
    author: 'Yuval Noah Harari',
    description: 'A brief history of humankind (c. 300,000 years).',
    category: 'Non-Fiction',
    formats: [
      { format: 'Paperback', copies: 0 },
      { format: 'E-Book', copies: 0 },
    ],
  },
];

const HARRY = "Harry Potter and the Philosopher's Stone";
let app;

beforeAll(async () => {
  await Book.init();
});

beforeEach(async () => {
  app = createApp();
  await Book.create(fixtures);
});

const list = (query = '') => request(app).get(`/api/books${query}`);
const titles = (res) => res.body.data.map((book) => book.title);

describe('GET /api/books', () => {
  test('with no query: page 1, limit 10, sorted by title', async () => {
    const res = await list();

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Atomic Habits', 'Clean Code', HARRY, 'Maus', 'Sapiens', 'The Hobbit']);
    expect(res.body).toMatchObject({ page: 1, limit: 10, total: 6, totalPages: 1, hasNext: false, hasPrev: false });
    expect(res.body.data[0]).toEqual({
      id: expect.any(String),
      title: 'Atomic Habits',
      author: 'James Clear',
      description: 'Small habits, big results.',
      category: 'Non-Fiction',
      formats: [{ format: 'Paperback', copies: 4 }],
      available: true,
      coverUrl: null,
    });
  });

  describe('search', () => {
    test.each([
      ['part of a title, any case', 'HARR', [HARRY]],
      ['the author', 'tolkien', ['The Hobbit']],
      ['the description', 'wizard', [HARRY]],
      ['special characters as plain text', '(c. 300', ['Sapiens']],
      ['".*" as plain text, not "match everything"', '.*', []],
      ['an unclosed bracket without crashing', '[', []],
    ])('matches %s', async (_label, search, expected) => {
      const res = await list(`?search=${encodeURIComponent(search)}`);
      expect(res.status).toBe(200);
      expect(titles(res)).toEqual(expected);
    });

    test('an empty search returns everything', async () => {
      expect((await list('?search=')).body.total).toBe(6);
    });
  });

  describe('filters', () => {
    test('category', async () => {
      expect(titles(await list('?category=Non-Fiction'))).toEqual(['Atomic Habits', 'Sapiens']);
    });

    test('format (whatever the copies)', async () => {
      expect(titles(await list('?format=E-Book'))).toEqual(['Clean Code', HARRY, 'Sapiens']);
    });

    test('availability=available hides books with no copies in any format', async () => {
      expect(titles(await list('?availability=available'))).toEqual(['Atomic Habits', 'Clean Code', HARRY, 'Maus']);
    });

    test('availability=all is the same as no availability filter', async () => {
      expect((await list('?availability=all')).body.total).toBe(6);
    });

    test('format + available means THAT format is in stock', async () => {
      expect(titles(await list('?format=E-Book&availability=available'))).toEqual(['Clean Code']);
      expect(titles(await list('?format=Paperback&availability=available'))).toEqual(['Atomic Habits', HARRY]);
    });

    test('search + category + format + availability all work together', async () => {
      const res = await list('?search=a&category=Fiction&format=Paperback&availability=available');
      expect(titles(res)).toEqual([HARRY]);
    });
  });

  describe('pagination', () => {
    test('page 2 with limit 2', async () => {
      const res = await list('?limit=2&page=2');
      expect(titles(res)).toEqual([HARRY, 'Maus']);
      expect(res.body).toMatchObject({ page: 2, limit: 2, total: 6, totalPages: 3, hasNext: true, hasPrev: true });
    });

    test('a page past the end is empty, not an error', async () => {
      const res = await list('?limit=2&page=9');
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(res.body).toMatchObject({ total: 6, totalPages: 3, hasNext: false });
    });

    test('pagination counts only the filtered books', async () => {
      const res = await list('?availability=available&limit=3&page=2');
      expect(titles(res)).toEqual(['Maus']);
      expect(res.body).toMatchObject({ total: 4, totalPages: 2, hasNext: false, hasPrev: true });
    });

    test('no matches: total 0 and totalPages 0', async () => {
      const res = await list('?search=zzzz');
      expect(res.body).toMatchObject({ data: [], total: 0, totalPages: 0, hasNext: false });
    });
  });

  test.each([
    'page=0',
    'page=abc',
    'page=2.5',
    'limit=0',
    'limit=51',
    'category=Poetry',
    'format=Audiobook',
    'availability=some',
  ])('400 for a bad query: %s', async (query) => {
    const res = await list(`?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
  });
});

describe('indexes (checked with explain)', () => {
  const winningPlan = async (query) => {
    const explain = await query.explain('queryPlanner');
    return JSON.stringify(explain.queryPlanner.winningPlan);
  };

  test('the default list walks the title index in order: no in-memory sort', async () => {
    const plan = await winningPlan(Book.find({}).sort({ title: 1, _id: 1 }));
    expect(plan).toContain('title_1__id_1');
    expect(plan).not.toContain('"SORT"');
  });

  test('a category filter uses { category, title, _id }: equality first, then sort', async () => {
    const plan = await winningPlan(Book.find(buildCatalogFilter({ category: 'Fiction' })).sort({ title: 1, _id: 1 }));
    expect(plan).toContain('category_1_title_1__id_1');
    expect(plan).not.toContain('"SORT"');
  });

  test('a format + availability filter can use the multikey formats index', async () => {
    const filter = buildCatalogFilter({ format: 'E-Book', availability: 'available' });
    const plan = await winningPlan(Book.find(filter));
    expect(plan).toContain('formats.format_1_formats.copies_1');
  });
});
