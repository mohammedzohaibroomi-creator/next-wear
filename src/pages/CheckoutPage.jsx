import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  QrCode,
  Receipt,
  ShieldCheck,
  Tag,
  Truck,
  Upload,
} from 'lucide-react';
import InvoiceModal from '../components/InvoiceModal';
import UpiQrCard from '../components/UpiQrCard';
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

  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingQrSession, setPendingQrSession] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploadingShot, setUploadingShot] = useState(false);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [confirmedInvoice, setConfirmedInvoice] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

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

  const finalizeOrder = async () => {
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
        }),
      });
      if (paymentMethod === 'UPI' && data.upiDeepLink) {
        setPendingQrSession({
          order: data.order,
          invoice: data.invoice || null,
          upiDeepLink: data.upiDeepLink,
          upiId: data.upiId,
          payeeName: data.payeeName,
          amount: data.amount,
        });
      } else {
        clearCart();
        setConfirmedOrder(data.order);
        setConfirmedInvoice(data.invoice || null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleScreenshotUpload = async (file) => {
    if (!file) return;
    setUploadingShot(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('screenshot', file);
      const res = await fetch('/api/orders/payment-proof-upload', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Upload failed.');
      setScreenshotUrl(json.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingShot(false);
    }
  };

  const handleConfirmPaid = async (e) => {
    e.preventDefault();
    if (!pendingQrSession) return;
    setSubmittingProof(true);
    setError('');
    try {
      const res = await apiFetch(
        `/api/orders/${encodeURIComponent(pendingQrSession.order.order_number)}/submit-payment`,
        {
          method: 'POST',
          body: JSON.stringify({
            transactionId,
            screenshotUrl,
          }),
        }
      );
      clearCart();
      setConfirmedOrder(res.order);
      setConfirmedInvoice(res.invoice || pendingQrSession.invoice || null);
      setPendingQrSession(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) return;

    await finalizeOrder();
  };

  if (confirmedOrder) {
    const isUpiPending = confirmedOrder.order_status === 'Pending' && confirmedOrder.payment_method === 'UPI';
    return (
      <div className="min-h-screen bg-[#101010] pt-32 pb-24 px-4">
        <div className="max-w-2xl mx-auto p-6 sm:p-12 rounded-3xl bg-[#141414] border border-[#681629]/60 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-[#681629]/25 border border-[#681629] flex items-center justify-center mx-auto">
            {isUpiPending ? (
              <Clock className="w-8 h-8 text-amber-300" />
            ) : (
              <CheckCircle2 className="w-8 h-8 text-[#E8DFD3]" />
            )}
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#8a2139] font-semibold">
              {isUpiPending ? 'Payment Verification In Progress' : 'Order Confirmed'}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold mt-2">
              {isUpiPending
                ? 'Your Payment Is Being Verified'
                : `Thank You, ${confirmedOrder.customer_name}`}
            </h1>
            <p className="text-sm text-[#858585] mt-2">
              Order <strong className="text-[#E8DFD3]">{confirmedOrder.order_number}</strong>{' '}
              {isUpiPending
                ? 'has been received with your payment proof and is queued for admin verification.'
                : 'is queued at our Hyderabad Atelier.'}
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#101010] border border-white/10 text-left space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#858585]">Order ID</span>
              <span className="font-semibold text-[#E8DFD3]">{confirmedOrder.order_number}</span>
            </div>
            {confirmedInvoice && (
              <div className="flex justify-between">
                <span className="text-[#858585]">Auto-Generated Invoice</span>
                <span className="font-semibold text-[#E8DFD3]">{confirmedInvoice.invoice_number}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#858585]">Payment Method</span>
              <span className="font-semibold">{confirmedOrder.payment_method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#858585]">Order Status</span>
              <span className="uppercase font-semibold text-amber-300">{confirmedOrder.order_status}</span>
            </div>
            {confirmedOrder.upi_transaction_id && (
              <div className="flex justify-between">
                <span className="text-[#858585]">UPI Transaction ID</span>
                <span className="font-mono text-[#E8DFD3]">{confirmedOrder.upi_transaction_id}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#858585]">Total Amount</span>
              <span className="font-display text-base font-bold">
                {formatINR(confirmedOrder.total_inr)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-4 pt-2">
            {confirmedInvoice && (
              <button
                type="button"
                onClick={() => setShowInvoiceModal(true)}
                className="px-7 py-3.5 rounded-full bg-[#151515] border border-[#681629] hover:bg-[#681629]/30 text-xs uppercase tracking-[0.22em] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Receipt className="w-4 h-4" /> View GST Invoice
              </button>
            )}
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
        {showInvoiceModal && confirmedInvoice && (
          <InvoiceModal invoice={confirmedInvoice} onClose={() => setShowInvoiceModal(false)} />
        )}
      </div>
    );
  }

  if (pendingQrSession) {
    return (
      <div className="min-h-screen bg-[#101010] pt-28 pb-24 px-4">
        <div className="max-w-xl mx-auto p-5 sm:p-8 rounded-3xl bg-[#141414] border border-[#681629]/60 space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-[10px] uppercase tracking-[0.22em] text-amber-300 font-semibold">
              Order Created • Status: Pending Payment
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Scan &amp; Pay {formatINR(pendingQrSession.amount)}
            </h1>
            <p className="text-xs text-[#858585]">
              Order ID: <strong className="text-[#E8DFD3] select-all">{pendingQrSession.order.order_number}</strong>{' '}
              • Locked Amount • Works with PhonePe, GPay, Paytm &amp; FamPay
            </p>
          </div>

          {/* Dynamic Branded QR Card (>=260px wide on mobile) */}
          <div className="flex flex-col items-center space-y-4">
            <UpiQrCard
              value={pendingQrSession.upiDeepLink}
              size={268}
              label={`${pendingQrSession.payeeName} • ${formatINR(pendingQrSession.amount)}`}
            />
            <div className="text-center text-[11px] text-[#858585] space-y-0.5">
              <p>UPI ID: <strong className="text-[#E8DFD3] select-all">{pendingQrSession.upiId}</strong></p>
              <p>Note / Reference: <strong className="text-[#E8DFD3]">{pendingQrSession.order.order_number}</strong></p>
            </div>

            {/* Direct Mobile UPI App Trigger */}
            <a
              href={pendingQrSession.upiDeepLink}
              className="w-full py-4 px-6 rounded-full bg-[#FAF3E8] hover:bg-white text-[#4A2511] text-sm uppercase tracking-[0.18em] font-extrabold flex items-center justify-center gap-2 shadow-lg transition-colors"
            >
              <ExternalLink className="w-4 h-4" /> Pay with UPI App ({formatINR(pendingQrSession.amount)})
            </a>
          </div>

          {/* Payment Proof Form */}
          <form onSubmit={handleConfirmPaid} className="pt-4 border-t border-white/10 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E8DFD3]">
              Step 2: Submit Payment Proof
            </p>
            <input
              type="text"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              placeholder="Enter 12-digit UPI Transaction ID / UTR"
              className="w-full px-4 py-3.5 rounded-xl bg-[#101010] border border-white/15 text-sm focus:outline-none focus:border-[#681629]"
            />
            <div className="space-y-2">
              <label className="w-full py-3 px-4 rounded-xl bg-[#101010] border border-dashed border-white/25 hover:border-[#681629] text-xs text-[#E8DFD3]/85 flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#8a2139]" />
                {uploadingShot
                  ? 'Uploading screenshot...'
                  : screenshotUrl
                  ? 'Screenshot Uploaded ✓ (Change)'
                  : 'Upload Payment Screenshot (Optional if UTR entered)'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleScreenshotUpload(e.target.files?.[0])}
                />
              </label>
              {screenshotUrl && (
                <img
                  src={screenshotUrl}
                  alt="Uploaded UPI Payment Proof"
                  className="w-24 h-28 object-cover rounded-xl border border-white/15 mx-auto"
                />
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingProof}
              className="nw-btn-shimmer w-full py-4 rounded-full bg-[#681629] hover:bg-[#8a2139] text-sm uppercase tracking-[0.22em] font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-5 h-5" />
              {submittingProof ? 'Submitting Proof...' : 'I Have Paid'}
            </button>
          </form>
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
                  type="email"
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  placeholder="Email Address (for order updates)"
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
            <div className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-4">
              <h2 className="font-display text-lg uppercase tracking-[0.18em] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#8a2139]" /> 02. Payment Method
              </h2>

              <div className="space-y-3">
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
                  <div className="flex-1">
                    <span className="text-sm font-semibold flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-[#8a2139]" /> Pay via UPI QR (PhonePe / GPay / Paytm / FamPay)
                    </span>
                    <p className="text-xs text-[#858585] mt-1">
                      Generates a dynamic {config.upiPayeeName || 'Next Way'} UPI QR locked to your exact order total ({config.upiId || '8333850878@fam'}).
                    </p>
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
                        Pay in cash upon doorstep delivery anywhere in India.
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
                {paymentMethod === 'UPI' ? <QrCode className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                {submitting
                  ? 'Creating Order...'
                  : paymentMethod === 'UPI'
                  ? `Generate Payment QR • ${formatINR(total)}`
                  : `Place COD Order • ${formatINR(total)}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
