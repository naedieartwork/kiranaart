import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { LayoutGrid, MoreHorizontal, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AvailabilityFilter, ProductCategory } from '../types/catalog';
import { getCategoryIconComponent } from '../utils/categoryHelpers';

export type CategoryFilter = 'Semua' | ProductCategory;

interface FilterBarProps {
  selectedCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
  availabilityFilter: AvailabilityFilter;
  onSelectAvailability: (filter: AvailabilityFilter) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  totalMatching: number;
}

interface FilterCategorySlot {
  id: string;
  label: string;
  sortOrder: number;
  icon: React.ComponentType<{ className?: string }>;
}

const MAX_DIRECT_DYNAMIC_CATEGORIES = 6;

const AVAILABILITY_OPTIONS: Array<{ id: AvailabilityFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'ready_stock', label: 'Ready Stock' },
  { id: 'pre_order', label: 'Pre-Order' },
];

export const FilterBar: React.FC<FilterBarProps> = ({
  selectedCategory,
  onSelectCategory,
  availabilityFilter,
  onSelectAvailability,
  searchQuery,
  onSearchChange,
  totalMatching,
}) => {
  const { activeCategories } = useStore();

  // State dialog pop-up terpusat "Semua Kategori"
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Semua kategori aktif (Slot 1 = "Semua" + seluruh kategori aktif terurut sort_order ascending)
  const allActiveCategorySlots = useMemo<FilterCategorySlot[]>(() => {
    const items: FilterCategorySlot[] = [
      {
        id: 'Semua',
        label: 'Semua',
        sortOrder: 0,
        icon: LayoutGrid,
      },
    ];

    activeCategories.forEach((cat) => {
      items.push({
        id: cat.name,
        label: cat.name,
        sortOrder: cat.sort_order,
        icon: getCategoryIconComponent(cat.icon_name),
      });
    });

    return items;
  }, [activeCategories]);

  // Urutan 1-6 tampil di grid utama (bersama "Semua"), urutan 7 ke atas otomatis masuk pop-up "Lainnya"
  const { visibleGridCategories, hasOverflowCategories } = useMemo(() => {
    const dynamicItems = allActiveCategorySlots.slice(1);
    const primaryDynamic = dynamicItems
      .filter((item) => item.sortOrder <= 6)
      .slice(0, MAX_DIRECT_DYNAMIC_CATEGORIES);
    const overflowItems = dynamicItems.filter(
      (item) => !primaryDynamic.some((primary) => primary.id === item.id)
    );

    return {
      visibleGridCategories: [allActiveCategorySlots[0], ...primaryDynamic],
      hasOverflowCategories: overflowItems.length > 0,
    };
  }, [allActiveCategorySlots]);

  const isOverflowCategoryActive =
    hasOverflowCategories &&
    !visibleGridCategories.some(
      (item) => item.id.toLowerCase() === selectedCategory.toLowerCase()
    );

  const openCategoryModal = useCallback(() => {
    setIsCategoryModalOpen(true);
  }, []);

  const closeCategoryModal = useCallback(() => {
    setIsCategoryModalOpen(false);
  }, []);

  useEffect(() => {
    if (!isCategoryModalOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCategoryModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCategoryModalOpen, closeCategoryModal]);

  const handlePickFromModal = (category: CategoryFilter) => {
    onSelectCategory(category);
    closeCategoryModal();
  };

  const categoryModalContent = isCategoryModalOpen ? (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={closeCategoryModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="all-categories-popup-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="catalog-grid-enter w-full max-w-md max-h-[85dvh] flex flex-col rounded-2xl border border-white/10 bg-[#0D131F] p-4 shadow-2xl overflow-hidden"
      >
        {/* Pop-Up Header */}
        <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-white/[0.08] shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#EAB308]">
              Eksplorasi Katalog Kirana Art
            </p>
            <h2
              id="all-categories-popup-title"
              className="font-display text-base sm:text-lg font-semibold text-slate-100 truncate"
            >
              Semua Kategori ({allActiveCategorySlots.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={closeCategoryModal}
            aria-label="Tutup daftar kategori"
            className="w-9 h-9 rounded-full bg-[#161E2E] hover:bg-[#1F2A40] active:scale-95 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-all shrink-0 touch-manipulation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Grid (4 columns) */}
        <div className="flex-1 overflow-y-auto overscroll-contain pr-0.5">
          <div className="grid grid-cols-4 gap-2.5">
            {allActiveCategorySlots.map((slot) => {
              const isSelected = selectedCategory.toLowerCase() === slot.id.toLowerCase();
              const IconComponent = slot.icon || LayoutGrid;

              return (
                <button
                  key={slot.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Kategori ${slot.label}`}
                  onClick={() => handlePickFromModal(slot.id)}
                  className="group flex flex-col items-center gap-1.5 py-1 px-0.5 rounded-2xl text-center transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] touch-manipulation"
                >
                  <span
                    className={`relative w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border transition-all duration-200 group-active:scale-95 ${
                      isSelected
                        ? 'bg-gradient-to-br from-[#38BDF8]/25 via-[#142336] to-[#D4AF37]/15 border-[#38BDF8]/70 text-[#38BDF8] shadow-[0_8px_20px_-6px_rgba(56,189,248,0.45)] ring-1 ring-[#38BDF8]/25'
                        : 'bg-[#121722] border-white/[0.08] text-slate-300 group-hover:border-[#EAB308]/45 group-hover:text-[#EAB308] group-hover:bg-[#171F2E]'
                    }`}
                  >
                    <IconComponent className="w-5 h-5 sm:w-6 sm:h-6" />
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#38BDF8] ring-2 ring-[#121722]"
                      />
                    )}
                  </span>

                  <span
                    className={`text-[11px] sm:text-xs leading-tight line-clamp-2 transition-colors ${
                      isSelected
                        ? 'font-semibold text-[#38BDF8]'
                        : 'font-medium text-slate-300 group-hover:text-slate-100'
                    }`}
                  >
                    {slot.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="space-y-4 mb-6 sm:mb-8">
      {/* Mobile-only Search Bar (keeps mobile sticky header slim) */}
      <div className="md:hidden relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari souvenir, topeng, blankon, plakat..."
          aria-label="Cari produk"
          className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#121722] border border-white/[0.08] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Icon Grid (4 columns x max 2 rows = up to 8 icon slots) */}
      <div
        role="tablist"
        aria-label="Filter kategori produk"
        className="grid grid-cols-4 gap-2.5 sm:gap-3"
      >
        {visibleGridCategories.map((slot) => {
          const isActive = selectedCategory.toLowerCase() === slot.id.toLowerCase();
          const IconComponent = slot.icon || LayoutGrid;

          return (
            <button
              key={slot.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Kategori ${slot.label}`}
              onClick={() => onSelectCategory(slot.id)}
              className="group flex flex-col items-center gap-1.5 py-1 px-0.5 rounded-2xl text-center transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] touch-manipulation"
            >
              <span
                className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border transition-all duration-200 group-active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-br from-[#38BDF8]/25 via-[#142336] to-[#D4AF37]/15 border-[#38BDF8]/70 text-[#38BDF8] shadow-[0_8px_20px_-6px_rgba(56,189,248,0.45)] ring-1 ring-[#38BDF8]/25'
                    : 'bg-[#121722] border-white/[0.08] text-slate-300 group-hover:border-[#EAB308]/45 group-hover:text-[#EAB308] group-hover:bg-[#171F2E]'
                }`}
              >
                <IconComponent className="w-5 h-5 sm:w-6 sm:h-6" />
              </span>

              <span
                className={`text-[11px] sm:text-xs leading-tight line-clamp-2 transition-colors ${
                  isActive
                    ? 'font-semibold text-[#38BDF8]'
                    : 'font-medium text-slate-300 group-hover:text-slate-100'
                }`}
              >
                {slot.label}
              </span>
            </button>
          );
        })}

        {hasOverflowCategories && (
          <button
            type="button"
            aria-label="Lihat semua kategori"
            aria-expanded={isCategoryModalOpen}
            onClick={openCategoryModal}
            className="group flex flex-col items-center gap-1.5 py-1 px-0.5 rounded-2xl text-center transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] touch-manipulation"
          >
            <span
              className={`relative w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border transition-all duration-200 group-active:scale-95 ${
                isOverflowCategoryActive
                  ? 'bg-gradient-to-br from-[#D4AF37]/25 via-[#221D12] to-[#38BDF8]/15 border-[#EAB308]/70 text-[#EAB308] shadow-[0_8px_20px_-6px_rgba(234,179,8,0.4)] ring-1 ring-[#EAB308]/25'
                  : 'bg-[#121722] border-white/[0.08] text-slate-300 group-hover:border-[#38BDF8]/45 group-hover:text-[#38BDF8] group-hover:bg-[#171F2E]'
              }`}
            >
              <MoreHorizontal className="w-5 h-5 sm:w-6 sm:h-6" />
              {isOverflowCategoryActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#38BDF8] ring-2 ring-[#121722]"
                />
              )}
            </span>

            <span
              className={`text-[11px] sm:text-xs leading-tight line-clamp-2 transition-colors ${
                isOverflowCategoryActive
                  ? 'font-semibold text-[#EAB308]'
                  : 'font-medium text-slate-300 group-hover:text-slate-100'
              }`}
            >
              Lainnya
            </span>
          </button>
        )}
      </div>

      {/* Availability Filter + Product Count & Active Category Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
        <div
          role="group"
          aria-label="Filter ketersediaan produk"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#121722] border border-white/[0.08]"
        >
          {AVAILABILITY_OPTIONS.map((opt) => {
            const isSelected = availabilityFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectAvailability(opt.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                  isSelected
                    ? opt.id === 'ready_stock'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : opt.id === 'pre_order'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                        : 'bg-[#D4AF37] text-[#0B0E14] font-semibold'
                    : 'text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums ml-auto">
          {selectedCategory !== 'Semua' && (
            <span
              className={`inline-flex items-center gap-1 max-w-[180px] sm:max-w-xs truncate font-medium ${
                isOverflowCategoryActive ? 'text-[#EAB308]' : 'text-[#38BDF8]'
              }`}
            >
              <span aria-hidden="true" className="text-slate-500">
                Kategori:
              </span>
              <span className="truncate">{selectedCategory}</span>
            </span>
          )}
          {selectedCategory !== 'Semua' && (
            <span aria-hidden="true" className="text-slate-600 sm:hidden">
              &middot;
            </span>
          )}
          <span className="sm:hidden whitespace-nowrap">{totalMatching} produk</span>
        </div>
      </div>

      {/* Dialog Pop-Up Terpusat Semua Kategori (Portal ke document.body agar aman dari transform/overflow parent) */}
      {typeof document !== 'undefined' && categoryModalContent
        ? createPortal(categoryModalContent, document.body)
        : categoryModalContent}
    </div>
  );
};
