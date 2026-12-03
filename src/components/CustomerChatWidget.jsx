import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export default function CustomerChatWidget() {
  const { config } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Welcome to NEXTWEAR Live Concierge. Ask about sizing (XS–XXL), order tracking, UPI/COD, or type a message to reach our Hyderabad Atelier (+91 70139 28603 / +91 83338 50878).',
    },
  ]);

  const waPhone = config.whatsappNumber || '917013928603';

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');

    const lower = text.toLowerCase();
    let reply = '';
    if (lower.includes('size') || lower.includes('xl') || lower.includes('fit')) {
      reply =
        'Our Oversized T-shirts (NW-01, NW-02) and Premium T-shirts (NW-03) are available in XL with relaxed drop-shoulder architecture. Check any product page for exact stock.';
    } else if (lower.includes('track') || lower.includes('order')) {
      reply =
        'You can track your shipment live anytime on the Track Order page using your NW-2026-XXXX order ID.';
    } else if (lower.includes('cod') || lower.includes('pay') || lower.includes('upi')) {
      reply = `We support Razorpay Cards/Netbanking, Instant UPI, and ${
        config.codEnabled ? 'Cash on Delivery (COD) across India' : 'prepaid express checkout'
      }. Free shipping applies above ₹${config.freeShippingThresholdInr || 4999}.`;
    } else {
      // Forward inquiry straight to Admin Portal WhatsApp & Records tab
      apiFetch('/api/storefront/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Live Chat Visitor',
          email: 'visitor@nextware.in',
          subject: 'Storefront Live Chat Inquiry',
          message: text,
        }),
      }).catch(() => {});
      reply =
        'Your message has been sent to our Hyderabad Atelier team in the Admin Portal! For instant WhatsApp chat, tap "WhatsApp Concierge" below.';
    }

    setMessages((m) => [...m, { role: 'assistant', text: reply }]);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Customer Live Chat"
          className="fixed bottom-20 md:bottom-16 right-3 md:right-4 z-40 flex items-center gap-2 px-4 py-2.5 md:py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] shadow-[0_12px_35px_rgba(104,22,41,0.55)] border border-[#E8DFD3]/15 transition-all cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          <span className="text-[11px] uppercase tracking-[0.2em] font-semibold">Live Chat</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-20 md:bottom-16 right-3 md:right-4 z-50 w-[340px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#141414] border border-[#681629]/70 shadow-2xl overflow-hidden flex flex-col max-h-[440px]">
          <div className="px-4 py-3 bg-[#181214] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8a2139]" />
              <div>
                <p className="font-display text-xs font-bold uppercase tracking-wider">
                  NEXTWEAR Live Concierge
                </p>
                <p className="text-[10px] text-emerald-400">● Online • Hyderabad Atelier</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Close live chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#681629]/45 ml-6 text-[#E8DFD3]'
                    : 'bg-[#101010] mr-4 text-[#E8DFD3]/90 border border-white/10'
                }`}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div className="px-3.5 py-2 border-t border-white/5 flex items-center justify-between text-[10px]">
            <Link to="/track-order" onClick={() => setOpen(false)} className="text-[#858585] hover:text-white underline">
              Track Order
            </Link>
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent('Hi NEXTWEAR, I need live assistance.')}`}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 hover:underline font-medium"
            >
              WhatsApp Concierge ↗
            </a>
          </div>

          <form onSubmit={handleSend} className="p-3 border-t border-white/10 flex gap-2 bg-[#121212]">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about sizes, orders, delivery..."
              className="flex-1 px-3.5 py-2 rounded-full bg-[#101010] border border-white/15 text-xs focus:outline-none focus:border-[#681629]"
            />
            <button
              type="submit"
              className="p-2 rounded-full bg-[#681629] hover:bg-[#8a2139] cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
