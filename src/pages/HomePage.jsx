import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Clock,
  Crown,
  Shield,
  Sparkles,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import ErrorBoundary from '../components/ErrorBoundary';
import ProductCard from '../components/ProductCard';
import { apiFetch, formatINR } from '../lib/api';
import { useStore } from '../context/StoreContext';

const ProductShowcase3D = lazy(() => import('../components/three/ProductShowcase3D'));

const CATEGORIES = [
  { name: "Men's Clothing", tag: 'Tailoring & Coats', image: '/images/editorial-male.jpg' },
  { name: "Women's Clothing", tag: 'Sculpted Luxury', image: '/images/editorial-female.jpg' },
  { name: 'Shoes', tag: 'Italian Calfskin', image: '/images/cat-shoes.svg' },
  { name: 'Sneakers', tag: 'Monochrome Runners', image: '/images/cat-sneakers.svg' },
  { name: 'Watches', tag: 'Titanium Horology', image: '/images/cat-watches.svg' },
  { name: 'Jewellery', tag: '925 Sterling Silver', image: '/images/cat-jewellery.svg' },
  { name: 'Sunglasses', tag: 'Japanese Acetate', image: '/images/cat-sunglasses.svg' },
  { name: 'Car Collection', tag: 'Motorsport Capsule', image: '/images/cat-car-collection.svg' },
  { name: 'Accessories', tag: 'Cordura & Hardware', image: '/images/prod-accessory.svg' },
];

const FEATURED_COLLECTIONS = [
  {
    title: 'Premium Streetwear',
    subtitle: '320–520 GSM Boxy Silhouettes',
    image: '/images/prod-oversized-tee.jpg',
    to: '/shop?category=Oversized%20T-shirts',
  },
  {
    title: 'Luxury Fashion',
    subtitle: 'Architectural Outerwear & Tailoring',
    image: '/images/editorial-female.jpg',
    to: '/shop?category=Women%27s%20Clothing',
  },
  {
    title: 'Sneakers',
    subtitle: 'Sculpted Dual-Density Editions',
    image: '/images/cat-sneakers.svg',
    to: '/shop?category=Sneakers',
  },
  {
    title: 'Accessories',
    subtitle: 'Horology, Eyewear & Hardware',
    image: '/images/cat-watches.svg',
    to: '/shop?category=Accessories',
  },
];

const BRAND_HOUSES = [
  { name: 'NEXTWEAR ATELIER', origin: 'HYDERABAD' },
  { name: 'NOIR MONOLITH', origin: 'MILAN STUDIO' },
  { name: 'KINETIC FORM', origin: 'TOKYO ARCHIVE' },
  { name: 'APEX MOTORSPORT', origin: 'GERMANY LAB' },
  { name: 'SILVERLINE 925', origin: 'GENEVA' },
  { name: 'VANGUARD SOLE', origin: 'LONDON' },
];

export default function HomePage() {
  const { config } = useStore();
  const [products, setProducts] = useState([]);
  const [showcaseIndex, setShowcaseIndex] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const [showVault3D, setShowVault3D] = useState(false);
  const [countdown, setCountdown] = useState({ h: '08', m: '42', s: '19' });
  const vaultRef = useRef(null);

  useEffect(() => {
    apiFetch('/api/products')
      .then((data) => setProducts(data.products || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let totalSecs = 8 * 3600 + 42 * 60 + 19;
    const timer = setInterval(() => {
      totalSecs = totalSecs > 0 ? totalSecs - 1 : 8 * 3600 + 42 * 60 + 19;
      const h = String(Math.floor(totalSecs / 3600)).padStart(2, '0');
      const m = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, '0');
      const s = String(totalSecs % 60).padStart(2, '0');
      setCountdown({ h, m, s });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const el = vaultRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShowVault3D(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShowVault3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const heroBanner =
    config.banners?.find((b) => b.position === 'hero') || {
      title: 'MONOCHROME LUXURY.',
      subtitle:
        'An international luxury fashion & lifestyle marketplace. Precision tailoring, footwear, horology, fine silver, and motorsport capsules.',
      cta_text: 'SHOP NOW',
      cta_link: '/shop',
      image_url: '/images/hero-campaign.jpg',
    };

  const offerBanner =
    config.banners?.find((b) => b.position === 'promo' || b.position === 'offer') || {
      title: 'ARCHIVE PRIVATE SALE — UP TO 20% OFF',
      subtitle:
        'Limited-time monochrome luxury drops. Apply FUTURE15 for 15% off above ₹3,000 or MUMBAIDROP for 20% off above ₹9,999.',
      cta_text: 'CLAIM OFFER',
      cta_link: '/shop?tag=trending',
      image_url: '/images/hero-campaign.jpg',
    };

  const trendingProducts = (products.filter((p) => p.is_trending).length > 0
    ? products.filter((p) => p.is_trending)
    : products
  ).slice(0, 4);

  const newArrivals = (products.filter((p) => p.is_new_arrival).length > 0
    ? products.filter((p) => p.is_new_arrival)
    : products
  ).slice(0, 4);

  const bestSellers = (products.filter((p) => p.is_best_seller).length > 0
    ? products.filter((p) => p.is_best_seller)
    : products
  ).slice(0, 4);

  const featured3D = (products.filter((p) => p.is_featured).length > 0
    ? products.filter((p) => p.is_featured)
    : products
  ).slice(0, 5);
  const active3DProduct = featured3D[showcaseIndex] || products[0];

  const handleNewsletter = async (e) => {
    e.preventDefault();
    setNewsletterMsg('');
    try {
      const res = await apiFetch('/api/storefront/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      setNewsletterMsg(res.message);
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterMsg(err.message);
    }
  };

  return (
    <div className="bg-[#090909] text-white">
      {/* 1. PREMIUM HERO BANNER */}
      <section className="relative min-h-screen flex items-center overflow-hidden pt-32 pb-20">
        <div className="absolute inset-0">
          <img
            src={heroBanner.image_url}
            alt="NEXTWEAR Luxury Fashion Campaign"
            className="w-full h-full object-cover object-center scale-105 opacity-60 grayscale contrast-125 transition-transform duration-[4000ms]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090909] via-[#090909]/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090909] via-transparent to-[#090909]/70" />
          <div className="absolute inset-0 monochrome-glow pointer-events-none" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-7 animate-fade-up">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span className="text-[11px] uppercase tracking-[0.28em] text-white font-medium">
                International Luxury Marketplace • FW26
              </span>
            </div>

            <h1 className="font-display text-5xl sm:text-7xl xl:text-[5.5rem] font-extrabold leading-[0.92] tracking-tight text-white uppercase">
              {heroBanner.title || 'MONOCHROME LUXURY.'}
            </h1>

            <p className="text-sm sm:text-base text-neutral-300 max-w-xl leading-relaxed">
              {heroBanner.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={heroBanner.cta_link || '/shop'}
                className="nw-btn-shimmer inline-flex items-center gap-3 px-8 py-4 rounded-full bg-white hover:bg-neutral-200 text-[#090909] text-xs uppercase tracking-[0.28em] font-bold shadow-[0_14px_40px_rgba(255,255,255,0.2)] transition-all duration-300 hover:scale-[1.03]"
              >
                {heroBanner.cta_text || 'SHOP NOW'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#showcase-3d"
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-black/70 hover:bg-white/10 border border-white/25 text-xs uppercase tracking-[0.24em] text-white backdrop-blur-md transition-colors"
              >
                <Box className="w-4 h-4 text-white" />
                3D Product Viewer
              </a>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-6 text-[11px] uppercase tracking-[0.2em] text-neutral-400">
              <span className="flex items-center gap-2"><Truck className="w-3.5 h-3.5 text-white" /> Express Pan-India</span>
              <span className="flex items-center gap-2"><Shield className="w-3.5 h-3.5 text-white" /> UPI QR &amp; Cash on Delivery</span>
              <span className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 text-white" /> 9 Luxury Departments</span>
            </div>
          </div>

          {/* Right Animated Editorial Showcase Frame (Replaces old 3D NW Salute) */}
          <div className="lg:col-span-5 hidden sm:grid grid-cols-2 gap-4 animate-fade-up">
            <Link
              to="/shop?category=Men%27s%20Clothing"
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-[#121212] translate-y-4"
            >
              <img
                src="/images/editorial-male.jpg"
                alt="NEXTWEAR Menswear Campaign"
                className="w-full h-full object-cover grayscale group-hover:scale-105 group-hover:grayscale-0 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold">Men’s Edit</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              to="/shop?category=Women%27s%20Clothing"
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-[#121212] -translate-y-4"
            >
              <img
                src="/images/editorial-female.jpg"
                alt="NEXTWEAR Womenswear Campaign"
                className="w-full h-full object-cover grayscale group-hover:scale-105 group-hover:grayscale-0 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold">Women’s Edit</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* MARQUEE BAR */}
      <div className="border-y border-white/10 bg-[#0D0D0D] py-3.5 overflow-hidden">
        <div className="animate-marquee text-xs uppercase tracking-[0.32em] text-neutral-300">
          {[...Array(4)].map((_, idx) => (
            <span key={idx} className="flex items-center gap-8 mx-4">
              <span>NEXTWEAR INTERNATIONAL</span>
              <span className="text-white">◆</span>
              <span>MONOCHROME LUXURY FW26</span>
              <span className="text-white">◆</span>
              <span>APPAREL • FOOTWEAR • HOROLOGY • MOTORSPORT</span>
              <span className="text-white">◆</span>
              <span>FREE EXPRESS SHIPPING ABOVE ₹4,999</span>
              <span className="text-white">◆</span>
            </span>
          ))}
        </div>
      </div>

      {/* 2. SHOP BY CATEGORY (All 9 Required Categories) */}
      <section className="py-20 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              01 / Departments
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold mt-2">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/collections"
            className="text-xs uppercase tracking-[0.24em] text-neutral-300 hover:text-white flex items-center gap-1.5"
          >
            Explore All 9 Departments <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-4 sm:gap-6">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={`/shop?category=${encodeURIComponent(cat.name)}`}
              className="group relative aspect-[4/3] sm:aspect-[16/11] rounded-2xl overflow-hidden bg-[#121212] border border-white/10 hover:border-white/50 transition-all duration-500"
            >
              <img
                src={cat.image}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover opacity-85 group-hover:scale-105 group-hover:opacity-100 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
              <div className="absolute inset-x-4 sm:inset-x-6 bottom-4 sm:bottom-5 flex items-end justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.22em] text-neutral-400 block">
                    {cat.tag}
                  </span>
                  <h3 className="font-display text-base sm:text-xl font-bold text-white mt-0.5">
                    {cat.name}
                  </h3>
                </div>
                <span className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-white group-hover:text-[#090909] flex items-center justify-center transition-colors shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. TRENDING NOW */}
      <section className="py-16 sm:py-20 bg-[#0D0D0D] border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
                02 / In High Demand
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
                Trending Now
              </h2>
            </div>
            <Link
              to="/shop?tag=trending"
              className="text-xs uppercase tracking-[0.24em] text-neutral-300 hover:text-white flex items-center gap-1.5"
            >
              Shop All Trending <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {trendingProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. NEW ARRIVALS */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              03 / Latest Drop
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              New Arrivals
            </h2>
          </div>
          <Link
            to="/shop?tag=new"
            className="text-xs uppercase tracking-[0.24em] text-neutral-300 hover:text-white flex items-center gap-1.5"
          >
            View All New Drops <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {newArrivals.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* 5. FEATURED COLLECTIONS */}
      <section className="py-16 sm:py-20 bg-[#0D0D0D] border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
                04 / Curated Capsules
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
                Featured Collections
              </h2>
            </div>
            <Link
              to="/collections"
              className="text-xs uppercase tracking-[0.24em] text-neutral-300 hover:text-white flex items-center gap-1.5"
            >
              Lookbook Index <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURED_COLLECTIONS.map((col) => (
              <Link
                key={col.title}
                to={col.to}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-white/10 bg-[#121212] hover:border-white/45 transition-all duration-500"
              >
                <img
                  src={col.image}
                  alt={col.title}
                  loading="lazy"
                  className="w-full h-full object-cover grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 space-y-1">
                  <span className="text-[10px] uppercase tracking-[0.24em] text-neutral-300">
                    {col.subtitle}
                  </span>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-white">{col.title}</h3>
                    <ArrowUpRight className="w-4 h-4 text-white" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. BEST SELLERS */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              05 / Global Icons
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              Best Sellers
            </h2>
          </div>
          <Link
            to="/shop?tag=bestseller"
            className="text-xs uppercase tracking-[0.24em] text-neutral-300 hover:text-white flex items-center gap-1.5"
          >
            Shop All Best Sellers <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {bestSellers.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* 7. EXCLUSIVE OFFERS */}
      <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden border border-white/20 bg-[#111111]">
          <img
            src={offerBanner.image_url}
            alt={offerBanner.title}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-25 grayscale"
          />
          <div className="relative z-10 p-8 sm:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-gradient-to-r from-[#090909]/95 via-[#090909]/85 to-transparent">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white text-[#090909] text-[10px] uppercase tracking-[0.26em] font-bold">
                <Tag className="w-3.5 h-3.5" /> Exclusive Limited-Time Offer
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold leading-tight">
                {offerBanner.title}
              </h2>
              <p className="text-sm text-neutral-300 max-w-xl leading-relaxed">
                {offerBanner.subtitle}
              </p>

              {/* Active Admin Coupons */}
              {(config.coupons || []).length > 0 && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {config.coupons.slice(0, 3).map((c) => (
                    <span
                      key={c.code}
                      className="px-3.5 py-1.5 rounded-full border border-white/25 bg-black/60 text-xs font-mono text-white"
                    >
                      {c.code}:{' '}
                      {c.discount_type === 'percent'
                        ? `${c.discount_value}% OFF`
                        : `₹${c.discount_value} OFF`}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-2">
                <Link
                  to={offerBanner.cta_link || '/shop'}
                  className="nw-btn-shimmer inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-white hover:bg-neutral-200 text-[#090909] text-xs uppercase tracking-[0.26em] font-bold transition-colors"
                >
                  {offerBanner.cta_text || 'CLAIM OFFER'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col items-start lg:items-end justify-center gap-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-neutral-400">
                <Clock className="w-4 h-4 text-white" /> Drop Window Closes In
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { val: countdown.h, lbl: 'Hours' },
                  { val: countdown.m, lbl: 'Mins' },
                  { val: countdown.s, lbl: 'Secs' },
                ].map((slot) => (
                  <div
                    key={slot.lbl}
                    className="w-20 sm:w-24 py-4 rounded-2xl bg-black/80 border border-white/20 text-center"
                  >
                    <div className="font-display text-2xl sm:text-3xl font-bold text-white">
                      {slot.val}
                    </div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-neutral-400 mt-1">
                      {slot.lbl}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. 3D PRODUCT SHOWCASE (Interactive 360° Product Viewer) */}
      <section
        id="showcase-3d"
        className="py-20 sm:py-24 luxury-grid-bg relative border-y border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              06 / Spatial Atelier
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
              3D Product{' '}
              <span className="font-editorial italic font-normal text-neutral-300">
                Showcase
              </span>
            </h2>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Rotate and inspect featured NEXTWEAR garments and luxury editions in 360° real-time
              3D. Drag to orbit or select a piece below.
            </p>

            <div className="space-y-2.5">
              {featured3D.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setShowcaseIndex(i)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                    i === showcaseIndex
                      ? 'bg-white text-[#090909] border-white font-semibold'
                      : 'bg-[#121212] border-white/10 text-neutral-300 hover:border-white/35'
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium">{item.name}</div>
                    <div
                      className={`text-[11px] ${
                        i === showcaseIndex ? 'text-neutral-600' : 'text-neutral-400'
                      }`}
                    >
                      {item.category} • {item.fabric_spec?.split('•')[0]}
                    </div>
                  </div>
                  <span className="font-display text-sm font-bold">
                    {formatINR(item.price_inr)}
                  </span>
                </button>
              ))}
            </div>

            {active3DProduct && (
              <Link
                to={`/product/${active3DProduct.slug}`}
                className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-white hover:underline"
              >
                Inspect Full Specifications <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>

          <div
            ref={vaultRef}
            className="lg:col-span-7 relative rounded-3xl bg-gradient-to-b from-[#161616] to-[#090909] border border-white/15 overflow-hidden shadow-2xl"
          >
            <div className="absolute top-4 left-5 z-10 text-[10px] uppercase tracking-[0.28em] text-neutral-400 pointer-events-none">
              Drag to Rotate 360° • Interactive 3D Product Studio
            </div>
            <ErrorBoundary>
              {showVault3D && active3DProduct ? (
                <Suspense
                  fallback={
                    <div className="w-full h-[420px] sm:h-[500px] flex items-center justify-center text-xs uppercase tracking-widest text-neutral-400">
                      Loading 3D Product...
                    </div>
                  }
                >
                  <ProductShowcase3D
                    key={active3DProduct.id}
                    imageUrl={active3DProduct.images?.[0]}
                    model3dUrl={active3DProduct.model_3d_url}
                    garmentCategory={active3DProduct.category}
                    accentHex="#ffffff"
                    className="w-full h-[420px] sm:h-[500px]"
                  />
                </Suspense>
              ) : (
                <div className="w-full h-[420px] sm:h-[500px] flex items-center justify-center text-xs uppercase tracking-widest text-neutral-400">
                  Interactive 3D Stage
                </div>
              )}
            </ErrorBoundary>
          </div>
        </div>
      </section>

      {/* 9. BRAND COLLECTION */}
      <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
            07 / Curated Houses
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
            Brand Collection
          </h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {BRAND_HOUSES.map((b) => (
            <Link
              key={b.name}
              to="/shop"
              className="group p-6 rounded-2xl bg-[#111111] border border-white/10 hover:border-white/50 flex flex-col items-center justify-center text-center transition-all duration-300"
            >
              <Crown className="w-5 h-5 text-neutral-400 group-hover:text-white mb-2.5 transition-colors" />
              <div className="font-display text-xs font-extrabold tracking-[0.18em] text-white">
                {b.name}
              </div>
              <div className="text-[9px] uppercase tracking-[0.24em] text-neutral-500 mt-1">
                {b.origin}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 10. CUSTOMER REVIEWS */}
      <section className="py-20 bg-[#0D0D0D] border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              08 / Client Testimonials
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              Customer Reviews
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(config.reviews || []).slice(0, 4).map((rev) => (
              <div
                key={rev.id}
                className="p-6 rounded-2xl bg-[#111111] border border-white/10 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-white">
                    {[...Array(rev.rating || 5)].map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <h3 className="text-sm font-semibold text-white">{rev.title}</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">“{rev.comment}”</p>
                </div>
                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-white">{rev.author_name}</span>
                  <span className="text-neutral-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-white" /> {rev.city}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. NEWSLETTER SECTION */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl p-8 sm:p-14 bg-gradient-to-br from-[#161616] via-[#0F0F0F] to-[#090909] border border-white/20 overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto text-center space-y-5">
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              Private Client List
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold">
              Unlock Early Arrivals &amp; 15% Off
            </h2>
            <p className="text-sm text-neutral-400">
              Subscribe for international drop alerts, limited car capsules, and use code{' '}
              <code className="text-white bg-white/10 px-2 py-0.5 rounded">FUTURE15</code> at checkout.
            </p>
            <form
              onSubmit={handleNewsletter}
              className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto pt-2"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email"
                className="flex-1 px-5 py-3.5 rounded-full bg-[#090909] border border-white/20 text-sm text-white focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                className="nw-btn-shimmer px-7 py-3.5 rounded-full bg-white hover:bg-neutral-200 text-[#090909] text-xs uppercase tracking-[0.24em] font-bold transition-colors cursor-pointer"
              >
                Subscribe
              </button>
            </form>
            {newsletterMsg && (
              <p className="text-xs text-white pt-1">{newsletterMsg}</p>
            )}
          </div>
        </div>
      </section>
      {/* 12. PREMIUM FOOTER rendered globally in Layout */}
    </div>
  );
}
