import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const CAPSULES = [
  {
    code: '01',
    name: "Men's Clothing",
    subtitle: 'Architectural Overcoats & Tailored Separates',
    desc: 'Heavyweight Italian wool coats, structured shirts, and precision-cut menswear engineered in midnight obsidian and deep burgundy.',
    image: '/images/editorial-male.jpg',
  },
  {
    code: '02',
    name: "Women's Clothing",
    subtitle: 'Sculpted Trench Coats & Fluid Luxury',
    desc: 'Crisp double-breasted trenches, silk-cotton tailoring, and elevated silhouettes built for effortless presence.',
    image: '/images/editorial-female.jpg',
  },
  {
    code: '03',
    name: 'Shoes',
    subtitle: 'Hand-Burnished Leather Derbies & Boots',
    desc: 'Goodyear-welted Italian calfskin footwear featuring stacked matte-black Vibram soles.',
    image: '/images/cat-shoes.svg',
  },
  {
    code: '04',
    name: 'Sneakers',
    subtitle: 'Futuristic Monochrome Runners',
    desc: 'Sculpted dual-density sole units paired with technical ballistic mesh and full-grain leather overlays.',
    image: '/images/cat-sneakers.svg',
  },
  {
    code: '05',
    name: 'Watches',
    subtitle: 'Grade-5 Titanium Swiss Chronographs',
    desc: 'Minimalist horology in brushed titanium, anti-reflective sapphire crystal, and 10ATM water resistance.',
    image: '/images/cat-watches.svg',
  },
  {
    code: '06',
    name: 'Jewellery',
    subtitle: '925 Sterling Silver & Signet Hardware',
    desc: 'Heavy rhodium-plated curb chains and architectural obsidian-inlay signet rings.',
    image: '/images/cat-jewellery.svg',
  },
  {
    code: '07',
    name: 'Sunglasses',
    subtitle: 'Japanese Acetate & UV400 Polarized Shades',
    desc: 'Thick 8mm sculptural black acetate frames finished with five-barrel silver hardware.',
    image: '/images/cat-sunglasses.svg',
  },
  {
    code: '08',
    name: 'Car Collection',
    subtitle: 'Motorsport Carbon-Weave Capsule',
    desc: 'Limited automotive lifestyle pieces combining aramid carbon-weave outerwear and driving gloves.',
    image: '/images/cat-car-collection.svg',
  },
  {
    code: '09',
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
            Explore every NEXTWEAR apparel family across Men’s, Women’s, and Unisex capsules.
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
