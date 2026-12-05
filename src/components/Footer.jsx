import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Mail, MapPin, Phone, Twitter, Youtube } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function Footer() {
  const { config } = useStore();
  const whatsapp = config.whatsappNumber || '917013928603';
  return (
    <footer className="bg-[#050505] border-t border-white/10 text-white pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Brand Block */}
          <div className="lg:col-span-4 space-y-5">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-full border border-white/30 bg-white text-[#090909] flex items-center justify-center font-display font-extrabold text-xs tracking-tight">
                NW
              </div>
              <div>
                <div className="font-display text-2xl tracking-[0.26em] font-extrabold text-white">
                  NEXTWEAR
                </div>
                <div className="text-[10px] tracking-[0.36em] text-neutral-400 uppercase">
                  WEAR THE FUTURE.
                </div>
              </div>
            </Link>
            <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
              An international luxury fashion &amp; lifestyle house crafted in monochrome precision.
              Curated apparel, footwear, horology, fine jewellery, eyewear, and motorsport capsules.
            </p>
            <div className="space-y-1.5 text-xs text-neutral-400 pt-1">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-white" />
                <span>+91 70139 28603 / +91 83338 50878</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-white" />
                <span>concierge@nextware.in</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
                <span>Borabanda, Hyderabad, Telangana 500018</span>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="NEXTWEAR Instagram"
                className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center hover:bg-white hover:text-[#090909] transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                aria-label="NEXTWEAR X"
                className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center hover:bg-white hover:text-[#090909] transition-colors"
              >
                <Twitter className="w-4 h-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                aria-label="NEXTWEAR YouTube"
                className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center hover:bg-white hover:text-[#090909] transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Shop Categories */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.24em] text-neutral-500 font-semibold">
              Departments
            </h3>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-neutral-300">
              <li><Link to="/shop?category=Men%27s%20Clothing" className="hover:text-white">Men’s Clothing</Link></li>
              <li><Link to="/shop?category=Women%27s%20Clothing" className="hover:text-white">Women’s Clothing</Link></li>
              <li><Link to="/shop?category=Shoes" className="hover:text-white">Shoes</Link></li>
              <li><Link to="/shop?category=Sneakers" className="hover:text-white">Sneakers</Link></li>
              <li><Link to="/shop?category=Watches" className="hover:text-white">Watches</Link></li>
              <li><Link to="/shop?category=Jewellery" className="hover:text-white">Jewellery</Link></li>
              <li><Link to="/shop?category=Sunglasses" className="hover:text-white">Sunglasses</Link></li>
              <li><Link to="/shop?category=Car%20Collection" className="hover:text-white">Car Collection</Link></li>
              <li><Link to="/shop?category=Accessories" className="hover:text-white">Accessories</Link></li>
              <li><Link to="/collections" className="hover:text-white">Lookbook</Link></li>
            </ul>
          </div>

          {/* Client Support */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.24em] text-neutral-500 font-semibold">
              Client Service
            </h3>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Concierge</Link></li>
              <li><Link to="/track-order" className="hover:text-white">Track Order</Link></li>
              <li><Link to="/account" className="hover:text-white">My Account</Link></li>
              <li>
                <a
                  href={`https://wa.me/${whatsapp}?text=Hi%20NEXTWEAR%20Concierge%2C%20I%20need%20assistance.`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  WhatsApp VIP <ArrowUpRight className="w-3.5 h-3.5 text-white" />
                </a>
              </li>
            </ul>
          </div>

          {/* Policies & FAQs */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.24em] text-neutral-500 font-semibold">
              Policies &amp; FAQs
            </h3>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li><Link to="/policies#faq" className="hover:text-white">Frequently Asked Questions</Link></li>
              <li><Link to="/policies#shipping" className="hover:text-white">Shipping Policy (Pan-India &amp; Global)</Link></li>
              <li><Link to="/policies#returns" className="hover:text-white">14-Day Returns &amp; Exchange</Link></li>
              <li><Link to="/policies#privacy" className="hover:text-white">Privacy &amp; Data Protection</Link></li>
            </ul>
            <p className="text-[11px] text-neutral-500 pt-2">
              Studio Hours: Mon–Sat 11:00–20:00 IST • Dynamic UPI QR &amp; Cash on Delivery Enabled
            </p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} NEXTWEAR LUXURY MARKETPLACE. ALL RIGHTS RESERVED.</p>
          <div className="flex items-center gap-4">
            <span>UPI QR &amp; CASH ON DELIVERY</span>
            <span className="text-white">●</span>
            <span>WEAR THE FUTURE.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
