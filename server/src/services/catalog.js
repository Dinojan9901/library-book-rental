const Book = require('../models/Book');

// User text is matched literally, so a search like "(a+)+" can't run as a slow regex (ReDoS).
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildCatalogFilter({ search, category, format, availability }) {
  const filter = {};

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { author: pattern }, { description: pattern }];
  }

  if (category) {
    filter.category = category;
  }

  const onlyAvailable = availability === 'available';
  // $elemMatch: the same format entry must have that format AND copies left.
  if (format && onlyAvailable) {
    filter.formats = { $elemMatch: { format, copies: { $gt: 0 } } };
  } else if (format) {
    filter['formats.format'] = format;
  } else if (onlyAvailable) {
    filter['formats.copies'] = { $gt: 0 };
  }

  return filter;
}

function coverUrlFor(book) {
  return book.coverFileId ? `/api/books/${book._id}/cover` : null;
}

function publicBook(book) {
  return {
    id: String(book._id),
    title: book.title,
    author: book.author,
    description: book.description,
    category: book.category,
    formats: book.formats.map(({ format, copies }) => ({ format, copies })),
    available: book.formats.some((item) => item.copies > 0),
    coverUrl: coverUrlFor(book),
  };
}

async function listBooks(query) {
  const { page, limit } = query;
  const filter = buildCatalogFilter(query);

  // Sorted by title, then _id to break ties, so no book shows on two pages or on none.
  const [books, total] = await Promise.all([
    Book.find(filter)
      .sort({ title: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Book.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);
  return {
    data: books.map(publicBook),
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

module.exports = { listBooks, buildCatalogFilter, escapeRegex, publicBook, coverUrlFor };
