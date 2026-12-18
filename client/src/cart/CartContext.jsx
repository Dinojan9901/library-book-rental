import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';

const EMPTY_CART = { items: [], totalQuantity: 0, totalFee: 0 };
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, ready } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loadError, setLoadError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setCart((await api.getCart()).cart);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    }
  }, []);

  // Reload when login state changes: a guest cart and a user cart are different carts.
  useEffect(() => {
    if (ready) {
      refresh();
    }
  }, [ready, user, refresh]);

  async function run(action) {
    const data = await action();
    setCart(data.cart);
  }

  const value = {
    cart,
    loadError,
    refresh,
    add: (bookId, format, quantity) => run(() => api.addToCart({ bookId, format, quantity })),
    update: (itemId, quantity) => run(() => api.updateCartItem(itemId, quantity)),
    remove: (itemId) => run(() => api.removeCartItem(itemId)),
    checkout: async () => {
      try {
        const { order } = await api.checkout();
        setCart(EMPTY_CART);
        return order;
      } catch (err) {
        // Stock may have changed: show the cart as the server has it now.
        await refresh();
        throw err;
      }
    },
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}
