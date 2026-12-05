import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Sparkles, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/api';

export default function ProductCard({ product }) {
  const { wishlistIds, toggleWishlist } = useAuth();
  const { addItem } = useCart();
  const { setAuthModalOpen } = useStore();
  const navigate = useNavigate();

  const isSaved = wishlistIds.includes(product.id);
  const primaryImage = product.images?.[0] || '/images/prod-oversized-tee.jpg';
  const secondaryImage = product.images?.[1] || primaryImage;
  const defaultSize = product.sizes?.[1] || product.sizes?.[0] || 'M';
  const defaultColor = product.colors?.[0]?.name || 'Obsidian Black';

  const discountPct =
    product.compare_at_inr && product.compare_at_inr > product.price_inr
      ? Math.round(((product.compare_at_inr - product.price_inr) / product.compare_at_inr) * 100)
      : 0;

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleWishlist(product.id);
    if (res?.requiresAuth) setAuthModalOpen(true);
  };

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, defaultSize, defaultColor, 1, true);
  };

  const handleBuyNow = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, defaultSize, defaultColor, 1, false);
    navigate('/checkout');
  };

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group relative flex flex-col bg-[#111111] border border-white/10 rounded-2xl overflow-hidden hover:border-white/45 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-15px_rgba(255,255,255,0.14)]"
    >
      {/* Image Frame */}
      <div className="relative aspect-[4/5] overflow-hidden bg-[#0A0A0A]">
        <img
          src={primaryImage}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            if (!e.currentTarget.dataset.fb) {
              e.currentTarget.dataset.fb = '1';
              e.currentTarget.src = '/images/prod-oversized-tee.jpg';
            }
          }}
          className="w-full h-full object-cover transition-all duration-700 group-hover:scale-105 group-hover:opacity-0"
        />
        <img
          src={secondaryImage}
          alt={`${product.name} alternate view`}
          loading="lazy"
          onError={(e) => {
            if (!e.currentTarget.dataset.fb) {
              e.currentTarget.dataset.fb = '1';
              e.currentTarget.src = '/images/prod-oversized-tee.jpg';
            }
          }}
          className="absolute inset-0 w-full h-full object-cover opacity-0 scale-105 transition-all duration-700 group-hover:opacity-100 group-hover:scale-100"
        />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {discountPct > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-white text-[#090909] text-[10px] uppercase tracking-[0.16em] font-bold">
              -{discountPct}%
            </span>
          )}
          {product.is_new_arrival && (
            <span className="px-2.5 py-1 rounded-full bg-[#090909]/85 backdrop-blur text-[10px] uppercase tracking-[0.18em] text-white border border-white/20">
              New Drop
            </span>
          )}
          {product.is_best_seller && (
            <span className="px-2.5 py-1 rounded-full bg-neutral-900/90 backdrop-blur text-[10px] uppercase tracking-[0.18em] text-neutral-200 border border-white/15 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-white" /> Best Seller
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
              ? 'bg-white border-white text-[#090909]'
              : 'bg-[#090909]/75 border-white/20 text-white/80 hover:border-white hover:text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Product Info */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-center justify-between text-[9px] sm:text-[10px] uppercase tracking-[0.18em] text-neutral-400 mb-1 gap-1">
            <span className="truncate">{product.category}</span>
            <span className="shrink-0">{product.gender}</span>
          </div>
          <h3 className="text-xs sm:text-base font-medium text-white group-hover:text-white line-clamp-1">
            {product.name}
          </h3>
          <p className="text-[10px] sm:text-[11px] text-neutral-400 line-clamp-1 mt-0.5">
            {product.subtitle || 'International Luxury Edition'}
          </p>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="font-display text-sm sm:text-base font-bold text-white">
                {formatINR(product.price_inr)}
              </span>
              {product.compare_at_inr && (
                <span className="text-[10px] sm:text-xs text-neutral-500 line-through">
                  {formatINR(product.compare_at_inr)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {product.colors?.slice(0, 3).map((c) => (
                <span
                  key={c.name}
                  title={c.name}
                  className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border border-white/30"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Mobile & Desktop Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={handleQuickAdd}
              className="w-full py-2 px-2.5 rounded-full bg-transparent hover:bg-white/10 text-white border border-white/25 text-[10px] uppercase tracking-[0.15em] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ShoppingBag className="w-3 h-3 shrink-0" />
              <span>{product.stock > 0 ? 'Add to Cart' : 'Sold Out'}</span>
            </button>
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={handleBuyNow}
              className="nw-btn-shimmer w-full py-2 px-2.5 rounded-full bg-white hover:bg-neutral-200 text-[#090909] text-[10px] uppercase tracking-[0.15em] font-bold flex items-center justify-center gap-1 shadow-[0_6px_18px_rgba(255,255,255,0.14)] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3 h-3 shrink-0" />
              <span>Buy Now</span>
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
}
