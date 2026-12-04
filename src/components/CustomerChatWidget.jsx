import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

const SESSION_KEY = 'nw_live_chat_session_id';

function getOrCreateSessionId() {
  if (typeof window === 'undefined') return 'session_ssr';
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export default function CustomerChatWidget() {
  const { config } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionId] = useState(getOrCreateSessionId);
  const [messages, setMessages] = useState([
    {
      id: 'init',
      role: 'assistant',
      text: 'Welcome to Next Way / NEXTWEAR Live Chat! Ask about sizing (XS–XXL), UPI QR or Cash on Delivery, or share your Order ID for live tracking.',
    },
  ]);
  const endRef = useRef(null);

  const waPhone = config.whatsappNumber || '917013928603';

  const loadThread = async () => {
    try {
      const data = await apiFetch(`/api/storefront/chat/${encodeURIComponent(sessionId)}`);
      if (data?.session?.messages?.length) {
        setMessages(data.session.messages);
      }
    } catch {
      // keep existing messages on temporary failure
    }
  };

  useEffect(() => {
    loadThread();
  }, [sessionId]);

  useEffect(() => {
    if (!open) return;
    loadThread();
    const timer = setInterval(loadThread, 5000);
    return () => clearInterval(timer);
  }, [open, sessionId]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const sendMessageText = async (text) => {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setMessages((m) => [...m, { id: `tmp_${Date.now()}`, role: 'user', text: clean }]);
    try {
      const data = await apiFetch('/api/storefront/chat', {
        method: 'POST',
        body: JSON.stringify({ sessionId, message: clean }),
      });
      if (data?.session?.messages) {
        setMessages(data.session.messages);
      }
    } catch {
      setMessages((m) => [
        ...m,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: 'Connection issue — your message could not reach the server. Please retry or use WhatsApp Concierge.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    await sendMessageText(text);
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
        <div className="fixed bottom-20 md:bottom-16 right-3 md:right-4 z-50 w-[345px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#141414] border border-[#681629]/70 shadow-2xl overflow-hidden flex flex-col max-h-[460px]">
          <div className="px-4 py-3 bg-[#181214] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8a2139]" />
              <div>
                <p className="font-display text-xs font-bold uppercase tracking-wider">
                  NEXTWEAR Live Chat
                </p>
                <p className="text-[10px] text-emerald-400">● Saved Thread • AI + Admin Live</p>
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
                key={m.id || idx}
                className={`p-3 rounded-xl text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#681629]/45 ml-6 text-[#E8DFD3]'
                    : m.role === 'admin'
                    ? 'bg-emerald-950/50 mr-4 text-emerald-100 border border-emerald-500/40'
                    : 'bg-[#101010] mr-4 text-[#E8DFD3]/90 border border-white/10'
                }`}
              >
                {m.role !== 'user' && (
                  <span className="block text-[9px] uppercase tracking-widest text-[#858585] mb-0.5">
                    {m.role === 'admin' ? 'Owner / Admin Reply' : 'Live Concierge'}
                  </span>
                )}
                {m.text}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="px-3 py-1.5 border-t border-white/5 flex gap-1.5 overflow-x-auto no-scrollbar">
            {['Size guide XL', 'UPI QR & COD info'].map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessageText(q)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-white/5 hover:bg-[#681629]/40 text-[10px] text-[#E8DFD3]/80 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="px-3.5 py-1.5 border-t border-white/5 flex items-center justify-between text-[10px]">
            <Link to="/track-order" onClick={() => setOpen(false)} className="text-[#858585] hover:text-white underline">
              Track Order
            </Link>
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent('Hi Next Way, I need live assistance.')}`}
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
              placeholder="Ask about sizes, orders, QR payment..."
              className="flex-1 px-3.5 py-2 rounded-full bg-[#101010] border border-white/15 text-xs focus:outline-none focus:border-[#681629]"
            />
            <button
              type="submit"
              disabled={sending}
              className="p-2 rounded-full bg-[#681629] hover:bg-[#8a2139] cursor-pointer disabled:opacity-50"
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
