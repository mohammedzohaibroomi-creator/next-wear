import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
  BellRing,
  Bot,
  Boxes,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  QrCode,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Terminal,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import AIAgentDrawer from './components/AIAgentDrawer';
import AutomationEnginePanel from './components/AutomationEnginePanel';
import BillingPanel from './components/BillingPanel';
import { PLACEHOLDER_PRODUCT_IMAGE, SafeImg } from './lib/media';
import { downloadBrandedProductQr } from './lib/productQr';

const STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('.netlify.app')
    ? 'https://nextwear-website.netlify.app'
    : typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')
    ? 'https://next-wear-zeta.vercel.app'
    : 'http://localhost:5000');
const TOKEN_KEY = 'nw_admin_portal_token';

const CATEGORIES = [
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

const ORDER_STATUSES = [
  'Pending',
  'Paid',
  'Rejected',
  'Shipped',
  'Placed',
  'Confirmed',
  'Tailoring & QC',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const EMPTY_PRODUCT = {
  id: null,
  name: '',
  subtitle: 'Sample Product • FW26 Drop',
  description: '',
  category: 'Oversized T-shirts',
  gender: 'Unisex',
  price_inr: 3490,
  compare_at_inr: '',
  stock: 25,
  sizesText: 'XS, S, M, L, XL',
  colors: [
    { name: 'Midnight Black', hex: '#101010' },
    { name: 'Burgundy', hex: '#681629' },
  ],
  images: [PLACEHOLDER_PRODUCT_IMAGE],
  fabric_spec: '320 GSM • Supima Cotton',
  is_featured: true,
  is_new_arrival: true,
  is_best_seller: false,
  is_trending: false,
  video_url: '',
  model_3d_url: '',
};

function formatINR(v) {
  return `₹${Number(v || 0).toLocaleString('en-IN')}`;
}

async function apiFetch(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const isFormData = options.body instanceof FormData;
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [tab, setTab] = useState('ai');
  const [toast, setToast] = useState('');
  const [topBannerNotif, setTopBannerNotif] = useState(null);
  const [notifPerm, setNotifPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const [analytics, setAnalytics] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [banners, setBanners] = useState([]);
  const [settings, setSettings] = useState({
    cod_enabled: 'true',
    whatsapp_number: '917013928603',
    free_shipping_threshold_inr: '4999',
    standard_shipping_inr: '199',
  });
  const [aiInsights, setAiInsights] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [messages, setMessages] = useState([]);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [waShipAlert, setWaShipAlert] = useState(null);
  const [credForm, setCredForm] = useState({ name: '', email: '', password: '' });
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [aiAsking, setAiAsking] = useState(false);
  const [lastCreatedProduct, setLastCreatedProduct] = useState(null);
  const [imageUrlInput, setImageUrlInput] = useState('');

  // Product Form (Create + Full Edit)
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#681629');

  // AI Chat Prompt inside Admin
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReplies, setAiReplies] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am your NEXTWEAR AI Merchandising & Pricing Assistant. Ask me about T-shirt pricing, low-stock items, discount coupons, or COD settings — or apply one of my live recommendations below.',
    },
  ]);

  // Coupon & Banner Forms
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: 15,
    min_order_inr: 2999,
    max_uses: 200,
    expires_at: '2027-12-31',
  });

  const [newBanner, setNewBanner] = useState({
    title: '',
    subtitle: '',
    cta_text: 'SHOP NOW',
    cta_link: '/shop',
    image_url: '/images/hero-campaign.jpg',
    position: 'hero',
    sort_order: 1,
  });

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const triggerTopPhoneAlert = (title, body) => {
    setTopBannerNotif({ title, body, time: 'Just now' });
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // fallback handled by top banner
      }
    }
  };

  const enablePhoneNotifications = async () => {
    if (typeof Notification === 'undefined') {
      triggerTopPhoneAlert('MyNextwear Alert Active', 'In-app top notifications are active.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      triggerTopPhoneAlert(
        'MyNextwear Admin Alerts Enabled',
        'You will receive top phone alerts for new orders, COD requests, and low-stock items.'
      );
    } else {
      triggerTopPhoneAlert(
        'Top Banner Alerts Active',
        'Browser OS push permission was dismissed; top-of-screen alerts remain enabled.'
      );
    }
  };

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [an, pr, or, cu, cp, bn, st, ai, nt, ms] = await Promise.all([
        apiFetch('/api/admin/analytics'),
        apiFetch('/api/admin/products'),
        apiFetch('/api/admin/orders'),
        apiFetch('/api/admin/customers'),
        apiFetch('/api/admin/coupons'),
        apiFetch('/api/admin/banners'),
        apiFetch('/api/admin/settings'),
        apiFetch('/api/admin/ai-insights'),
        apiFetch('/api/admin/notifications'),
        apiFetch('/api/admin/messages'),
      ]);
      setAnalytics(an);
      setProducts(pr.products || []);
      setOrders(or.orders || []);
      setCustomers(cu.customers || []);
      setCoupons(cp.coupons || []);
      setBanners(bn.banners || []);
      setSettings(st.settings || {});
      setAiInsights(ai);
      setNotifications(nt.notifications || []);
      setMessages(ms.messages || []);
      if (nt.notifications?.length && !topBannerNotif) {
        setTopBannerNotif(nt.notifications[0]);
      }
    } catch (err) {
      notify(err.message);
    }
  }, [user, topBannerNotif]);

  useEffect(() => {
    apiFetch('/api/auth/session')
      .then((d) => {
        if (d.user?.role === 'admin') setUser(d.user);
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // 24/7 Background Store Monitor: polls live orders & low stock every 20s when enabled
  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    if (settings.ai_autopilot === 'false') return;
    const id = setInterval(async () => {
      try {
        const nt = await apiFetch('/api/admin/notifications');
        setNotifications(nt.notifications || []);
        if (nt.notifications?.length) {
          setTopBannerNotif((prev) => {
            if (!prev || prev.id !== nt.notifications[0].id) {
              triggerTopPhoneAlert(nt.notifications[0].title, nt.notifications[0].body);
              return nt.notifications[0];
            }
            return prev;
          });
        }
      } catch {
        // ignore transient network glitches during background polling
      }
    }, 20000);
    return () => clearInterval(id);
  }, [user, settings.ai_autopilot]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      if (data.user.role !== 'admin') {
        setLoginError('Administrator role required to enter NEXTWEAR Admin Studio.');
        return;
      }
      if (data.token) localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  const handleFileUpload = async (file, onUrl, inputEl) => {
    if (!file) return;
    setUploadingMedia(true);
    const fd = new FormData();
    fd.append('image', file);
    try {
      const res = await apiFetch('/api/admin/upload', { method: 'POST', body: fd });
      onUrl(res.url);
      notify('Photo uploaded & synced with customer storefront.');
    } catch (err) {
      notify(err.message);
    } finally {
      if (inputEl) inputEl.value = '';
      setUploadingMedia(false);
    }
  };

  const appendProductImageUrl = (url) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return;
    setProductForm((p) => {
      const filtered = (p.images || []).filter(
        (img) => img && img !== PLACEHOLDER_PRODUCT_IMAGE && img !== cleanUrl
      );
      return { ...p, images: [cleanUrl, ...filtered] };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const cleanName = String(productForm.name || '').trim();
    if (!cleanName || !Number(productForm.price_inr)) {
      notify('Enter product title and valid selling price (₹).');
      return;
    }
    const cleanDesc =
      String(productForm.description || '').trim() ||
      `${cleanName} — crafted for NEXTWEAR in ${productForm.category || 'Apparel'} (${productForm.fabric_spec || '320 GSM Cotton'}).`;
    const customImgs = (productForm.images || []).filter((u) => u && u !== PLACEHOLDER_PRODUCT_IMAGE);
    const finalImgs =
      customImgs.length > 0
        ? customImgs
        : productForm.images?.length
        ? productForm.images
        : [PLACEHOLDER_PRODUCT_IMAGE];

    const payload = {
      name: cleanName,
      subtitle: productForm.subtitle,
      description: cleanDesc,
      category: productForm.category,
      gender: productForm.gender,
      price_inr: Number(productForm.price_inr),
      compare_at_inr: productForm.compare_at_inr ? Number(productForm.compare_at_inr) : null,
      stock: Number(productForm.stock || 25),
      sizes: productForm.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      colors: productForm.colors,
      images: finalImgs,
      fabric_spec: productForm.fabric_spec,
      is_featured: Boolean(productForm.is_featured),
      is_new_arrival: Boolean(productForm.is_new_arrival),
      is_best_seller: Boolean(productForm.is_best_seller),
      is_trending: Boolean(productForm.is_trending),
      video_url: productForm.video_url || null,
      model_3d_url: productForm.model_3d_url || null,
    };

    try {
      if (productForm.id) {
        const res = await apiFetch(`/api/admin/products/${productForm.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (res.product) setLastCreatedProduct(res.product);
        notify(`Updated "${payload.name}" on customer website.`);
      } else {
        const res = await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (res.product) setLastCreatedProduct(res.product);
        notify(`Published "${payload.name}" live to customer website!`);
      }
      setProductForm(EMPTY_PRODUCT);
      loadAll();
    } catch (err) {
      notify(err.message);
    }
  };

  const startEditProduct = (p) => {
    setProductForm({
      id: p.id,
      name: p.name,
      subtitle: p.subtitle || '',
      description: p.description || '',
      category: p.category,
      gender: p.gender,
      price_inr: p.price_inr,
      compare_at_inr: p.compare_at_inr || '',
      stock: p.stock,
      sizesText: (p.sizes || []).join(', '),
      colors: p.colors || [],
      images: p.images?.length ? p.images : ['/images/prod-oversized-tee.jpg'],
      fabric_spec: p.fabric_spec || '',
      is_featured: Boolean(p.is_featured),
      is_new_arrival: Boolean(p.is_new_arrival),
      is_best_seller: Boolean(p.is_best_seller),
      is_trending: Boolean(p.is_trending),
      video_url: p.video_url || '',
      model_3d_url: p.model_3d_url || '',
    });
    setTab('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (p) => {
    try {
      await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      notify(`Removed "${p.name}" from storefront.`);
      if (productForm.id === p.id) setProductForm(EMPTY_PRODUCT);
      loadAll();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleApplySuggestedPrice = async (sug) => {
    try {
      await apiFetch(`/api/admin/products/${sug.productId}`, {
        method: 'PUT',
        body: JSON.stringify({ price_inr: sug.suggestedPrice }),
      });
      notify(`AI Price Applied: ${sug.productName} updated to ${formatINR(sug.suggestedPrice)}.`);
      triggerTopPhoneAlert(
        'AI Price Update Live',
        `${sug.productName} is now ${formatINR(sug.suggestedPrice)} on the storefront.`
      );
      loadAll();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleAskAI = async (e) => {
    e.preventDefault();
    if (!aiQuestion.trim() || aiAsking) return;
    const q = aiQuestion.trim();
    setAiQuestion('');
    setAiReplies((prev) => [...prev, { role: 'user', text: q }]);
    setAiAsking(true);
    try {
      const res = await apiFetch('/api/admin/ai-agent', {
        method: 'POST',
        body: JSON.stringify({ message: q, requireApproval: false }),
      });
      setAiReplies((prev) => [...prev, { role: 'assistant', text: res.reply }]);
      if (
        ['product_created', 'product_updated', 'product_deleted', 'coupon_created', 'settings_updated'].includes(
          res.executedAction
        )
      ) {
        if (res.product) setLastCreatedProduct(res.product);
        loadAll();
      }
    } catch (err) {
      setAiReplies((prev) => [...prev, { role: 'assistant', text: `AI Error: ${err.message}` }]);
    } finally {
      setAiAsking(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#101010] flex items-center justify-center text-xs uppercase tracking-[0.25em] text-[#858585]">
        Connecting to NEXTWEAR Store...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] text-[#E8DFD3] flex flex-col">
        {/* Top Bar matching Operations Login shell */}
        <header className="border-b border-white/10 bg-[#101014] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-base font-extrabold tracking-[0.2em]">
              NEXTWEAR <span className="text-[#681629]">ADMIN</span>
            </span>
          </div>
          <a
            href={STOREFRONT_URL}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-1.5 rounded-full border border-white/15 hover:border-[#681629] text-xs text-[#E8DFD3]/85 hover:text-white flex items-center gap-1.5 transition-colors"
          >
            Customer Website <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </header>

        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-[400px] p-7 sm:p-8 rounded-2xl bg-[#121216] border border-white/10 space-y-6 shadow-2xl">
            <div className="text-center space-y-2.5">
              <div className="w-11 h-11 rounded-xl bg-[#681629]/25 border border-[#681629]/60 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                Admin Operations Login
              </h1>
              <p className="text-xs text-[#858585] leading-relaxed">
                Sign in with your administrator ID and password to manage products, inventory,
                orders, WhatsApp records, and store settings.
              </p>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-[#E8DFD3]/85 mb-1.5">
                  Admin Username or Email
                </label>
                <input
                  type="text"
                  required
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                  placeholder="Enter Admin Username or Email"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-[#E8DFD3] placeholder:text-[#858585]/70 focus:outline-none focus:border-[#681629]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#E8DFD3]/85 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    placeholder="Enter admin password"
                    className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-[#E8DFD3] placeholder:text-[#858585]/70 focus:outline-none focus:border-[#681629]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-2.5 text-[#858585] hover:text-[#E8DFD3] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#681629] hover:bg-[#8a2139] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" /> Sign In to Admin Console
              </button>
            </form>

            <p className="text-[11px] text-[#858585] border-t border-white/10 pt-4 text-center">
              Protected by JWT &amp; bcrypt authentication.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'cmd', label: 'AI Command Center', icon: Terminal },
    { id: 'monitor', label: 'Automation Monitor', icon: Activity },
    { id: 'billing', label: 'Auto Billing & GST', icon: FileText },
    { id: 'ai', label: 'AI Assistant', icon: Bot },
    { id: 'products', label: 'Products (Add/Edit)', icon: ShoppingBag },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'coupons', label: 'Discounts & Coupons', icon: Tag },
    { id: 'settings', label: 'Pay Mode, COD & Banners', icon: Settings },
    { id: 'messages', label: 'WhatsApp & Records', icon: MessageSquare },
    { id: 'customers', label: 'Customers', icon: Users },
  ];

  const maxCatRev = Math.max(1, ...(analytics?.categoryRevenue || []).map((c) => c.revenue));

  return (
    <div className="min-h-screen bg-[#101010] text-[#E8DFD3]">
      {/* TOP PHONE / DESKTOP NOTIFICATION BAR */}
      {topBannerNotif && (
        <div className="bg-gradient-to-r from-[#681629] via-[#511120] to-[#1a1012] border-b border-white/15 px-4 py-2.5 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-[#E8DFD3] shrink-0 animate-pulse" />
            <span className="font-semibold truncate">{topBannerNotif.title}:</span>
            <span className="text-[#E8DFD3]/85 truncate">{topBannerNotif.body}</span>
          </div>
          <button
            type="button"
            onClick={() => setTopBannerNotif(null)}
            className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Dismiss alert"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-[#121212]/95 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#681629] flex items-center justify-center font-display font-extrabold text-sm">
              NW
            </div>
            <div>
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-[0.18em] uppercase">
                MyNextwear Admin Portal
              </h1>
              <p className="text-[11px] text-[#858585]">
                Synced live with Customer Storefront ({STOREFRONT_URL})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {toast && (
              <span className="px-3.5 py-1.5 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> {toast}
              </span>
            )}
            <button
              type="button"
              onClick={() => setAiDrawerOpen(true)}
              className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#681629] to-[#8a2139] text-[#E8DFD3] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer border border-[#E8DFD3]/20"
            >
              <Bot className="w-3.5 h-3.5" /> AI Agent 24/7
            </button>
            <button
              type="button"
              onClick={enablePhoneNotifications}
              className="px-3.5 py-2 rounded-full bg-[#181818] border border-white/15 hover:border-[#681629] text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-[#8a2139]" />
              {notifPerm === 'granted' ? 'Alerts Active' : 'Enable Phone Alerts'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('settings');
                setTimeout(() => {
                  document.getElementById('admin-credentials-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 80);
              }}
              className="px-3.5 py-2 rounded-full bg-[#181818] border border-white/15 hover:border-[#681629] text-xs flex items-center gap-1.5 cursor-pointer"
              title="Edit Admin Username & Password"
            >
              <Lock className="w-3.5 h-3.5 text-[#8a2139]" />
              Edit Login
            </button>
            <a
              href={STOREFRONT_URL}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-full bg-[#E8DFD3] text-[#101010] hover:bg-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
            >
              Customer Website <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-full border border-white/15 hover:bg-white/10 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-20 space-y-8">
        {/* TABS */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2.5 rounded-full text-xs uppercase tracking-wider flex items-center gap-2 border transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#681629] text-[#E8DFD3] border-[#681629] font-semibold'
                    : 'bg-[#151515] text-[#858585] border-white/10 hover:text-[#E8DFD3]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* GEMINI AI COMMAND CENTER TAB */}
        {tab === 'cmd' && (
          <AutomationEnginePanel mode="command" apiFetch={apiFetch} notify={notify} formatINR={formatINR} onStoreChanged={loadAll} />
        )}

        {/* AUTOMATION MONITOR TAB */}
        {tab === 'monitor' && (
          <AutomationEnginePanel mode="monitor" apiFetch={apiFetch} notify={notify} formatINR={formatINR} onStoreChanged={loadAll} />
        )}

        {/* AUTO BILLING & GST INVOICES TAB */}
        {tab === 'billing' && (
          <BillingPanel apiFetch={apiFetch} notify={notify} formatINR={formatINR} />
        )}

        {/* AI ASSISTANT TAB */}
        {tab === 'ai' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <div className="p-6 rounded-3xl bg-[#151515] border border-[#681629]/40 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#8a2139]" /> AI Price &amp; Merchandising Suggestions
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      triggerTopPhoneAlert(
                        'AI Merchandising Digest',
                        `${aiInsights?.priceSuggestions?.length || 0} price adjustments ready for review.`
                      )
                    }
                    className="text-[11px] uppercase tracking-wider px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] cursor-pointer"
                  >
                    Test Top Phone Alert
                  </button>
                </div>

                <div className="space-y-3">
                  {(aiInsights?.priceSuggestions || []).map((sug) => (
                    <div
                      key={sug.productId}
                      className="p-4 rounded-2xl bg-[#101010] border border-white/10 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">{sug.productName}</span>
                          <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-[#681629]/40">
                            {sug.confidence} Confidence
                          </span>
                        </div>
                        <p className="text-xs text-[#858585]">{sug.reason}</p>
                        <p className="text-xs">
                          Current: <span className="text-[#858585]">{formatINR(sug.currentPrice)}</span> →
                          Suggested: <strong className="text-[#E8DFD3]">{formatINR(sug.suggestedPrice)}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplySuggestedPrice(sug)}
                        className="px-4 py-2 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-wider font-semibold cursor-pointer"
                      >
                        Apply Price
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-3">
                <h3 className="font-display text-base font-bold">AI Strategy Recommendations</h3>
                {(aiInsights?.recommendations || []).map((rec) => (
                  <div key={rec.id} className="p-4 rounded-2xl bg-[#101010] border border-white/5 space-y-2">
                    <p className="text-sm font-semibold">{rec.title}</p>
                    <p className="text-xs text-[#858585]">{rec.detail}</p>
                    {rec.suggestedCoupon && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch('/api/admin/coupons', {
                              method: 'POST',
                              body: JSON.stringify(rec.suggestedCoupon),
                            });
                            notify(`Created AI-suggested coupon ${rec.suggestedCoupon.code}!`);
                            loadAll();
                          } catch (err) {
                            notify(err.message);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        Create {rec.suggestedCoupon.code} Coupon
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* AI Chat + Live Notification Log */}
            <div className="lg:col-span-5 space-y-6">
              <div className="p-6 rounded-3xl bg-[#151515] border border-white/10 flex flex-col h-[420px]">
                <h2 className="font-display text-lg font-bold flex items-center gap-2 pb-3 border-b border-white/10">
                  <Bot className="w-5 h-5 text-[#8a2139]" /> Ask NEXTWEAR AI
                </h2>
                <div className="flex-1 overflow-y-auto py-4 space-y-3">
                  {aiReplies.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#681629]/40 ml-8 text-[#E8DFD3]'
                          : 'bg-[#101010] mr-4 text-[#E8DFD3]/90 border border-white/5'
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAskAI} className="pt-3 border-t border-white/10 flex gap-2">
                  <input
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder="Ask Gemini AI about prices, stock, orders, or create products..."
                    className="flex-1 px-4 py-2.5 rounded-full bg-[#101010] border border-white/10 text-xs focus:outline-none focus:border-[#681629]"
                  />
                  <button
                    type="submit"
                    disabled={aiAsking}
                    className="p-2.5 rounded-full bg-[#681629] hover:bg-[#8a2139] disabled:opacity-50 cursor-pointer"
                    aria-label="Send to AI"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>

              <div className="p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-3">
                <h3 className="font-display text-base font-bold flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#8a2139]" /> Recent Phone &amp; Store Alerts
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className="p-3 rounded-xl bg-[#101010] border border-white/5 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{n.title}</span>
                        <span className="text-[10px] text-[#858585]">{n.time}</span>
                      </div>
                      <p className="text-[#858585] mt-0.5">{n.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB (ADD, FULL EDIT, REMOVE) */}
        {tab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleSaveProduct}
              className="lg:col-span-5 p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-4 h-fit"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  {productForm.id ? (
                    <>
                      <Pencil className="w-4 h-4 text-[#8a2139]" /> Edit Product #{productForm.id}
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-[#8a2139]" /> Post New Product
                    </>
                  )}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!productForm.name.trim()) {
                        notify('Enter a product name first, then click AI Auto-Fill.');
                        return;
                      }
                      const res = await apiFetch('/api/admin/ai-autofill', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: productForm.name,
                          price_inr: productForm.price_inr,
                          category: productForm.category,
                          gender: productForm.gender,
                        }),
                      });
                      setProductForm((f) => ({
                        ...f,
                        subtitle: res.subtitle,
                        description: res.description,
                        category: res.category,
                        gender: res.gender,
                        fabric_spec: res.fabric_spec,
                        sizesText: res.sizes.join(', '),
                        colors: res.colors,
                      }));
                      notify('AI Auto-Filled description, GSM specs, sizes & colors!');
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#681629]/40 hover:bg-[#681629] border border-[#681629] text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> AI Auto-Fill
                  </button>
                  {productForm.id && (
                    <button
                      type="button"
                      onClick={() => setProductForm(EMPTY_PRODUCT)}
                      className="text-xs text-[#858585] hover:text-white cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>

              {lastCreatedProduct && (
                <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-emerald-300 truncate">
                      Live on Website: {lastCreatedProduct.name}
                    </p>
                    <p className="text-[10px] text-emerald-200/75">
                      Visible in Shop &amp; New Drops immediately
                    </p>
                  </div>
                  <a
                    href={`${STOREFRONT_URL}/product/${lastCreatedProduct.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider shrink-0 inline-flex items-center gap-1"
                  >
                    View <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {/* Primary Photo Upload Zone (Front & Center) */}
              <div className="p-3.5 rounded-2xl bg-[#101010] border border-dashed border-[#681629]/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#681629] hover:bg-[#8a2139] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingMedia ? 'Uploading Photo...' : 'Upload Product Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        for (const f of files) {
                          handleFileUpload(f, appendProductImageUrl, e.target);
                        }
                      }}
                    />
                  </label>
                  <span className="text-[10px] text-[#858585]">
                    {productForm.images.some((u) => u !== PLACEHOLDER_PRODUCT_IMAGE)
                      ? 'Uploaded Photo Ready ✓'
                      : 'JPG / PNG / WEBP'}
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste photo URL..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#161616] border border-white/10 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!imageUrlInput.trim()) return;
                      appendProductImageUrl(imageUrlInput.trim());
                      setImageUrlInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#681629] text-[11px] cursor-pointer"
                  >
                    Use URL
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {productForm.images.map((img, i) => (
                    <div key={`${img}-${i}`} className="relative group">
                      <SafeImg
                        src={img}
                        alt={`Product photo ${i + 1}`}
                        className="w-16 h-20 object-cover rounded-lg border border-white/15 bg-[#161616]"
                      />
                      {i === 0 && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[8px] uppercase text-[#E8DFD3]">
                          Cover
                        </span>
                      )}
                      {productForm.images.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setProductForm((p) => ({
                              ...p,
                              images: p.images.filter((_, idx) => idx !== i),
                            }))
                          }
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-[10px] flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <input
                required
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                placeholder="Product Title (e.g. NW-17 Obsidian Oversized Tee)"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />
              <input
                value={productForm.subtitle}
                onChange={(e) => setProductForm({ ...productForm, subtitle: e.target.value })}
                placeholder="Subtitle / Drop Tag"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={productForm.gender}
                  onChange={(e) => setProductForm({ ...productForm, gender: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                >
                  <option>Unisex</option>
                  <option>Men</option>
                  <option>Women</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] text-[#858585] mb-1">Price (₹)</label>
                  <input
                    type="number"
                    required
                    value={productForm.price_inr}
                    onChange={(e) => setProductForm({ ...productForm, price_inr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#858585] mb-1">Compare MRP (₹)</label>
                  <input
                    type="number"
                    value={productForm.compare_at_inr}
                    onChange={(e) =>
                      setProductForm({ ...productForm, compare_at_inr: e.target.value })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#858585] mb-1">Stock</label>
                  <input
                    type="number"
                    required
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-[#858585] mb-1">
                  Sizes (comma separated, e.g. XS, S, M, L, XL)
                </label>
                <input
                  value={productForm.sizesText}
                  onChange={(e) => setProductForm({ ...productForm, sizesText: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
              </div>

              <input
                value={productForm.fabric_spec}
                onChange={(e) => setProductForm({ ...productForm, fabric_spec: e.target.value })}
                placeholder="Fabric Spec (e.g. 320 GSM • Supima Cotton)"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />

              <textarea
                rows={3}
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                placeholder="Product description (optional — AI auto-fills if blank)..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />

              {/* Colors Editor */}
              <div className="p-3 rounded-xl bg-[#101010] border border-white/10 space-y-2">
                <p className="text-[10px] uppercase tracking-wider text-[#858585]">Colorways</p>
                <div className="flex flex-wrap gap-1.5">
                  {productForm.colors.map((c, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 text-[11px]"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                      <button
                        type="button"
                        onClick={() =>
                          setProductForm((f) => ({
                            ...f,
                            colors: f.colors.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-[#858585] hover:text-red-400 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="Color name"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161616] border border-white/10 text-xs"
                  />
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="w-9 h-8 rounded bg-transparent cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newColorName.trim()) return;
                      setProductForm((f) => ({
                        ...f,
                        colors: [...f.colors, { name: newColorName.trim(), hex: newColorHex }],
                      }));
                      setNewColorName('');
                    }}
                    className="px-3 py-1 rounded-lg bg-white/10 hover:bg-[#681629] text-xs cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Merchandising Extra Flags */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ['is_featured', '3D Vault Featured'],
                  ['is_new_arrival', 'New Arrival'],
                  ['is_best_seller', 'Best Seller'],
                  ['is_trending', 'Trending Drop'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 p-2 rounded-lg bg-[#101010] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(productForm[key])}
                      onChange={(e) => setProductForm({ ...productForm, [key]: e.target.checked })}
                      className="accent-[#681629]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              {/* Additional Gallery Photos */}
              <div className="p-3 rounded-xl bg-[#101010] border border-white/10 text-[11px] text-[#858585] flex items-center justify-between">
                <span>Active Cover Photo:</span>
                <span className="truncate max-w-[200px] text-[#E8DFD3]">{productForm.images?.[0]}</span>
              </div>

              {/* 360 Video & 3D Garment Model (.glb/.gltf) Uploaders */}
              <div className="p-3 rounded-xl bg-[#101010] border border-white/10 space-y-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[#858585]">
                  360° Showcase Media (Video or 3D Cloth Model)
                </p>
                <div className="flex gap-2 items-center">
                  <input
                    value={productForm.video_url}
                    onChange={(e) => setProductForm({ ...productForm, video_url: e.target.value })}
                    placeholder="360° Video URL (.mp4 / .webm)"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#161616] border border-white/10 text-xs"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-[#681629] text-[11px] cursor-pointer shrink-0">
                    Upload Video
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) =>
                        handleFileUpload(e.target.files?.[0], (url) =>
                          setProductForm((p) => ({ ...p, video_url: url }))
                        )
                      }
                    />
                  </label>
                </div>
                <div className="flex gap-2 items-center">
                  <input
                    value={productForm.model_3d_url}
                    onChange={(e) => setProductForm({ ...productForm, model_3d_url: e.target.value })}
                    placeholder="3D Cloth Model URL (.glb / .gltf)"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#161616] border border-white/10 text-xs"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-[#681629] text-[11px] cursor-pointer shrink-0">
                    Upload .GLB
                    <input
                      type="file"
                      accept=".glb,.gltf,model/gltf-binary"
                      className="hidden"
                      onChange={(e) =>
                        handleFileUpload(e.target.files?.[0], (url) =>
                          setProductForm((p) => ({ ...p, model_3d_url: url }))
                        )
                      }
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.22em] font-semibold cursor-pointer"
              >
                {productForm.id ? 'Save Changes to Storefront' : 'Publish Product to Storefront'}
              </button>
            </form>

            {/* Product List */}
            <div className="lg:col-span-7 space-y-3">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#151515] border border-white/10"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <SafeImg
                      src={p.images?.[0]}
                      alt={p.name}
                      className="w-14 h-16 rounded-xl object-cover bg-[#101010] border border-white/10"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-[#858585]">
                        {p.category} • {p.gender} • Sizes: {(p.sizes || []).join(', ')}
                      </p>
                      <p className="font-display text-sm font-bold mt-0.5">
                        {formatINR(p.price_inr)}{' '}
                        <span className="text-xs font-normal text-[#858585]">• Stock: {p.stock}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        downloadBrandedProductQr(`${STOREFRONT_URL}/product/${p.slug}`, p.slug, p.name);
                        notify(`Downloaded QR tag for ${p.name}`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#FAF3E8] text-[#4A2511] hover:bg-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                      title="Download Product Tag QR"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Download QR
                    </button>
                    <a
                      href={`${STOREFRONT_URL}/product/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-[#858585] hover:text-white"
                      title="View on Customer Website"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => startEditProduct(p)}
                      className="p-2 rounded-full bg-white/5 hover:bg-[#681629] text-[#E8DFD3] cursor-pointer"
                      title="Edit Product"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(p)}
                      className="p-2 rounded-full hover:bg-red-950/60 text-[#858585] hover:text-red-400 cursor-pointer"
                      title="Remove Product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Gross Revenue', value: formatINR(analytics.kpis.totalRevenue) },
                { label: 'Total Orders', value: analytics.kpis.totalOrders },
                { label: 'Avg Order Value', value: formatINR(analytics.kpis.avgOrderValue) },
                { label: 'Clients', value: analytics.kpis.totalCustomers },
                { label: 'Active SKUs', value: analytics.kpis.totalProducts },
              ].map((k) => (
                <div key={k.label} className="p-5 rounded-2xl bg-[#151515] border border-white/10">
                  <p className="text-[11px] uppercase tracking-wider text-[#858585]">{k.label}</p>
                  <p className="font-display text-2xl font-bold mt-2">{k.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 p-6 rounded-2xl bg-[#151515] border border-white/10 space-y-4">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#8a2139]" /> Category Revenue
                </h2>
                {analytics.categoryRevenue.map((item) => (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{item.category}</span>
                      <span className="font-semibold">{formatINR(item.revenue)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#681629] to-[#E8DFD3]"
                        style={{ width: `${Math.round((item.revenue / maxCatRev) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 p-6 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" /> Low Stock Alerts
                </h2>
                {analytics.lowStock.map((p) => (
                  <div key={p.id} className="flex justify-between text-xs p-2.5 rounded-lg bg-[#101010]">
                    <span>{p.name}</span>
                    <span className="text-amber-400 font-semibold">{p.stock} left</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY TAB */}
        {tab === 'inventory' && (
          <div className="rounded-2xl bg-[#151515] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#858585] uppercase">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-4 font-medium">{p.name}</td>
                    <td className="p-4 text-[#858585]">{p.category}</td>
                    <td className="p-4">{formatINR(p.price_inr)}</td>
                    <td className="p-4 font-semibold">{p.stock}</td>
                    <td className="p-4 flex items-center gap-2">
                      {[-5, -1, +1, +10].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/inventory/${p.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ stock: Math.max(0, p.stock + delta) }),
                            });
                            notify(`Stock updated for ${p.name}`);
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded cursor-pointer ${
                            delta > 0 ? 'bg-[#681629] hover:bg-[#8a2139]' : 'bg-white/10 hover:bg-white/20'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {waShipAlert && (
              <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    WhatsApp Customer Shipping Alert Ready
                  </p>
                  <p className="text-xs text-[#E8DFD3]">{waShipAlert.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  {waShipAlert.url && (
                    <a
                      href={waShipAlert.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      Send WhatsApp Update <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setWaShipAlert(null)}
                    className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {orders.map((ord) => {
              const isWaitingVerification = ord.order_status === 'Pending';
              const changeStatus = async (nextStatus) => {
                const res = await apiFetch(`/api/admin/orders/${ord.id}/status`, {
                  method: 'PATCH',
                  body: JSON.stringify({ orderStatus: nextStatus }),
                });
                notify(`${ord.order_number} marked ${nextStatus}`);
                if (res.whatsappNotifyUrl || res.whatsappMessage) {
                  setWaShipAlert({
                    url: res.whatsappNotifyUrl,
                    message: res.whatsappMessage,
                  });
                  triggerTopPhoneAlert(
                    `Order ${ord.order_number} ${nextStatus}`,
                    `WhatsApp alert ready for ${ord.customer_name}.`
                  );
                }
                loadAll();
              };
              return (
                <div
                  key={ord.id}
                  className={`p-5 rounded-2xl border flex flex-wrap items-start justify-between gap-4 ${
                    isWaitingVerification
                      ? 'bg-amber-950/20 border-amber-500/60 shadow-[0_0_24px_rgba(245,158,11,0.12)]'
                      : 'bg-[#151515] border-white/10'
                  }`}
                >
                  <div className="space-y-2 flex-1 min-w-[260px]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-display text-base font-bold">{ord.order_number}</span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-white/10">
                        {ord.payment_method} • {ord.payment_status}
                      </span>
                      {isWaitingVerification && (
                        <span className="text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold animate-pulse">
                          Awaiting Payment Verification
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#858585]">
                      {ord.customer_name} ({ord.customer_phone}) • {ord.shipping_address?.city},{' '}
                      {ord.shipping_address?.state}
                    </p>
                    {(ord.upi_transaction_id || ord.payment_screenshot_url) && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                        {ord.upi_transaction_id && (
                          <span className="px-3 py-1 rounded-lg bg-[#101010] border border-white/10">
                            UTR: <strong className="font-mono text-[#E8DFD3]">{ord.upi_transaction_id}</strong>
                          </span>
                        )}
                        {ord.payment_screenshot_url && (
                          <a
                            href={ord.payment_screenshot_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#101010] border border-[#681629]/50 hover:border-[#681629] text-[#E8DFD3]"
                          >
                            <img src={ord.payment_screenshot_url} alt="UPI Proof" className="w-6 h-6 object-cover rounded" />
                            <span>View Payment Screenshot</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col sm:items-end gap-2">
                    <span className="font-display text-lg font-bold">{formatINR(ord.total_inr)}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {isWaitingVerification && (
                        <>
                          <button
                            type="button"
                            onClick={() => changeStatus('Paid')}
                            className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => changeStatus('Rejected')}
                            className="px-3.5 py-1.5 rounded-full bg-red-900/70 hover:bg-red-700 text-red-100 text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {ord.order_status === 'Paid' && (
                        <button
                          type="button"
                          onClick={() => changeStatus('Shipped')}
                          className="px-3.5 py-1.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                        >
                          Mark Shipped
                        </button>
                      )}
                      <select
                        value={ord.order_status}
                        onChange={(e) => changeStatus(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-[#101010] border border-[#681629]/60 text-xs"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* COUPONS TAB */}
        {tab === 'coupons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/api/admin/coupons', {
                    method: 'POST',
                    body: JSON.stringify(newCoupon),
                  });
                  notify(`Coupon ${newCoupon.code} published to checkout.`);
                  setNewCoupon((c) => ({ ...c, code: '' }));
                  loadAll();
                } catch (err) {
                  notify(err.message);
                }
              }}
              className="lg:col-span-4 p-6 rounded-2xl bg-[#151515] border border-white/10 space-y-4 h-fit"
            >
              <h2 className="font-display text-lg font-bold">Create Discount Coupon</h2>
              <input
                required
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                placeholder="Code (e.g. EXTRA20)"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs uppercase"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newCoupon.discount_type}
                  onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
                <input
                  type="number"
                  required
                  value={newCoupon.discount_value}
                  onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
              </div>
              <input
                type="number"
                value={newCoupon.min_order_inr}
                onChange={(e) => setNewCoupon({ ...newCoupon, min_order_inr: e.target.value })}
                placeholder="Min Order (₹)"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-widest font-semibold cursor-pointer"
              >
                Create Coupon
              </button>
            </form>

            <div className="lg:col-span-8 space-y-3">
              {coupons.map((cp) => (
                <div
                  key={cp.id}
                  className="p-4 rounded-2xl bg-[#151515] border border-white/10 flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="font-display text-base font-bold">{cp.code}</span>
                    <p className="text-xs text-[#858585]">
                      {cp.discount_type === 'percent'
                        ? `${cp.discount_value}% Off`
                        : `${formatINR(cp.discount_value)} Off`}{' '}
                      • Min {formatINR(cp.min_order_inr)} • Used {cp.used_count}/{cp.max_uses}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/coupons/${cp.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ active: !cp.active }),
                        });
                        loadAll();
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] uppercase cursor-pointer ${
                        cp.active ? 'bg-emerald-950/60 text-emerald-300' : 'bg-white/10 text-[#858585]'
                      }`}
                    >
                      {cp.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/coupons/${cp.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="text-[#858585] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAY MODE, COD & BANNERS */}
        {tab === 'settings' && (
          <div className="space-y-8">
            <div className="p-6 rounded-2xl bg-[#151515] border border-white/10 space-y-4">
              <h2 className="font-display text-lg font-bold">Payment Mode, COD &amp; Shipping</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-[10px] uppercase text-[#858585] mb-1">
                    Cash on Delivery (COD)
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextVal = settings.cod_enabled === 'true' ? 'false' : 'true';
                      const res = await apiFetch('/api/admin/settings', {
                        method: 'PATCH',
                        body: JSON.stringify({ cod_enabled: nextVal }),
                      });
                      setSettings(res.settings);
                      notify(`COD ${nextVal === 'true' ? 'Enabled' : 'Disabled'} on checkout.`);
                    }}
                    className={`w-full py-2.5 rounded-xl border text-xs uppercase font-semibold cursor-pointer ${
                      settings.cod_enabled === 'true'
                        ? 'bg-[#681629] border-[#681629]'
                        : 'bg-[#101010] border-white/15 text-[#858585]'
                    }`}
                  >
                    {settings.cod_enabled === 'true' ? 'COD Enabled' : 'COD Disabled'}
                  </button>
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#858585] mb-1">
                    Free Shipping Above (₹)
                  </label>
                  <input
                    type="number"
                    value={settings.free_shipping_threshold_inr || ''}
                    onChange={(e) =>
                      setSettings({ ...settings, free_shipping_threshold_inr: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#858585] mb-1">
                    WhatsApp Concierge
                  </label>
                  <input
                    value={settings.whatsapp_number || ''}
                    onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch('/api/admin/settings', {
                      method: 'PATCH',
                      body: JSON.stringify({
                        free_shipping_threshold_inr: settings.free_shipping_threshold_inr,
                        whatsapp_number: settings.whatsapp_number,
                      }),
                    });
                    setSettings(res.settings);
                    notify('Storefront settings saved.');
                  }}
                  className="py-2.5 px-5 rounded-xl bg-[#E8DFD3] text-[#101010] text-xs uppercase font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </div>

            {/* Admin Login Credentials Card */}
            <form
              id="admin-credentials-card"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await apiFetch('/api/admin/credentials', {
                    method: 'PATCH',
                    body: JSON.stringify(credForm),
                  });
                  if (res.token) localStorage.setItem(TOKEN_KEY, res.token);
                  setUser(res.user);
                  setCredForm({ name: '', email: '', password: '' });
                  notify(`Admin login updated (${res.user.name} • ${res.user.email}).`);
                } catch (err) {
                  notify(err.message);
                }
              }}
              className="p-6 rounded-2xl bg-[#151515] border border-[#681629]/40 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#8a2139]" /> Edit Admin Username, Email &amp; Password
                  </h2>
                  <p className="text-xs text-[#858585] mt-0.5">
                    Current Username: <span className="text-[#E8DFD3]">{user.name}</span> • Current Email: <span className="text-[#E8DFD3]">{user.email}</span>
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-[10px] uppercase text-[#858585] mb-1">
                    Admin Username
                  </label>
                  <input
                    type="text"
                    value={credForm.name}
                    onChange={(e) => setCredForm({ ...credForm, name: e.target.value })}
                    placeholder={user.name || 'New Username'}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#858585] mb-1">
                    Admin Login Email
                  </label>
                  <input
                    type="email"
                    value={credForm.email}
                    onChange={(e) => setCredForm({ ...credForm, email: e.target.value })}
                    placeholder={user.email || 'New Email'}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-[#858585] mb-1">
                    New Password (optional if unchanged)
                  </label>
                  <div className="relative">
                    <input
                      type={showCredPassword ? 'text' : 'password'}
                      minLength={6}
                      value={credForm.password}
                      onChange={(e) => setCredForm({ ...credForm, password: e.target.value })}
                      placeholder="New Password (min 6 chars)"
                      className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCredPassword((s) => !s)}
                      aria-label="Toggle new password visibility"
                      className="absolute right-3 top-2.5 text-[#858585] hover:text-[#E8DFD3] cursor-pointer"
                    >
                      {showCredPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-5 rounded-xl bg-[#681629] hover:bg-[#8a2139] text-xs uppercase font-bold cursor-pointer"
                >
                  Save Credentials
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/banners', {
                    method: 'POST',
                    body: JSON.stringify(newBanner),
                  });
                  notify('Banner published to storefront.');
                  setNewBanner((b) => ({ ...b, title: '', subtitle: '' }));
                  loadAll();
                }}
                className="lg:col-span-5 p-6 rounded-2xl bg-[#151515] border border-white/10 space-y-4 h-fit"
              >
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#8a2139]" /> Add Storefront Banner
                </h2>
                <input
                  required
                  value={newBanner.title}
                  onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                  placeholder="Headline"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <input
                  value={newBanner.subtitle}
                  onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })}
                  placeholder="Subtitle"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <label className="flex items-center justify-between p-3 rounded-xl bg-[#101010] border border-dashed border-white/20 text-xs cursor-pointer">
                  <span className="flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#8a2139]" /> Upload Banner Image
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleFileUpload(e.target.files?.[0], (url) =>
                        setNewBanner((b) => ({ ...b, image_url: url }))
                      )
                    }
                  />
                </label>
                <button
                  type="submit"
                  className="w-full py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase font-semibold cursor-pointer"
                >
                  Publish Banner
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {banners.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-[#151515] border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <img src={b.image_url} alt={b.title} className="w-20 h-14 rounded-lg object-cover" />
                      <div>
                        <span className="text-[10px] uppercase text-[#8a2139]">{b.position}</span>
                        <p className="text-sm font-semibold">{b.title}</p>
                        <p className="text-xs text-[#858585]">{b.subtitle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/banners/${b.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="text-[#858585] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* WHATSAPP & INQUIRY RECORDS TAB */}
        {tab === 'messages' && (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold">WhatsApp &amp; Customer Records</h2>
                <p className="text-xs text-[#858585]">
                  Active WhatsApp Concierge: +{settings.whatsapp_number || '917013928603'} • Hyderabad Flagship Studio
                </p>
              </div>
              <a
                href={`https://wa.me/${settings.whatsapp_number || '917013928603'}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-full bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold flex items-center gap-2"
              >
                Open WhatsApp Business <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            {messages.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#151515] border border-white/10 text-center text-xs text-[#858585]">
                No customer contact form inquiries yet. Messages sent via the Contact page appear here.
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-2">
                  <div className="flex flex-wrap justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#E8DFD3]">{m.subject}</span>
                    <span className="text-[#858585]">{m.created_at}</span>
                  </div>
                  <p className="text-xs text-[#858585]">{m.message}</p>
                  <p className="text-[11px] text-[#E8DFD3]/70">
                    From: {m.name} ({m.email})
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div className="rounded-2xl bg-[#151515] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#858585] uppercase">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Orders</th>
                  <th className="p-4">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="p-4 font-medium">{c.name}</td>
                    <td className="p-4 text-[#858585]">{c.email}</td>
                    <td className="p-4 text-[#858585]">{c.phone || '—'}</td>
                    <td className="p-4 uppercase text-[10px]">{c.role}</td>
                    <td className="p-4">{c.order_count}</td>
                    <td className="p-4 font-semibold">{formatINR(c.total_spend)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      <AIAgentDrawer
        open={aiDrawerOpen}
        onOpenChange={setAiDrawerOpen}
        apiFetch={apiFetch}
        onRefreshStore={loadAll}
        showFloatingTrigger={false}
        autopilotEnabled={settings.ai_autopilot !== 'false'}
        onToggleAutopilot={async () => {
          const next = settings.ai_autopilot === 'false' ? 'true' : 'false';
          const res = await apiFetch('/api/admin/settings', {
            method: 'PATCH',
            body: JSON.stringify({ ai_autopilot: next }),
          });
          setSettings(res.settings);
          notify(`24/7 AI Monitor ${next === 'true' ? 'Enabled' : 'Paused'}`);
        }}
        onLoadDraftInEditor={(draft) => {
          const p = draft.payload || {};
          setProductForm({
            id: draft.productId || null,
            name: p.name || '',
            subtitle: p.subtitle || '',
            description: p.description || '',
            category: p.category || 'Oversized T-shirts',
            gender: p.gender || 'Unisex',
            price_inr: p.price_inr || 3490,
            compare_at_inr: p.compare_at_inr || '',
            stock: p.stock || 25,
            sizesText: (p.sizes || ['XS', 'S', 'M', 'L', 'XL']).join(', '),
            colors: p.colors || [{ name: 'Midnight Black', hex: '#101010' }],
            images: p.images || ['/images/prod-oversized-tee.jpg'],
            fabric_spec: p.fabric_spec || '',
            is_featured: Boolean(p.is_featured),
            is_new_arrival: Boolean(p.is_new_arrival),
            is_best_seller: Boolean(p.is_best_seller),
            is_trending: Boolean(p.is_trending),
            video_url: p.video_url || '',
            model_3d_url: p.model_3d_url || '',
          });
          setTab('products');
        }}
        onNotify={notify}
      />
    </div>
  );
}
