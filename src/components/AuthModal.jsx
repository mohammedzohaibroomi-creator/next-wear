import { useState } from 'react';
import { X, Lock, Mail, User, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { NWMonogramSVG } from './three/NWMonogram3D';

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen } = useStore();
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
      setAuthModalOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md"
        onClick={() => setAuthModalOpen(false)}
      />
      <div className="relative z-10 w-full max-w-md bg-[#141414] border border-[#E8DFD3]/15 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <NWMonogramSVG className="w-9 h-7" />
          <div>
            <h2 className="font-display text-lg uppercase tracking-[0.2em]">
              {mode === 'login' ? 'Member Sign In' : 'Join NEXTWEAR'}
            </h2>
            <p className="text-xs text-[#858585]">Access private drops, wishlists & order history.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#101010] border border-white/10 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 rounded-full text-xs uppercase tracking-widest transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#681629] text-[#E8DFD3]' : 'text-[#858585]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 rounded-full text-xs uppercase tracking-widest transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#681629] text-[#E8DFD3]' : 'text-[#858585]'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#858585] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Aarav Sharma"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
                  Phone (India)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#858585] absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 70139 28603"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#858585] absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@domain.in"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#858585] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="nw-btn-shimmer w-full py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Authenticating...' : mode === 'login' ? 'Enter Atelier' : 'Create Membership'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-5 pt-4 border-t border-white/10 text-[11px] text-[#858585] space-y-1">
            <p className="uppercase tracking-widest text-[#E8DFD3]/70">Quick Demo Customer:</p>
            <p><code className="text-[#E8DFD3]">arjun@nextware.in</code> / <code className="text-[#E8DFD3]">WearTheFuture2026</code></p>
          </div>
        )}
      </div>
    </div>
  );
}
