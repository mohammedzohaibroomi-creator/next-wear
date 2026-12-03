import { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Search, User, Heart, ShoppingBag, Menu, X, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { NWMonogramSVG } from './three/NWMonogram3D';

export default function Navbar() {
  const { user, wishlistIds } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { setAuthModalOpen, setSearchOpen } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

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
          ? 'bg-[#101010]/90 backdrop-blur-xl border-b border-[#E8DFD3]/10 py-3'
          : 'bg-gradient-to-b from-[#101010]/90 via-[#101010]/45 to-transparent py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group shrink-0">
          <NWMonogramSVG className="w-9 h-7 transition-transform duration-500 group-hover:scale-105" />
          <div className="leading-none">
            <span className="font-display text-lg sm:text-xl tracking-[0.24em] font-extrabold text-[#E8DFD3]">
              NEXTWARE
            </span>
            <span className="block text-[9px] tracking-[0.36em] text-[#858585] uppercase mt-0.5">
              WEAR THE FUTURE.
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-6">
          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className="text-xs uppercase tracking-[0.2em] text-[#E8DFD3]/80 hover:text-[#E8DFD3] transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-[#681629] after:transition-all after:duration-300"
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
            className="p-2 rounded-full text-[#E8DFD3]/80 hover:text-[#E8DFD3] hover:bg-white/5 transition-colors cursor-pointer"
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
              <span className="hidden xl:inline text-[11px] uppercase tracking-widest text-[#E8DFD3]/90">
                {user.name.split(' ')[0]}
              </span>
            )}
          </button>

          <Link
            to="/account?tab=wishlist"
            aria-label="Wishlist"
            className="relative p-2 rounded-full text-[#E8DFD3]/80 hover:text-[#E8DFD3] hover:bg-white/5 transition-colors"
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
          </div>
        </div>
      )}
    </header>
  );
}
