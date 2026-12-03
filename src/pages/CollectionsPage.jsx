import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const CAPSULES = [
  {
    code: '01',
    name: 'Oversized T-shirts',
    subtitle: '320 GSM Drop-Shoulder Architecture',
    desc: 'Heavyweight Indian Supima jerseys engineered with structured wide shoulders and tonal NW insignia.',
    image: '/images/prod-oversized-tee.jpg',
  },
  {
    code: '02',
    name: 'Premium T-shirts',
    subtitle: 'Double-Mercerized Luxury Knits',
    desc: 'Silk-lustre breathable tailoring in champagne ivory and obsidian for elevated everyday layering.',
    image: '/images/prod-premium-tee.jpg',
  },
  {
    code: '03',
    name: 'Hoodies',
    subtitle: '520 GSM Sculpted French Terry',
    desc: 'Double-layered architectural hoods, brushed silver aglets, and signature NEXTWARE burgundy washes.',
    image: '/images/prod-hoodie.svg',
  },
  {
    code: '04',
    name: 'Shirts',
    subtitle: 'Concealed-Placket Tech Poplin',
    desc: 'Crisp Zara-inspired tailoring infused with water-repellent technical weaves and contrast stitchwork.',
    image: '/images/prod-shirt.jpg',
  },
  {
    code: '05',
    name: 'Jeans',
    subtitle: '14oz Charcoal Selvedge Denim',
    desc: 'Wide-leg brutalist silhouettes finished with brushed silver rivets and deep burgundy selvedge IDs.',
    image: '/images/prod-jeans.jpg',
  },
  {
    code: '06',
    name: 'Trousers',
    subtitle: 'Kinetic Pleated Cargo & Tailoring',
    desc: '4-way stretch technical gabardine featuring magnetic pocket closures and razor-sharp front pleats.',
    image: '/images/prod-trousers.svg',
  },
  {
    code: '07',
    name: 'Jackets',
    subtitle: 'Apex Outerwear & Flight Shells',
    desc: 'Multi-panel ballistic nylon and merino wool bombers built for commanding nocturnal presence.',
    image: '/images/prod-jacket.jpg',
  },
  {
    code: '08',
    name: 'Accessories',
    subtitle: 'Tactical Leather & Anodized Hardware',
    desc: 'Modular Cordura slings, sculpted caps, and laser-etched NW interlocking monogram hardware.',
    image: '/images/prod-accessory.svg',
  },
];

export default function CollectionsPage() {
  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-16">
          <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
            FW26 Lookbook &amp; Index
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-extrabold mt-2">
            Eight Silhouettes. <br />
            <span className="font-editorial italic font-normal text-[#E8DFD3]/85">
              One Futuristic Language.
            </span>
          </h1>
          <p className="text-sm text-[#858585] mt-4 leading-relaxed">
            Explore every NEXTWARE apparel family across Men’s, Women’s, and Unisex capsules.
          </p>
        </div>

        <div className="space-y-10">
          {CAPSULES.map((c, idx) => (
            <div
              key={c.name}
              className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 ${
                idx % 2 === 1 ? 'lg:flex-row-reverse' : ''
              }`}
            >
              <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <div className="aspect-[4/4] rounded-2xl overflow-hidden bg-[#101010] border border-white/5">
                  <img
                    src={c.image}
                    alt={c.name}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                  />
                </div>
              </div>
              <div className={`lg:col-span-7 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                <span className="font-display text-xs tracking-[0.3em] text-[#8a2139]">
                  COLLECTION {c.code}
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-bold">{c.name}</h2>
                <p className="text-xs uppercase tracking-[0.22em] text-[#E8DFD3]/80">{c.subtitle}</p>
                <p className="text-sm text-[#858585] leading-relaxed max-w-xl">{c.desc}</p>
                <Link
                  to={`/shop?category=${encodeURIComponent(c.name)}`}
                  className="nw-btn-shimmer inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold transition-colors"
                >
                  Shop {c.name} <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
