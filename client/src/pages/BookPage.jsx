import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, assetUrl } from '../api';
import { useCart } from '../cart/CartContext';
import ErrorMessage from '../components/ErrorMessage';

export default function BookPage() {
  const { id } = useParams();
  const { add } = useCart();
  const [book, setBook] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [format, setFormat] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [addError, setAddError] = useState(null);

  useEffect(() => {
    let current = true;
    api
      .getBook(id)
      .then(({ book: loaded }) => {
        if (!current) return;
        setBook(loaded);
        setFormat(loaded.formats.find((item) => item.copies > 0)?.format ?? '');
      })
      .catch((err) => current && setLoadError(err));
    return () => {
      current = false;
    };
  }, [id]);

  if (loadError) return <ErrorMessage error={loadError} />;
  if (!book) return <p>Loading…</p>;

  const copies = book.formats.find((item) => item.format === format)?.copies ?? 0;

  async function handleAdd(event) {
    event.preventDefault();
    setMessage('');
    setAddError(null);
    try {
      await add(book.id, format, quantity);
      setMessage(`Added ${quantity} × ${book.title} (${format}) to your cart.`);
    } catch (err) {
      setAddError(err);
    }
  }

  return (
    <article className="book-detail">
      {book.coverUrl ? (
        <img src={assetUrl(book.coverUrl)} alt={`Cover of ${book.title}`} />
      ) : (
        <div className="cover-placeholder">No cover</div>
      )}
      <div>
        <p>
          <Link to="/">← Back to the catalog</Link>
        </p>
        <h1>{book.title}</h1>
        <p className="muted">by {book.author}</p>
        <p>
          <span className="tag">{book.category}</span>
        </p>
        <p>{book.description}</p>

        <h2>Formats</h2>
        <ul className="format-list">
          {book.formats.map((item) => (
            <li key={item.format}>
              {item.format}: {item.copies > 0 ? `${item.copies} ${item.copies === 1 ? 'copy' : 'copies'} left` : 'out of stock'}
            </li>
          ))}
        </ul>

        {book.available ? (
          <form className="add-form" onSubmit={handleAdd}>
            <label>
              Format
              <select
                value={format}
                onChange={(event) => {
                  setFormat(event.target.value);
                  setQuantity(1);
                }}
              >
                {book.formats.map((item) => (
                  <option key={item.format} value={item.format} disabled={item.copies === 0}>
                    {item.format}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>
                {Array.from({ length: copies }, (_, index) => index + 1).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button type="submit">Add to cart</button>
          </form>
        ) : (
          <p className="alert alert-error">Out of stock in every format.</p>
        )}
        {message && (
          <p className="alert alert-ok">
            {message} <Link to="/cart">Go to cart</Link>
          </p>
        )}
        <ErrorMessage error={addError} />
      </div>
    </article>
  );
}
