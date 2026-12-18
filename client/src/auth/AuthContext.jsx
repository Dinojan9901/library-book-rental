import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // With a saved token, wait for /me before showing the page, so it doesn't flash "logged out".
  const [ready, setReady] = useState(() => !tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) {
      return;
    }
    api
      .me()
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err.status === 401) {
          tokenStore.clear();
        }
      })
      .finally(() => setReady(true));
  }, []);

  // Merge the guest cart before setUser, so the cart loads once, already merged.
  // A failed merge only logs a warning; it must not block the login.
  async function startSession({ token, user: loggedIn }) {
    tokenStore.set(token);
    try {
      await api.mergeCart();
    } catch (err) {
      console.warn('The guest cart could not be merged:', err.message);
    }
    setUser(loggedIn);
  }

  const value = {
    user,
    ready,
    login: async (email, password) => startSession(await api.login({ email, password })),
    register: async (name, email, password) => startSession(await api.register({ name, email, password })),
    logout: () => {
      tokenStore.clear();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
