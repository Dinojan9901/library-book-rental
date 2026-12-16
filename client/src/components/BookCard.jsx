import { Link } from 'react-router';
import { assetUrl } from '../api';

export default function BookCard({ book }) {
  return (
    <Link to={`/books/${book.id}`} className="book-card">
      {book.coverUrl ? (
        <img src={assetUrl(book.coverUrl)} alt={`Cover of ${book.title}`} loading="lazy" />
      ) : (
        <div className="cover-placeholder">No cover</div>
      )}
      <div className="book-card-body">
        <h3>{book.title}</h3>
        <p className="muted">{book.author}</p>
        <p className="book-card-tags">
          <span className="tag">{book.category}</span>
          <span className={book.available ? 'tag tag-ok' : 'tag tag-out'}>
            {book.available ? 'Available' : 'Out of stock'}
          </span>
        </p>
      </div>
    </Link>
  );
}
