import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/api';

export default function CartDrawer() {
  const { items, subtotal, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const { config } = useStore();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  const threshold = config.freeShippingThresholdInr || 4999;
  const remainingForFree = Math.max(0, threshold - subtotal);
  const progress = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => setDrawerOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-md bg-[#121212] border-l border-[#E8DFD3]/15 flex flex-col h-full shadow-2xl">
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#8a2139]" />
            <h2 className="font-display text-sm uppercase tracking-[0.22em]">Your Bag</h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Shipping Bar */}
        <div className="px-6 py-3 bg-[#171717] border-b border-white/5">
          <p className="text-xs text-[#E8DFD3]/85 mb-2">
            {remainingForFree === 0
              ? 'Complimentary Express Air Shipping across India unlocked.'
              : `Add ${formatINR(remainingForFree)} more for complimentary Pan-India Express Shipping.`}
          </p>
          <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#681629] to-[#E8DFD3] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="w-16 h-16 rounded-full border border-white/10 flex items-center justify-center">
                <ShoppingBag className="w-6 h-6 text-[#858585]" />
              </div>
              <div>
                <p className="font-display text-sm tracking-[0.2em] uppercase">Your bag is empty</p>
                <p className="text-xs text-[#858585] mt-1">Explore the FW26 futuristic drop.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/shop');
                }}
                className="px-6 py-3 bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] text-xs uppercase tracking-[0.22em] rounded-full transition-colors cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="flex gap-4 p-3 rounded-xl bg-[#181818] border border-white/5"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-20 h-24 object-cover rounded-lg bg-[#101010] shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-medium text-[#E8DFD3] truncate">{item.name}</h3>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        className="text-[#858585] hover:text-red-400 transition-colors cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#858585] mt-0.5">
                      Size {item.size} • {item.color}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center border border-white/15 rounded-full">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity - 1)}
                        className="p-1.5 hover:text-[#E8DFD3] text-[#858585] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-medium">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.key, item.quantity + 1)}
                        className="p-1.5 hover:text-[#E8DFD3] text-[#858585] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold">
                      {formatINR(item.price_inr * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Checkout */}
        {items.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-[#141414] space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#858585]">Subtotal (Incl. GST)</span>
              <span className="font-display text-lg font-bold">{formatINR(subtotal)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                navigate('/checkout');
              }}
              className="nw-btn-shimmer w-full py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] text-xs uppercase tracking-[0.25em] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
