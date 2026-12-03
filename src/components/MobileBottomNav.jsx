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
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#101010]/95 backdrop-blur-xl border-t border-[#E8DFD3]/12 px-2 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 items-center">
        <Link
          to="/"
          className={`flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isHome ? 'text-[#E8DFD3] font-semibold' : 'text-[#858585] hover:text-[#E8DFD3]'
          }`}
        >
          <span
            className={`px-3 py-1 rounded-full transition-colors ${
              isHome ? 'bg-[#681629] text-[#E8DFD3]' : ''
            }`}
          >
            <Home className="w-4 h-4" />
          </span>
          <span>Home</span>
        </Link>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[#858585] hover:text-[#E8DFD3] transition-colors cursor-pointer"
        >
          <span className="px-3 py-1 rounded-full">
            <Search className="w-4 h-4" />
          </span>
          <span>Search</span>
        </button>

        <Link
          to="/shop"
          className={`flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isShop ? 'text-[#E8DFD3] font-semibold' : 'text-[#858585] hover:text-[#E8DFD3]'
          }`}
        >
          <span
            className={`px-3 py-1 rounded-full transition-colors ${
              isShop ? 'bg-[#681629] text-[#E8DFD3]' : ''
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </span>
          <span>Categories</span>
        </Link>

        <Link
          to="/account?tab=wishlist"
          className={`relative flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
            isWishlist ? 'text-[#E8DFD3] font-semibold' : 'text-[#858585] hover:text-[#E8DFD3]'
          }`}
        >
          <span
            className={`relative px-3 py-1 rounded-full transition-colors ${
              isWishlist ? 'bg-[#681629] text-[#E8DFD3]' : ''
            }`}
          >
            <Heart className="w-4 h-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-[#8a2139] text-[9px] font-bold flex items-center justify-center text-[#E8DFD3]">
                {wishlistIds.length}
              </span>
            )}
          </span>
          <span>Wishlist</span>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="relative flex flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[#858585] hover:text-[#E8DFD3] transition-colors cursor-pointer"
        >
          <span className="relative px-3 py-1 rounded-full">
            <ShoppingBag className="w-4 h-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 right-1 w-4 h-4 rounded-full bg-[#E8DFD3] text-[#101010] text-[9px] font-bold flex items-center justify-center">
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
