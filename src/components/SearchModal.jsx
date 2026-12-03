import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatINR } from '../lib/api';

export default function SearchModal() {
  const { searchOpen, setSearchOpen } = useStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch(
          `/api/products?search=${encodeURIComponent(query.trim())}`
        );
        setResults(data.products.slice(0, 6));
      } catch {
        setResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
        onClick={() => setSearchOpen(false)}
      />
      <div className="relative z-10 w-full max-w-2xl bg-[#141414] border border-[#E8DFD3]/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
          <Search className="w-5 h-5 text-[#8a2139]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hoodies, oversized tees, cargo trousers, jackets..."
            className="flex-1 bg-transparent text-sm text-[#E8DFD3] placeholder:text-[#858585] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-white/5">
          {results.map((p) => (
            <Link
              key={p.id}
              to={`/product/${p.slug}`}
              onClick={() => setSearchOpen(false)}
              className="flex items-center justify-between gap-4 p-4 hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={p.images?.[0]}
                  alt={p.name}
                  className="w-12 h-14 object-cover rounded-lg bg-[#101010]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#E8DFD3] truncate">{p.name}</p>
                  <p className="text-xs text-[#858585]">
                    {p.category} • {p.gender}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-semibold">{formatINR(p.price_inr)}</span>
                <ArrowUpRight className="w-4 h-4 text-[#858585]" />
              </div>
            </Link>
          ))}
          {results.length === 0 && (
            <div className="p-8 text-center text-xs text-[#858585]">
              No matching garments found in the current capsule.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
