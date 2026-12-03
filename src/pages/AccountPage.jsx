import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Heart, LogOut, Package, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatINR } from '../lib/api';
import ProductCard from '../components/ProductCard';

export default function AccountPage() {
  const { user, logout, loading } = useAuth();
  const { setAuthModalOpen } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'orders';

  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState([]);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/orders/my')
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
    apiFetch('/api/wishlist')
      .then((d) => setWishlist(d.items || []))
      .catch(() => {});
  }, [user]);

  if (loading) {
    return <div className="min-h-screen bg-[#101010] pt-36 text-center text-sm text-[#858585]">Loading Atelier Profile...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#101010] pt-36 pb-24 px-4 text-center space-y-5">
        <UserIcon className="w-12 h-12 text-[#8a2139] mx-auto" />
        <h1 className="font-display text-3xl font-bold">Member Access Required</h1>
        <p className="text-sm text-[#858585] max-w-md mx-auto">
          Sign in to view your NEXTWARE order history, saved wishlist pieces, and express checkout details.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="px-8 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold cursor-pointer"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Profile Header */}
        <div className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-[#8a2139] font-semibold">
              {user.role === 'admin' ? 'Administrator Account' : 'NEXTWARE Member'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">{user.name}</h1>
            <p className="text-xs text-[#858585] mt-1">
              {user.email} {user.phone ? `• ${user.phone}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={logout}
              className="px-5 py-2.5 rounded-full border border-white/15 hover:border-white/40 text-xs uppercase tracking-widest flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'orders' })}
            className={`px-6 py-2.5 rounded-full text-xs uppercase tracking-widest flex items-center gap-2 border cursor-pointer ${
              tab === 'orders'
                ? 'bg-[#E8DFD3] text-[#101010] border-[#E8DFD3] font-semibold'
                : 'bg-[#151515] text-[#858585] border-white/10'
            }`}
          >
            <Package className="w-4 h-4" /> Order History ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'wishlist' })}
            className={`px-6 py-2.5 rounded-full text-xs uppercase tracking-widest flex items-center gap-2 border cursor-pointer ${
              tab === 'wishlist'
                ? 'bg-[#E8DFD3] text-[#101010] border-[#E8DFD3] font-semibold'
                : 'bg-[#151515] text-[#858585] border-white/10'
            }`}
          >
            <Heart className="w-4 h-4" /> Wishlist ({wishlist.length})
          </button>
        </div>

        {tab === 'orders' ? (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#141414] border border-white/10 text-center space-y-3">
                <p className="text-sm text-[#858585]">You haven’t placed any orders yet.</p>
                <Link
                  to="/shop"
                  className="inline-block px-6 py-3 rounded-full bg-[#681629] text-xs uppercase tracking-widest"
                >
                  Shop FW26 Drop
                </Link>
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
                    <div>
                      <span className="font-display text-lg font-bold">{ord.order_number}</span>
                      <p className="text-xs text-[#858585]">
                        Placed {new Date(ord.created_at).toLocaleDateString('en-IN')} • {ord.payment_method}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="px-3 py-1 rounded-full bg-[#681629]/30 border border-[#681629] text-[11px] uppercase tracking-widest">
                        {ord.order_status}
                      </span>
                      <span className="font-display text-lg font-bold">{formatINR(ord.total_inr)}</span>
                      <Link
                        to={`/track-order?order=${ord.order_number}`}
                        className="text-xs uppercase tracking-widest underline text-[#E8DFD3]/80 hover:text-white"
                      >
                        Track
                      </Link>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {ord.items.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3 bg-[#101010] p-2.5 rounded-xl border border-white/5">
                        <img src={item.image} alt={item.name} className="w-10 h-12 rounded object-cover" />
                        <div>
                          <p className="text-xs font-medium">{item.name}</p>
                          <p className="text-[10px] text-[#858585]">
                            {item.size} • {item.color} × {item.quantity}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div>
            {wishlist.length === 0 ? (
              <div className="p-12 rounded-2xl bg-[#141414] border border-white/10 text-center space-y-3">
                <p className="text-sm text-[#858585]">Your wishlist is empty.</p>
                <Link
                  to="/shop"
                  className="inline-block px-6 py-3 rounded-full bg-[#681629] text-xs uppercase tracking-widest"
                >
                  Explore Collection
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {wishlist.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
