import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function WhatsAppButton() {
  const { config } = useStore();
  const phone = config.whatsappNumber || '917013928603';
  const href = `https://wa.me/${phone}?text=${encodeURIComponent(
    'Hello NEXTWEAR Concierge, I would like styling or order assistance.'
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="WhatsApp Stylist Support"
      aria-label="WhatsApp Customer Support"
      className="fixed bottom-20 md:bottom-4 left-3 md:left-4 z-40 group flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#151515]/95 border border-[#681629]/70 text-[#E8DFD3] shadow-[0_10px_35px_rgba(104,22,41,0.45)] hover:bg-[#681629] transition-all duration-300 backdrop-blur-md"
    >
      <MessageCircle className="w-4 h-4 text-[#E8DFD3]" />
      <span className="text-[10px] uppercase tracking-[0.18em] font-semibold hidden md:inline">
        WhatsApp
      </span>
    </a>
  );
}
