import { Printer, Receipt, X } from 'lucide-react';
import { formatINR } from '../lib/api';

function buildPrintableInvoiceHtml(invoice) {
  const isIntra = Number(invoice.igst_inr || 0) === 0;
  const addr = invoice.billing_address || {};
  const addressText = [addr.line1, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ');
  const rowsHtml = (invoice.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${item.name}</strong><br/><span style="color:#666;font-size:11px;">Size: ${item.size} • ${item.color} • HSN ${invoice.hsn_code}</span></td>
        <td style="text-align:center;">${item.quantity}</td>
        <td style="text-align:right;">₹${Number(item.price_inr).toLocaleString('en-IN')}</td>
        <td style="text-align:right;"><strong>₹${Number(item.price_inr * item.quantity).toLocaleString('en-IN')}</strong></td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${invoice.invoice_number} — NEXTWEAR Tax Invoice</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111; margin: 32px; line-height: 1.45; }
    .hdr { display:flex; justify-content:space-between; border-bottom:2px solid #681629; padding-bottom:16px; margin-bottom:20px; }
    .brand { font-size:24px; font-weight:800; letter-spacing:4px; color:#681629; }
    table { width:100%; border-collapse:collapse; margin-top:16px; }
    th, td { border-bottom:1px solid #e5e5e5; padding:10px 8px; font-size:13px; text-align:left; }
    th { background:#f8f6f3; text-transform:uppercase; font-size:11px; letter-spacing:1px; }
    .totals { width:320px; margin-left:auto; margin-top:20px; font-size:13px; }
    .totals div { display:flex; justify-content:space-between; padding:4px 0; }
    .grand { border-top:2px solid #111; margin-top:6px; padding-top:8px; font-size:16px; font-weight:800; }
    .meta { display:grid; grid-template-columns:1fr 1fr; gap:20px; font-size:12px; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="brand">NEXTWEAR</div>
      <div style="font-size:11px;color:#555;">WEAR THE FUTURE • ${invoice.seller?.name || 'NEXTWEAR INDIA PVT. LTD.'}</div>
      <div style="font-size:11px;color:#555;">GSTIN: ${invoice.seller?.gstin || '36AAACN2026F1Z5'} • ${invoice.seller?.address || ''}</div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div style="font-weight:700;font-size:15px;">TAX INVOICE</div>
      <div>Invoice No: <strong>${invoice.invoice_number}</strong></div>
      <div>Order ID: <strong>${invoice.order_number}</strong></div>
      <div>Date: ${invoice.generated_at}</div>
      <div>Status: <strong style="text-transform:uppercase;">${invoice.billing_status}</strong></div>
    </div>
  </div>
  <div class="meta">
    <div>
      <div style="font-weight:700;text-transform:uppercase;font-size:11px;color:#681629;">Billed To</div>
      <div><strong>${invoice.customer_name}</strong></div>
      <div>${invoice.customer_phone} • ${invoice.customer_email}</div>
      <div>${addressText}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-weight:700;text-transform:uppercase;font-size:11px;color:#681629;">Payment &amp; Tax Mode</div>
      <div>Method: <strong>${invoice.payment_method}</strong></div>
      <div>Place of Supply: <strong>${invoice.billing_state}</strong></div>
      <div>GST Regime: ${isIntra ? 'Intra-State (CGST 6% + SGST 6%)' : 'Inter-State (IGST 12%)'}</div>
    </div>
  </div>
  <table>
    <thead><tr><th>#</th><th>Garment Description &amp; HSN</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Total (Incl. GST)</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>Taxable Value</span><span>₹${Number(invoice.taxable_value_inr).toLocaleString('en-IN')}</span></div>
    ${
      isIntra
        ? `<div><span>CGST (6%)</span><span>₹${Number(invoice.cgst_inr).toLocaleString('en-IN')}</span></div>
           <div><span>SGST (6%)</span><span>₹${Number(invoice.sgst_inr).toLocaleString('en-IN')}</span></div>`
        : `<div><span>IGST (12%)</span><span>₹${Number(invoice.igst_inr).toLocaleString('en-IN')}</span></div>`
    }
    ${invoice.discount_inr > 0 ? `<div><span>Promo Discount</span><span>-₹${Number(invoice.discount_inr).toLocaleString('en-IN')}</span></div>` : ''}
    <div><span>Shipping</span><span>${invoice.shipping_inr === 0 ? 'FREE' : `₹${Number(invoice.shipping_inr).toLocaleString('en-IN')}`}</span></div>
    <div class="grand"><span>Grand Total</span><span>₹${Number(invoice.total_inr).toLocaleString('en-IN')}</span></div>
  </div>
  <p style="margin-top:32px;font-size:11px;color:#666;border-top:1px solid #ddd;padding-top:10px;">
    This is a computer-generated GST tax invoice issued automatically by the NEXTWEAR Auto-Billing System.
  </p>
</body>
</html>`;
}

export function openPrintableInvoice(invoice) {
  if (!invoice) return;
  const win = window.open('', '_blank', 'width=860,height=900');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(buildPrintableInvoiceHtml(invoice));
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

export default function InvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;
  const isIntra = Number(invoice.igst_inr || 0) === 0;
  const addr = invoice.billing_address || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-3xl bg-[#FAF7F2] text-[#111] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-[#101010] text-[#E8DFD3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#8a2139]" />
            <span className="font-display text-sm font-bold tracking-wider uppercase">
              Tax Invoice {invoice.invoice_number}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openPrintableInvoice(invoice)}
              className="px-3.5 py-1.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] text-[11px] uppercase tracking-wider font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          <div className="flex flex-wrap justify-between gap-4 border-b border-black/10 pb-4">
            <div>
              <p className="font-display text-xl font-extrabold tracking-[0.2em] text-[#681629]">NEXTWEAR</p>
              <p className="text-[11px] text-neutral-600">{invoice.seller?.name || 'NEXTWEAR INDIA PVT. LTD.'}</p>
              <p className="text-[11px] text-neutral-600">GSTIN: {invoice.seller?.gstin || '36AAACN2026F1Z5'}</p>
            </div>
            <div className="text-right space-y-0.5">
              <p><strong>Invoice:</strong> {invoice.invoice_number}</p>
              <p><strong>Order:</strong> {invoice.order_number}</p>
              <p><strong>Status:</strong> <span className="uppercase font-semibold">{invoice.billing_status}</span></p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 rounded-2xl border border-black/10">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[#681629] font-bold">Billed To</p>
              <p className="font-semibold mt-1">{invoice.customer_name}</p>
              <p className="text-neutral-600">{invoice.customer_phone} • {invoice.customer_email}</p>
              <p className="text-neutral-600">
                {[addr.line1, addr.city, invoice.billing_state, addr.pincode].filter(Boolean).join(', ')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] uppercase tracking-widest text-[#681629] font-bold">GST &amp; Settlement</p>
              <p className="mt-1"><strong>Method:</strong> {invoice.payment_method}</p>
              <p className="text-neutral-600">
                {isIntra ? 'Intra-State Telangana (CGST 6% + SGST 6%)' : `Inter-State (${invoice.billing_state}) IGST 12%`}
              </p>
            </div>
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-black/15 text-[10px] uppercase tracking-wider text-neutral-500">
                <th className="py-2">Item (HSN {invoice.hsn_code})</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(invoice.items || []).map((item, idx) => (
                <tr key={idx} className="border-b border-black/5">
                  <td className="py-2.5">
                    <span className="font-semibold">{item.name}</span>
                    <span className="block text-[11px] text-neutral-500">
                      Size {item.size} • {item.color}
                    </span>
                  </td>
                  <td className="py-2.5 text-center">{item.quantity}</td>
                  <td className="py-2.5 text-right font-semibold">{formatINR(item.price_inr * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto w-full sm:w-64 space-y-1.5 bg-white p-4 rounded-2xl border border-black/10">
            <div className="flex justify-between text-neutral-600">
              <span>Taxable Value</span>
              <span>{formatINR(invoice.taxable_value_inr)}</span>
            </div>
            {isIntra ? (
              <>
                <div className="flex justify-between text-neutral-600">
                  <span>CGST (6%)</span>
                  <span>{formatINR(invoice.cgst_inr)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>SGST (6%)</span>
                  <span>{formatINR(invoice.sgst_inr)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-neutral-600">
                <span>IGST (12%)</span>
                <span>{formatINR(invoice.igst_inr)}</span>
              </div>
            )}
            {invoice.discount_inr > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatINR(invoice.discount_inr)}</span>
              </div>
            )}
            <div className="flex justify-between text-neutral-600">
              <span>Shipping</span>
              <span>{invoice.shipping_inr === 0 ? 'FREE' : formatINR(invoice.shipping_inr)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm pt-2 border-t border-black/15">
              <span>Grand Total</span>
              <span>{formatINR(invoice.total_inr)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
