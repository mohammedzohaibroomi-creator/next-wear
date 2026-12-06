import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, User, Heart, ShoppingBag, Menu, X, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { NWMonogramSVG } from './three/NWMonogram3D';

const ADMIN_PORTAL_URL =
  import.meta.env.VITE_ADMIN_PORTAL_URL ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('.netlify.app')
    ? 'https://nextwear-admin.netlify.app'
    : typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')
    ? '/admin'
    : 'http://localhost:5001');
const IS_INTERNAL_ADMIN = ADMIN_PORTAL_URL.startsWith('/');

const CATEGORY_STRIP = [
  { label: 'All Luxury', to: '/shop', cat: null },
  { label: "Men's Clothing", to: '/shop?category=Men%27s%20Clothing', cat: "Men's Clothing" },
  { label: "Women's Clothing", to: '/shop?category=Women%27s%20Clothing', cat: "Women's Clothing" },
  { label: 'Shoes', to: '/shop?category=Shoes', cat: 'Shoes' },
  { label: 'Sneakers', to: '/shop?category=Sneakers', cat: 'Sneakers' },
  { label: 'Watches', to: '/shop?category=Watches', cat: 'Watches' },
  { label: 'Jewellery', to: '/shop?category=Jewellery', cat: 'Jewellery' },
  { label: 'Sunglasses', to: '/shop?category=Sunglasses', cat: 'Sunglasses' },
  { label: 'Car Collection', to: '/shop?category=Car%20Collection', cat: 'Car Collection' },
  { label: 'Accessories', to: '/shop?category=Accessories', cat: 'Accessories' },
  { label: 'Oversized T-shirts', to: '/shop?category=Oversized%20T-shirts', cat: 'Oversized T-shirts' },
  { label: 'Hoodies', to: '/shop?category=Hoodies', cat: 'Hoodies' },
  { label: 'Jackets', to: '/shop?category=Jackets', cat: 'Jackets' },
];

export default function Navbar() {
  const { user, wishlistIds } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { setAuthModalOpen, setSearchOpen } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const activeCategory = new URLSearchParams(location.search).get('category');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: '/shop' },
    { label: 'Men', to: '/shop?gender=Men' },
    { label: 'Women', to: '/shop?gender=Women' },
    { label: 'New Arrivals', to: '/shop?tag=new' },
    { label: 'Collections', to: '/collections' },
    { label: 'About', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  const handleAccountClick = () => {
    if (user) {
      navigate('/account');
    } else {
      setAuthModalOpen(true);
    }
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-[#101010]/95 backdrop-blur-xl border-b border-[#E8DFD3]/12 pt-2.5 pb-2'
          : 'bg-[#101010]/85 backdrop-blur-lg border-b border-[#E8DFD3]/8 pt-3 pb-2'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
          <NWMonogramSVG className="w-7 h-5 sm:w-8 sm:h-6 shrink-0 transition-transform duration-500 group-hover:scale-105" />
          <div className="leading-none shrink-0">
            <span className="font-display text-base sm:text-lg tracking-[0.16em] sm:tracking-[0.2em] font-extrabold text-[#E8DFD3] block whitespace-nowrap">
              NEXTWEAR
            </span>
            <span className="block text-[8px] sm:text-[9px] tracking-[0.22em] sm:tracking-[0.3em] text-[#858585] uppercase mt-0.5 whitespace-nowrap">
              WEAR THE FUTURE.
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5">
          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className="text-[11px] xl:text-xs uppercase tracking-[0.14em] xl:tracking-[0.18em] text-[#E8DFD3]/80 hover:text-[#E8DFD3] transition-colors relative py-1 whitespace-nowrap after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#681629] after:transition-all after:duration-300"
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
            className="hidden md:inline-flex p-2 rounded-full text-[#E8DFD3]/80 hover:text-[#E8DFD3] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleAccountClick}
            aria-label="Account"
            className="p-2 rounded-full text-[#E8DFD3]/80 hover:text-[#E8DFD3] hover:bg-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {user?.role === 'admin' ? (
              <ShieldCheck className="w-4 h-4 text-[#8a2139]" />
            ) : (
              <User className="w-4 h-4" />
            )}
            {user && (
              <span className="hidden 2xl:inline text-[11px] uppercase tracking-widest text-[#E8DFD3]/90">
                {user.name.split(' ')[0]}
              </span>
            )}
          </button>

          <Link
            to="/account?tab=wishlist"
            aria-label="Wishlist"
            className="hidden md:inline-flex relative p-2 rounded-full text-[#E8DFD3]/80 hover:text-[#E8DFD3] hover:bg-white/5 transition-colors"
          >
            <Heart className="w-4 h-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#681629] text-[10px] font-semibold flex items-center justify-center text-[#E8DFD3]">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Shopping Bag"
            className="relative p-2 rounded-full text-[#E8DFD3]/80 hover:text-[#E8DFD3] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#E8DFD3] text-[#101010] text-[10px] font-bold flex items-center justify-center">
                {totalCount}
              </span>
            )}
          </button>

          {IS_INTERNAL_ADMIN ? (
            <Link
              to={ADMIN_PORTAL_URL}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#681629]/25 hover:bg-[#681629] border border-[#681629]/60 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#E8DFD3] transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Login</span>
            </Link>
          ) : (
            <a
              href={ADMIN_PORTAL_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#681629]/25 hover:bg-[#681629] border border-[#681629]/60 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#E8DFD3] transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Login</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 rounded-full text-[#E8DFD3] hover:bg-white/5 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable Category Strip */}
      <div className="border-t border-white/8 mt-2.5 pt-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_STRIP.map((item) => {
            const isActive =
              location.pathname === '/shop' &&
              ((item.cat === null && !activeCategory) || activeCategory === item.cat);
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.16em] font-medium border transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-[#681629] border-[#681629] text-[#E8DFD3] shadow-[0_4px_14px_rgba(104,22,41,0.45)]'
                    : 'bg-[#161616]/90 border-white/10 text-[#E8DFD3]/75 hover:text-[#E8DFD3] hover:border-[#681629]/60'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#101010]/98 border-t border-[#E8DFD3]/10 px-6 py-6 space-y-4 backdrop-blur-xl">
          <div className="grid grid-cols-2 gap-3">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="text-xs uppercase tracking-[0.2em] text-[#E8DFD3]/85 hover:text-[#E8DFD3] py-2 border-b border-white/5"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="pt-2 flex items-center justify-between text-xs text-[#858585]">
            <Link to="/track-order" onClick={() => setMobileOpen(false)} className="hover:text-[#E8DFD3]">
              Track Order
            </Link>
            {IS_INTERNAL_ADMIN ? (
              <Link
                to={ADMIN_PORTAL_URL}
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#681629]/30 border border-[#681629]/60 text-[#E8DFD3] text-[11px] uppercase tracking-wider font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Login
              </Link>
            ) : (
              <a
                href={ADMIN_PORTAL_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#681629]/30 border border-[#681629]/60 text-[#E8DFD3] text-[11px] uppercase tracking-wider font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Login
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
