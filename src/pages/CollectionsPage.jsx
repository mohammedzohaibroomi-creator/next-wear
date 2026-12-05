import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const CAPSULES = [
  {
    code: '01',
    name: "Men's Clothing",
    subtitle: 'Architectural Overcoats & Tailored Separates',
    desc: 'Heavyweight Italian wool coats, structured shirts, and precision-cut menswear engineered in pure monochrome.',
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
    subtitle: 'Tactical Leather & Ballistic Carry',
    desc: 'Modular 1000D Cordura slings, sculpted caps, and engraved metallic NEXTWEAR hardware.',
    image: '/images/prod-accessory.svg',
  },
];

export default function CollectionsPage() {
  return (
    <div className="min-h-screen bg-[#090909] text-white pt-32 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-16">
          <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
            International Luxury Lookbook
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-extrabold mt-2">
            Nine Departments. <br />
            <span className="font-editorial italic font-normal text-neutral-300">
              One Monochrome Standard.
            </span>
          </h1>
          <p className="text-sm text-neutral-400 mt-4 leading-relaxed">
            Explore every NEXTWEAR fashion and lifestyle division from ready-to-wear tailoring to
            horology, footwear, fine jewellery, and automotive capsules.
          </p>
        </div>

        <div className="space-y-10">
          {CAPSULES.map((c, idx) => (
            <div
              key={c.name}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-6 sm:p-8 rounded-3xl bg-[#111111] border border-white/10"
            >
              <div className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <div className="aspect-[4/4] rounded-2xl overflow-hidden bg-[#090909] border border-white/10">
                  <img
                    src={c.image}
                    alt={c.name}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                  />
                </div>
              </div>
              <div className={`lg:col-span-7 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                <span className="font-display text-xs tracking-[0.3em] text-neutral-400">
                  DEPARTMENT {c.code}
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-bold">{c.name}</h2>
                <p className="text-xs uppercase tracking-[0.22em] text-neutral-300">{c.subtitle}</p>
                <p className="text-sm text-neutral-400 leading-relaxed max-w-xl">{c.desc}</p>
                <Link
                  to={`/shop?category=${encodeURIComponent(c.name)}`}
                  className="nw-btn-shimmer inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-white hover:bg-neutral-200 text-[#090909] text-xs uppercase tracking-[0.24em] font-bold transition-colors"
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
