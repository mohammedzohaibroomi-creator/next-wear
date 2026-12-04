import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Box,
  Check,
  Heart,
  Layers,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  ZoomIn,
  X,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import ProductShowcase3D from '../components/three/ProductShowcase3D';
import ErrorBoundary from '../components/ErrorBoundary';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { wishlistIds, toggleWishlist } = useAuth();
  const { setAuthModalOpen } = useStore();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeImage, setActiveImage] = useState(0);
  const [viewMode, setViewMode] = useState('2d');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 50, y: 50, active: false });

  useEffect(() => {
    setLoading(true);
    setViewMode('2d');
    apiFetch(`/api/products/${slug}`)
      .then((data) => {
        setProduct(data.product);
        setRelated(data.related || []);
        setReviews(data.reviews || []);
        setActiveImage(0);
        setSelectedSize(data.product.sizes?.[1] || data.product.sizes?.[0] || 'M');
        setSelectedColor(data.product.colors?.[0]?.name || 'Midnight Black');
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#101010] pt-32 px-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="aspect-[4/5] rounded-3xl bg-[#161616] animate-pulse" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 bg-[#161616] rounded animate-pulse" />
            <div className="h-6 w-1/3 bg-[#161616] rounded animate-pulse" />
            <div className="h-32 w-full bg-[#161616] rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#101010] pt-36 text-center space-y-4">
        <h1 className="font-display text-3xl">Garment Not Found</h1>
        <Link to="/shop" className="inline-block px-6 py-3 rounded-full bg-[#681629] text-xs uppercase tracking-widest">
          Back to Archive
        </Link>
      </div>
    );
  }

  const images = product.images?.length ? product.images : ['/images/prod-oversized-tee.jpg'];
  const currentImg = images[activeImage] || images[0];
  const isSaved = wishlistIds.includes(product.id);

  const handleAddToCart = () => {
    addItem(product, selectedSize, selectedColor, 1, true);
  };

  const handleBuyNow = () => {
    addItem(product, selectedSize, selectedColor, 1, false);
    navigate('/checkout');
  };

  const handleWishlist = async () => {
    const res = await toggleWishlist(product.id);
    if (res?.requiresAuth) setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-[#858585] hover:text-[#E8DFD3] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Collection
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Gallery / 3D Viewer */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex p-1 rounded-full bg-[#161616] border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode('2d')}
                  className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-widest transition-colors cursor-pointer ${
                    viewMode === '2d' ? 'bg-[#681629] text-[#E8DFD3]' : 'text-[#858585]'
                  }`}
                >
                  Studio View
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-widest flex items-center gap-1.5 transition-colors cursor-pointer ${
                    viewMode === '3d' ? 'bg-[#681629] text-[#E8DFD3]' : 'text-[#858585]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" /> 360° Cloth 3D
                </button>
                {product.video_url && (
                  <button
                    type="button"
                    onClick={() => setViewMode('video')}
                    className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-widest transition-colors cursor-pointer ${
                      viewMode === 'video' ? 'bg-[#681629] text-[#E8DFD3]' : 'text-[#858585]'
                    }`}
                  >
                    360° Video
                  </button>
                )}
              </div>
              {viewMode === '2d' && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#858585] hover:text-[#E8DFD3] cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" /> Zoom
                </button>
              )}
            </div>

            {viewMode === '3d' ? (
              <div className="rounded-3xl bg-[#151515] border border-white/10 overflow-hidden relative">
                <span className="absolute top-4 left-4 z-10 text-[10px] uppercase tracking-[0.22em] text-[#858585] bg-[#101010]/70 px-3 py-1 rounded-full">
                  Drag to Rotate 360° • Scroll to Zoom
                </span>
                <ErrorBoundary>
                  <ProductShowcase3D
                    imageUrl={currentImg}
                    model3dUrl={product.model_3d_url || null}
                    garmentCategory={product.category}
                    accentHex={
                      product.colors?.find((c) => c.name === selectedColor)?.hex || '#681629'
                    }
                    className="w-full h-[520px]"
                  />
                </ErrorBoundary>
              </div>
            ) : viewMode === 'video' && product.video_url ? (
              <div className="aspect-[4/5] rounded-3xl overflow-hidden bg-[#151515] border border-white/10">
                <video
                  src={product.video_url}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div
                onClick={() => setZoomOpen(true)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width) * 100;
                  const y = ((e.clientY - rect.top) / rect.height) * 100;
                  setLensPos({ x, y, active: true });
                }}
                onMouseLeave={() => setLensPos((p) => ({ ...p, active: false }))}
                className="relative aspect-[4/5] rounded-3xl overflow-hidden bg-[#151515] border border-white/10 cursor-zoom-in"
              >
                <img
                  src={currentImg}
                  alt={product.name}
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fb) {
                      e.currentTarget.dataset.fb = '1';
                      e.currentTarget.src = '/images/prod-oversized-tee.jpg';
                    }
                  }}
                  className="w-full h-full object-cover transition-transform duration-300"
                  style={
                    lensPos.active
                      ? {
                          transform: 'scale(1.38)',
                          transformOrigin: `${lensPos.x}% ${lensPos.y}%`,
                        }
                      : undefined
                  }
                />
              </div>
            )}

            {/* Thumbnails */}
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setActiveImage(i);
                      setViewMode('2d');
                    }}
                    className={`w-20 h-24 rounded-xl overflow-hidden border transition-all shrink-0 cursor-pointer ${
                      activeImage === i ? 'border-[#681629] ring-2 ring-[#681629]/40' : 'border-white/10 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt=""
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fb) {
                          e.currentTarget.dataset.fb = '1';
                          e.currentTarget.src = '/images/prod-oversized-tee.jpg';
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-[#8a2139] font-semibold">
                <span>{product.category}</span>
                <span>•</span>
                <span>{product.gender}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2">{product.name}</h1>
              <p className="text-xs text-[#858585] mt-1">{product.subtitle}</p>
            </div>

            <div className="flex items-baseline gap-3 pb-5 border-b border-white/10">
              <span className="font-display text-3xl font-extrabold text-[#E8DFD3]">
                {formatINR(product.price_inr)}
              </span>
              {product.compare_at_inr && (
                <span className="text-base text-[#858585] line-through">
                  {formatINR(product.compare_at_inr)}
                </span>
              )}
              <span className="text-[11px] text-[#858585] ml-auto">Inclusive of all taxes (GST)</span>
            </div>

            <p className="text-sm text-[#E8DFD3]/85 leading-relaxed">{product.description}</p>

            {product.fabric_spec && (
              <div className="p-3.5 rounded-xl bg-[#151515] border border-white/10 flex items-center gap-3 text-xs text-[#E8DFD3]/90">
                <Layers className="w-4 h-4 text-[#8a2139] shrink-0" />
                <span>{product.fabric_spec}</span>
              </div>
            )}

            {/* Color Selector */}
            <div className="space-y-2.5">
              <div className="flex justify-between text-xs">
                <span className="uppercase tracking-[0.2em] text-[#858585]">Colorway</span>
                <span className="font-medium text-[#E8DFD3]">{selectedColor}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.colors?.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs transition-all cursor-pointer ${
                      selectedColor === c.name
                        ? 'border-[#E8DFD3] bg-white/10 text-[#E8DFD3]'
                        : 'border-white/10 bg-[#151515] text-[#858585] hover:border-white/30'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selector */}
            <div className="space-y-2.5">
              <div className="flex justify-between text-xs">
                <span className="uppercase tracking-[0.2em] text-[#858585]">Select Size</span>
                <span className="text-[#858585]">
                  {product.stock > 0 ? `${product.stock} units in Hyderabad Atelier` : 'Out of Stock'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {product.sizes?.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    className={`py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider border transition-all cursor-pointer ${
                      selectedSize === sz
                        ? 'bg-[#E8DFD3] text-[#101010] border-[#E8DFD3]'
                        : 'bg-[#151515] text-[#E8DFD3]/80 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* CTAs */}
            <div className="space-y-3 pt-2">
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={handleAddToCart}
                  className="nw-btn-shimmer flex-1 py-4 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {product.stock > 0 ? 'Add to Cart' : 'Sold Out'}
                </button>
                <button
                  type="button"
                  onClick={handleWishlist}
                  aria-label="Add to wishlist"
                  className={`w-14 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    isSaved
                      ? 'bg-[#681629]/30 border-[#681629] text-[#E8DFD3]'
                      : 'bg-[#151515] border-white/15 text-[#E8DFD3] hover:border-white/40'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isSaved ? 'fill-[#8a2139] text-[#8a2139]' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleBuyNow}
                className="w-full py-4 rounded-full bg-[#E8DFD3] hover:bg-white text-[#101010] text-xs uppercase tracking-[0.26em] font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                Buy Now — Express Checkout
              </button>
            </div>

            {/* Guarantees */}
            <div className="pt-4 space-y-2.5 text-xs text-[#858585] border-t border-white/10">
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#8a2139]" />
                <span>Free Express Air Delivery across India above ₹4,999</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#8a2139]" />
                <span>Cash on Delivery (COD) available across India</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#8a2139]" />
                <span>14-day hassle-free size exchange</span>
              </div>
            </div>
          </div>
        </div>

        {/* Product Reviews */}
        {reviews.length > 0 && (
          <section className="mt-20 pt-14 border-t border-white/10">
            <h2 className="font-display text-2xl font-bold mb-6 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#8a2139]" /> Client Feedback
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {reviews.map((r) => (
                <div key={r.id} className="p-6 rounded-2xl bg-[#151515] border border-white/10 space-y-2">
                  <div className="flex items-center gap-1 text-[#8a2139]">
                    {[...Array(r.rating)].map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <h3 className="text-sm font-semibold">{r.title}</h3>
                  <p className="text-xs text-[#858585]">{r.comment}</p>
                  <p className="text-[11px] text-[#E8DFD3]/70 pt-1">
                    {r.author_name} • {r.city}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-20 pt-14 border-t border-white/10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold mb-8">
              Complete the Silhouette
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            onClick={() => setZoomOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={currentImg}
            alt={product.name}
            className="max-h-[90vh] max-w-[92vw] object-contain rounded-2xl"
          />
        </div>
      )}
    </div>
  );
}
