import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { StoreProvider } from './context/StoreContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import AuthModal from './components/AuthModal';
import SearchModal from './components/SearchModal';
import WhatsAppButton from './components/WhatsAppButton';
import CustomerChatWidget from './components/CustomerChatWidget';
import MobileBottomNav from './components/MobileBottomNav';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import CollectionsPage from './pages/CollectionsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderTrackingPage from './pages/OrderTrackingPage';
import AccountPage from './pages/AccountPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import PoliciesPage from './pages/PoliciesPage';

function AdminPortalRedirect() {
  return (
    <div className="min-h-screen bg-[#101010] pt-36 pb-24 px-4 flex items-center justify-center">
      <div className="max-w-md w-full p-8 rounded-3xl bg-[#141414] border border-[#681629]/60 text-center space-y-5">
        <p className="text-xs uppercase tracking-[0.28em] text-[#8a2139] font-semibold">
          Separate Owner Portal
        </p>
        <h1 className="font-display text-2xl font-bold">NEXTWEAR Admin Operations</h1>
        <p className="text-xs text-[#858585] leading-relaxed">
          The Admin Portal runs as a separate linked site from the customer storefront. Open it directly below:
        </p>
        <a
          href={
            import.meta.env.VITE_ADMIN_URL ||
            (typeof window !== 'undefined' && window.location.hostname.endsWith('netlify.app')
              ? 'https://nextwear-admin.netlify.app'
              : 'http://localhost:5001')
          }
          className="inline-flex items-center justify-center w-full py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold"
        >
          Open Admin Portal
        </a>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <StoreProvider>
            <ScrollToTop />
            <div className="min-h-screen flex flex-col bg-[#101010] text-[#E8DFD3] pb-16 md:pb-0">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/shop" element={<ShopPage />} />
                  <Route path="/collections" element={<CollectionsPage />} />
                  <Route path="/product/:slug" element={<ProductDetailPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/track-order" element={<OrderTrackingPage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/policies" element={<PoliciesPage />} />
                  <Route path="/admin" element={<AdminPortalRedirect />} />
                </Routes>
              </main>
              <Footer />
              <CartDrawer />
              <AuthModal />
              <SearchModal />
              <WhatsAppButton />
              <CustomerChatWidget />
              <MobileBottomNav />
            </div>
          </StoreProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
