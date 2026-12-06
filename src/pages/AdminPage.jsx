import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Image as ImageIcon,
  Layers,
  Lock,
  Package,
  Plus,
  QrCode,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatINR, setStoredToken } from '../lib/api';
import { downloadBrandedProductQr } from '../lib/productQr';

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

export default function AdminPage() {
  const { user, login } = useAuth();
  const { refreshConfig } = useStore();
  const [tab, setTab] = useState('orders');
  const [waCustomerAlert, setWaCustomerAlert] = useState(null);

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');

  const [analytics, setAnalytics] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [banners, setBanners] = useState([]);
  const [settings, setSettings] = useState({ cod_enabled: 'true', whatsapp_number: '919820011223', free_shipping_threshold_inr: '4999' });
  const [credForm, setCredForm] = useState({ name: '', email: '', password: '' });
  const [toast, setToast] = useState('');

  // Product Form
  const [newProduct, setNewProduct] = useState({
    name: '',
    subtitle: 'Sample Product • FW26 Drop',
    description: '',
    category: 'Oversized T-shirts',
    gender: 'Unisex',
    price_inr: 3990,
    compare_at_inr: '',
    stock: 25,
    fabric_spec: '320 GSM • Supima Cotton',
    images: ['/images/prod-oversized-tee.jpg'],
    is_new_arrival: true,
    is_featured: true,
  });

  // Coupon Form
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: 15,
    min_order_inr: 2999,
    max_uses: 200,
    expires_at: '2027-12-31',
  });

  // Banner Form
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

  const loadAllAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [an, pr, or, cu, cp, bn, st] = await Promise.all([
        apiFetch('/api/admin/analytics'),
        apiFetch('/api/admin/products'),
        apiFetch('/api/admin/orders'),
        apiFetch('/api/admin/customers'),
        apiFetch('/api/admin/coupons'),
        apiFetch('/api/admin/banners'),
        apiFetch('/api/admin/settings'),
      ]);
      setAnalytics(an);
      setProducts(pr.products || []);
      setOrders(or.orders || []);
      setCustomers(cu.customers || []);
      setCoupons(cp.coupons || []);
      setBanners(bn.banners || []);
      setSettings(st.settings || {});
    } catch (err) {
      notify(err.message);
    }
  }, [user]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const loggedIn = await login(loginForm.email, loginForm.password);
      if (loggedIn.role !== 'admin') {
        setLoginError('This account does not have administrator privileges.');
      }
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const handleFileUpload = async (file, onUrl, inputEl) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const data = await apiFetch('/api/admin/upload', { method: 'POST', body: fd });
      onUrl(data.url);
      notify('Image uploaded successfully.');
    } catch (err) {
      notify(err.message);
    } finally {
      if (inputEl) inputEl.value = '';
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    const cleanName = String(newProduct.name || '').trim();
    if (!cleanName || !Number(newProduct.price_inr)) {
      notify('Product name and selling price are required.');
      return;
    }
    const cleanDesc =
      String(newProduct.description || '').trim() ||
      `${cleanName} — engineered for NEXTWEAR in ${newProduct.category}.`;
    const customImgs = (newProduct.images || []).filter(
      (u) => u && u !== '/images/prod-oversized-tee.jpg'
    );
    const payload = {
      ...newProduct,
      name: cleanName,
      description: cleanDesc,
      images: customImgs.length ? customImgs : newProduct.images,
    };
    try {
      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      notify(`Published "${cleanName}" to live customer catalog!`);
      setNewProduct((p) => ({
        ...p,
        name: '',
        description: '',
        images: ['/images/prod-oversized-tee.jpg'],
      }));
      loadAllAdminData();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      notify('Product removed.');
      loadAllAdminData();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleStockUpdate = async (id, stock) => {
    try {
      await apiFetch(`/api/admin/inventory/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stock: Number(stock) }),
      });
      notify('Inventory updated.');
      loadAllAdminData();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleOrderStatus = async (id, orderStatus) => {
    try {
      const res = await apiFetch(`/api/admin/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ orderStatus }),
      });
      notify(`Order marked ${orderStatus}.`);
      if (res.whatsappNotifyUrl || res.whatsappMessage) {
        setWaCustomerAlert({
          url: res.whatsappNotifyUrl,
          message: res.whatsappMessage,
        });
      }
      loadAllAdminData();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify(newCoupon),
      });
      notify('Coupon created.');
      setNewCoupon((c) => ({ ...c, code: '' }));
      loadAllAdminData();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleCreateBanner = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/banners', {
        method: 'POST',
        body: JSON.stringify(newBanner),
      });
      notify('Homepage banner published.');
      setNewBanner((b) => ({ ...b, title: '', subtitle: '' }));
      await loadAllAdminData();
      refreshConfig();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSaveSettings = async (next) => {
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(next),
      });
      setSettings(res.settings);
      refreshConfig();
      notify('Storefront settings saved.');
    } catch (err) {
      notify(err.message);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#101010] pt-32 pb-24 px-4 flex items-center justify-center">
        <form
          onSubmit={handleAdminLogin}
          className="w-full max-w-md p-8 rounded-3xl bg-[#141414] border border-[#681629]/50 space-y-5 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#681629]/25 border border-[#681629] flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#E8DFD3]" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold uppercase tracking-wider">
                NEXTWEAR Admin
              </h1>
              <p className="text-xs text-[#858585]">Secure Operations &amp; Inventory Console</p>
            </div>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200">
              {loginError}
            </div>
          )}

          <input
            type="text"
            required
            value={loginForm.email}
            onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
            placeholder="Admin Username or Email"
            className="w-full px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
          />
          <input
            type="password"
            required
            value={loginForm.password}
            onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
            placeholder="Password"
            className="w-full px-4 py-3 rounded-xl bg-[#101010] border border-white/10 text-sm focus:outline-none focus:border-[#681629]"
          />
          <button
            type="submit"
            className="w-full py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold cursor-pointer"
          >
            Authenticate Console
          </button>

          <p className="text-[11px] text-[#858585] border-t border-white/10 pt-4 text-center">
            Protected by JWT &amp; bcrypt authentication.
          </p>
        </form>
      </div>
    );
  }

  const tabs = [
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'products', label: 'Products & Uploads', icon: ShoppingBag },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'banners', label: 'Banners & Settings', icon: ImageIcon },
  ];

  const maxCatRev = Math.max(
    1,
    ...(analytics?.categoryRevenue || []).map((c) => c.revenue)
  );

  return (
    <div className="min-h-screen bg-[#101010] pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#8a2139] font-semibold">
              Command Center
            </p>
            <h1 className="font-display text-3xl font-bold mt-1">NEXTWEAR Admin Dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            {toast && (
              <div className="px-4 py-2 rounded-full bg-[#681629] text-xs text-[#E8DFD3] shadow-lg">
                {toast}
              </div>
            )}
            <Link
              to="/"
              className="px-4 py-2 rounded-full bg-[#E8DFD3] text-[#101010] hover:bg-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
            >
              Customer Website <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2.5 rounded-full text-xs uppercase tracking-widest flex items-center gap-2 border transition-colors cursor-pointer ${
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

        {/* 1. ANALYTICS */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Gross Revenue', value: formatINR(analytics.kpis.totalRevenue) },
                { label: 'Total Orders', value: analytics.kpis.totalOrders },
                { label: 'Avg Order Value', value: formatINR(analytics.kpis.avgOrderValue) },
                { label: 'Registered Clients', value: analytics.kpis.totalCustomers },
                { label: 'Active SKUs', value: analytics.kpis.totalProducts },
              ].map((kpi) => (
                <div key={kpi.label} className="p-5 rounded-2xl bg-[#141414] border border-white/10">
                  <p className="text-[11px] uppercase tracking-widest text-[#858585]">{kpi.label}</p>
                  <p className="font-display text-2xl font-bold mt-2 text-[#E8DFD3]">{kpi.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Category Revenue Chart */}
              <div className="lg:col-span-7 p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-4">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#8a2139]" /> Revenue by Category
                </h2>
                <div className="space-y-3">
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
              </div>

              {/* Payment Split & Low Stock */}
              <div className="lg:col-span-5 space-y-6">
                <div className="p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-3">
                  <h2 className="font-display text-lg font-bold">Payment Gateway Mix</h2>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    {Object.entries(analytics.paymentBreakdown).map(([method, count]) => (
                      <div key={method} className="p-3 rounded-xl bg-[#101010] border border-white/5">
                        <div className="font-display text-xl font-bold">{count}</div>
                        <div className="text-[10px] uppercase tracking-widest text-[#858585] mt-1">
                          {method}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-3">
                  <h2 className="font-display text-lg font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" /> Low Stock Alerts (&le;15)
                  </h2>
                  {analytics.lowStock.length === 0 ? (
                    <p className="text-xs text-[#858585]">All SKUs are well stocked.</p>
                  ) : (
                    <div className="space-y-2">
                      {analytics.lowStock.map((p) => (
                        <div key={p.id} className="flex justify-between text-xs p-2.5 rounded-lg bg-[#101010]">
                          <span className="truncate">{p.name}</span>
                          <span className="text-amber-400 font-semibold">{p.stock} left</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCTS & UPLOADS */}
        {tab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreateProduct}
              className="lg:col-span-5 p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-4 h-fit"
            >
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#8a2139]" /> Add New Product
              </h2>
              <input
                required
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                placeholder="Product Title (e.g. NW-17 Obsidian Parka)"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newProduct.category}
                  onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={newProduct.gender}
                  onChange={(e) => setNewProduct({ ...newProduct, gender: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                >
                  <option>Unisex</option>
                  <option>Men</option>
                  <option>Women</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  value={newProduct.price_inr}
                  onChange={(e) => setNewProduct({ ...newProduct, price_inr: e.target.value })}
                  placeholder="Price ₹"
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <input
                  type="number"
                  value={newProduct.compare_at_inr}
                  onChange={(e) => setNewProduct({ ...newProduct, compare_at_inr: e.target.value })}
                  placeholder="MRP ₹"
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <input
                  type="number"
                  required
                  value={newProduct.stock}
                  onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
                  placeholder="Stock"
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
              </div>
              <input
                value={newProduct.fabric_spec}
                onChange={(e) => setNewProduct({ ...newProduct, fabric_spec: e.target.value })}
                placeholder="Fabric Spec (e.g. 480 GSM Heavy Fleece)"
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />
              <textarea
                rows={3}
                value={newProduct.description}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                placeholder="Garment description (optional — auto-generated if empty)..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
              />

              {/* Image Upload */}
              <div className="p-3 rounded-xl bg-[#101010] border border-dashed border-white/20 space-y-2">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="flex items-center gap-2 text-[#E8DFD3]">
                    <Upload className="w-4 h-4 text-[#8a2139]" /> Upload Garment Photo
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleFileUpload(
                        e.target.files?.[0],
                        (url) =>
                          setNewProduct((p) => ({
                            ...p,
                            images: [
                              url,
                              ...p.images.filter((u) => u && u !== '/images/prod-oversized-tee.jpg' && u !== url),
                            ],
                          })),
                        e.target
                      )
                    }
                  />
                </label>
                <div className="flex items-center gap-3">
                  <img
                    src={newProduct.images[0]}
                    alt="Preview"
                    onError={(e) => {
                      if (!e.currentTarget.dataset.fb) {
                        e.currentTarget.dataset.fb = '1';
                        e.currentTarget.src = '/images/prod-oversized-tee.jpg';
                      }
                    }}
                    className="w-12 h-14 object-cover rounded-lg border border-white/10"
                  />
                  <p className="text-[10px] text-[#858585] truncate flex-1">
                    Active Cover: {newProduct.images[0]}
                  </p>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.22em] font-semibold cursor-pointer"
              >
                Publish Product
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#141414] border border-white/10"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={p.images?.[0]}
                      alt={p.name}
                      className="w-14 h-16 rounded-xl object-cover bg-[#101010]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-[#858585]">
                        {p.category} • {p.gender} • Stock: {p.stock}
                      </p>
                      <p className="font-display text-sm font-bold mt-0.5">{formatINR(p.price_inr)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/product/${p.slug}`;
                        downloadBrandedProductQr(url, p.slug);
                        notify(`Downloaded QR tag for ${p.name}`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#FAF3E8] text-[#4A2511] hover:bg-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Download QR
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-2 rounded-full hover:bg-red-950/60 text-[#858585] hover:text-red-400 cursor-pointer"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. INVENTORY */}
        {tab === 'inventory' && (
          <div className="rounded-2xl bg-[#141414] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#858585] uppercase tracking-wider">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock Level</th>
                  <th className="p-4">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-4 font-medium text-[#E8DFD3]">{p.name}</td>
                    <td className="p-4 text-[#858585]">{p.category}</td>
                    <td className="p-4">{formatINR(p.price_inr)}</td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] ${
                          p.stock <= 15
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-500/30'
                            : 'bg-emerald-950/50 text-emerald-300'
                        }`}
                      >
                        {p.stock} units
                      </span>
                    </td>
                    <td className="p-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStockUpdate(p.id, Math.max(0, p.stock - 5))}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                      >
                        -5
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStockUpdate(p.id, p.stock + 10)}
                        className="px-2.5 py-1 rounded bg-[#681629] hover:bg-[#8a2139] cursor-pointer"
                      >
                        +10
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. ORDERS & UPI PAYMENT VERIFICATION */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {waCustomerAlert && (
              <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Customer Notification Ready
                  </p>
                  <p className="text-xs text-[#E8DFD3]">{waCustomerAlert.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  {waCustomerAlert.url && (
                    <a
                      href={waCustomerAlert.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                    >
                      Send WhatsApp Message
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setWaCustomerAlert(null)}
                    className="px-3 py-1.5 rounded-full bg-white/10 text-xs cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {orders.map((ord) => {
              const isWaitingVerification = ord.order_status === 'Pending';
              return (
                <div
                  key={ord.id}
                  className={`p-5 rounded-2xl border flex flex-wrap items-start justify-between gap-4 ${
                    isWaitingVerification
                      ? 'bg-amber-950/20 border-amber-500/60 shadow-[0_0_24px_rgba(245,158,11,0.12)]'
                      : 'bg-[#141414] border-white/10'
                  }`}
                >
                  <div className="space-y-2 flex-1 min-w-[260px]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-base font-bold">{ord.order_number}</span>
                      <span className="text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded bg-white/10">
                        {ord.payment_method} • {ord.order_status}
                      </span>
                      {isWaitingVerification && (
                        <span className="text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold animate-pulse">
                          Awaiting Payment Verification
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#858585]">
                      {ord.customer_name} • {ord.customer_phone} • {ord.shipping_address?.line1}, {ord.shipping_address?.city}, {ord.shipping_address?.state}
                    </p>
                    {(ord.upi_transaction_id || ord.payment_screenshot_url) && (
                      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                        {ord.upi_transaction_id && (
                          <span className="px-3 py-1 rounded-lg bg-[#101010] border border-white/10">
                            UTR / Txn ID: <strong className="font-mono text-[#E8DFD3]">{ord.upi_transaction_id}</strong>
                          </span>
                        )}
                        {ord.payment_screenshot_url && (
                          <a
                            href={ord.payment_screenshot_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#101010] border border-[#681629]/50 hover:border-[#681629] text-[#E8DFD3]"
                          >
                            <img src={ord.payment_screenshot_url} alt="Payment proof" className="w-6 h-6 object-cover rounded" />
                            <span>View Screenshot</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end gap-2.5">
                    <span className="font-display text-lg font-bold">{formatINR(ord.total_inr)}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {isWaitingVerification && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(ord.id, 'Paid')}
                            className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(ord.id, 'Rejected')}
                            className="px-3.5 py-1.5 rounded-full bg-red-900/70 hover:bg-red-700 text-red-100 text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {ord.order_status === 'Paid' && (
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(ord.id, 'Shipped')}
                          className="px-3.5 py-1.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[#E8DFD3] text-[11px] font-semibold uppercase tracking-wider cursor-pointer"
                        >
                          Mark Shipped
                        </button>
                      )}
                      <select
                        value={ord.order_status}
                        onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-[#101010] border border-[#681629]/60 text-xs"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 5. CUSTOMERS */}
        {tab === 'customers' && (
          <div className="rounded-2xl bg-[#141414] border border-white/10 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#858585] uppercase tracking-wider">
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
                    <td className="p-4 uppercase text-[10px] tracking-widest">{c.role}</td>
                    <td className="p-4">{c.order_count}</td>
                    <td className="p-4 font-semibold">{formatINR(c.total_spend)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. COUPONS */}
        {tab === 'coupons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreateCoupon}
              className="lg:col-span-4 p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-4 h-fit"
            >
              <h2 className="font-display text-lg font-bold">Create Promo Code</h2>
              <input
                required
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                placeholder="Code (e.g. NEXT20)"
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
                  placeholder="Value"
                  className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
              </div>
              <input
                type="number"
                value={newCoupon.min_order_inr}
                onChange={(e) => setNewCoupon({ ...newCoupon, min_order_inr: e.target.value })}
                placeholder="Min Order ₹"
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
                  className="p-4 rounded-2xl bg-[#141414] border border-white/10 flex items-center justify-between gap-4"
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
                        loadAllAdminData();
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] uppercase tracking-wider cursor-pointer ${
                        cp.active ? 'bg-emerald-950/60 text-emerald-300' : 'bg-white/10 text-[#858585]'
                      }`}
                    >
                      {cp.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/coupons/${cp.id}`, { method: 'DELETE' });
                        loadAllAdminData();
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

        {/* 7. BANNERS & SETTINGS */}
        {tab === 'banners' && (
          <div className="space-y-8">
            <div className="p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-4">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#8a2139]" /> Storefront Checkout &amp; Support Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#858585] mb-1.5">
                    Cash on Delivery (COD)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      handleSaveSettings({
                        cod_enabled: settings.cod_enabled === 'true' ? 'false' : 'true',
                      })
                    }
                    className={`w-full py-2.5 rounded-xl border text-xs uppercase tracking-widest font-semibold cursor-pointer ${
                      settings.cod_enabled === 'true'
                        ? 'bg-[#681629] border-[#681629] text-[#E8DFD3]'
                        : 'bg-[#101010] border-white/15 text-[#858585]'
                    }`}
                  >
                    {settings.cod_enabled === 'true' ? 'COD Enabled' : 'COD Disabled'}
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#858585] mb-1.5">
                    WhatsApp Support Number
                  </label>
                  <input
                    value={settings.whatsapp_number || ''}
                    onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveSettings({ whatsapp_number: settings.whatsapp_number })}
                  className="py-2.5 px-6 rounded-xl bg-[#E8DFD3] text-[#101010] text-xs uppercase tracking-widest font-bold cursor-pointer"
                >
                  Save Support Number
                </button>
              </div>
            </div>

            {/* Admin Login Credentials Editor */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await apiFetch('/api/admin/credentials', {
                    method: 'PATCH',
                    body: JSON.stringify(credForm),
                  });
                  if (res.token) setStoredToken(res.token);
                  setCredForm({ name: '', email: '', password: '' });
                  notify(`Admin login updated (${res.user.name} • ${res.user.email}).`);
                } catch (err) {
                  notify(err.message);
                }
              }}
              className="p-6 rounded-2xl bg-[#141414] border border-[#681629]/40 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#8a2139]" /> Edit Admin Username, Email &amp; Password
                </h2>
                <p className="text-xs text-[#858585] mt-0.5">
                  Current: {user.name} ({user.email})
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <input
                  type="text"
                  value={credForm.name}
                  onChange={(e) => setCredForm({ ...credForm, name: e.target.value })}
                  placeholder={user.name || 'New Username'}
                  className="px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <input
                  type="email"
                  value={credForm.email}
                  onChange={(e) => setCredForm({ ...credForm, email: e.target.value })}
                  placeholder={user.email || 'New Email'}
                  className="px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <input
                  type="password"
                  minLength={6}
                  value={credForm.password}
                  onChange={(e) => setCredForm({ ...credForm, password: e.target.value })}
                  placeholder="New Password (optional)"
                  className="px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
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
                onSubmit={handleCreateBanner}
                className="lg:col-span-5 p-6 rounded-2xl bg-[#141414] border border-white/10 space-y-4 h-fit"
              >
                <h2 className="font-display text-lg font-bold">Add Homepage Banner</h2>
                <input
                  required
                  value={newBanner.title}
                  onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                  placeholder="Headline (e.g. WEAR THE FUTURE.)"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <input
                  value={newBanner.subtitle}
                  onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })}
                  placeholder="Subtitle"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={newBanner.position}
                    onChange={(e) => setNewBanner({ ...newBanner, position: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  >
                    <option value="hero">Hero</option>
                    <option value="editorial">Editorial</option>
                    <option value="promo">Promo</option>
                  </select>
                  <input
                    value={newBanner.cta_link}
                    onChange={(e) => setNewBanner({ ...newBanner, cta_link: e.target.value })}
                    placeholder="/shop"
                    className="px-3 py-2.5 rounded-xl bg-[#101010] border border-white/10 text-xs"
                  />
                </div>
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
                  className="w-full py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-widest font-semibold cursor-pointer"
                >
                  Publish Banner
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {banners.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl bg-[#141414] border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <img
                        src={b.image_url}
                        alt={b.title}
                        className="w-20 h-14 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase tracking-widest text-[#8a2139]">
                          {b.position}
                        </span>
                        <p className="text-sm font-semibold truncate">{b.title}</p>
                        <p className="text-xs text-[#858585] truncate">{b.subtitle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/banners/${b.id}`, { method: 'DELETE' });
                        await loadAllAdminData();
                        refreshConfig();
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
      </div>
    </div>
  );
}
