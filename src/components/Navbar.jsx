import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  User,
  Heart,
  ShoppingBag,
  Menu,
  X,
  ShieldCheck,
  ChevronDown,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';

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
];

const MEGA_APPAREL = [
  { label: "Men's Clothing", sub: 'Architectural Overcoats & Tailoring', to: '/shop?category=Men%27s%20Clothing' },
  { label: "Women's Clothing", sub: 'Monochrome Silk & Trench Silhouettes', to: '/shop?category=Women%27s%20Clothing' },
  { label: 'Oversized T-shirts', sub: '320 GSM Heavy Supima Drop', to: '/shop?category=Oversized%20T-shirts' },
  { label: 'Hoodies & Jackets', sub: '520 GSM French Terry & Outerwear', to: '/shop?category=Hoodies' },
];

const MEGA_LIFESTYLE = [
  { label: 'Shoes', sub: 'Hand-Burnished Italian Derby', to: '/shop?category=Shoes' },
  { label: 'Sneakers', sub: 'Monochrome Architectural Runners', to: '/shop?category=Sneakers' },
  { label: 'Watches', sub: 'Grade-5 Titanium Chronographs', to: '/shop?category=Watches' },
  { label: 'Jewellery', sub: '925 Sterling Silver & Signet Rings', to: '/shop?category=Jewellery' },
  { label: 'Sunglasses', sub: 'Japanese Acetate UV400 Frames', to: '/shop?category=Sunglasses' },
  { label: 'Car Collection', sub: 'Carbon-Weave Motorsport Capsule', to: '/shop?category=Car%20Collection' },
  { label: 'Accessories', sub: 'Ballistic Cordura & Hardware', to: '/shop?category=Accessories' },
];

export default function Navbar() {
  const { user, wishlistIds } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { setAuthModalOpen, setSearchOpen } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const activeCategory = new URLSearchParams(location.search).get('category');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMegaOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Trending', to: '/shop?tag=trending' },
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
      onMouseLeave={() => setMegaOpen(false)}
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-[#090909]/95 backdrop-blur-xl border-b border-white/15 pt-2.5 pb-2'
          : 'bg-[#090909]/85 backdrop-blur-lg border-b border-white/10 pt-3 pb-2'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0 shrink">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-[#090909] flex items-center justify-center font-display text-[11px] sm:text-xs font-extrabold tracking-tight shrink-0 transition-transform duration-300 group-hover:scale-105">
            NW
          </div>
          <div className="leading-none min-w-0">
            <span className="font-display text-base sm:text-xl tracking-[0.18em] sm:tracking-[0.26em] font-extrabold text-white block truncate">
              NEXTWEAR
            </span>
            <span className="block text-[8px] sm:text-[9px] tracking-[0.24em] sm:tracking-[0.36em] text-neutral-400 uppercase mt-0.5 truncate">
              WEAR THE FUTURE.
            </span>
          </div>
        </Link>

        {/* Desktop Links with Mega Menu Trigger */}
        <nav className="hidden lg:flex items-center gap-6">
          <button
            type="button"
            onMouseEnter={() => setMegaOpen(true)}
            onClick={() => setMegaOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-white/90 hover:text-white transition-colors py-1 cursor-pointer"
          >
            <span>Departments</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${megaOpen ? 'rotate-180' : ''}`} />
          </button>

          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              onMouseEnter={() => setMegaOpen(false)}
              className="text-xs uppercase tracking-[0.2em] text-neutral-300 hover:text-white transition-colors relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-white after:transition-all after:duration-300"
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search products"
            className="hidden md:inline-flex p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleAccountClick}
            aria-label="Account"
            className="p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {user?.role === 'admin' ? (
              <ShieldCheck className="w-4 h-4 text-white" />
            ) : (
              <User className="w-4 h-4" />
            )}
            {user && (
              <span className="hidden xl:inline text-[11px] uppercase tracking-widest text-white">
                {user.name.split(' ')[0]}
              </span>
            )}
          </button>

          <Link
            to="/account?tab=wishlist"
            aria-label="Wishlist"
            className="hidden md:inline-flex relative p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Heart className="w-4 h-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-white text-[#090909] text-[10px] font-bold flex items-center justify-center">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Shopping Bag"
            className="relative p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-white text-[#090909] text-[10px] font-bold flex items-center justify-center">
                {totalCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 rounded-full text-white hover:bg-white/10 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Desktop Mega Menu Dropdown */}
      {megaOpen && (
        <div className="hidden lg:block border-t border-white/15 bg-[#0A0A0A]/98 backdrop-blur-2xl shadow-2xl">
          <div className="max-w-7xl mx-auto px-8 py-8 grid grid-cols-12 gap-8">
            <div className="col-span-4 space-y-4">
              <p className="text-[10px] uppercase tracking-[0.28em] text-neutral-500 font-semibold">
                Ready-to-Wear Apparel
              </p>
              <div className="space-y-2.5">
                {MEGA_APPAREL.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMegaOpen(false)}
                    className="block p-2.5 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/10 transition-all"
                  >
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">{item.sub}</div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="col-span-5 space-y-4 border-l border-white/10 pl-8">
              <p className="text-[10px] uppercase tracking-[0.28em] text-neutral-500 font-semibold">
                Footwear, Horology &amp; Luxury Lifestyle
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {MEGA_LIFESTYLE.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMegaOpen(false)}
                    className="block p-2.5 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/10 transition-all"
                  >
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
                      {item.label}
                    </div>
                    <div className="text-[10px] text-neutral-400 mt-0.5 line-clamp-1">{item.sub}</div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="col-span-3">
              <Link
                to="/shop?category=Car%20Collection"
                onClick={() => setMegaOpen(false)}
                className="group relative block h-full min-h-[210px] rounded-2xl overflow-hidden border border-white/15 bg-[#121212]"
              >
                <img
                  src="/images/cat-car-collection.svg"
                  alt="NEXTWEAR Car Collection"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <span className="text-[9px] uppercase tracking-[0.26em] text-neutral-300">
                    Limited Capsule
                  </span>
                  <div className="font-display text-sm font-bold text-white flex items-center justify-between mt-0.5">
                    <span>Car Collection</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Horizontal Scrollable Category Strip */}
      <div className="border-t border-white/10 mt-2.5 pt-2">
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
                    ? 'bg-white border-white text-[#090909] font-bold shadow-[0_4px_14px_rgba(255,255,255,0.2)]'
                    : 'bg-[#141414]/90 border-white/10 text-neutral-300 hover:text-white hover:border-white/40'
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
        <div className="lg:hidden bg-[#090909]/98 border-t border-white/15 px-6 py-6 space-y-5 backdrop-blur-xl max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORY_STRIP.slice(1).map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="text-xs uppercase tracking-[0.16em] text-neutral-200 hover:text-white py-2 border-b border-white/10"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="text-[11px] uppercase tracking-[0.2em] text-neutral-400 hover:text-white py-1.5"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-neutral-400">
            <Link to="/track-order" onClick={() => setMobileOpen(false)} className="hover:text-white">
              Track Order
            </Link>
            <Link to="/policies#faq" onClick={() => setMobileOpen(false)} className="hover:text-white">
              FAQs &amp; Policies
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
