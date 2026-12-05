export default function PoliciesPage() {
  const faqs = [
    {
      q: 'What payment methods are accepted on NEXTWEAR?',
      a: 'We support instant Dynamic UPI QR payments (PhonePe, Google Pay, Paytm, FamPay) and Cash on Delivery (COD) across serviceable PIN codes.',
    },
    {
      q: 'How fast is express delivery?',
      a: 'Orders placed before 2:00 PM IST dispatch the same day. Metro deliveries arrive within 24–48 business hours, and orders above ₹4,999 ship free.',
    },
    {
      q: 'Are watches, jewellery, and motorsport capsules covered by warranty?',
      a: 'Yes. Every timepiece, sterling silver piece, eyewear frame, and motorsport capsule ships with a NEXTWEAR certificate of authenticity and 12-month atelier care coverage.',
    },
    {
      q: 'How do 14-day returns and exchanges work?',
      a: 'Request an exchange or return from your Account or WhatsApp Concierge within 14 days of delivery. Unworn pieces with original tags qualify for zero-cost reverse pickup.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#090909] text-white pt-32 pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div>
          <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
            Client Charters
          </p>
          <h1 className="font-display text-4xl font-bold mt-2">
            FAQs, Shipping, Returns &amp; Privacy
          </h1>
        </div>

        <section id="faq" className="p-7 rounded-3xl bg-[#111111] border border-white/10 space-y-5">
          <h2 className="font-display text-xl font-bold">Frequently Asked Questions</h2>
          <div className="divide-y divide-white/10">
            {faqs.map((item) => (
              <div key={item.q} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                <h3 className="text-sm font-semibold text-white">{item.q}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="shipping" className="p-7 rounded-3xl bg-[#111111] border border-white/10 space-y-3">
          <h2 className="font-display text-xl font-bold">Shipping Policy</h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Orders above ₹4,999 qualify for complimentary Express Air Shipping via BlueDart or
            Delhivery. Orders below ₹4,999 incur a flat ₹199 express courier fee. Metro deliveries
            (Mumbai, Delhi NCR, Bengaluru, Hyderabad, Pune, Chennai) arrive within 24–48 business
            hours of dispatch.
          </p>
        </section>

        <section id="returns" className="p-7 rounded-3xl bg-[#111111] border border-white/10 space-y-3">
          <h2 className="font-display text-xl font-bold">14-Day Exchange &amp; Returns</h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Unworn garments and lifestyle pieces with original archival tags and seals intact may be
            exchanged for another size or returned within 14 days of delivery. Reverse pickup is
            arranged at zero cost across serviceable PIN codes.
          </p>
        </section>

        <section id="privacy" className="p-7 rounded-3xl bg-[#111111] border border-white/10 space-y-3">
          <h2 className="font-display text-xl font-bold">Privacy &amp; Order Security</h2>
          <p className="text-sm text-neutral-400 leading-relaxed">
            NEXTWEAR supports verified Dynamic UPI QR and Cash on Delivery (COD) checkout without
            storing sensitive card numbers on our servers. Customer accounts are protected with
            salted bcrypt hashing and HttpOnly session tokens.
          </p>
        </section>
      </div>
    </div>
  );
}
