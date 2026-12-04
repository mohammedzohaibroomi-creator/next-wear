import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageCheck, Receipt, Search, Truck, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api';
import InvoiceModal from '../components/InvoiceModal';

const STAGES = ['Placed', 'Confirmed', 'Tailoring & QC', 'Shipped', 'Out for Delivery', 'Delivered'];

export default function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const initialOrder = searchParams.get('order') || 'NW-2026-1042';
  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [order, setOrder] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const lookup = async (num) => {
    if (!num.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/orders/track/${encodeURIComponent(num.trim())}`);
      setOrder(data.order);
      setInvoice(data.invoice || null);
    } catch (err) {
      setOrder(null);
      setInvoice(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    lookup(initialOrder);
  }, [initialOrder]);

  const currentIdx = order ? Math.max(0, STAGES.indexOf(order.order_status)) : 0;

  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center space-y-3">
          <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
            Real-Time Dispatch Telemetry
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold">Track Your Order</h1>
          <p className="text-xs text-[#858585]">
            Try sample order numbers: <code className="text-[#E8DFD3]">NW-2026-1042</code> or{' '}
            <code className="text-[#E8DFD3]">NW-2026-1044</code>
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(orderNumber);
          }}
          className="flex gap-3 max-w-xl mx-auto"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#858585] absolute left-4 top-3.5" />
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Enter Order ID (e.g. NW-2026-1042)"
              className="w-full pl-11 pr-4 py-3 rounded-full bg-[#151515] border border-white/15 text-sm uppercase focus:outline-none focus:border-[#681629]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-7 py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.22em] font-semibold cursor-pointer"
          >
            {loading ? 'Locating...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="p-5 rounded-2xl bg-red-950/40 border border-red-500/30 text-center text-sm text-red-200">
            {error}
          </div>
        )}

        {order && (
          <div className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
              <div>
                <span className="text-[11px] uppercase tracking-[0.24em] text-[#858585]">
                  Order Number
                </span>
                <h2 className="font-display text-2xl font-bold mt-1">{order.order_number}</h2>
                <p className="text-xs text-[#858585] mt-1">
                  Recipient: {order.customer_name} • {order.city}, {order.state}
                </p>
              </div>
              <div className="text-right space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#681629]/30 border border-[#681629] text-xs uppercase tracking-widest text-[#E8DFD3]">
                  <Truck className="w-3.5 h-3.5" /> {order.order_status}
                </span>
                <p className="font-display text-lg font-bold">{formatINR(order.total_inr)}</p>
                {invoice && (
                  <button
                    type="button"
                    onClick={() => setShowInvoice(true)}
                    className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] text-[10px] uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" /> GST Invoice ({invoice.invoice_number})
                  </button>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {STAGES.map((stage, i) => {
                const done = i <= currentIdx && order.order_status !== 'Cancelled';
                return (
                  <div key={stage} className="space-y-2 text-center">
                    <div
                      className={`h-1.5 rounded-full ${
                        done ? 'bg-[#681629]' : 'bg-white/10'
                      }`}
                    />
                    <span
                      className={`block text-[10px] uppercase tracking-wider ${
                        done ? 'text-[#E8DFD3] font-semibold' : 'text-[#858585]'
                      }`}
                    >
                      {stage}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Timeline */}
            <div className="space-y-4">
              <h3 className="text-xs uppercase tracking-[0.24em] text-[#858585]">
                Atelier &amp; Courier Log
              </h3>
              <div className="space-y-3">
                {[...(order.tracking_events || [])].reverse().map((ev, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-4 rounded-2xl bg-[#101010] border border-white/5"
                  >
                    {idx === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-[#8a2139] mt-0.5 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-[#858585] mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider">
                          {ev.status}
                        </span>
                        <span className="text-[11px] text-[#858585]">{ev.time}</span>
                      </div>
                      <p className="text-xs text-[#858585] mt-1">{ev.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Items */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <h3 className="text-xs uppercase tracking-[0.24em] text-[#858585] flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-[#8a2139]" /> Items in Shipment
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {order.items?.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-xl bg-[#101010] border border-white/5"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-12 h-14 object-cover rounded-lg"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{item.name}</p>
                      <p className="text-[11px] text-[#858585]">
                        Size {item.size} • {item.color} × {item.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      {showInvoice && invoice && (
        <InvoiceModal invoice={invoice} onClose={() => setShowInvoice(false)} />
      )}
    </div>
  );
}
