import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from './ResilientImage';

const AUTO_SLIDE_INTERVAL_MS = 5500;

export const EventBannerSlider: React.FC = () => {
  const { activeBannerSlides, settings } = useStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const resumeTimerRef = useRef<number | null>(null);

  const slideCount = activeBannerSlides.length;
  const safeIndex = slideCount > 0 ? currentIndex % slideCount : 0;

  useEffect(() => {
    if (slideCount === 0) {
      setCurrentIndex(0);
      return;
    }
    if (currentIndex >= slideCount) {
      setCurrentIndex(0);
    }
  }, [slideCount, currentIndex]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  // Auto-slide opsional yang otomatis jeda saat hover, fokus, atau sentuhan
  useEffect(() => {
    if (slideCount <= 1 || isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slideCount);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [slideCount, isPaused]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    setIsPaused(true);
    const touch = e.touches[0];
    if (touch) {
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];

    if (start && touch && slideCount > 1) {
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) {
          setCurrentIndex((prev) => (prev - 1 + slideCount) % slideCount);
        } else {
          setCurrentIndex((prev) => (prev + 1) % slideCount);
        }
      }
    }

    resumeTimerRef.current = window.setTimeout(() => {
      setIsPaused(false);
    }, 2500);
  };

  // Fallback elegan saat daftar slide masih kosong atau seluruh slide dinonaktifkan
  if (slideCount === 0) {
    return (
      <div className="relative h-52 sm:h-72 md:h-80 lg:h-[360px] rounded-xl overflow-hidden bg-[#121722] border border-white/[0.08]">
        <ResilientImage
          src="/src/assets/images/kirana_cirebon_hero_1796747697742.jpg"
          alt="Dokumentasi Workshop Kirana Art Cirebon"
          fallbackLabel="Workshop Kirana Art Cirebon"
          className="w-full h-full object-cover"
        />
        {/* Lapisan gelap menyeluruh + gradasi pekat di bawah agar teks kontras */}
        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080B10]/95 via-[#080B10]/70 to-black/25 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs mb-1">
            <span className="font-semibold text-[#38BDF8]">Dokumentasi Workshop</span>
            <span aria-hidden="true" className="text-slate-400">
              ·
            </span>
            <span className="text-slate-200">Kirana Art Cirebon</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white leading-snug">
            Galeri &amp; Produksi Kriya Mega Mendung
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-200/95 leading-relaxed line-clamp-2 mt-1">
            Karya ready stock, kebutuhan pentas tari Topeng Panca Wanda, dan pesanan custom dari{' '}
            {settings.storeAddress}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Informasi acara, pameran, dan dokumentasi workshop Kirana Art"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative h-52 sm:h-72 md:h-80 lg:h-[360px] rounded-xl overflow-hidden bg-[#121722] border border-white/[0.08] select-none touch-pan-y"
    >
      {/* Slide Track */}
      <div
        className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ transform: `translateX(-${safeIndex * 100}%)` }}
      >
        {activeBannerSlides.map((slide, index) => (
          <article
            key={slide.id}
            aria-hidden={index !== safeIndex}
            className="relative w-full h-full shrink-0"
          >
            <ResilientImage
              src={slide.imageUrl}
              alt={`${slide.category}: ${slide.title}`}
              fallbackLabel={slide.title}
              className="w-full h-full object-cover"
            />

            {/* Lapisan gelap menyeluruh + gradasi pekat di area teks untuk keterbacaan maksimal */}
            <div className="absolute inset-0 bg-black/25 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080B10]/95 via-[#080B10]/70 to-black/25 pointer-events-none" />

            <div
              className={`absolute inset-x-0 bottom-0 p-4 sm:p-5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] ${
                slideCount > 1 ? 'pb-11 sm:pb-12' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs mb-1">
                <span className="font-semibold text-[#38BDF8]">{slide.category}</span>
                {slide.locationOrDate && slide.locationOrDate.trim().length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>
                    <span className="text-slate-200 truncate max-w-[260px] sm:max-w-[360px]">
                      {slide.locationOrDate}
                    </span>
                  </>
                )}
              </div>

              <h2 className="font-display text-base sm:text-xl font-semibold text-white leading-snug line-clamp-1">
                {slide.title}
              </h2>

              <p className="text-xs sm:text-[13px] text-slate-200/95 leading-relaxed line-clamp-2 mt-1 max-w-xl">
                {slide.description}
              </p>
            </div>
          </article>
        ))}
      </div>

      {/* Bottom Dots Indicator & Slide Counter */}
      {slideCount > 1 && (
        <div className="absolute bottom-3.5 left-4 right-4 sm:left-5 sm:right-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih slide banner">
            {activeBannerSlides.map((slide, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Tampilkan slide ${idx + 1}: ${slide.title}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-1.5 rounded-full transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    isSelected
                      ? 'w-6 bg-[#D4AF37]'
                      : 'w-2 bg-white/35 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>

          <span className="text-[11px] font-medium text-slate-300/85 tabular-nums">
            {safeIndex + 1} / {slideCount}
          </span>
        </div>
      )}
    </div>
  );
};
