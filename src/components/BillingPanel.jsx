import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileText, Printer, RefreshCw, ShieldCheck } from 'lucide-react';

function openAdminInvoicePrint(inv) {
  const isIntra = Number(inv.igst_inr || 0) === 0;
  const addr = inv.billing_address || {};
  const addressText = [addr.line1, addr.city, inv.billing_state, addr.pincode].filter(Boolean).join(', ');
  const rowsHtml = (inv.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${item.name}</strong><br/><span style="color:#666;font-size:11px;">Size: ${item.size} • ${item.color} • HSN ${inv.hsn_code}</span></td>
        <td style="text-align:center;">${item.quantity}</td>
        <td style="text-align:right;">₹${Number(item.price_inr * item.quantity).toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');
  const win = window.open('', '_blank', 'width=860,height=900');
  if (!win) return;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${inv.invoice_number}</title><style>
    body{font-family:Arial,sans-serif;margin:32px;color:#111} .hdr{display:flex;justify-content:space-between;border-bottom:2px solid #681629;padding-bottom:14px;margin-bottom:18px}
    table{width:100%;border-collapse:collapse;margin-top:14px} th,td{border-bottom:1px solid #e5e5e5;padding:9px 8px;font-size:13px;text-align:left}
    th{background:#f8f6f3;font-size:11px;text-transform:uppercase} .tot{width:300px;margin-left:auto;margin-top:18px;font-size:13px}
    .tot div{display:flex;justify-content:space-between;padding:4px 0} .g{border-top:2px solid #111;font-weight:800;font-size:16px;padding-top:8px}
  </style></head><body>
    <div class="hdr"><div><strong style="font-size:22px;color:#681629;letter-spacing:3px">NEXTWEAR</strong><div style="font-size:11px;color:#555">${inv.seller?.name} • GSTIN ${inv.seller?.gstin}</div></div>
    <div style="text-align:right;font-size:12px"><div><strong>TAX INVOICE ${inv.invoice_number}</strong></div><div>Order: ${inv.order_number}</div><div>Status: ${inv.billing_status.toUpperCase()}</div></div></div>
    <div style="font-size:12px;margin-bottom:12px"><strong>Billed To:</strong> ${inv.customer_name} (${inv.customer_phone}) — ${addressText}</div>
    <table><thead><tr><th>#</th><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Total</th></tr></thead><tbody>${rowsHtml}</tbody></table>
    <div class="tot">
      <div><span>Taxable Value</span><span>₹${Number(inv.taxable_value_inr).toLocaleString('en-IN')}</span></div>
      ${isIntra
        ? `<div><span>CGST (6%)</span><span>₹${Number(inv.cgst_inr).toLocaleString('en-IN')}</span></div><div><span>SGST (6%)</span><span>₹${Number(inv.sgst_inr).toLocaleString('en-IN')}</span></div>`
        : `<div><span>IGST (12%)</span><span>₹${Number(inv.igst_inr).toLocaleString('en-IN')}</span></div>`}
      <div><span>Shipping</span><span>${inv.shipping_inr === 0 ? 'FREE' : `₹${Number(inv.shipping_inr).toLocaleString('en-IN')}`}</span></div>
      <div class="g"><span>Grand Total (${inv.payment_method})</span><span>₹${Number(inv.total_inr).toLocaleString('en-IN')}</span></div>
    </div>
  </body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

export default function BillingPanel({ apiFetch, notify, formatINR }) {
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/admin/billing');
      setLedger(data);
    } catch (err) {
      notify(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, notify]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const handleSync = async () => {
    try {
      const data = await apiFetch('/api/admin/billing/sync', { method: 'POST' });
      setLedger(data);
      notify(`Synced billing ledger (${data.newlyGenerated || 0} new invoices generated).`);
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSettle = async (invoiceNumber) => {
    try {
      const data = await apiFetch(`/api/admin/billing/${encodeURIComponent(invoiceNumber)}/settle`, {
        method: 'POST',
      });
      setLedger(data);
      notify(`Invoice ${invoiceNumber} marked as COD Settled.`);
    } catch (err) {
      notify(err.message);
    }
  };

  const kpis = ledger?.kpis || {};
  const invoices = ledger?.invoices || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#8a2139]" /> Auto Billing &amp; GST Tax Invoices
          </h2>
          <p className="text-xs text-[#858585]">
            Automatically generates sequential GST invoices (INV-NW-2026-XXXX) on every order and settles COD receipts upon delivery.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadBilling}
            disabled={loading}
            className="px-4 py-2 rounded-full bg-[#151515] border border-white/15 hover:border-white/35 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={handleSync}
            className="px-4 py-2 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Sync Unbilled Orders
          </button>
        </div>
      </div>

      {/* Auto-Billing Rules Banner */}
      <div className="p-4 rounded-2xl bg-[#151515] border border-[#681629]/40 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> Auto-Invoice on Order Placement: ACTIVE
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> Auto-Settle on Delivery: ACTIVE
          </span>
        </div>
        <span className="text-[#858585]">
          12% Apparel GST (CGST 6% + SGST 6% Telangana • IGST 12% Inter-State)
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Invoices', value: kpis.invoiceCount ?? 0 },
          { label: 'Total Billed', value: formatINR(kpis.totalBilledInr ?? 0) },
          { label: 'GST Output Tax', value: formatINR(kpis.totalTaxCollectedInr ?? 0) },
          { label: 'COD Settled', value: formatINR(kpis.settledInr ?? 0) },
          { label: 'Pending COD Settlement', value: formatINR(kpis.pendingCodCollectionInr ?? 0) },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl bg-[#151515] border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-[#858585] block">{k.label}</span>
            <span className="font-display text-xl font-bold mt-1 block">{k.value}</span>
          </div>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="rounded-3xl bg-[#151515] border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#101010] border-b border-white/10 text-[10px] uppercase tracking-wider text-[#858585]">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Order #</th>
                <th className="py-3.5 px-4">Customer &amp; State</th>
                <th className="py-3.5 px-4 text-right">Taxable</th>
                <th className="py-3.5 px-4 text-right">GST (12%)</th>
                <th className="py-3.5 px-4 text-right">Total</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {invoices.map((inv) => {
                const tax = Number(inv.cgst_inr || 0) + Number(inv.sgst_inr || 0) + Number(inv.igst_inr || 0);
                return (
                  <tr key={inv.invoice_number} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 font-semibold text-[#E8DFD3]">{inv.invoice_number}</td>
                    <td className="py-3.5 px-4 text-[#858585]">{inv.order_number}</td>
                    <td className="py-3.5 px-4">
                      <div>{inv.customer_name}</div>
                      <div className="text-[10px] text-[#858585]">{inv.billing_state} • {inv.payment_method}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right">{formatINR(inv.taxable_value_inr)}</td>
                    <td className="py-3.5 px-4 text-right text-[#858585]">
                      {formatINR(tax)}
                      <span className="block text-[9px]">
                        {inv.igst_inr > 0 ? 'IGST' : 'CGST+SGST'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-display font-bold">{formatINR(inv.total_inr)}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-semibold ${
                          inv.billing_status === 'settled'
                            ? 'bg-emerald-950 text-emerald-300'
                            : inv.billing_status === 'void'
                            ? 'bg-red-950 text-red-300'
                            : 'bg-amber-950 text-amber-300'
                        }`}
                      >
                        {inv.billing_status === 'settled' ? 'COD Settled' : inv.billing_status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openAdminInvoicePrint(inv)}
                        className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[10px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" /> Print / PDF
                      </button>
                      {inv.billing_status === 'generated' && (
                        <button
                          type="button"
                          onClick={() => handleSettle(inv.invoice_number)}
                          className="px-3 py-1 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[10px] uppercase tracking-wider cursor-pointer"
                        >
                          Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
