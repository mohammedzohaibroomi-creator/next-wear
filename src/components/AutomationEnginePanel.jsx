import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  ExternalLink,
  MessageCircle,
  Package,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Store,
  Terminal,
  UploadCloud,
  UserCheck,
  XCircle,
} from 'lucide-react';

const QUICK_COMMANDS = [
  "Show all today's orders.",
  'Generate 10 new products.',
  'Show pending orders.',
  'Which products are out of stock?',
  'Show total sales.',
  'Check my WhatsApp integration.',
];

function StatusPill({ ok, labelOk = 'Connected', labelFail = 'Missing Credentials' }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
      <CheckCircle2 className="w-3 h-3" /> {labelOk}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-950/70 border border-amber-500/40 text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
      <AlertTriangle className="w-3 h-3" /> {labelFail}
    </span>
  );
}

export default function AutomationEnginePanel({ mode, apiFetch, notify, formatINR, onStoreChanged }) {
  const [monitor, setMonitor] = useState(null);
  const [healthChecks, setHealthChecks] = useState(null);
  const [loadingMonitor, setLoadingMonitor] = useState(false);

  // Command Center state
  const [messages, setMessages] = useState([]);
  const [commandInput, setCommandInput] = useState('');
  const [sendingCmd, setSendingCmd] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(null);

  // Shopify OAuth & Self-Test state
  const [oauthShop, setOauthShop] = useState('');
  const [selfTestResult, setSelfTestResult] = useState(null);
  const [runningSelfTest, setRunningSelfTest] = useState(false);

  // WhatsApp support reply state
  const [replyTextByPhone, setReplyTextByPhone] = useState({});

  const loadMonitor = useCallback(async () => {
    setLoadingMonitor(true);
    try {
      const [mon, hist] = await Promise.all([
        apiFetch('/api/automation/monitor'),
        apiFetch('/api/automation/command/history?conversationId=default_owner_console'),
      ]);
      setMonitor(mon);
      setMessages(hist.messages || []);
      if (mon?.config?.shopify?.details?.storeDomain && !oauthShop) {
        setOauthShop(mon.config.shopify.details.storeDomain);
      }
    } catch (err) {
      notify(err.message);
    } finally {
      setLoadingMonitor(false);
    }
  }, [apiFetch, notify, oauthShop]);

  useEffect(() => {
    loadMonitor();
  }, [loadMonitor]);

  const runLiveHealthChecks = async () => {
    try {
      const res = await apiFetch('/api/automation/health-checks');
      setHealthChecks(res);
      notify('Live API connectivity checks completed.');
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSendCommand = async (customText) => {
    const text = (customText ?? commandInput).trim();
    if (!text) return;
    setSendingCmd(true);
    if (!customText) setCommandInput('');

    setMessages((prev) => [...prev, { role: 'user', text, at: new Date().toISOString() }]);
    try {
      const res = await apiFetch('/api/automation/command', {
        method: 'POST',
        body: JSON.stringify({ message: text, conversationId: 'default_owner_console' }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          at: new Date().toISOString(),
          toolTrace: res.toolTrace || [],
        },
      ]);

      if (res.requiresConfirmation) {
        setPendingConfirm(res.confirmationPrompt || 'Confirm sensitive operation?');
      } else {
        setPendingConfirm(null);
      }
      await loadMonitor();
      onStoreChanged?.();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message}`, at: new Date().toISOString() },
      ]);
    } finally {
      setSendingCmd(false);
    }
  };

  const handleConfirmPending = async () => {
    setSendingCmd(true);
    try {
      const res = await apiFetch('/api/automation/command', {
        method: 'POST',
        body: JSON.stringify({ confirmPendingAction: true, conversationId: 'default_owner_console' }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          at: new Date().toISOString(),
          toolTrace: res.toolTrace || [],
        },
      ]);
      setPendingConfirm(null);
      await loadMonitor();
      onStoreChanged?.();
    } catch (err) {
      notify(err.message);
    } finally {
      setSendingCmd(false);
    }
  };

  const handleApproveDraft = async (draftUid) => {
    try {
      await apiFetch(`/api/automation/drafts/${draftUid}/approve`, { method: 'POST' });
      notify('Draft approved.');
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleAddDraftToShopify = async (draftUid) => {
    try {
      const res = await apiFetch(`/api/automation/drafts/${draftUid}/add-to-shopify`, { method: 'POST' });
      notify(res.duplicate ? 'Skipped duplicate in Shopify.' : `Added to Shopify (${res.product?.id})`);
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handlePublishDraft = async (draftUid, title) => {
    if (!window.confirm(`Publish "${title}" live to Shopify Online Store sales channel?`)) return;
    try {
      await apiFetch(`/api/automation/drafts/${draftUid}/publish`, {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      });
      notify(`Published ${title} to Shopify sales channel.`);
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleBulkAddApproved = async () => {
    if (!window.confirm('Push all approved product drafts to Shopify with duplicate checks?')) return;
    try {
      const res = await apiFetch('/api/automation/drafts/add-all-approved', {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      });
      notify(`Processed ${res.results?.length || 0} approved drafts.`);
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleStartShopifyOAuth = async () => {
    try {
      const res = await apiFetch(`/api/shopify/oauth/start?shop=${encodeURIComponent(oauthShop)}`);
      if (res.authorizeUrl) {
        window.open(res.authorizeUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      notify(err.message);
    }
  };

  const handleTestOwnerWhatsApp = async (slot) => {
    try {
      const res = await apiFetch('/api/automation/whatsapp/test-owner', {
        method: 'POST',
        body: JSON.stringify({ recipientSlot: slot }),
      });
      notify(`Owner ${slot} WhatsApp test sent (ID: ${res.metaMessageId || 'ok'})`);
      loadMonitor();
    } catch (err) {
      notify(`Owner ${slot} WhatsApp error: ${err.message}`);
      loadMonitor();
    }
  };

  const handleRetryJob = async (jobUid) => {
    try {
      const res = await apiFetch(`/api/automation/jobs/${jobUid}/retry`, { method: 'POST' });
      notify(res.ok ? `Job ${jobUid} succeeded.` : `Retry failed: ${res.error}`);
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleToggleTakeover = async (phone, enabled) => {
    try {
      await apiFetch(`/api/automation/conversations/${encodeURIComponent(phone)}/takeover`, {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      });
      notify(enabled ? 'Human support takeover active.' : 'Released back to AI assistant.');
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleSendCustomerReply = async (phone) => {
    const text = (replyTextByPhone[phone] || '').trim();
    if (!text) return;
    try {
      await apiFetch(`/api/automation/conversations/${encodeURIComponent(phone)}/send`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setReplyTextByPhone((prev) => ({ ...prev, [phone]: '' }));
      notify('Sent WhatsApp reply.');
      loadMonitor();
    } catch (err) {
      notify(err.message);
    }
  };

  const handleRunSelfTest = async () => {
    setRunningSelfTest(true);
    try {
      const res = await apiFetch('/api/automation/self-test', {
        method: 'POST',
        body: JSON.stringify({ scope: 'all' }),
      });
      setSelfTestResult(res);
      notify('Integration self-test finished.');
      loadMonitor();
    } catch (err) {
      notify(err.message);
    } finally {
      setRunningSelfTest(false);
    }
  };

  const cfg = monitor?.config;

  if (mode === 'command') {
    return (
      <div className="space-y-8">
        {/* Missing Gemini Warning */}
        {cfg && !cfg.gemini?.configured && (
          <div className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold uppercase tracking-wider">Gemini API Key Not Connected</p>
              <p className="mt-1 text-amber-200/85">
                Missing server environment variable: <code>{cfg.gemini.missingEnv.join(', ')}</code>. Add it to{' '}
                <code>.env</code> / Render environment settings to enable real Gemini tool-calling &amp; batch product generation. No mock responses will be fabricated.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Gemini Command Center Chat */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-[#151515] border border-[#681629]/50 flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-[#8a2139]" /> Gemini AI Store Command Center
                </h2>
                <p className="text-xs text-[#858585] mt-0.5">
                  Executes real backend tools across Shopify Admin, Postgres/Queue, Inventory &amp; WhatsApp Cloud API.
                </p>
              </div>
              {cfg && <StatusPill ok={cfg.gemini?.configured} labelOk="Gemini Ready" />}
            </div>

            {/* Quick Command Chips */}
            <div className="flex flex-wrap gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={sendingCmd}
                  onClick={() => handleSendCommand(cmd)}
                  className="px-3 py-1.5 rounded-full bg-[#101010] border border-white/10 hover:border-[#681629] text-[11px] text-[#E8DFD3]/85 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Conversation Feed */}
            <div className="flex-1 min-h-[340px] max-h-[460px] overflow-y-auto space-y-3 p-4 rounded-2xl bg-[#101010] border border-white/10">
              {messages.length === 0 ? (
                <div className="text-center py-12 text-xs text-[#858585] space-y-2">
                  <Bot className="w-8 h-8 text-[#8a2139] mx-auto" />
                  <p>Type any operational command above or tap a quick command pill.</p>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-2xl text-xs whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#681629]/30 border border-[#681629]/50 ml-8 text-[#E8DFD3]'
                        : 'bg-[#171717] border border-white/10 mr-8 text-[#E8DFD3]/90'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-widest text-[#858585] mb-1">
                      {m.role === 'user' ? 'Owner Command' : 'Gemini AI Store Manager'}
                    </div>
                    {String(m.text || '').replace(/\*\*(.+?)\*\*/g, '$1')}
                    {m.toolTrace && m.toolTrace.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
                        {m.toolTrace.map((t, ti) => (
                          <div key={ti} className="text-[10px] text-[#858585] flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded uppercase ${
                                t.status === 'success'
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : t.status === 'pending_confirmation'
                                  ? 'bg-amber-950 text-amber-300'
                                  : 'bg-red-950 text-red-300'
                              }`}
                            >
                              {t.tool}: {t.status}
                            </span>
                            <span className="truncate">{t.summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Confirmation Prompt for Destructive / Bulk Publish */}
            {pendingConfirm && (
              <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-500/50 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-amber-200 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{pendingConfirm}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingConfirm(null)}
                    className="px-3 py-1.5 rounded-full border border-white/20 text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={sendingCmd}
                    onClick={handleConfirmPending}
                    className="px-4 py-1.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[11px] font-semibold cursor-pointer"
                  >
                    Confirm &amp; Execute
                  </button>
                </div>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendCommand();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder='e.g. "Generate 20 products" or "Show pending orders"'
                className="flex-1 px-4 py-3 rounded-full bg-[#101010] border border-white/15 text-xs focus:outline-none focus:border-[#681629]"
              />
              <button
                type="submit"
                disabled={sendingCmd}
                className="px-5 py-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {sendingCmd ? 'Running...' : 'Execute'}
              </button>
            </form>
          </div>

          {/* Right: Generated Product Drafts & Shopify Approval Queue */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#8a2139]" /> Shopify Product Drafts ({monitor?.drafts?.length || 0})
                </h2>
                <p className="text-[11px] text-[#858585]">Approve drafts individually or push approved batch with duplicate checks.</p>
              </div>
              <button
                type="button"
                onClick={handleBulkAddApproved}
                className="px-3 py-1.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[10px] uppercase tracking-wider font-semibold cursor-pointer shrink-0"
              >
                Add All Approved
              </button>
            </div>

            <div className="max-h-[480px] overflow-y-auto space-y-3 pr-1">
              {(monitor?.drafts || []).length === 0 ? (
                <p className="text-xs text-[#858585] py-8 text-center">
                  No drafts yet. Ask Gemini: &ldquo;Generate 10 new products.&rdquo;
                </p>
              ) : (
                monitor.drafts.map((d) => (
                  <div key={d.draft_uid} className="p-3.5 rounded-2xl bg-[#101010] border border-white/10 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#E8DFD3]">{d.title}</p>
                        <p className="text-[11px] text-[#858585]">
                          {d.category} • {formatINR(d.price_inr)} •{' '}
                          <span className="uppercase">{d.approval_status}</span>
                        </p>
                      </div>
                    </div>
                    {d.image_prompt && (
                      <p className="text-[10px] text-[#858585] line-clamp-2">Image Prompt: {d.image_prompt}</p>
                    )}
                    {d.last_error && (
                      <p className="text-[10px] text-red-400">Shopify Error: {d.last_error}</p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {d.approval_status === 'pending_approval' && (
                        <button
                          type="button"
                          onClick={() => handleApproveDraft(d.draft_uid)}
                          className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[10px] uppercase tracking-wider cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {d.approval_status !== 'synced_shopify' && (
                        <button
                          type="button"
                          onClick={() => handleAddDraftToShopify(d.draft_uid)}
                          className="px-2.5 py-1 rounded-full bg-[#681629]/60 hover:bg-[#681629] text-[10px] uppercase tracking-wider cursor-pointer"
                        >
                          Add to Shopify
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePublishDraft(d.draft_uid, d.title)}
                        className="px-2.5 py-1 rounded-full border border-[#681629] hover:bg-[#681629] text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        Publish Live
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MONITOR TAB
  return (
    <div className="space-y-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#8a2139]" /> Automation Monitor &amp; Integrations
          </h2>
          <p className="text-xs text-[#858585]">
            Live connection status, missing credential alerts, persistent worker queue, owner WhatsApp delivery logs, and customer support threads.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadMonitor}
            disabled={loadingMonitor}
            className="px-4 py-2 rounded-full bg-[#151515] border border-white/15 hover:border-white/35 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMonitor ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={runLiveHealthChecks}
            className="px-4 py-2 rounded-full bg-[#151515] border border-[#681629]/60 hover:bg-[#681629]/25 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#8a2139]" /> Live API Ping
          </button>
          <button
            type="button"
            disabled={runningSelfTest}
            onClick={handleRunSelfTest}
            className="px-4 py-2 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {runningSelfTest ? 'Testing...' : 'Run Full Self-Test'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Products', value: monitor?.kpis?.totalProducts ?? 0 },
          { label: 'Total Orders', value: monitor?.kpis?.totalOrders ?? 0 },
          { label: "Today's Sales", value: formatINR(monitor?.kpis?.todaySalesInr ?? 0) },
          { label: 'Pending Fulfillment', value: monitor?.kpis?.pendingFulfillment ?? 0 },
          { label: 'Failed Notifications', value: monitor?.kpis?.failedNotifications ?? 0 },
          { label: 'Queued / Failed Jobs', value: `${monitor?.kpis?.queuedJobs ?? 0} / ${monitor?.kpis?.failedJobs ?? 0}` },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl bg-[#151515] border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-[#858585] block">{k.label}</span>
            <span className="font-display text-xl font-bold mt-1 block">{k.value}</span>
          </div>
        ))}
      </div>

      {/* Integration Connection Cards */}
      {cfg && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Gemini */}
          <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#8a2139]" /> Google Gemini API
              </span>
              <StatusPill ok={cfg.gemini.configured} />
            </div>
            <p className="text-[11px] text-[#858585]">SDK: @google/genai • Model: {cfg.gemini.details.model}</p>
            {cfg.gemini.missingEnv.length > 0 && (
              <p className="text-[11px] text-amber-300">Missing: {cfg.gemini.missingEnv.join(', ')}</p>
            )}
          </div>

          {/* Shopify + OAuth */}
          <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <Store className="w-4 h-4 text-[#8a2139]" /> Shopify Admin GraphQL
              </span>
              <StatusPill ok={cfg.shopify.configured} />
            </div>
            <p className="text-[11px] text-[#858585]">
              Domain: {cfg.shopify.details.storeDomain || 'Not set'} • API {cfg.shopify.details.apiVersion}
            </p>
            {cfg.shopify.missingEnv.length > 0 && (
              <p className="text-[11px] text-amber-300">Missing: {cfg.shopify.missingEnv.join(', ')}</p>
            )}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={oauthShop}
                onChange={(e) => setOauthShop(e.target.value)}
                placeholder="store.myshopify.com"
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#101010] border border-white/15 text-[11px]"
              />
              <button
                type="button"
                onClick={handleStartShopifyOAuth}
                className="px-3 py-1.5 rounded-lg bg-[#681629] hover:bg-[#8a2139] text-[10px] font-semibold uppercase flex items-center gap-1 cursor-pointer"
              >
                OAuth <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* WhatsApp Cloud */}
          <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[#8a2139]" /> Meta WhatsApp Cloud
              </span>
              <StatusPill ok={cfg.whatsapp.configured} />
            </div>
            <p className="text-[11px] text-[#858585]">Graph Version: {cfg.whatsapp.details.graphVersion}</p>
            {cfg.whatsapp.missingEnv.length > 0 && (
              <p className="text-[11px] text-amber-300">Missing: {cfg.whatsapp.missingEnv.join(', ')}</p>
            )}
          </div>

          {/* Owner 1 */}
          <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider">Owner Recipient 1</span>
              <StatusPill ok={cfg.ownerRecipients.recipient1.configured} labelFail="Unset" />
            </div>
            <p className="text-[11px] text-[#858585]">
              Number: {cfg.ownerRecipients.recipient1.maskedPhone || 'Set OWNER_WHATSAPP_NUMBER_1'}
            </p>
            <button
              type="button"
              onClick={() => handleTestOwnerWhatsApp(1)}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Test Owner 1 Alert
            </button>
          </div>

          {/* Owner 2 */}
          <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider">Owner Recipient 2</span>
              <StatusPill ok={cfg.ownerRecipients.recipient2.configured} labelFail="Unset" />
            </div>
            <p className="text-[11px] text-[#858585]">
              Number: {cfg.ownerRecipients.recipient2.maskedPhone || 'Set OWNER_WHATSAPP_NUMBER_2'}
            </p>
            <button
              type="button"
              onClick={() => handleTestOwnerWhatsApp(2)}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Test Owner 2 Alert
            </button>
          </div>

          {/* Database & Worker */}
          <div className="p-5 rounded-2xl bg-[#151515] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-[#8a2139]" /> PostgreSQL &amp; Worker
              </span>
              <StatusPill ok={cfg.database.configured} labelOk="PostgreSQL" labelFail="SQLite Fallback" />
            </div>
            <p className="text-[11px] text-[#858585]">
              Worker: {monitor?.worker?.running ? 'Running (5s poll)' : 'On-demand'} • Tick:{' '}
              {monitor?.worker?.lastTickAt ? new Date(monitor.worker.lastTickAt).toLocaleTimeString() : '—'}
            </p>
            {cfg.database.missingEnv.length > 0 && (
              <p className="text-[11px] text-amber-300">Set DATABASE_URL for production PostgreSQL.</p>
            )}
          </div>
        </div>
      )}

      {/* Live API Ping / Self-Test Output */}
      {(healthChecks || selfTestResult) && (
        <div className="p-5 rounded-3xl bg-[#151515] border border-[#681629]/50 space-y-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider">
            Genuine API Diagnostic Results
          </h3>
          <pre className="p-4 rounded-2xl bg-[#101010] border border-white/10 text-[11px] text-[#E8DFD3]/90 overflow-x-auto">
            {JSON.stringify(selfTestResult || healthChecks, null, 2)}
          </pre>
        </div>
      )}

      {/* Customer WhatsApp Support Threads */}
      <div className="p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-4">
        <h3 className="font-display text-lg font-bold flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#8a2139]" /> Customer WhatsApp Assistant &amp; Human Takeover ({monitor?.conversations?.length || 0})
        </h3>
        {(monitor?.conversations || []).length === 0 ? (
          <p className="text-xs text-[#858585]">No incoming WhatsApp customer support conversations recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {monitor.conversations.map((c) => {
              const msgs = JSON.parse(c.transcript_json || '[]');
              return (
                <div key={c.customer_phone} className="p-4 rounded-2xl bg-[#101010] border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold">{c.customer_name || c.customer_phone}</span>
                      <span className="text-[#858585]">{c.customer_phone}</span>
                      {c.escalated === 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-950 text-red-300 text-[10px] uppercase">Escalated</span>
                      )}
                      {c.human_takeover === 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 text-[10px] uppercase">Human Takeover</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleTakeover(c.customer_phone, c.human_takeover !== 1)}
                      className="px-3 py-1 rounded-full bg-white/10 hover:bg-[#681629] text-[10px] uppercase cursor-pointer"
                    >
                      {c.human_takeover === 1 ? 'Resume AI Auto-Reply' : 'Take Over Conversation'}
                    </button>
                  </div>
                  <div className="text-[11px] text-[#858585] max-h-24 overflow-y-auto space-y-1">
                    {msgs.slice(-4).map((m, i) => (
                      <div key={i}>
                        <strong className="uppercase">{m.role}:</strong> {m.text}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyTextByPhone[c.customer_phone] || ''}
                      onChange={(e) => setReplyTextByPhone((p) => ({ ...p, [c.customer_phone]: e.target.value }))}
                      placeholder="Reply directly via Meta WhatsApp Cloud..."
                      className="flex-1 px-3 py-1.5 rounded-full bg-[#151515] border border-white/15 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendCustomerReply(c.customer_phone)}
                      className="px-4 py-1.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs font-semibold cursor-pointer"
                    >
                      Send
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Jobs, WhatsApp Deliveries & Activity History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-4">
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-[#8a2139]" /> Persistent Job Queue &amp; WhatsApp Deliveries
          </h3>
          <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
            {(monitor?.jobs || []).map((j) => (
              <div key={j.job_uid} className="p-3 rounded-xl bg-[#101010] border border-white/10 text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{j.job_type} • {j.job_uid}</p>
                  <p className="text-[10px] text-[#858585]">
                    Status: {j.status} • Attempts: {j.attempts}/{j.max_attempts}
                  </p>
                  {j.last_error && <p className="text-[10px] text-red-400 truncate">{j.last_error}</p>}
                </div>
                {j.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleRetryJob(j.job_uid)}
                    className="px-3 py-1 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[10px] uppercase shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            ))}
            {(monitor?.deliveries || []).map((d) => (
              <div key={d.delivery_uid} className="p-3 rounded-xl bg-[#101010] border border-white/10 text-xs">
                <div className="flex justify-between">
                  <span className="font-semibold">
                    Owner {d.recipient_slot} ({d.recipient_phone_masked}) — {d.order_number}
                  </span>
                  <span className={d.status === 'sent' ? 'text-emerald-400' : 'text-red-400'}>
                    {d.status.toUpperCase()} (HTTP {d.http_status})
                  </span>
                </div>
                {d.error_message && <p className="text-[10px] text-red-400 mt-1">{d.error_message}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-[#151515] border border-white/10 space-y-4">
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <XCircle className="w-4 h-4 text-[#8a2139]" /> Recent AI &amp; Webhook Activity History
          </h3>
          <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
            {(monitor?.activities || []).map((a) => (
              <div key={a.operation_id} className="p-3 rounded-xl bg-[#101010] border border-white/10 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#E8DFD3]">{a.action}</span>
                  <span className="text-[10px] text-[#858585]">{a.operation_id}</span>
                </div>
                <p className="text-[11px] text-[#E8DFD3]/80">{a.summary}</p>
                {a.error_message && <p className="text-[10px] text-red-400">{a.error_message}</p>}
                <p className="text-[10px] text-[#858585]">{a.created_at} • {a.actor} • {a.status}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
