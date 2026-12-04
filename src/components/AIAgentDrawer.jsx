import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  Check,
  ExternalLink,
  ImagePlus,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { getStorefrontBaseUrl, SafeImg } from '../lib/media';

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Enhances a raw camera/uploaded photo into a dark obsidian NEXTWEAR studio plate
 * on an HTML5 canvas, then returns a Blob ready for /api/admin/upload.
 */
async function renderStudioProductImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d');

      // Dark obsidian + burgundy studio gradient backdrop
      const grad = ctx.createRadialGradient(400, 420, 60, 400, 500, 560);
      grad.addColorStop(0, '#2a1118');
      grad.addColorStop(0.55, '#141414');
      grad.addColorStop(1, '#0c0c0c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 1000);

      // Fit uploaded garment photo cleanly inside studio frame
      const pad = 64;
      const maxW = 800 - pad * 2;
      const maxH = 1000 - pad * 2;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = (800 - drawW) / 2;
      const dy = (1000 - drawH) / 2;

      ctx.save();
      ctx.shadowColor = 'rgba(104, 22, 41, 0.55)';
      ctx.shadowBlur = 36;
      drawRoundedRectPath(ctx, dx, dy, drawW, drawH, 24);
      ctx.clip();
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();

      // Subtle architectural frame border
      ctx.strokeStyle = 'rgba(232, 223, 211, 0.18)';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, dx, dy, drawW, drawH, 24);
      ctx.stroke();

      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(new File([blob], `ai-studio-${Date.now()}.jpg`, { type: 'image/jpeg' }));
          else reject(new Error('Could not generate studio image.'));
        },
        'image/jpeg',
        0.92
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Invalid image file.'));
    };
    img.src = url;
  });
}

export default function AIAgentDrawer({
  open,
  onOpenChange,
  apiFetch,
  onRefreshStore,
  onLoadDraftInEditor,
  autopilotEnabled,
  onToggleAutopilot,
  onNotify,
  showFloatingTrigger = true,
}) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am your 24/7 NEXTWEAR AI Agent. Speak into the mic or type a product name & price, upload or snap a photo, and I will stage the product for your final approval.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [requireApproval, setRequireApproval] = useState(true);
  const [stagedImage, setStagedImage] = useState(null);
  const [studioMode, setStudioMode] = useState(true);
  const [pendingApproval, setPendingApproval] = useState(null);
  const [lastPublishedProduct, setLastPublishedProduct] = useState(null);

  const recognitionRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pendingApproval]);

  const speakText = (text) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis restrictions
    }
  };

  const handlePhotoSelect = async (file, inputEl) => {
    if (!file) return;
    setBusy(true);
    try {
      let fileToUpload = file;
      if (studioMode) {
        try {
          fileToUpload = await renderStudioProductImage(file);
        } catch {
          // Gracefully fall back to original photo if browser canvas cannot decode format
          fileToUpload = file;
        }
      }
      const fd = new FormData();
      fd.append('image', fileToUpload);
      const res = await apiFetch('/api/admin/upload', { method: 'POST', body: fd });
      setStagedImage(res.url);
      const note =
        fileToUpload !== file
          ? 'AI Studio Image generated & staged! Now type or speak the product name and price (e.g. "List obsidian tee price 3490").'
          : 'Photo uploaded & staged! Now tell me the product name and price.';
      setMessages((m) => [...m, { role: 'assistant', text: note }]);
      speakText(note);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `Photo upload error: ${err.message}` }]);
      onNotify(err.message);
    } finally {
      if (inputEl) inputEl.value = '';
      setBusy(false);
    }
  };

  const sendPrompt = async (promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean) return;
    setMessages((m) => [...m, { role: 'user', text: clean }]);
    setInput('');
    setBusy(true);

    try {
      const res = await apiFetch('/api/admin/ai-agent', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          uploadedImage: stagedImage,
          requireApproval,
        }),
      });
      setMessages((m) => [...m, { role: 'assistant', text: res.reply }]);
      speakText(res.reply);

      if (res.pendingApproval) {
        setPendingApproval(res.pendingApproval);
      } else if (
        ['product_created', 'product_updated', 'product_deleted', 'coupon_created', 'settings_updated'].includes(
          res.executedAction
        )
      ) {
        if (res.product) setLastPublishedProduct(res.product);
        setStagedImage(null);
        onRefreshStore();
      }
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      onNotify('Voice microphone requires Chrome/Edge SpeechRecognition support; type your command below.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      onNotify('Could not capture voice audio. Check mic permissions.');
    };
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        sendPrompt(transcript);
      }
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const handleApproveDraft = async () => {
    if (!pendingApproval) return;
    setBusy(true);
    try {
      if (pendingApproval.type === 'create_product') {
        const createdRes = await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(pendingApproval.payload),
        });
        if (createdRes.product) setLastPublishedProduct(createdRes.product);
        onNotify(`Approved & published "${pendingApproval.payload.name}"!`);
        speakText(`Approved and published ${pendingApproval.payload.name} to your live storefront.`);
      } else if (pendingApproval.type === 'update_product') {
        const updatedRes = await apiFetch(`/api/admin/products/${pendingApproval.productId}`, {
          method: 'PUT',
          body: JSON.stringify(pendingApproval.payload),
        });
        if (updatedRes.product) setLastPublishedProduct(updatedRes.product);
        onNotify(`Approved update for "${pendingApproval.payload.name}"!`);
        speakText(`Updated ${pendingApproval.payload.name} on your live storefront.`);
      }
      setPendingApproval(null);
      setStagedImage(null);
      onRefreshStore();
    } catch (err) {
      onNotify(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* FLOATING POP SIDE BUTTON */}
      {showFloatingTrigger && !open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-[#681629] to-[#8a2139] text-[#E8DFD3] shadow-[0_12px_32px_rgba(104,22,41,0.55)] hover:scale-105 transition-transform cursor-pointer border border-[#E8DFD3]/20"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <Bot className="w-4 h-4" />
          <span className="text-[11px] font-bold uppercase tracking-[0.16em]">AI Agent 24/7</span>
        </button>
      )}

      {/* SIDE DRAWER */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={() => onOpenChange(false)} />
          <aside className="relative z-10 w-full max-w-md bg-[#121216] border-l border-[#681629]/50 flex flex-col h-full shadow-2xl">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#15151a]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#681629] flex items-center justify-center">
                  <Bot className="w-4 h-4 text-[#E8DFD3]" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider">
                    NEXTWEAR AI Agent
                  </h2>
                  <p className="text-[10px] text-emerald-400 flex items-center gap-1">
                    ● {autopilotEnabled ? '24/7 Autopilot Monitoring On' : 'On-Demand Mode'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setVoiceEnabled((v) => !v)}
                  title={voiceEnabled ? 'Mute AI voice' : 'Enable AI voice'}
                  className="p-2 rounded-full hover:bg-white/10 text-[#E8DFD3]/80 cursor-pointer"
                >
                  {voiceEnabled ? <Volume2 className="w-4 h-4 text-[#8a2139]" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
                  aria-label="Close AI Agent"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Controls Bar */}
            <div className="px-5 py-2.5 bg-[#101013] border-b border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="accent-[#681629]"
                />
                <span>Owner Approval Required</span>
              </label>
              <button
                type="button"
                onClick={onToggleAutopilot}
                className={`px-2.5 py-1 rounded-full text-[10px] uppercase font-semibold cursor-pointer ${
                  autopilotEnabled
                    ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40'
                    : 'bg-white/10 text-[#858585]'
                }`}
              >
                {autopilotEnabled ? '24/7 Monitor: ON' : '24/7 Monitor: OFF'}
              </button>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#681629]/45 ml-8 text-[#E8DFD3]'
                      : 'bg-[#18181d] mr-4 text-[#E8DFD3]/90 border border-white/10'
                  }`}
                >
                  {m.text}
                </div>
              ))}

              {/* Staged AI Studio Photo Preview */}
              {stagedImage && (
                <div className="p-3 rounded-2xl bg-[#18181d] border border-[#681629]/60 flex items-center gap-3">
                  <SafeImg src={stagedImage} alt="Staged product" className="w-14 h-16 rounded-lg object-cover shrink-0 bg-[#101010]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#8a2139]" /> Photo Staged Ready ✓
                    </p>
                    <p className="text-[11px] text-[#858585] truncate">{stagedImage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStagedImage(null)}
                    className="text-xs text-[#858585] hover:text-white cursor-pointer"
                    aria-label="Clear staged photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Live Storefront Publish Banner */}
              {lastPublishedProduct && (
                <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-emerald-300 truncate">
                      Live on Website: {lastPublishedProduct.name}
                    </p>
                    <p className="text-[11px] text-emerald-200/75">
                      {lastPublishedProduct.category} • ₹{Number(lastPublishedProduct.price_inr || 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <a
                    href={`${getStorefrontBaseUrl()}/product/${lastPublishedProduct.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 shrink-0"
                  >
                    View <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {/* Owner Approval Card */}
              {pendingApproval && (
                <div className="p-4 rounded-2xl bg-[#1c1316] border border-[#681629] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">
                      Awaiting Owner Approval
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#E8DFD3]">{pendingApproval.summary}</p>
                  {pendingApproval.payload?.images?.[0] && (
                    <SafeImg
                      src={pendingApproval.payload.images[0]}
                      alt="Draft preview"
                      className="w-20 h-24 rounded-xl object-cover border border-white/10"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleApproveDraft}
                      className="flex-1 py-2 px-3 rounded-full bg-[#681629] hover:bg-[#8a2139] text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve &amp; Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadDraftInEditor(pendingApproval);
                        setPendingApproval(null);
                        onOpenChange(false);
                      }}
                      className="py-2 px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] uppercase cursor-pointer"
                    >
                      Edit First
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingApproval(null)}
                      className="py-2 px-3 rounded-full border border-white/15 text-[11px] text-[#858585] hover:text-white cursor-pointer"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Photo Upload / Camera Capture + Quick Commands */}
            <div className="p-4 pb-16 border-t border-white/10 bg-[#141418] space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <label className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] flex items-center gap-1.5 cursor-pointer transition-colors">
                  <ImagePlus className="w-3.5 h-3.5" /> {busy ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoSelect(e.target.files?.[0], e.target)}
                  />
                </label>

                <label className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#681629] flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Camera className="w-3.5 h-3.5" /> Camera Snap
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handlePhotoSelect(e.target.files?.[0], e.target)}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setStudioMode((s) => !s)}
                  className={`px-2.5 py-1.5 rounded-full flex items-center gap-1 cursor-pointer ${
                    studioMode ? 'bg-[#681629]/40 text-[#E8DFD3] border border-[#681629]' : 'bg-white/5 text-[#858585]'
                  }`}
                  title="Frame uploaded photo in dark NEXTWEAR AI studio lighting"
                >
                  <Wand2 className="w-3 h-3" /> AI Studio Frame
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Add oversized tee Shadow Drop price 3490',
                  'Change price of NW-01 to 3290',
                ].map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setInput(ex)}
                    className="text-[10px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-[#858585] hover:text-[#E8DFD3] cursor-pointer truncate max-w-full"
                  >
                    {ex}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendPrompt(input);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label="Voice Microphone"
                  className={`p-3 rounded-full border transition-all cursor-pointer shrink-0 ${
                    listening
                      ? 'bg-red-600 border-red-400 text-white animate-pulse'
                      : 'bg-[#101010] border-white/15 text-[#E8DFD3] hover:border-[#681629]'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? 'Listening...' : 'Speak or type product & price...'}
                  className="flex-1 px-4 py-2.5 rounded-full bg-[#101010] border border-white/15 text-xs focus:outline-none focus:border-[#681629]"
                />

                <button
                  type="submit"
                  disabled={busy}
                  className="p-3 rounded-full bg-[#681629] hover:bg-[#8a2139] disabled:opacity-50 cursor-pointer shrink-0"
                  aria-label="Send command"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
