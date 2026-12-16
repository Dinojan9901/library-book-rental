import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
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
