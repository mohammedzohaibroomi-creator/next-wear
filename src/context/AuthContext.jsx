import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState([]);

  const loadWishlist = useCallback(async () => {
    try {
      const data = await apiFetch('/api/wishlist');
      setWishlistIds(data.items.map((i) => i.id));
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiFetch('/api/auth/session');
      setUser(data.user || null);
      if (data.user) {
        await loadWishlist();
      } else {
        setWishlistIds([]);
      }
    } catch {
      setUser(null);
      setWishlistIds([]);
    } finally {
      setLoading(false);
    }
  }, [loadWishlist]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.token) setStoredToken(data.token);
    setUser(data.user);
    await loadWishlist();
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) setStoredToken(data.token);
    setUser(data.user);
    setWishlistIds([]);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setStoredToken(null);
      setUser(null);
      setWishlistIds([]);
    }
  };

  const toggleWishlist = async (productId) => {
    if (!user) {
      return { requiresAuth: true };
    }
    const data = await apiFetch('/api/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    });
    setWishlistIds((prev) =>
      data.saved ? [...new Set([...prev, productId])] : prev.filter((id) => id !== productId)
    );
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        wishlistIds,
        login,
        register,
        logout,
        toggleWishlist,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
