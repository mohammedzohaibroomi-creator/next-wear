import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatINR } from '../lib/api';

const INDIAN_STATES = [
  'Maharashtra',
  'Delhi',
  'Karnataka',
  'Telangana',
  'Tamil Nadu',
  'Gujarat',
  'West Bengal',
  'Uttar Pradesh',
  'Rajasthan',
  'Kerala',
  'Punjab',
  'Haryana',
];

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { config } = useStore();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    customerName: user?.name || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    line1: '',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '',
  });

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');

  const [paymentMethod, setPaymentMethod] = useState('RAZORPAY');
  const [upiId, setUpiId] = useState('');
  const [sandboxModal, setSandboxModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const discount = appliedCoupon ? appliedCoupon.discount_inr : 0;
  const threshold = config.freeShippingThresholdInr || 4999;
  const standardShip = config.standardShippingInr || 199;
  const shipping = subtotal - discount >= threshold ? 0 : standardShip;
  const total = Math.max(0, subtotal - discount + shipping);

  const handleApplyCoupon = async () => {
    setCouponError('');
    try {
      const data = await apiFetch('/api/orders/validate-coupon', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput, subtotal }),
      });
      setAppliedCoupon(data);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
    }
  };

  const finalizeOrder = async (extraPayment = {}) => {
    setSubmitting(true);
    setError('');
    try {
      const data = await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          customerPhone: form.customerPhone,
          shippingAddress: {
            line1: form.line1,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
          },
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            size: i.size,
            color: i.color,
          })),
          couponCode: appliedCoupon?.code || null,
          paymentMethod,
          ...extraPayment,
        }),
      });
      clearCart();
      setConfirmedOrder(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) return;

    if (paymentMethod === 'COD') {
      await finalizeOrder();
      return;
    }

    if (paymentMethod === 'UPI') {
      if (!upiId.includes('@')) {
        setError('Please enter a valid UPI ID (e.g., name@okaxis or 7013928603@ybl).');
        return;
      }
      await finalizeOrder({ upiReference: `UPI-${upiId.trim()}-${Date.now().toString().slice(-4)}` });
      return;
    }

    // Razorpay
    setSubmitting(true);
    try {
      const rzp = await apiFetch('/api/orders/razorpay/create', {
        method: 'POST',
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          couponCode: appliedCoupon?.code || null,
        }),
      });

      if (rzp.mode === 'live' && window.Razorpay) {
        const options = {
          key: rzp.keyId,
          amount: rzp.amount,
          currency: rzp.currency,
          name: 'NEXTWARE',
          description: 'WEAR THE FUTURE.',
          order_id: rzp.razorpayOrderId,
          prefill: {
            name: form.customerName,
            email: form.customerEmail,
            contact: form.customerPhone,
          },
          theme: { color: '#681629' },
          handler: async (response) => {
            await finalizeOrder({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
          },
        };
        const instance = new window.Razorpay(options);
        instance.open();
        setSubmitting(false);
      } else {
        // Sandbox Demo Razorpay Checkout
        setSandboxModal(rzp);
        setSubmitting(false);
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="min-h-screen bg-[#101010] pt-32 pb-24 px-4">
        <div className="max-w-2xl mx-auto p-8 sm:p-12 rounded-3xl bg-[#141414] border border-[#681629]/60 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-[#681629]/25 border border-[#681629] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-[#E8DFD3]" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#8a2139] font-semibold">
              Order Confirmed
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              Thank You, {confirmedOrder.customer_name}
            </h1>
            <p className="text-sm text-[#858585] mt-2">
              Your order <strong className="text-[#E8DFD3]">{confirmedOrder.order_number}</strong> is
              queued at our Hyderabad Atelier.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#101010] border border-white/10 text-left space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#858585]">Payment Method</span>
              <span className="font-semibold">{confirmedOrder.payment_method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#858585]">Payment Status</span>
              <span className="uppercase text-[#E8DFD3]">{confirmedOrder.payment_status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#858585]">Total Paid / Payable</span>
              <span className="font-display text-base font-bold">
                {formatINR(confirmedOrder.total_inr)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Link
              to={`/track-order?order=${confirmedOrder.order_number}`}
              className="px-7 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.22em] font-semibold"
            >
              Track Order Live
            </Link>
            <Link
              to="/shop"
              className="px-7 py-3.5 rounded-full border border-white/15 hover:border-white/40 text-xs uppercase tracking-[0.22em]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#101010] pt-36 pb-24 text-center space-y-4 px-4">
        <h1 className="font-display text-3xl">Your Shopping Bag is Empty</h1>
        <p className="text-sm text-[#858585]">Select pieces from the FW26 collection to proceed.</p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-7 py-3.5 rounded-full bg-[#681629] text-xs uppercase tracking-[0.22em] cursor-pointer"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <p className="text-xs uppercase tracking-[0.3em] text-[#8a2139] font-semibold">
            Secure India Checkout
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold mt-2">Complete Your Order</h1>
        </div>

        <form onSubmit={handleCheckoutSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left: Shipping + Payment */}
          <div className="lg:col-span-7 space-y-8">
            <div className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-5">
              <h2 className="font-display text-lg uppercase tracking-[0.18em] flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#8a2139]" /> 01. Shipping Coordinates
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="Full Name"
                  className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                />
                <input
                  required
                  type="email"
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  placeholder="Email Address"
                  className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                />
                <input
                  required
                  type="tel"
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="Mobile (+91 70139 28603)"
                  className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                />
                <input
                  required
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="PIN Code (e.g. 500018)"
                  className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                />
              </div>
              <input
                required
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                placeholder="Street Address, Apartment, Landmark"
                className="w-full px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City"
                  className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                />
                <select
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Payment Method */}
            <div className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-5">
              <h2 className="font-display text-lg uppercase tracking-[0.18em] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#8a2139]" /> 02. Payment Gateway
              </h2>

              <div className="space-y-3">
                <label
                  className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-colors ${
                    paymentMethod === 'RAZORPAY'
                      ? 'bg-[#681629]/20 border-[#681629]'
                      : 'bg-[#101010] border-white/10'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'RAZORPAY'}
                    onChange={() => setPaymentMethod('RAZORPAY')}
                    className="mt-1 accent-[#681629]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-[#8a2139]" /> Razorpay Secure (Cards / Netbanking / Wallets)
                      </span>
                      <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded bg-white/10 text-[#E8DFD3]">
                        {config.razorpayMode === 'live' ? 'Live' : 'Sandbox'}
                      </span>
                    </div>
                    <p className="text-xs text-[#858585] mt-1">
                      256-bit encrypted checkout powered by Razorpay India.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-colors ${
                    paymentMethod === 'UPI'
                      ? 'bg-[#681629]/20 border-[#681629]'
                      : 'bg-[#101010] border-white/10'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'UPI'}
                    onChange={() => setPaymentMethod('UPI')}
                    className="mt-1 accent-[#681629]"
                  />
                  <div className="flex-1 space-y-3">
                    <div>
                      <span className="text-sm font-semibold flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#8a2139]" /> Instant UPI (GPay / PhonePe / Paytm / BHIM)
                      </span>
                      <p className="text-xs text-[#858585] mt-1">
                        Zero convenience fee. Enter your VPA / UPI ID for instant approval.
                      </p>
                    </div>
                    {paymentMethod === 'UPI' && (
                      <input
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="yourname@okaxis or 7013928603@ybl"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/15 text-xs focus:outline-none focus:border-[#681629]"
                      />
                    )}
                  </div>
                </label>

                {config.codEnabled && (
                  <label
                    className={`flex items-start gap-4 p-4 rounded-2xl border cursor-pointer transition-colors ${
                      paymentMethod === 'COD'
                        ? 'bg-[#681629]/20 border-[#681629]'
                        : 'bg-[#101010] border-white/10'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="mt-1 accent-[#681629]"
                    />
                    <div className="flex-1">
                      <span className="text-sm font-semibold">Cash on Delivery (COD)</span>
                      <p className="text-xs text-[#858585] mt-1">
                        Pay by cash or UPI QR to the courier upon doorstep delivery.
                      </p>
                    </div>
                  </label>
                )}
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Right: Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-28 p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-6">
              <h2 className="font-display text-lg uppercase tracking-[0.18em]">Order Summary</h2>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.key} className="flex items-center gap-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-14 h-16 rounded-lg object-cover bg-[#101010]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{item.name}</p>
                      <p className="text-[11px] text-[#858585]">
                        {item.size} • {item.color} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs font-semibold">
                      {formatINR(item.price_inr * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div className="pt-4 border-t border-white/10 space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#858585] absolute left-3 top-3" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Promo Code (Try FUTURE15)"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs uppercase focus:outline-none focus:border-[#681629]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-[#681629] text-xs uppercase tracking-wider font-semibold transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {couponError && <p className="text-[11px] text-red-400">{couponError}</p>}
                {appliedCoupon && (
                  <p className="text-[11px] text-emerald-400">
                    Code {appliedCoupon.code} applied! Saving {formatINR(appliedCoupon.discount_inr)}.
                  </p>
                )}
              </div>

              {/* Breakdown */}
              <div className="pt-4 border-t border-white/10 space-y-2.5 text-sm">
                <div className="flex justify-between text-[#858585]">
                  <span>Subtotal</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount ({appliedCoupon?.code})</span>
                    <span>-{formatINR(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#858585]">
                  <span>Pan-India Express Shipping</span>
                  <span>{shipping === 0 ? 'FREE' : formatINR(shipping)}</span>
                </div>
                <div className="pt-3 border-t border-white/10 flex justify-between items-baseline">
                  <span className="font-display text-base uppercase tracking-wider">Total</span>
                  <span className="font-display text-2xl font-extrabold">{formatINR(total)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="nw-btn-shimmer w-full py-4 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.26em] font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {submitting
                  ? 'Processing...'
                  : paymentMethod === 'COD'
                  ? `Place COD Order • ${formatINR(total)}`
                  : `Pay ${formatINR(total)}`}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Sandbox Razorpay Modal */}
      {sandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md" />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-[#161616] border border-[#681629] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#8a2139] font-bold">
                  Razorpay Sandbox Simulator
                </p>
                <h3 className="font-display text-xl font-bold mt-1">NEXTWARE India</h3>
              </div>
              <span className="font-display text-lg font-bold">
                {formatINR(sandboxModal.amount / 100)}
              </span>
            </div>
            <p className="text-xs text-[#858585] leading-relaxed">
              Live Razorpay keys are not configured in <code>.env</code>, so this runs in secure
              test mode for order <code className="text-[#E8DFD3]">{sandboxModal.razorpayOrderId}</code>.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSandboxModal(null)}
                className="flex-1 py-3 rounded-full border border-white/15 text-xs uppercase tracking-widest cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const orderId = sandboxModal.razorpayOrderId;
                  setSandboxModal(null);
                  finalizeOrder({
                    razorpayOrderId: orderId,
                    razorpayPaymentId: `pay_nw_demo_${Date.now().toString().slice(-6)}`,
                  });
                }}
                className="flex-1 py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-widest font-semibold cursor-pointer"
              >
                Simulate Success
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
