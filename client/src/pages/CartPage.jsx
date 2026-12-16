import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { assetUrl } from '../api';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { formatFee } from '../format';
import ErrorMessage from '../components/ErrorMessage';

export default function CartPage() {
  const { user } = useAuth();
  const { cart, loadError, update, remove, checkout } = useCart();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function act(action) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckout() {
    setError(null);
    setBusy(true);
    try {
      const order = await checkout();
      navigate(`/orders/${order.id}`, { state: { justPlaced: true } });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  if (loadError) return <ErrorMessage error={{ message: loadError }} />;

  if (cart.items.length === 0) {
    return (
      <section>
        <h1>Your cart</h1>
        <ErrorMessage error={error} />
        <p>Your cart is empty.</p>
        <Link to="/">Browse the catalog</Link>
      </section>
    );
  }

  return (
    <section>
      <h1>Your cart</h1>
      {!user && (
        <p className="alert alert-info">
          You're not logged in. Your cart is kept for this browser; when you log in, it moves to your account.
        </p>
      )}
      <table className="cart-table">
        <thead>
          <tr>
            <th colSpan={2}>Book</th>
            <th>Format</th>
            <th>Quantity</th>
            <th>Fee</th>
            <th aria-label="Remove" />
          </tr>
        </thead>
        <tbody>
          {cart.items.map((item) => (
            <tr key={item.id}>
              <td>{item.coverUrl && <img className="thumb" src={assetUrl(item.coverUrl)} alt="" />}</td>
              <td>
                <Link to={`/books/${item.bookId}`}>{item.title}</Link>
                <div className="muted">{item.author}</div>
              </td>
              <td>{item.format}</td>
              <td>
                <select
                  aria-label={`Quantity of ${item.title}`}
                  value={item.quantity}
                  disabled={busy}
                  onChange={(event) => act(() => update(item.id, Number(event.target.value)))}
                >
                  {Array.from({ length: Math.max(item.copiesAvailable, item.quantity) }, (_, index) => index + 1).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                {item.quantity > item.copiesAvailable && (
                  <div className="warning">Only {item.copiesAvailable} left</div>
                )}
              </td>
              <td>
                {formatFee(item.lineFee)}
                <div className="muted">{formatFee(item.feePerCopy)} each</div>
              </td>
              <td>
                <button type="button" className="link-button" disabled={busy} onClick={() => act(() => remove(item.id))}>
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="cart-summary">
        <p>
          {cart.totalQuantity} {cart.totalQuantity === 1 ? 'copy' : 'copies'} · Total <strong>{formatFee(cart.totalFee)}</strong>
        </p>
        <ErrorMessage error={error} />
        {user ? (
          <button type="button" disabled={busy} onClick={handleCheckout}>
            {busy ? 'Please wait…' : 'Rent now (mock checkout)'}
          </button>
        ) : (
          <Link className="button" to="/login" state={{ from: '/cart' }}>
            Log in to check out
          </Link>
        )}
      </div>
    </section>
  );
}
