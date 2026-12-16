import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import { formatDate, formatFee } from '../format';
import ErrorMessage from '../components/ErrorMessage';

export default function OrderPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const justPlaced = useLocation().state?.justPlaced;
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let current = true;
    api
      .getOrder(id)
      .then((data) => current && setOrder(data.order))
      .catch((err) => current && setError(err));
    return () => {
      current = false;
    };
  }, [id]);

  if (error) return <ErrorMessage error={error} />;
  if (!order) return <p>Loading…</p>;

  return (
    <section>
      {justPlaced && <p className="alert alert-ok">Thank you! Your rental is confirmed.</p>}
      <h1>Order {order.id}</h1>
      <dl className="order-facts">
        <dt>Rental date</dt>
        <dd>{formatDate(order.orderDate)}</dd>
        <dt>Due date</dt>
        <dd>
          <strong>{formatDate(order.dueDate)}</strong>
        </dd>
        <dt>Email</dt>
        <dd>
          {order.emailSent
            ? `A confirmation was sent to ${user.email}.`
            : "We couldn't send the confirmation email, but your rental is confirmed."}
        </dd>
      </dl>
      <table className="cart-table">
        <thead>
          <tr>
            <th>Book</th>
            <th>Format</th>
            <th>Quantity</th>
            <th>Fee</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={`${item.bookId}-${item.format}`}>
              <td>
                <Link to={`/books/${item.bookId}`}>{item.title}</Link>
              </td>
              <td>{item.format}</td>
              <td>{item.quantity}</td>
              <td>{formatFee(item.lineFee)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="cart-summary">
        <p>
          Total <strong>{formatFee(order.totalFee)}</strong>
        </p>
      </div>
      <Link to="/orders">All my orders</Link>
    </section>
  );
}
