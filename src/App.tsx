import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Gift,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { CartDrawer } from './components/CartDrawer';
import { CustomOrderPage } from './components/CustomOrderPage';
import { CategoryFilter, FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { HowToOrderModal } from './components/HowToOrderModal';
import { MegaMendungCrestIcon } from './components/MegaMendungPattern';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OrderHistoryPage } from './components/OrderHistoryPage';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProfilePage } from './components/ProfilePage';
import { ToastContainer } from './components/ToastContainer';
import { StoreProvider, useStore } from './context/StoreContext';
import { AvailabilityFilter, COMING_SOON_CATEGORIES, Product } from './types/catalog';
import { productMatchesCategoryFilter } from './utils/categoryHelpers';

const CATALOG_ITEMS_PER_PAGE = 10;

function CatalogStorefront() {
  const {
    products,
    isLoadingProducts,
    productsError,
    fetchProducts,
    categories,
    settings,
    activePage,
    setActivePage,
    openAdminFlow,
    setIsCartOpen,
    setIsHowToOrderOpen,
    recordProductView,
  } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Semua');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [canScrollRecLeft, setCanScrollRecLeft] = useState(false);
  const [canScrollRecRight, setCanScrollRecRight] = useState(false);

  const catalogTopRef = useRef<HTMLElement | null>(null);
  const recommendationSliderRef = useRef<HTMLDivElement | null>(null);

  const handleOpenProductDetail = useCallback(
    (product: Product) => {
      recordProductView(product.id);
      setSelectedProduct(product);
    },
    [recordProductView]
  );

  const handleCloseProductModal = useCallback(() => {
    setSelectedProduct(null);
  }, []);

  const handleGoHome = useCallback(() => {
    setIsCartOpen(false);
    setIsHowToOrderOpen(false);
    setSelectedProduct(null);
    setActivePage('home');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setActivePage, setIsCartOpen, setIsHowToOrderOpen]);

  const handleGoCatalog = useCallback(() => {
    setIsCartOpen(false);
    setIsHowToOrderOpen(false);
    setSelectedProduct(null);
    setActivePage('catalog');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setActivePage, setIsCartOpen, setIsHowToOrderOpen]);

  const handleGoCustomOrder = useCallback(() => {
    setIsCartOpen(false);
    setIsHowToOrderOpen(false);
    setSelectedProduct(null);
    setActivePage('custom_order');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setActivePage, setIsCartOpen, setIsHowToOrderOpen]);

  const handleGoHistory = useCallback(() => {
    setIsCartOpen(false);
    setIsHowToOrderOpen(false);
    setSelectedProduct(null);
    setActivePage('history');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setActivePage, setIsCartOpen, setIsHowToOrderOpen]);

  const handleGoProfile = useCallback(() => {
    setIsCartOpen(false);
    setIsHowToOrderOpen(false);
    setSelectedProduct(null);
    setActivePage('profile');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setActivePage, setIsCartOpen, setIsHowToOrderOpen]);

  const handleSelectCategory = useCallback((category: CategoryFilter) => {
    setSelectedCategory(category);
    setCurrentPage(1);
  }, []);

  const handleSelectAvailability = useCallback((filter: AvailabilityFilter) => {
    setAvailabilityFilter(filter);
    setCurrentPage(1);
  }, []);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      setCurrentPage(1);
      if (value.trim() && activePage !== 'catalog') {
        setActivePage('catalog');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activePage, setActivePage]
  );

  // Maksimal 6 produk Katalog Sorotan (Highlight 3x2) di Beranda
  const highlightProducts = useMemo(() => {
    if (products.length === 0) return [];
    const available = products.filter((p) => p.availabilityType !== 'out_of_stock');
    const featuredAvailable = available.filter((p) => Boolean(p.isFeatured));
    const otherAvailable = available.filter((p) => !p.isFeatured);
    const featuredOutOfStock = products.filter(
      (p) => Boolean(p.isFeatured) && p.availabilityType === 'out_of_stock'
    );
    const remainingOutOfStock = products.filter(
      (p) => !p.isFeatured && p.availabilityType === 'out_of_stock'
    );

    return [
      ...featuredAvailable,
      ...otherAvailable,
      ...featuredOutOfStock,
      ...remainingOutOfStock,
    ].slice(0, 6);
  }, [products]);

  // Seksi Rekomendasi Karya berdasarkan skor popularitas (kecualikan produk di Katalog Sorotan 3x2)
  const popularRecommendations = useMemo(() => {
    if (products.length === 0) return [];
    const highlightIds = new Set(highlightProducts.map((p) => p.id));
    const remaining = products.filter((p) => !highlightIds.has(p.id));
    if (remaining.length === 0) return [];

    const getPopularityScore = (p: Product) => {
      const views = Math.max(0, Number(p.viewCount) || 0);
      const sold = Math.max(0, Number(p.soldCount) || 0);
      const rating = Number.isFinite(p.rating) ? p.rating : 5;
      return views * 1 + sold * 3 + rating * 2;
    };

    return [...remaining]
      .sort((a, b) => {
        const diff = getPopularityScore(b) - getPopularityScore(a);
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 6);
  }, [products, highlightProducts]);

  const updateRecommendationScrollState = useCallback(() => {
    const el = recommendationSliderRef.current;
    if (!el) {
      setCanScrollRecLeft(false);
      setCanScrollRecRight(false);
      return;
    }
    setCanScrollRecLeft(el.scrollLeft > 4);
    setCanScrollRecRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    if (activePage !== 'home' || popularRecommendations.length === 0) return;
    const rafId = window.requestAnimationFrame(() => {
      updateRecommendationScrollState();
    });
    window.addEventListener('resize', updateRecommendationScrollState);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateRecommendationScrollState);
    };
  }, [activePage, popularRecommendations.length, updateRecommendationScrollState]);

  const handleScrollRecommendations = useCallback((direction: 'prev' | 'next') => {
    const el = recommendationSliderRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  }, []);

  const activeSelectedProduct = useMemo(() => {
    if (!selectedProduct) return null;
    return products.find((p) => p.id === selectedProduct.id) ?? selectedProduct;
  }, [selectedProduct, products]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (!productMatchesCategoryFilter(product, selectedCategory, categories)) {
        return false;
      }
      if (availabilityFilter === 'ready_stock' && product.availabilityType !== 'ready_stock') {
        return false;
      }
      if (availabilityFilter === 'pre_order' && product.availabilityType !== 'pre_order') {
        return false;
      }
      if (query) {
        const matchesName = product.name.toLowerCase().includes(query);
        const matchesDesc = product.description.toLowerCase().includes(query);
        const matchesCat = product.category.toLowerCase().includes(query);
        if (!matchesName && !matchesDesc && !matchesCat) return false;
      }
      return true;
    });
  }, [products, categories, selectedCategory, availabilityFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / CATALOG_ITEMS_PER_PAGE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * CATALOG_ITEMS_PER_PAGE;
    return filteredProducts.slice(startIndex, startIndex + CATALOG_ITEMS_PER_PAGE);
  }, [filteredProducts, safeCurrentPage]);

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, idx) => idx + 1),
    [totalPages]
  );

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    catalogTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const hasActiveFilters =
    selectedCategory !== 'Semua' ||
    availabilityFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedCategory('Semua');
    setAvailabilityFilter('all');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const renderProductsLoading = (skeletonCount: number, gridClassName: string) => (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111622]/90 border border-[#38BDF8]/25 text-xs font-medium text-slate-300">
        <Loader2 className="w-3.5 h-3.5 text-[#38BDF8] animate-spin shrink-0" />
        <span>Memuat produk dari katalog Kirana Art...</span>
      </div>

      <div className={gridClassName}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <div
            key={`product_skeleton_${idx}`}
            className="rounded-2xl bg-[#111622]/85 border border-white/[0.06] overflow-hidden animate-pulse"
          >
            <div className="aspect-square w-full bg-[#171E2E]" />
            <div className="p-3.5 sm:p-4 space-y-2.5">
              <div className="h-3 w-20 rounded bg-white/[0.07]" />
              <div className="h-4 w-4/5 rounded bg-white/[0.09]" />
              <div className="h-4 w-1/2 rounded bg-[#D4AF37]/20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderEmptyCatalogPrompt = () => (
    <div className="rounded-2xl bg-[#111622]/80 backdrop-blur-md border border-white/[0.08] px-6 py-14 text-center">
      <div className="mx-auto w-16 h-12 flex items-center justify-center text-[#38BDF8]/60 mb-3">
        <MegaMendungCrestIcon className="w-14 h-9" />
      </div>
      <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-100 mb-2">
        {productsError ? 'Gagal Memuat Data Katalog' : 'Belum ada produk di katalog'}
      </h3>
      <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed mb-6">
        {productsError
          ? `Terjadi kendala saat mengambil data dari database Supabase (${productsError}). Silakan coba muat ulang halaman.`
          : 'Etalase Kirana Art saat ini belum memiliki produk terdaftar di database. Pengelola dapat menambahkan karya asli melalui Mode Admin, atau Anda dapat mengajukan pesanan khusus.'}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {productsError && (
          <button
            type="button"
            onClick={() => void fetchProducts()}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#38BDF8] hover:bg-sky-300 text-[#0B0E14] text-sm font-semibold transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Muat Ulang Katalog</span>
          </button>
        )}
        <button
          type="button"
          onClick={openAdminFlow}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-semibold transition-colors"
        >
          <Lock className="w-4 h-4" />
          <span>Masuk Mode Admin</span>
        </button>
        <button
          type="button"
          onClick={handleGoCustomOrder}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#161E2E] hover:bg-[#1E2A40] border border-[#38BDF8]/35 text-[#38BDF8] text-sm font-semibold transition-colors"
        >
          <ClipboardList className="w-4 h-4" />
          <span>Buat Order Custom</span>
        </button>
      </div>
    </div>
  );

  const isSelectedComingSoon =
    selectedCategory !== 'Semua' && COMING_SOON_CATEGORIES.includes(selectedCategory);

  const rangeStart =
    filteredProducts.length === 0 ? 0 : (safeCurrentPage - 1) * CATALOG_ITEMS_PER_PAGE + 1;
  const rangeEnd = Math.min(safeCurrentPage * CATALOG_ITEMS_PER_PAGE, filteredProducts.length);

  return (
    <div className="min-h-screen flex flex-col kirana-page-bg text-slate-100 pb-24 md:pb-0">
      <Header
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onGoHome={handleGoHome}
        onGoCatalog={handleGoCatalog}
        onGoCustomOrder={handleGoCustomOrder}
        onGoHistory={handleGoHistory}
        onGoProfile={handleGoProfile}
      />

      <main className="flex-1">
        <div key={activePage} className="page-enter-active">
          {activePage === 'custom_order' && <CustomOrderPage />}

          {activePage === 'history' && <OrderHistoryPage />}

          {activePage === 'profile' && <ProfilePage />}

          {activePage === 'home' && (
            <>
              <HeroBanner onGoCatalog={handleGoCatalog} />

              {/* Seksi Katalog Sorotan 3x2 di Beranda (Maksimal 6 Produk) */}
              <section
                aria-label="Katalog Sorotan Kirana Art"
                className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-8"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50">
                      Katalog Sorotan
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1">
                      Kurasi karya unggulan Kirana Art Cirebon untuk souvenir, pentas tari, dan
                      dekorasi ruang
                    </p>
                  </div>

                  {products.length > 0 && (
                    <button
                      type="button"
                      onClick={handleGoCatalog}
                      className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-[#38BDF8] hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Lihat Semua Katalog</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isLoadingProducts && products.length === 0 ? (
                  renderProductsLoading(6, 'grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6')
                ) : products.length === 0 ? (
                  renderEmptyCatalogPrompt()
                ) : (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6">
                      {highlightProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onSelect={handleOpenProductDetail}
                        />
                      ))}
                    </div>

                    {popularRecommendations.length === 0 && (
                      <div className="mt-7 sm:mt-9 flex justify-center">
                        <button
                          type="button"
                          onClick={handleGoCatalog}
                          className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#131926] hover:bg-[#1B2436] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-sm font-semibold text-[#EAB308] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                        >
                          <span>Lihat Semua Katalog</span>
                          {products.length > 6 && (
                            <span className="text-xs text-slate-300 tabular-nums">
                              ({products.length})
                            </span>
                          )}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* Seksi Rekomendasi Karya Berbasis Tayangan & Minat Pengunjung (Horizontal Peek Slider) */}
              {popularRecommendations.length > 0 && (
                <section
                  aria-label="Rekomendasi Karya Kirana Art"
                  className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-10 sm:pb-12 border-t border-white/[0.06]"
                >
                  <div className="flex items-end justify-between gap-2 mb-5">
                    <div className="min-w-0">
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50">
                        Rekomendasi Karya
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-400 mt-1">
                        Karya paling sering dilihat dan diminati pengunjung Kirana Art
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleScrollRecommendations('prev')}
                        disabled={!canScrollRecLeft}
                        aria-label="Geser Rekomendasi Karya ke kiri"
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#121722] hover:bg-[#192132] disabled:opacity-35 disabled:pointer-events-none border border-white/10 hover:border-[#38BDF8]/40 text-slate-200 hover:text-[#38BDF8] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScrollRecommendations('next')}
                        disabled={!canScrollRecRight}
                        aria-label="Geser Rekomendasi Karya ke kanan"
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#121722] hover:bg-[#192132] disabled:opacity-35 disabled:pointer-events-none border border-white/10 hover:border-[#38BDF8]/40 text-slate-200 hover:text-[#38BDF8] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div
                    ref={recommendationSliderRef}
                    onScroll={updateRecommendationScrollState}
                    className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 -mx-4 px-4 sm:-mx-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {popularRecommendations.map((product) => (
                      <div
                        key={product.id}
                        className="shrink-0 snap-start w-[74%] sm:w-[46%] lg:w-[31%]"
                      >
                        <ProductCard
                          product={product}
                          onSelect={handleOpenProductDetail}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="mt-7 sm:mt-9 flex justify-center">
                    <button
                      type="button"
                      onClick={handleGoCatalog}
                      className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#131926] hover:bg-[#1B2436] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-sm font-semibold text-[#EAB308] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <span>Lihat Semua Katalog</span>
                      <span className="text-xs text-slate-300 tabular-nums">
                        ({products.length})
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </section>
              )}
            </>
          )}

          {activePage === 'catalog' && (
            <section
              id="katalog"
              ref={catalogTopRef}
              aria-label="Katalog Lengkap Kirana Art"
              className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-24 md:pb-14 scroll-mt-16"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50">
                    Koleksi Katalog
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    Souvenir gantungan kunci, Topeng 3D &amp; Panca Wanda, blankon batik Mega Mendung,
                    dekorasi dinding, hingga plakat signage custom
                  </p>
                </div>
                <span className="hidden sm:inline text-xs text-slate-400 tabular-nums whitespace-nowrap">
                  Menampilkan {filteredProducts.length} dari {products.length} produk
                </span>
              </div>

              <FilterBar
                selectedCategory={selectedCategory}
                onSelectCategory={handleSelectCategory}
                availabilityFilter={availabilityFilter}
                onSelectAvailability={handleSelectAvailability}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                totalMatching={filteredProducts.length}
              />

              {isLoadingProducts && products.length === 0 ? (
                renderProductsLoading(
                  CATALOG_ITEMS_PER_PAGE,
                  'grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6'
                )
              ) : isSelectedComingSoon && filteredProducts.length === 0 ? (
                <div className="rounded-2xl bg-[#111622]/85 backdrop-blur-md border border-[#EAB308]/30 px-6 py-12 text-center">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-[#EAB308]/15 border border-[#EAB308]/35 text-[#EAB308] flex items-center justify-center mb-4">
                    {selectedCategory === 'Case Box' ? (
                      <Gift className="w-6 h-6" />
                    ) : (
                      <Tag className="w-6 h-6" />
                    )}
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#EAB308] mb-1.5">
                    Segera Hadir &middot; Akan Datang
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-100 mb-2">
                    Koleksi {selectedCategory} Segera Dirilis
                  </h3>
                  <p className="text-sm text-slate-300/90 max-w-md mx-auto leading-relaxed mb-6">
                    Tim perajin Kirana Art Cirebon sedang menyiapkan edisi khusus{' '}
                    <span className="text-slate-100 font-medium">{selectedCategory}</span> bernuansa
                    Mega Mendung. Anda dapat berkonsultasi lebih awal melalui Pesan Kustom atau melihat
                    koleksi lain yang sudah tersedia.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleGoCustomOrder}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs sm:text-sm font-semibold transition-colors"
                    >
                      <ClipboardList className="w-4 h-4" />
                      <span>Konsultasi Pesan Kustom</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('Semua')}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#161E2E] hover:bg-[#1E2A40] border border-white/10 text-xs sm:text-sm font-medium text-slate-200 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Lihat Semua Koleksi</span>
                    </button>
                  </div>
                </div>
              ) : products.length === 0 ? (
                renderEmptyCatalogPrompt()
              ) : filteredProducts.length === 0 ? (
                <div className="rounded-2xl bg-[#111622]/70 border border-white/[0.08] px-6 py-12 text-center">
                  <p className="font-display text-lg font-medium text-slate-200 mb-1.5">
                    Produk tidak ditemukan
                  </p>
                  <p className="text-sm text-slate-400 mb-5">
                    Tidak ada produk yang sesuai dengan filter atau kata kunci pencarian saat ini.
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#182030] hover:bg-[#222D44] border border-white/10 text-xs sm:text-sm font-medium text-slate-100 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Filter</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div
                    key={`catalog-grid-${selectedCategory}-${safeCurrentPage}-${availabilityFilter}`}
                    className="catalog-grid-enter grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6"
                  >
                    {paginatedProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onSelect={handleOpenProductDetail}
                      />
                    ))}
                  </div>

                  {/* Pagination Bar */}
                  <div className="mt-8 pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs sm:text-sm text-slate-400 tabular-nums text-center sm:text-left">
                      Halaman{' '}
                      <span className="font-semibold text-slate-100">{safeCurrentPage}</span> dari{' '}
                      <span className="font-semibold text-slate-100">{totalPages}</span>
                      <span className="mx-2 text-slate-600">&middot;</span>
                      <span>
                        Menampilkan {rangeStart}&ndash;{rangeEnd} dari {filteredProducts.length}{' '}
                        produk
                      </span>
                    </p>

                    {totalPages > 1 && (
                      <nav
                        aria-label="Navigasi halaman katalog"
                        className="flex items-center flex-wrap justify-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => handlePageChange(safeCurrentPage - 1)}
                          disabled={safeCurrentPage <= 1}
                          className="inline-flex items-center gap-1 h-10 px-3 rounded-lg bg-[#121722] hover:bg-[#192132] disabled:opacity-40 disabled:pointer-events-none border border-white/[0.08] text-xs sm:text-sm font-medium text-slate-200 transition-colors whitespace-nowrap"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Sebelumnya</span>
                        </button>

                        <div className="flex items-center gap-1">
                          {pageNumbers.map((pageNum) => {
                            const isCurrent = pageNum === safeCurrentPage;
                            return (
                              <button
                                key={pageNum}
                                type="button"
                                onClick={() => handlePageChange(pageNum)}
                                aria-label={`Halaman ${pageNum}`}
                                aria-current={isCurrent ? 'page' : undefined}
                                className={`min-w-[40px] h-10 px-2.5 rounded-lg text-xs sm:text-sm font-semibold tabular-nums transition-colors ${
                                  isCurrent
                                    ? 'bg-[#D4AF37] text-[#0B0E14]'
                                    : 'bg-[#121722] hover:bg-[#192132] border border-white/[0.08] text-slate-300 hover:text-white'
                                }`}
                              >
                                {pageNum}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => handlePageChange(safeCurrentPage + 1)}
                          disabled={safeCurrentPage >= totalPages}
                          className="inline-flex items-center gap-1 h-10 px-3 rounded-lg bg-[#121722] hover:bg-[#192132] disabled:opacity-40 disabled:pointer-events-none border border-white/[0.08] text-xs sm:text-sm font-medium text-slate-200 transition-colors whitespace-nowrap"
                        >
                          <span>Berikutnya</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </nav>
                    )}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Clean Storefront Footer — hanya tampil pada halaman/tab Beranda */}
      {activePage === 'home' && (
        <footer className="border-t border-[#38BDF8]/15 bg-gradient-to-b from-[#0A1322]/90 to-[#06090F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-7 space-y-2.5">
              <span className="font-display text-lg font-semibold text-slate-100 block">
                {settings.storeName}
              </span>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-xl">
                {settings.storeNotes}
              </p>
              <p className="text-[11px] text-slate-500 pt-1">
                &copy; {new Date().getFullYear()} {settings.storeName} Cirebon
              </p>
            </div>

            <div className="md:col-span-5 space-y-2 text-xs sm:text-sm text-slate-400 md:justify-self-end">
              <p className="font-semibold text-slate-200">Workshop &amp; Galeri</p>
              <p className="flex items-start gap-2.5 leading-relaxed">
                <MapPin className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                <span>{settings.storeAddress}</span>
              </p>
              <p className="flex items-start gap-2.5 leading-relaxed pt-0.5">
                <Clock className="w-4 h-4 text-[#EAB308] shrink-0 mt-0.5" />
                <span>Jam Operasional: Senin &ndash; Sabtu, 09.00 &ndash; 17.00 WIB</span>
              </p>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        onGoHome={handleGoHome}
        onGoCatalog={handleGoCatalog}
        onGoCustomOrder={handleGoCustomOrder}
        onGoHistory={handleGoHistory}
        onGoProfile={handleGoProfile}
      />

      {/* Interactive Modals & Drawers */}
      <ProductDetailModal
        product={activeSelectedProduct}
        onClose={handleCloseProductModal}
      />
      <CartDrawer />
      <HowToOrderModal />
      <AdminAuthModal />
      <AdminPanelModal />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <CatalogStorefront />
    </StoreProvider>
  );
}
