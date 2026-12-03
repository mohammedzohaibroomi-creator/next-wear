import { useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export default function ContactPage() {
  const { config } = useStore();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('');
    setError('');
    try {
      const res = await apiFetch('/api/storefront/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setStatus(res.message);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
            Client Concierge
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold">Contact NEXTWEAR</h1>
          <p className="text-sm text-[#858585] leading-relaxed">
            Questions on sizing, express dispatch, bulk studio styling, or private appointments in
            Hyderabad? Reach our concierge team directly.
          </p>

          <div className="space-y-4 pt-2 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#8a2139] mt-1" />
              <div>
                <p className="font-medium">Hyderabad Flagship Atelier</p>
                <p className="text-xs text-[#858585]">Borabanda, Hyderabad, Telangana 500018</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#8a2139] mt-1" />
              <div>
                <p className="font-medium">concierge@nextware.in</p>
                <p className="text-xs text-[#858585]">Response within 2 business hours</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#8a2139] mt-1" />
              <div>
                <p className="font-medium">+91 70139 28603 / +91 83338 50878</p>
                <p className="text-xs text-[#858585]">Mon–Sat • 11:00–20:00 IST</p>
              </div>
            </div>
          </div>

          <a
            href={`https://wa.me/${config.whatsappNumber || '917013928603'}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.22em] font-semibold"
          >
            <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
          </a>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="p-6 sm:p-8 rounded-3xl bg-[#141414] border border-white/10 space-y-5"
          >
            <h2 className="font-display text-xl font-bold">Send a Direct Dispatch</h2>
            {status && (
              <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200">
                {status}
              </div>
            )}
            {error && (
              <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your Name"
                className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
              />
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Email Address"
                className="px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
              />
            </div>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Subject (Sizing, Order ID, Styling)"
              className="w-full px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
            />
            <textarea
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Write your message..."
              className="w-full px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
            />
            <button
              type="submit"
              className="nw-btn-shimmer px-8 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              Send Message <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
