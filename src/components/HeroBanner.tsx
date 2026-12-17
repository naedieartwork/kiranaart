import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EventBannerSlider } from './EventBannerSlider';
import { MegaMendungPattern } from './MegaMendungPattern';

interface HeroBannerProps {
  onGoCatalog: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onGoCatalog }) => {
  const { siteHeroSettings } = useStore();

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#38BDF8]/15"
    >
      {/* Mega Mendung Cirebon vector cloud silhouette backdrop with cerulean-gold wash */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        <MegaMendungPattern className="w-full h-full opacity-[0.11]" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#38BDF8]/[0.08] via-transparent to-[#D4AF37]/[0.07]" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#070B12]/70" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-9 lg:py-11">
        {/* 1. Kicker & Judul Halaman Utama */}
        <div className="max-w-4xl">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#38BDF8] mb-2">
            {siteHeroSettings.heroLabel}
          </p>

          <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-tight text-slate-50 leading-[1.16] text-balance">
            {siteHeroSettings.heroTitle}
          </h1>
        </div>

        {/* 2. Slide Banner Acara, Pameran & Dokumentasi Workshop (tepat di bawah judul utama) */}
        <div className="mt-4 sm:mt-6">
          <EventBannerSlider />
        </div>

        {/* 3. Paragraf Deskripsi Singkat & Tombol CTA Utama */}
        <div className="mt-4 sm:mt-6 max-w-3xl">
          <p className="text-xs sm:text-sm md:text-base text-slate-300/90 leading-relaxed mb-4 sm:mb-5">
            {siteHeroSettings.heroDescription}
          </p>

          <div>
            <button
              type="button"
              onClick={onGoCatalog}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <span>Jelajahi Katalog</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
