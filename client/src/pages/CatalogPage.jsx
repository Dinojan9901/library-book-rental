import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../api';
import { CATEGORIES, FORMATS } from '../format';
import BookCard from '../components/BookCard';
import ErrorMessage from '../components/ErrorMessage';
import Pagination from '../components/Pagination';

const PAGE_SIZE = 12;
const SEARCH_DELAY_MS = 400;

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const category = params.get('category') ?? '';
  const format = params.get('format') ?? '';
  const availability = params.get('availability') ?? 'all';
  const page = Number(params.get('page')) || 1;

  const [searchText, setSearchText] = useState(search);
  const [searchInUrl, setSearchInUrl] = useState(search);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // The URL changed from outside (Back button, a link): show its search in the box.
  if (search !== searchInUrl) {
    setSearchInUrl(search);
    setSearchText(search);
  }

  const updateParams = useCallback(
    (changes) => {
      // Start from the live URL. setSearchParams(fn) gets the params from the last render,
      // so two quick changes could overwrite each other.
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value === '' || value === 'all' || (key === 'page' && value === 1)) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      }
      setParams(next);
    },
    [setParams],
  );

  useEffect(() => {
    const text = searchText.trim();
    if (text === search) {
      return undefined;
    }
    const timer = setTimeout(() => updateParams({ search: text, page: 1 }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText, search, updateParams]);

  useEffect(() => {
    // Ignore a slow answer for filters that have already changed.
    let current = true;
    setError(null);
    api
      .listBooks({ search, category, format, availability, page, limit: PAGE_SIZE })
      .then((data) => current && setResult(data))
      .catch((err) => current && setError(err));
    return () => {
      current = false;
    };
  }, [search, category, format, availability, page]);

  return (
    <section>
      <h1>Catalog</h1>
      <form className="filters" role="search" onSubmit={(event) => event.preventDefault()}>
        <input
          type="search"
          placeholder="Search title, author or description"
          aria-label="Search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <select aria-label="Category" value={category} onChange={(event) => updateParams({ category: event.target.value, page: 1 })}>
          <option value="">All categories</option>
          {CATEGORIES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select aria-label="Format" value={format} onChange={(event) => updateParams({ format: event.target.value, page: 1 })}>
          <option value="">All formats</option>
          {FORMATS.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select
          aria-label="Availability"
          value={availability}
          onChange={(event) => updateParams({ availability: event.target.value, page: 1 })}
        >
          <option value="all">In stock or not</option>
          <option value="available">Available now</option>
        </select>
      </form>

      <ErrorMessage error={error} />
      {!result && !error && <p>Loading…</p>}
      {result && (
        <>
          <p className="muted">
            {result.total} {result.total === 1 ? 'book' : 'books'} found
          </p>
          {result.data.length === 0 ? (
            <p>No books match. Try fewer filters.</p>
          ) : (
            <div className="book-grid">
              {result.data.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          )}
          <Pagination {...result} onChange={(next) => updateParams({ page: next })} />
        </>
      )}
    </section>
  );
}
