import { Link, useLocation } from 'react-router-dom';
import { Home, Search, LayoutGrid, Heart, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  const { wishlistIds } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const { setSearchOpen } = useStore();

  const isHome = pathname === '/';
  const isShop = pathname === '/shop' || pathname === '/collections';
  const isWishlist = pathname === '/account';

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#090909]/95 backdrop-blur-xl border-t border-white/15 px-2 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 items-center">
        <Link
          to="/"
          className={`flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isHome ? 'text-white font-semibold' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <span
            className={`px-3 py-1 rounded-full transition-colors ${
              isHome ? 'bg-white text-[#090909]' : ''
            }`}
          >
            <Home className="w-4 h-4" />
          </span>
          <span>Home</span>
        </Link>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] text-neutral-400 hover:text-white transition-colors cursor-pointer"
        >
          <span className="px-3 py-1 rounded-full">
            <Search className="w-4 h-4" />
          </span>
          <span>Search</span>
        </button>

        <Link
          to="/shop"
          className={`flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isShop ? 'text-white font-semibold' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <span
            className={`px-3 py-1 rounded-full transition-colors ${
              isShop ? 'bg-white text-[#090909]' : ''
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </span>
          <span>Shop</span>
        </Link>

        <Link
          to="/account?tab=wishlist"
          className={`relative flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isWishlist ? 'text-white font-semibold' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <span
            className={`relative px-3 py-1 rounded-full transition-colors ${
              isWishlist ? 'bg-white text-[#090909]' : ''
            }`}
          >
            <Heart className="w-4 h-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-white text-[#090909] text-[9px] font-bold flex items-center justify-center">
                {wishlistIds.length}
              </span>
            )}
          </span>
          <span>Wishlist</span>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="relative flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] text-neutral-400 hover:text-white transition-colors cursor-pointer"
        >
          <span className="relative px-3 py-1 rounded-full">
            <ShoppingBag className="w-4 h-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-white text-[#090909] text-[9px] font-bold flex items-center justify-center">
                {totalCount}
              </span>
            )}
          </span>
          <span>Bag</span>
        </button>
      </div>
    </nav>
  );
}
