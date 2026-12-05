import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Instagram,
  Shield,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import ErrorBoundary from '../components/ErrorBoundary';
import ProductCard from '../components/ProductCard';
import { apiFetch, formatINR } from '../lib/api';
import { useStore } from '../context/StoreContext';

const NWMonogram3D = lazy(() => import('../components/three/NWMonogram3D'));

const CATEGORIES = [
  { name: "Men's Clothing", tag: 'Tailoring & Coats', image: '/images/editorial-male.jpg' },
  { name: "Women's Clothing", tag: 'Sculpted Luxury', image: '/images/editorial-female.jpg' },
  { name: 'Shoes', tag: 'Italian Calfskin', image: '/images/cat-shoes.svg' },
  { name: 'Sneakers', tag: 'Monochrome Runners', image: '/images/cat-sneakers.svg' },
  { name: 'Watches', tag: 'Titanium Horology', image: '/images/cat-watches.svg' },
  { name: 'Jewellery', tag: '925 Sterling Silver', image: '/images/cat-jewellery.svg' },
  { name: 'Sunglasses', tag: 'Japanese Acetate', image: '/images/cat-sunglasses.svg' },
  { name: 'Car Collection', tag: 'Motorsport Capsule', image: '/images/cat-car-collection.svg' },
  { name: 'Accessories', tag: 'Hardware & Carry', image: '/images/prod-accessory.svg' },
];

export default function HomePage() {
  const { config } = useStore();
  const [products, setProducts] = useState([]);
  const [showcaseIndex, setShowcaseIndex] = useState(0);
  const [catalogTab, setCatalogTab] = useState('featured');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const pageRef = useRef(null);

  const [showVault3D, setShowVault3D] = useState(false);
  const vaultRef = useRef(null);

  useEffect(() => {
    apiFetch('/api/products')
      .then((data) => setProducts(data.products || []))
      .catch(() => {});
  }, []);

  // Only initialize heavy second 3D WebGL stage when scrolled near it so initial homepage paint is instant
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
      title: 'WEAR THE FUTURE.',
      subtitle:
        'NEXTWEAR FW26 — Engineered in India for the New Vanguard. Precision tailoring meets architectural streetwear.',
      cta_text: 'SHOP NOW',
      cta_link: '/shop',
      image_url: '/images/hero-campaign.jpg',
    };

  const editorialBanners = config.banners?.filter((b) => b.position === 'editorial') || [];
  const menEditorial = editorialBanners[0] || {
    title: 'MONOLITH MENSWEAR',
    subtitle: 'Heavyweight 320–520GSM silhouettes sculpted in midnight obsidian and deep burgundy.',
    cta_text: 'EXPLORE MEN',
    cta_link: '/shop?gender=Men',
    image_url: '/images/editorial-male.jpg',
  };
  const womenEditorial = editorialBanners[1] || {
    title: 'AVANT-GARDE WOMENSWEAR',
    subtitle: 'Champagne ivory structure paired with kinetic tailoring and fluid minimalism.',
    cta_text: 'EXPLORE WOMEN',
    cta_link: '/shop?gender=Women',
    image_url: '/images/editorial-female.jpg',
  };

  const newArrivals = products.filter((p) => p.is_new_arrival).slice(0, 8);
  const bestSellers = products.filter((p) => p.is_best_seller).slice(0, 8);
  const trending = products.filter((p) => p.is_trending).slice(0, 8);
  const featured3D = products.filter((p) => p.is_featured).slice(0, 5);
  const active3DProduct = featured3D[showcaseIndex] || products[0];

  const catalogTabMap = {
    featured: {
      label: 'Featured',
      items: products.filter((p) => p.is_featured).slice(0, 8),
      link: '/shop',
    },
    bestsellers: {
      label: 'Best Sellers',
      items: bestSellers,
      link: '/shop?tag=bestseller',
    },
    trending: {
      label: 'Trending',
      items: trending,
      link: '/shop?tag=trending',
    },
    new: {
      label: 'New Drops',
      items: newArrivals,
      link: '/shop?tag=new',
    },
  };
  const activeCatalog = catalogTabMap[catalogTab] || catalogTabMap.featured;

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
    <div ref={pageRef} className="bg-[#101010] text-[#E8DFD3]">
      {/* 1. CINEMATIC HERO */}
      <section className="hero-section relative min-h-screen flex items-center overflow-hidden pt-28 sm:pt-32">
        {/* Campaign Photography Layer */}
        <div className="absolute inset-0">
          <img
            src={heroBanner.image_url}
            alt="NEXTWEAR FW26 Campaign Models"
            className="hero-bg-parallax w-full h-full object-cover object-center scale-105 opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#101010] via-[#101010]/70 to-[#681629]/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101010] via-transparent to-[#101010]/70" />
          <div className="absolute inset-0 burgundy-glow pointer-events-none" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Typography & CTA */}
          <div className="lg:col-span-7 space-y-6">
            <div className="hero-stagger inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#151515]/80 border border-[#E8DFD3]/15 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-[#681629] animate-pulse" />
              <span className="text-[11px] uppercase tracking-[0.28em] text-[#E8DFD3]/90">
                India FW26 Flagship Drop • Men & Women
              </span>
            </div>

            <h1 className="hero-stagger font-display text-5xl sm:text-7xl xl:text-[5.5rem] font-extrabold leading-[0.92] tracking-tight text-[#E8DFD3]">
              WEAR THE <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E8DFD3] via-[#E8DFD3] to-[#8a2139]">
                FUTURE.
              </span>
            </h1>

            <p className="hero-stagger text-sm sm:text-base text-[#E8DFD3]/80 max-w-xl leading-relaxed">
              {heroBanner.subtitle}
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-4 pt-2">
              <Link
                to={heroBanner.cta_link || '/shop'}
                className="nw-btn-shimmer inline-flex items-center gap-3 px-8 py-4 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] text-xs uppercase tracking-[0.28em] font-bold shadow-[0_12px_40px_rgba(104,22,41,0.55)] transition-all duration-300 hover:scale-[1.03]"
              >
                {heroBanner.cta_text || 'SHOP NOW'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#showcase-3d"
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-[#151515]/75 hover:bg-white/10 border border-[#E8DFD3]/20 text-xs uppercase tracking-[0.24em] backdrop-blur-md transition-colors"
              >
                <Box className="w-4 h-4 text-[#8a2139]" />
                3D Vault
              </a>
            </div>

            {/* Trust Strip */}
            <div className="hero-stagger pt-6 flex flex-wrap items-center gap-6 text-[11px] uppercase tracking-[0.2em] text-[#858585]">
              <span className="flex items-center gap-2"><Truck className="w-3.5 h-3.5 text-[#E8DFD3]" /> Express Pan-India</span>
              <span className="flex items-center gap-2"><Shield className="w-3.5 h-3.5 text-[#E8DFD3]" /> Cash on Delivery (COD)</span>
              <span className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 text-[#E8DFD3]" /> 320–520 GSM Cotton</span>
            </div>
          </div>

          {/* Right Interactive 3D NW Monogram */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full h-[320px] sm:h-[420px] lg:h-[480px] relative">
              <ErrorBoundary>
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center text-xs uppercase tracking-widest text-[#858585]">
                      Loading 3D Monogram...
                    </div>
                  }
                >
                  <NWMonogram3D className="w-full h-full" />
                </Suspense>
              </ErrorBoundary>
              <div className="absolute bottom-2 inset-x-0 text-center pointer-events-none">
                <span className="text-[10px] uppercase tracking-[0.3em] text-[#858585] bg-[#101010]/70 px-3 py-1 rounded-full border border-white/10">
                  Interactive 3D Monogram • Move Cursor
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE STRIP */}
      <div className="border-y border-[#E8DFD3]/10 bg-[#141414] py-3.5 overflow-hidden">
        <div className="animate-marquee text-xs uppercase tracking-[0.32em] text-[#E8DFD3]/75">
          {[...Array(4)].map((_, idx) => (
            <span key={idx} className="flex items-center gap-8 mx-4">
              <span>NEXTWEAR FW26</span>
              <span className="text-[#681629]">◆</span>
              <span>WEAR THE FUTURE.</span>
              <span className="text-[#681629]">◆</span>
              <span>HYDERABAD • MUMBAI • DELHI • BENGALURU</span>
              <span className="text-[#681629]">◆</span>
              <span>FREE EXPRESS SHIPPING ABOVE ₹4,999</span>
              <span className="text-[#681629]">◆</span>
            </span>
          ))}
        </div>
      </div>

      {/* 2. INTERACTIVE 3D PRODUCT SHOWCASE */}
      <section id="showcase-3d" className="reveal-section py-24 luxury-grid-bg relative border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
              01 / Spatial Atelier
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
              3D Rotating <span className="font-editorial italic font-normal text-[#E8DFD3]/90">Silhouette</span> Vault
            </h2>
            <p className="text-sm text-[#858585] leading-relaxed">
              Inspect flagship NEXTWEAR silhouettes suspended in our WebGL studio. Drag to orbit in
              360° or switch pieces below to preview our signature burgundy and obsidian drops.
            </p>

            {/* Selector Pills */}
            <div className="space-y-2.5">
              {featured3D.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setShowcaseIndex(i)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                    i === showcaseIndex
                      ? 'bg-[#681629]/25 border-[#681629] text-[#E8DFD3]'
                      : 'bg-[#151515]/80 border-white/8 text-[#858585] hover:border-white/25 hover:text-[#E8DFD3]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-[#E8DFD3]">{item.name}</div>
                    <div className="text-[11px] text-[#858585]">{item.category} • {item.fabric_spec?.split('•')[0]}</div>
                  </div>
                  <span className="font-display text-sm font-bold text-[#E8DFD3]">
                    {formatINR(item.price_inr)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div
            ref={vaultRef}
            className="lg:col-span-7 relative rounded-3xl bg-gradient-to-b from-[#171717] to-[#101010] border border-[#E8DFD3]/10 overflow-hidden shadow-2xl"
          >
            <div className="absolute top-4 left-5 z-10 text-[10px] uppercase tracking-[0.28em] text-[#858585] pointer-events-none">
              Drag to Orbit • WebGL Real-Time Stage
            </div>
            <ErrorBoundary>
              {showVault3D ? (
                <Suspense
                  fallback={
                    <div className="w-full h-[420px] sm:h-[500px] flex items-center justify-center text-xs uppercase tracking-widest text-[#858585]">
                      Preparing 3D Stage...
                    </div>
                  }
                >
                  <NWMonogram3D
                    orbit={true}
                    interactive={false}
                    className="w-full h-[420px] sm:h-[500px]"
                  />
                </Suspense>
              ) : (
                <div className="w-full h-[420px] sm:h-[500px] flex items-center justify-center text-xs uppercase tracking-widest text-[#858585]">
                  3D Orbit Stage
                </div>
              )}
            </ErrorBoundary>
          </div>
        </div>
      </section>

      {/* 3. ALL 8 FASHION COLLECTIONS */}
      <section className="reveal-section py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
              02 / Architecture of Dress
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold mt-2">
              The 9 Luxury Collections
            </h2>
          </div>
          <Link
            to="/collections"
            className="text-xs uppercase tracking-[0.24em] text-[#E8DFD3]/80 hover:text-[#E8DFD3] flex items-center gap-1.5"
          >
            View Lookbook <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={`/shop?category=${encodeURIComponent(cat.name)}`}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#151515] border border-white/10 hover:border-[#681629] transition-all duration-500"
            >
              <img
                src={cat.image}
                alt={cat.name}
                loading="lazy"
                className="w-full h-full object-cover opacity-80 group-hover:scale-110 group-hover:opacity-100 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101010] via-[#101010]/25 to-transparent" />
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.22em] text-[#858585] block">
                    {cat.tag}
                  </span>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#E8DFD3] mt-0.5">
                    {cat.name}
                  </h3>
                </div>
                <span className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-[#681629] flex items-center justify-center transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. EDITORIAL SPLIT (MEN & WOMEN) */}
      <section className="reveal-section py-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[menEditorial, womenEditorial].map((ed) => (
            <Link
              key={ed.title}
              to={ed.cta_link}
              className="group relative aspect-[4/5] sm:aspect-[16/15] rounded-3xl overflow-hidden border border-white/10"
            >
              <img
                src={ed.image_url}
                alt={ed.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101010] via-[#101010]/30 to-transparent" />
              <div className="absolute bottom-8 left-8 right-8 space-y-2">
                <span className="text-[10px] uppercase tracking-[0.3em] text-[#8a2139] font-bold">
                  Campaign Editorial
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold">{ed.title}</h3>
                <p className="text-xs sm:text-sm text-[#E8DFD3]/80 max-w-md">{ed.subtitle}</p>
                <span className="inline-flex items-center gap-2 pt-2 text-xs uppercase tracking-[0.25em] text-[#E8DFD3] group-hover:translate-x-1 transition-transform">
                  {ed.cta_text} <ArrowRight className="w-4 h-4 text-[#8a2139]" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. CURATED CATALOG WITH SEGMENTED FILTER TABS */}
      <section className="reveal-section py-16 sm:py-20 bg-[#131313] border-y border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
                03 / Curated Drop
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold mt-1">
                {activeCatalog.label} Silhouettes
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Catalog filter tabs"
                className="inline-flex items-center p-1 rounded-full bg-[#101010] border border-white/10 overflow-x-auto no-scrollbar max-w-full"
              >
                {Object.entries(catalogTabMap).map(([key, tab]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={catalogTab === key}
                    onClick={() => setCatalogTab(key)}
                    className={`shrink-0 px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.18em] font-semibold transition-all cursor-pointer ${
                      catalogTab === key
                        ? 'bg-[#681629] text-[#E8DFD3] shadow-[0_4px_16px_rgba(104,22,41,0.45)]'
                        : 'text-[#858585] hover:text-[#E8DFD3]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <Link
                to={activeCatalog.link}
                className="text-xs uppercase tracking-[0.22em] text-[#E8DFD3]/80 hover:text-white flex items-center gap-1 shrink-0"
              >
                View All <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {activeCatalog.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. ABOUT NEXTWEAR + EDITORIAL GALLERY */}
      <section className="reveal-section py-20 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
              04 / Brand Manifesto
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
              Crafted in India. <br />
              <span className="font-editorial italic font-normal">Engineered for Tomorrow.</span>
            </h2>
            <p className="text-sm sm:text-base text-[#858585] leading-relaxed">
              NEXTWEAR merges high-density Indian Supima cotton mills with brutalist architectural
              tailoring. Every silhouette is cut for dramatic drape, breathable luxury in tropical
              cities, and unmistakable presence under night lights.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-[#151515] border border-white/10">
                <div className="font-display text-2xl font-bold text-[#E8DFD3]">520</div>
                <div className="text-[11px] uppercase tracking-widest text-[#858585] mt-1">Max GSM Fleece</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#151515] border border-white/10">
                <div className="font-display text-2xl font-bold text-[#E8DFD3]">38pt</div>
                <div className="text-[11px] uppercase tracking-widest text-[#858585] mt-1">Atelier QC</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#151515] border border-white/10">
                <div className="font-display text-2xl font-bold text-[#E8DFD3]">48h</div>
                <div className="text-[11px] uppercase tracking-widest text-[#858585] mt-1">Metro Express</div>
              </div>
            </div>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#E8DFD3]/25 hover:border-[#681629] hover:bg-[#681629]/20 text-xs uppercase tracking-[0.24em] transition-colors"
            >
              Read Our Story <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <img
              src="/images/editorial-male.jpg"
              alt="NEXTWEAR Editorial Look 01"
              loading="lazy"
              className="rounded-2xl aspect-[3/4] object-cover border border-white/10 translate-y-4"
            />
            <img
              src="/images/editorial-female.jpg"
              alt="NEXTWEAR Editorial Look 02"
              loading="lazy"
              className="rounded-2xl aspect-[3/4] object-cover border border-white/10 -translate-y-4"
            />
          </div>
        </div>
      </section>

      {/* 8. CUSTOMER REVIEWS */}
      <section className="reveal-section py-20 bg-[#141414] border-y border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
              07 / Verified Vanguard
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              Worn Across Mumbai, Delhi & Bengaluru
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(config.reviews || []).slice(0, 4).map((rev) => (
              <div
                key={rev.id}
                className="p-6 rounded-2xl bg-[#101010] border border-white/8 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-1 text-[#8a2139]">
                    {[...Array(rev.rating || 5)].map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <h3 className="text-sm font-semibold text-[#E8DFD3]">{rev.title}</h3>
                  <p className="text-xs text-[#858585] leading-relaxed">“{rev.comment}”</p>
                </div>
                <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#E8DFD3]">{rev.author_name}</span>
                  <span className="text-[#858585] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#8a2139]" /> {rev.city}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. INSTAGRAM GALLERY & NEWSLETTER */}
      <section className="reveal-section py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        <div>
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <Instagram className="w-5 h-5 text-[#8a2139]" />
              <h2 className="font-display text-2xl sm:text-3xl font-bold">@NEXTWEAR.IN</h2>
            </div>
            <span className="text-xs uppercase tracking-[0.22em] text-[#858585]">
              Tag #WearTheFuture
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              '/images/hero-campaign.jpg',
              '/images/editorial-male.jpg',
              '/images/prod-oversized-tee.jpg',
              '/images/editorial-female.jpg',
              '/images/prod-hoodie.svg',
              '/images/prod-jacket.jpg',
            ].map((img, i) => (
              <a
                key={i}
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="group relative aspect-square rounded-xl overflow-hidden bg-[#151515] border border-white/10"
              >
                <img
                  src={img}
                  alt={`NEXTWEAR Instagram Look ${i + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-[#681629]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Instagram className="w-5 h-5 text-[#E8DFD3]" />
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Newsletter */}
        <div className="relative rounded-3xl p-8 sm:p-14 bg-gradient-to-br from-[#191214] via-[#121212] to-[#101010] border border-[#681629]/40 overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto text-center space-y-5">
            <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
              Private Access List
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold">
              Unlock Early Drop Codes &amp; 15% Off
            </h2>
            <p className="text-sm text-[#858585]">
              Join the NEXTWEAR archive list for capsule releases, Mumbai pop-ups, and use code{' '}
              <code className="text-[#E8DFD3] bg-white/10 px-2 py-0.5 rounded">FUTURE15</code> at checkout.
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
                className="flex-1 px-5 py-3.5 rounded-full bg-[#101010] border border-white/15 text-sm focus:outline-none focus:border-[#681629]"
              />
              <button
                type="submit"
                className="nw-btn-shimmer px-7 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold transition-colors cursor-pointer"
              >
                Subscribe
              </button>
            </form>
            {newsletterMsg && (
              <p className="text-xs text-[#E8DFD3] pt-1">{newsletterMsg}</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
