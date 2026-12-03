export default function PoliciesPage() {
  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div>
          <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
            Client Charters
          </p>
          <h1 className="font-display text-4xl font-bold mt-2">Shipping, Returns &amp; Privacy</h1>
        </div>

        <section id="shipping" className="p-7 rounded-3xl bg-[#141414] border border-white/10 space-y-3">
          <h2 className="font-display text-xl font-bold">Shipping Policy (India)</h2>
          <p className="text-sm text-[#858585] leading-relaxed">
            Orders above ₹4,999 qualify for complimentary Pan-India Express Air Shipping via BlueDart
            or Delhivery. Orders below ₹4,999 incur a flat ₹199 express courier fee. Metro deliveries
            (Mumbai, Delhi NCR, Bengaluru, Hyderabad, Pune, Chennai) arrive within 24–48 business hours
            of dispatch.
          </p>
        </section>

        <section id="returns" className="p-7 rounded-3xl bg-[#141414] border border-white/10 space-y-3">
          <h2 className="font-display text-xl font-bold">14-Day Exchange &amp; Returns</h2>
          <p className="text-sm text-[#858585] leading-relaxed">
            Unworn garments with original archival tags and seals intact may be exchanged for another
            size or returned for full refund within 14 days of delivery. Reverse pickup is arranged
            at zero cost across serviceable Indian PIN codes.
          </p>
        </section>

        <section id="privacy" className="p-7 rounded-3xl bg-[#141414] border border-white/10 space-y-3">
          <h2 className="font-display text-xl font-bold">Privacy &amp; Payment Security</h2>
          <p className="text-sm text-[#858585] leading-relaxed">
            NEXTWEAR processes online card and UPI transactions exclusively through PCI-DSS Level 1
            compliant Razorpay endpoints. We never store raw card numbers or secret gateway tokens on
            client browsers, and customer account credentials are secured with salted bcrypt hashing
            and HttpOnly session cookies.
          </p>
        </section>
      </div>
    </div>
  );
}
