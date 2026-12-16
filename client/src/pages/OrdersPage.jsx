import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import { formatDate, formatFee } from '../format';
import ErrorMessage from '../components/ErrorMessage';

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .listOrders()
      .then((data) => setOrders(data.orders))
      .catch(setError);
  }, []);

  if (error) return <ErrorMessage error={error} />;
  if (!orders) return <p>Loading…</p>;

  return (
    <section>
      <h1>My orders</h1>
      {orders.length === 0 ? (
        <p>
          No orders yet. <Link to="/">Browse the catalog</Link>
        </p>
      ) : (
        <table className="cart-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Rented on</th>
              <th>Due</th>
              <th>Copies</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link to={`/orders/${order.id}`}>{order.id}</Link>
                </td>
                <td>{formatDate(order.orderDate)}</td>
                <td>{formatDate(order.dueDate)}</td>
                <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                <td>{formatFee(order.totalFee)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
