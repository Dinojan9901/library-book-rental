import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const { cart } = useCart();

  return (
    <>
      <header className="site-header">
        <div className="container header-row">
          <Link to="/" className="brand">
            Library Book Rental
          </Link>
          <nav className="nav">
            <NavLink to="/" end>
              Catalog
            </NavLink>
            <NavLink to="/cart">Cart ({cart.totalQuantity})</NavLink>
            {user && <NavLink to="/orders">My orders</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin/books/new">Add a book</NavLink>}
            {user ? (
              <span className="nav-user">
                Hi, {user.name}
                <button type="button" className="link-button" onClick={logout}>
                  Log out
                </button>
              </span>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <NavLink to="/register">Register</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
