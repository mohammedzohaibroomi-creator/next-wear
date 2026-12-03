import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Sparkles, Shield } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#101010] pt-28 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs uppercase tracking-[0.32em] text-[#8a2139] font-semibold">
              About NEXTWARE
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold leading-tight">
              WEAR THE <br />
              <span className="font-editorial italic font-normal text-[#E8DFD3]/90">FUTURE.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#858585] leading-relaxed">
              Born in Hyderabad’s Borabanda design studio, NEXTWARE was founded to bridge European
              couture restraint, athletic engineering, and bold Indian metropolitan streetwear. Every
              capsule is produced in small numbered batches using bespoke 320–520GSM cotton mills
              and custom anodized hardware.
            </p>
            <Link
              to="/shop"
              className="nw-btn-shimmer inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#681629] hover:bg-[#8a2139] text-xs uppercase tracking-[0.24em] font-semibold"
            >
              Explore Archive <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-6">
            <img
              src="/images/hero-campaign.jpg"
              alt="NEXTWARE Studio Campaign"
              className="rounded-3xl border border-white/10 object-cover aspect-[16/11] w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-7 rounded-3xl bg-[#141414] border border-white/10 space-y-3">
            <Layers className="w-6 h-6 text-[#8a2139]" />
            <h2 className="font-display text-xl font-bold">Architectural Heavyweight</h2>
            <p className="text-xs text-[#858585] leading-relaxed">
              We knit proprietary 320GSM Supima jersey and 520GSM double-loop fleece that sculpt a
              razor-sharp silhouette while staying breathable across Indian climates.
            </p>
          </div>
          <div className="p-7 rounded-3xl bg-[#141414] border border-white/10 space-y-3">
            <Sparkles className="w-6 h-6 text-[#8a2139]" />
            <h2 className="font-display text-xl font-bold">Gender-Fluid Precision</h2>
            <p className="text-xs text-[#858585] leading-relaxed">
              Designed for both men and women, our cuts celebrate confident drape, dropped
              shoulders, pleated tailoring, and signature burgundy-obsidian contrast.
            </p>
          </div>
          <div className="p-7 rounded-3xl bg-[#141414] border border-white/10 space-y-3">
            <Shield className="w-6 h-6 text-[#8a2139]" />
            <h2 className="font-display text-xl font-bold">Direct Atelier Luxury</h2>
            <p className="text-xs text-[#858585] leading-relaxed">
              Zero middlemen or import markups. From our Hyderabad pattern studio straight to your
              doorstep with 38-point quality control.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
