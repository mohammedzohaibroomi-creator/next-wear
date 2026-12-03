import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Twitter, Youtube } from 'lucide-react';
import { NWMonogramSVG } from './three/NWMonogram3D';
import { useStore } from '../context/StoreContext';

export default function Footer() {
  const { config } = useStore();
  const whatsapp = config.whatsappNumber || '917013928603';
  return (
    <footer className="bg-[#0B0B0B] border-t border-[#E8DFD3]/10 text-[#E8DFD3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Brand Block */}
          <div className="lg:col-span-4 space-y-5">
            <Link to="/" className="flex items-center gap-3">
              <NWMonogramSVG className="w-11 h-8" />
              <div>
                <div className="font-display text-2xl tracking-[0.25em] font-extrabold">NEXTWEAR</div>
                <div className="text-[10px] tracking-[0.35em] text-[#858585] uppercase">
                  WEAR THE FUTURE.
                </div>
              </div>
            </Link>
            <p className="text-sm text-[#858585] leading-relaxed max-w-sm">
              Engineered in Hyderabad for the global vanguard. Heavyweight Indian Supima jerseys,
              architectural outerwear, and future-forward luxury streetwear for men and women.
            </p>
            <div className="flex items-center gap-3">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="NEXTWEAR Instagram"
                className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center hover:border-[#681629] hover:bg-[#681629]/20 transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                aria-label="NEXTWEAR X"
                className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center hover:border-[#681629] hover:bg-[#681629]/20 transition-colors"
              >
                <Twitter className="w-4 h-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="NEXTWEAR YouTube"
                className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center hover:border-[#681629] hover:bg-[#681629]/20 transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Shopping Information */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.24em] text-[#858585] font-semibold">
              Shopping
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8DFD3]/80">
              <li><Link to="/shop" className="hover:text-[#E8DFD3]">All Apparel</Link></li>
              <li><Link to="/shop?gender=Men" className="hover:text-[#E8DFD3]">Men’s Drop</Link></li>
              <li><Link to="/shop?gender=Women" className="hover:text-[#E8DFD3]">Women’s Drop</Link></li>
              <li><Link to="/shop?tag=new" className="hover:text-[#E8DFD3]">New Arrivals</Link></li>
              <li><Link to="/collections" className="hover:text-[#E8DFD3]">Collections</Link></li>
            </ul>
          </div>

          {/* Customer Support */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.24em] text-[#858585] font-semibold">
              Customer Support
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8DFD3]/80">
              <li><Link to="/track-order" className="hover:text-[#E8DFD3]">Track Your Order</Link></li>
              <li><Link to="/account" className="hover:text-[#E8DFD3]">My Account & Orders</Link></li>
              <li><Link to="/contact" className="hover:text-[#E8DFD3]">Hyderabad Concierge</Link></li>
              <li>
                <a
                  href={`https://wa.me/${whatsapp}?text=Hi%20NEXTWEAR%20Concierge%2C%20I%20need%20assistance.`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#E8DFD3]"
                >
                  WhatsApp Concierge <ArrowUpRight className="w-3.5 h-3.5 text-[#8a2139]" />
                </a>
              </li>
            </ul>
          </div>

          {/* Policies & India Studio */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.24em] text-[#858585] font-semibold">
              Policies & Atelier
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E8DFD3]/80">
              <li><Link to="/policies#shipping" className="hover:text-[#E8DFD3]">Shipping &amp; Pan-India Dispatch</Link></li>
              <li><Link to="/policies#returns" className="hover:text-[#E8DFD3]">14-Day Exchange & Returns</Link></li>
              <li><Link to="/policies#privacy" className="hover:text-[#E8DFD3]">Privacy & Data Protection</Link></li>
              <li><Link to="/about" className="hover:text-[#E8DFD3]">About NEXTWEAR</Link></li>
            </ul>
            <p className="text-xs text-[#858585] pt-2">
              Flagship Studio: Borabanda, Hyderabad, Telangana 500018 • +91 70139 28603 / +91 83338 50878 • Mon–Sat 11:00–20:00 IST
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#858585]">
          <p>© {new Date().getFullYear()} NEXTWEAR INDIA PVT. LTD. ALL RIGHTS RESERVED.</p>
          <div className="flex items-center gap-4">
            <span>UPI • RAZORPAY • COD AVAILABLE</span>
            <span className="text-[#681629]">●</span>
            <span>WEAR THE FUTURE.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
