import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/api';

export default function ProductCard({ product }) {
  const { wishlistIds, toggleWishlist } = useAuth();
  const { addItem } = useCart();
  const { setAuthModalOpen } = useStore();

  const isSaved = wishlistIds.includes(product.id);
  const primaryImage = product.images?.[0] || '/images/prod-oversized-tee.jpg';
  const secondaryImage = product.images?.[1] || primaryImage;

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleWishlist(product.id);
    if (res?.requiresAuth) setAuthModalOpen(true);
  };

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const defaultSize = product.sizes?.[1] || product.sizes?.[0] || 'M';
    const defaultColor = product.colors?.[0]?.name || 'Midnight Black';
    addItem(product, defaultSize, defaultColor, 1, true);
  };

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group relative flex flex-col bg-[#151515] border border-white/8 rounded-2xl overflow-hidden hover:border-[#681629]/70 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-15px_rgba(104,22,41,0.35)]"
    >
      {/* Image Frame */}
      <div className="relative aspect-[4/5] overflow-hidden bg-[#111111]">
        <img
          src={primaryImage}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-all duration-700 group-hover:scale-105 group-hover:opacity-0"
        />
        <img
          src={secondaryImage}
          alt={`${product.name} alternate view`}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover opacity-0 scale-105 transition-all duration-700 group-hover:opacity-100 group-hover:scale-100"
        />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.is_new_arrival && (
            <span className="px-2.5 py-1 rounded-full bg-[#101010]/85 backdrop-blur text-[10px] uppercase tracking-[0.18em] text-[#E8DFD3] border border-white/10">
              New Drop
            </span>
          )}
          {product.is_best_seller && (
            <span className="px-2.5 py-1 rounded-full bg-[#681629]/90 backdrop-blur text-[10px] uppercase tracking-[0.18em] text-[#E8DFD3] flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" /> Best Seller
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className={`absolute top-3 right-3 w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer ${
            isSaved
              ? 'bg-[#681629] border-[#681629] text-[#E8DFD3]'
              : 'bg-[#101010]/70 border-white/15 text-[#E8DFD3]/80 hover:border-[#E8DFD3]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>

        {/* Quick Add Overlay */}
        <div className="absolute inset-x-3 bottom-3 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={handleQuickAdd}
            className="w-full py-2.5 rounded-full bg-[#101010]/90 hover:bg-[#681629] text-[#E8DFD3] border border-[#E8DFD3]/20 text-[11px] uppercase tracking-[0.22em] font-semibold flex items-center justify-center gap-2 backdrop-blur-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {product.stock > 0 ? 'Quick Add' : 'Sold Out'}
          </button>
        </div>
      </div>

      {/* Product Info */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#858585] mb-1">
            <span>{product.category}</span>
            <span>{product.gender}</span>
          </div>
          <h3 className="text-sm sm:text-base font-medium text-[#E8DFD3] group-hover:text-white line-clamp-1">
            {product.name}
          </h3>
          <p className="text-[11px] text-[#858585] line-clamp-1 mt-0.5">
            {product.subtitle || 'Sample Product'}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-sm sm:text-base font-bold text-[#E8DFD3]">
              {formatINR(product.price_inr)}
            </span>
            {product.compare_at_inr && (
              <span className="text-xs text-[#858585] line-through">
                {formatINR(product.compare_at_inr)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {product.colors?.slice(0, 3).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="w-3 h-3 rounded-full border border-white/25"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </Link>
  );
}
