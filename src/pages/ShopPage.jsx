import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, Search, X } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { apiFetch } from '../lib/api';

const CATEGORIES = [
  'All',
  "Men's Clothing",
  "Women's Clothing",
  'Shoes',
  'Sneakers',
  'Watches',
  'Jewellery',
  'Sunglasses',
  'Car Collection',
  'Accessories',
  'Oversized T-shirts',
  'Premium T-shirts',
  'Hoodies',
  'Shirts',
  'Jeans',
  'Trousers',
  'Jackets',
];

const GENDERS = ['All', 'Men', 'Women', 'Unisex'];

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const category = searchParams.get('category') || 'All';
  const gender = searchParams.get('gender') || 'All';
  const tag = searchParams.get('tag') || '';
  const sort = searchParams.get('sort') || 'featured';
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (category !== 'All') qs.set('category', category);
    if (gender !== 'All') qs.set('gender', gender);
    if (tag) qs.set('tag', tag);
    if (sort) qs.set('sort', sort);
    if (searchInput.trim()) qs.set('search', searchInput.trim());

    apiFetch(`/api/products?${qs.toString()}`)
      .then((data) => setProducts(data.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [category, gender, tag, sort, searchInput]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  };

  return (
    <div className="min-h-screen bg-[#090909] text-white pt-32 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-neutral-400 font-semibold">
              NEXTWEAR International Marketplace
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold mt-2">
              {tag === 'new'
                ? 'New Arrivals'
                : tag === 'bestseller'
                ? 'Best Sellers'
                : tag === 'trending'
                ? 'Trending Now'
                : category !== 'All'
                ? category
                : gender !== 'All'
                ? `${gender}’s Collection`
                : 'All Collections'}
            </h1>
            <p className="text-xs text-neutral-400 mt-2">
              Showing {products.length} curated luxury pieces • Express Delivery &amp; COD
            </p>
          </div>

          {/* Search & Sort */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search collection..."
                className="pl-10 pr-8 py-2.5 rounded-full bg-[#141414] border border-white/15 text-xs text-white focus:outline-none focus:border-white w-56"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute right-3 top-2.5 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="px-4 py-2.5 rounded-full bg-[#141414] border border-white/15 text-xs text-white focus:outline-none focus:border-white"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="py-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.22em] text-neutral-400 mr-2 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Gender:
            </span>
            {GENDERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => updateParam('gender', g)}
                className={`px-4 py-1.5 rounded-full text-xs uppercase tracking-widest border transition-colors cursor-pointer ${
                  gender === g
                    ? 'bg-white text-[#090909] border-white font-semibold'
                    : 'bg-[#141414] text-neutral-400 border-white/15 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}

            {tag && (
              <button
                type="button"
                onClick={() => updateParam('tag', '')}
                className="ml-2 px-3 py-1.5 rounded-full text-xs bg-white text-[#090909] font-semibold flex items-center gap-1 cursor-pointer"
              >
                Tag: {tag} <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => updateParam('category', c)}
                className={`px-4 py-2 rounded-full text-xs tracking-wider border transition-colors cursor-pointer ${
                  category === c
                    ? 'bg-white text-[#090909] border-white font-bold'
                    : 'bg-[#141414] text-neutral-300 border-white/10 hover:border-white/35 hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 py-8">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="aspect-[4/5] rounded-2xl bg-[#141414] animate-pulse border border-white/5"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-24 text-center space-y-4">
            <p className="font-display text-xl">No pieces match this filter.</p>
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSearchParams({});
              }}
              className="px-6 py-3 rounded-full bg-white text-[#090909] font-bold text-xs uppercase tracking-[0.2em] cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
