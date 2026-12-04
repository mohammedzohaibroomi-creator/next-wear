import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [config, setConfig] = useState({
    banners: [],
    codEnabled: true,
    whatsappNumber: '917013928603',
    freeShippingThresholdInr: 4999,
    standardShippingInr: 199,
    upiId: '8333850878@fam',
    upiPayeeName: 'Next Way',
    reviews: [],
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const refreshConfig = useCallback(async () => {
    try {
      const data = await apiFetch('/api/storefront/config');
      setConfig(data);
    } catch {
      // keep fallback config
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  return (
    <StoreContext.Provider
      value={{
        config,
        refreshConfig,
        authModalOpen,
        setAuthModalOpen,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
