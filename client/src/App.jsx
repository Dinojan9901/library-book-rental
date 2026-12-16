import { Link, Route, Routes } from 'react-router';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import AddBookPage from './pages/AddBookPage';
import BookPage from './pages/BookPage';
import CartPage from './pages/CartPage';
import CatalogPage from './pages/CatalogPage';
import LoginPage from './pages/LoginPage';
import OrderPage from './pages/OrderPage';
import OrdersPage from './pages/OrdersPage';
import RegisterPage from './pages/RegisterPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CatalogPage />} />
        <Route path="books/:id" element={<BookPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route
          path="orders"
          element={
            <RequireAuth>
              <OrdersPage />
            </RequireAuth>
          }
        />
        <Route
          path="orders/:id"
          element={
            <RequireAuth>
              <OrderPage />
            </RequireAuth>
          }
        />
        <Route
          path="admin/books/new"
          element={
            <RequireAuth role="admin">
              <AddBookPage />
            </RequireAuth>
          }
        />
        <Route
          path="*"
          element={
            <p>
              Page not found. <Link to="/">Go to the catalog</Link>
            </p>
          }
        />
      </Route>
    </Routes>
  );
}
