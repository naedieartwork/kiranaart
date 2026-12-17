import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  BookmarkPlus,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Ruler,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DeliveryMethod } from '../types/catalog';
import {
  buildCustomOrderWhatsAppMessage,
  buildWhatsAppUrl,
  getDeliveryMethodLabel,
} from '../utils/formatters';
import { MegaMendungPattern } from './MegaMendungPattern';

type CustomCategory =
  | 'Souvenir'
  | 'Topeng'
  | 'Blankon'
  | 'Plakat'
  | 'Dekorasi Dinding'
  | 'Lainnya';

type WizardStep = 1 | 2 | 3;

const CUSTOM_CATEGORIES: CustomCategory[] = [
  'Souvenir',
  'Topeng',
  'Blankon',
  'Plakat',
  'Dekorasi Dinding',
  'Lainnya',
];

const PRODUCT_TYPES_BY_CATEGORY: Record<CustomCategory, string[]> = {
  Souvenir: [
    'Gantungan Kunci Akrilik',
    'Gantungan Kunci Resin 3D',
    'Souvenir Acara / Pernikahan',
    'Cenderamata Custom',
    'Custom / Lainnya',
  ],
  Topeng: [
    'Panji',
    'Samba',
    'Rumyang',
    'Tumenggung',
    'Klana',
    'Topeng 3D Resin',
    'Set Lengkap Panca Wanda',
    'Custom / Lainnya',
  ],
  Blankon: [
    'Blankon Batik Mega Mendung',
    'Blankon Adat Cirebon',
    'Blankon Seragam Sanggar / Acara',
    'Custom / Lainnya',
  ],
  Plakat: [
    'Plakat Nama',
    'Plakat Penghargaan / Wisuda',
    'Plakat & Signage Ruangan',
    'Nomor / Penunjuk Arah',
    'Papan Nama Instansi / Villa',
    'Custom / Lainnya',
  ],
  'Dekorasi Dinding': [
    'Hiasan Dinding Akrilik Mega Mendung',
    'Pajangan Meja',
    'Panel Relief Dekoratif',
    'Custom / Lainnya',
  ],
  Lainnya: [
    'Karya Kriya Custom',
    'Merchandise Komunitas / Instansi',
    'Custom / Lainnya',
  ],
};

const COLOR_THEMES = [
  'Biru Cerulean Mega Mendung',
  'Aksen Emas Kriya',
  'Hitam Obsidian & Emas',
  'Warna Klasik Panca Wanda',
  'Bening / Transparan Akrilik',
  'Sesuai Request Desain',
];

const MATERIAL_OPTIONS = [
  'Akrilik (2mm / 3mm / 5mm)',
  'Resin 3D Solid',
  'Kain Batik & Katun Halus',
  'Kayu / Fiber',
  'Kuningan / Logam Etsa',
  'Kombinasi / Konsultasi Admin',
];

const DELIVERY_OPTIONS: Array<{
  id: DeliveryMethod;
  title: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'pickup', title: 'Ambil di Workshop', icon: Store },
  { id: 'expedition', title: 'Kirim Ekspedisi', icon: Truck },
  { id: 'instant', title: 'Kurir Instan', icon: Bike },
];

const WIZARD_STEPS: Array<{ step: WizardStep; title: string }> = [
  { step: 1, title: 'Produk' },
  { step: 2, title: 'Spesifikasi & Desain' },
  { step: 3, title: 'Jumlah & Kirim' },
];

export const CustomOrderPage: React.FC = () => {
  const {
    settings,
    userProfile,
    setActivePage,
    recordOrderDraft,
    markOrderDraftSent,
    showToast,
  } = useStore();

  const formTopRef = useRef<HTMLDivElement | null>(null);

  // Paginasi 3 tahap (state input seluruh form terpusat agar tidak hilang saat maju/mundur)
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);

  // Halaman 1: Produk
  const [category, setCategory] = useState<CustomCategory | ''>('');
  const [productType, setProductType] = useState<string>('');
  const [customOtherType, setCustomOtherType] = useState<string>('');

  // Halaman 2: Spesifikasi & Desain
  const [dimension, setDimension] = useState<string>('');
  const [colorTheme, setColorTheme] = useState<string>('Biru Cerulean Mega Mendung');
  const [material, setMaterial] = useState<string>('Akrilik (2mm / 3mm / 5mm)');
  const [designDetails, setDesignDetails] = useState<string>('');

  // Halaman 3: Jumlah & Kirim
  const [quantity, setQuantity] = useState<number>(1);
  const [targetDate, setTargetDate] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(() => userProfile?.name ?? '');
  const [customerWhatsApp, setCustomerWhatsApp] = useState<string>(
    () => userProfile?.whatsapp ?? ''
  );
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('expedition');
  const [address, setAddress] = useState<string>('');

  const [formError, setFormError] = useState<string>('');
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!userProfile) return;
    setCustomerName((prev) => (prev.trim() ? prev : userProfile.name));
    setCustomerWhatsApp((prev) => (prev.trim() ? prev : userProfile.whatsapp));
  }, [userProfile]);

  const availableTypes = category ? PRODUCT_TYPES_BY_CATEGORY[category] : [];
  const resolvedProductType =
    productType === 'Custom / Lainnya' && customOtherType.trim()
      ? `Custom / Lainnya (${customOtherType.trim()})`
      : productType;

  const scrollToFormTop = () => {
    window.setTimeout(() => {
      if (formTopRef.current) {
        formTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 20);
  };

  const handleCategoryChange = (value: string) => {
    setCategory(value as CustomCategory | '');
    setProductType('');
    setCustomOtherType('');
    if (formError) setFormError('');
  };

  const handleProductTypeChange = (value: string) => {
    setProductType(value);
    if (value !== 'Custom / Lainnya') {
      setCustomOtherType('');
    }
    if (formError) setFormError('');
  };

  const validateStep1 = (): boolean => {
    if (!category) {
      setFormError('Mohon pilih Kategori Produk terlebih dahulu.');
      return false;
    }
    if (!productType) {
      setFormError('Mohon pilih Jenis Produk terlebih dahulu.');
      return false;
    }
    return true;
  };

  const goToStep = (targetStep: WizardStep) => {
    if (targetStep > 1 && !validateStep1()) {
      return;
    }
    setFormError('');
    setCurrentStep(targetStep);
    scrollToFormTop();
  };

  const handleResetForm = () => {
    setCategory('');
    setProductType('');
    setCustomOtherType('');
    setDimension('');
    setColorTheme('Biru Cerulean Mega Mendung');
    setMaterial('Akrilik (2mm / 3mm / 5mm)');
    setDesignDetails('');
    setQuantity(1);
    setTargetDate('');
    setCustomerName(userProfile?.name ?? '');
    setCustomerWhatsApp(userProfile?.whatsapp ?? '');
    setDeliveryMethod('expedition');
    setAddress('');
    setFormError('');
    setCurrentStep(1);
    scrollToFormTop();
    showToast('Formulir Order Custom telah direset', 'info');
  };

  const customMessage = useMemo(
    () =>
      buildCustomOrderWhatsAppMessage(
        {
          customerName,
          customerWhatsApp,
          category: category || '-',
          productType: resolvedProductType || '-',
          dimension,
          colorTheme,
          material,
          designDetails,
          quantity,
          targetDate,
          deliveryMethod,
          address,
        },
        settings
      ),
    [
      customerName,
      customerWhatsApp,
      category,
      resolvedProductType,
      dimension,
      colorTheme,
      material,
      designDetails,
      quantity,
      targetDate,
      deliveryMethod,
      address,
      settings,
    ]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(settings.whatsappNumber, customMessage),
    [settings.whatsappNumber, customMessage]
  );

  const saveDraftToSession = (status: 'draft' | 'sent' = 'draft'): string => {
    const safeName = customerName.trim() || 'Pemesan Custom';
    return recordOrderDraft({
      customerName: safeName,
      deliveryMethod,
      address: deliveryMethod === 'pickup' ? settings.storeAddress : address.trim(),
      totalItemsCount: quantity,
      readyStockCount: 0,
      preOrderCount: 1,
      totalEstimate: 0,
      hasStartingPrice: true,
      isCustomOrder: true,
      itemSummaries: [
        `${resolvedProductType || 'Custom Order'} (${category || 'Umum'}) · ${
          dimension.trim() || 'Ukuran custom'
        } · ${quantity} pcs`,
      ],
      whatsappMessage: customMessage,
      whatsappUrl,
      status,
    });
  };

  const handleSaveToDrafts = () => {
    if (!validateStep1()) {
      setCurrentStep(1);
      showToast('Pilih kategori dan jenis produk terlebih dahulu', 'warning');
      return;
    }
    setFormError('');
    saveDraftToSession('draft');
    showToast('Pesanan custom disimpan ke halaman Riwayat', 'success');
  };

  const handleSubmitWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }
    if (!customerName.trim()) {
      setFormError('Mohon isi nama pemesan agar admin mudah menghubungi Anda.');
      return;
    }
    if (deliveryMethod !== 'pickup' && !address.trim()) {
      setFormError('Mohon isi alamat tujuan pengiriman atau pilih Ambil di Workshop.');
      return;
    }
    setFormError('');
    const draftId = saveDraftToSession('draft');
    setActiveDraftId(draftId);
    setPreviewOpen(true);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(customMessage);
      setCopied(true);
      showToast('Format pesanan custom disalin', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis.', 'warning');
    }
  };

  const currentStepMeta = WIZARD_STEPS[currentStep - 1];

  return (
    <section
      aria-label="Halaman Order Custom Kirana Art"
      className="relative overflow-hidden min-h-[calc(100vh-4rem)] pb-28 md:pb-14"
    >
      {/* Subtle Mega Mendung Banner Backdrop */}
      <div className="relative border-b border-[#38BDF8]/15 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none select-none">
          <MegaMendungPattern className="w-full h-full opacity-[0.10]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#38BDF8]/[0.08] via-transparent to-[#D4AF37]/[0.07]" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#070B12]/65" />
        </div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="mb-3.5">
            <button
              type="button"
              onClick={() => {
                setActivePage('catalog');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-[#38BDF8] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Katalog</span>
            </button>
          </div>

          <p className="text-xs font-medium text-[#38BDF8] mb-1">
            Pemesanan Desain Khusus · Kirana Art Cirebon
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50 leading-tight text-balance">
            Order Custom Desain, Ukuran &amp; Jumlah
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
            Lengkapi pesanan custom dalam 3 langkah ringkas sebelum dikonsultasikan langsung ke WhatsApp admin.
          </p>
        </div>
      </div>

      {/* Main Paginated Form Container */}
      <div
        ref={formTopRef}
        className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 scroll-mt-16"
      >
        {/* Indikator Progres Paginasi (3 Halaman) */}
        <div className="mb-5 p-4 rounded-2xl bg-[#121722]/85 backdrop-blur-md border border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-bold text-[#38BDF8] tabular-nums">
                Halaman {currentStep} dari 3
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="font-semibold text-slate-100">{currentStepMeta.title}</span>
            </div>

            {currentStep > 1 && category && productType && (
              <span className="hidden sm:inline text-xs text-[#EAB308] font-medium truncate max-w-[260px]">
                {resolvedProductType}
              </span>
            )}
          </div>

          {/* 3-Step Visual Progress Bar + Step Buttons */}
          <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Tahap Order Custom">
            {WIZARD_STEPS.map((item) => {
              const isCurrent = currentStep === item.step;
              const isCompleted = currentStep > item.step;
              const canJump =
                item.step <= currentStep || (item.step > 1 && Boolean(category && productType));

              return (
                <button
                  key={item.step}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  disabled={!canJump}
                  onClick={() => goToStep(item.step)}
                  className={`text-left space-y-1.5 group focus:outline-none ${
                    canJump ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                  }`}
                >
                  <div
                    className={`h-1.5 w-full rounded-full transition-colors ${
                      isCurrent
                        ? 'bg-[#38BDF8]'
                        : isCompleted
                        ? 'bg-[#D4AF37]'
                        : 'bg-white/10'
                    }`}
                  />
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isCurrent
                          ? 'text-[#38BDF8]'
                          : isCompleted
                          ? 'text-[#EAB308]'
                          : 'text-slate-500'
                      }`}
                    >
                      0{item.step}
                    </span>
                    <span
                      className={`text-[11px] sm:text-xs font-medium truncate ${
                        isCurrent
                          ? 'text-slate-100'
                          : isCompleted
                          ? 'text-slate-300 group-hover:text-slate-100'
                          : 'text-slate-500'
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmitWhatsApp} className="space-y-5">
          {/* HALAMAN 1: PRODUK (Kategori & Jenis Produk) */}
          {currentStep === 1 && (
            <div className="space-y-4">
              {/* Langkah 1: Pilih Kategori Produk (Dropdown) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#121722]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#38BDF8]">Langkah 1</span>
                  <span className="text-[11px] text-slate-400">Wajib pilih satu</span>
                </div>
                <label
                  htmlFor="custom-category-select"
                  className="block font-display text-lg font-semibold text-slate-50"
                >
                  Pilih Kategori Produk
                </label>

                <div className="relative">
                  <select
                    id="custom-category-select"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    aria-label="Pilih Kategori Produk"
                    className={`w-full h-12 pl-4 pr-11 rounded-xl bg-[#0B0E14] border border-white/15 text-sm font-medium appearance-none transition-colors focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8]/40 ${
                      category ? 'text-slate-100' : 'text-slate-400'
                    }`}
                  >
                    <option value="" className="bg-[#0B0E14] text-slate-400">
                      Pilih salah satu
                    </option>
                    {CUSTOM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="bg-[#0B0E14] text-slate-100">
                        {cat}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                  />
                </div>
              </div>

              {/* Langkah 2: Pilih Jenis Produk (Dropdown Dinamis & Terhubung) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#121722]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#38BDF8]">Langkah 2</span>
                  <span className="text-[11px] text-slate-400">Wajib pilih satu</span>
                </div>
                <label
                  htmlFor="custom-type-select"
                  className="block font-display text-lg font-semibold text-slate-50"
                >
                  Pilih Jenis Produk
                </label>

                <div className="relative">
                  <select
                    id="custom-type-select"
                    value={productType}
                    disabled={!category}
                    onChange={(e) => handleProductTypeChange(e.target.value)}
                    aria-label="Pilih Jenis Produk"
                    className={`w-full h-12 pl-4 pr-11 rounded-xl border text-sm font-medium appearance-none transition-colors focus:outline-none focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8]/40 ${
                      !category
                        ? 'bg-[#0B0E14]/50 border-white/[0.08] text-slate-500 cursor-not-allowed opacity-65'
                        : productType
                        ? 'bg-[#0B0E14] border-white/15 text-slate-100'
                        : 'bg-[#0B0E14] border-white/15 text-slate-400'
                    }`}
                  >
                    {!category ? (
                      <option value="" className="bg-[#0B0E14] text-slate-500">
                        Pilih kategori terlebih dahulu
                      </option>
                    ) : (
                      <>
                        <option value="" className="bg-[#0B0E14] text-slate-400">
                          Pilih salah satu
                        </option>
                        {availableTypes.map((typeOption) => (
                          <option
                            key={typeOption}
                            value={typeOption}
                            className="bg-[#0B0E14] text-slate-100"
                          >
                            {typeOption}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className={`w-4 h-4 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${
                      !category ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  />
                </div>

                {productType === 'Custom / Lainnya' && (
                  <div className="pt-1">
                    <label
                      htmlFor="custom-other-type"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Sebutkan Jenis Produk yang Diinginkan
                    </label>
                    <input
                      id="custom-other-type"
                      type="text"
                      value={customOtherType}
                      onChange={(e) => setCustomOtherType(e.target.value)}
                      placeholder="Contoh: Box kemasan akrilik motif Mega Mendung, medali resin, dll."
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                )}
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">
                  {formError}
                </p>
              )}

              {/* Tombol Navigasi Halaman 1 */}
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(2)}
                  className="w-full sm:w-auto min-w-[160px] h-12 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* HALAMAN 2: SPESIFIKASI & DESAIN */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#121722]/75 backdrop-blur-md border border-white/[0.08] space-y-5">
                <div>
                  <span className="block text-xs font-semibold text-[#38BDF8]">
                    Tahap Spesifikasi
                  </span>
                  <h2 className="font-display text-lg font-semibold text-slate-50 mt-0.5">
                    Ukuran, Warna, Material &amp; Detail Desain
                  </h2>
                </div>

                {/* Ukuran / Dimensi */}
                <div>
                  <label
                    htmlFor="custom-dimension"
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-200 mb-1.5"
                  >
                    <Ruler className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Ukuran / Dimensi (cm atau mm)</span>
                  </label>
                  <input
                    id="custom-dimension"
                    type="text"
                    value={dimension}
                    onChange={(e) => setDimension(e.target.value)}
                    placeholder="Contoh: 30 x 20 cm (tebal 3 mm) atau ukuran standar pentas"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>

                {/* Pilihan Nuansa Warna (Chip Kompak Cerulean) */}
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-200 mb-2.5">
                    <Palette className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Nuansa Warna</span>
                  </span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Nuansa Warna">
                    {COLOR_THEMES.map((theme) => {
                      const isSelected = colorTheme === theme;
                      return (
                        <button
                          key={theme}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setColorTheme(theme)}
                          className={`inline-flex items-center px-3.5 py-2 rounded-full border text-xs transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                            isSelected
                              ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8] font-semibold shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                              : 'bg-[#0B0E14]/80 border-white/10 text-slate-300 font-medium hover:text-slate-100 hover:border-white/25'
                          }`}
                        >
                          {theme}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pilihan Material Utama (Chip Kompak Emas) */}
                <div>
                  <span className="block text-xs font-medium text-slate-200 mb-2.5">
                    Material Utama
                  </span>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Material Utama">
                    {MATERIAL_OPTIONS.map((mat) => {
                      const isSelected = material === mat;
                      return (
                        <button
                          key={mat}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setMaterial(mat)}
                          className={`inline-flex items-center px-3.5 py-2 rounded-full border text-xs transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                            isSelected
                              ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#EAB308] font-semibold shadow-[0_0_0_1px_rgba(212,175,55,0.25)]'
                              : 'bg-[#0B0E14]/80 border-white/10 text-slate-300 font-medium hover:text-slate-100 hover:border-white/25'
                          }`}
                        >
                          {mat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Textarea Detail Desain */}
                <div>
                  <label
                    htmlFor="custom-design-details"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Detail Desain, Tulisan &amp; Referensi
                  </label>
                  <textarea
                    id="custom-design-details"
                    rows={3}
                    value={designDetails}
                    onChange={(e) => setDesignDetails(e.target.value)}
                    placeholder="Contoh: Tulisan 'Villa Mega Mendung No. 12', karakter Topeng Klana warna merah marun, atau catatan penempatan logo..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] resize-none"
                  />
                </div>
              </div>

              {/* Tombol Navigasi Halaman 2 */}
              <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="h-12 px-5 rounded-xl bg-[#161D2B] hover:bg-[#1E283B] border border-white/10 text-sm font-semibold text-slate-200 inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>

                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className="h-12 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* HALAMAN 3: JUMLAH & KIRIM */}
          {currentStep === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* Kolom Kiri: Jumlah & Data Pemesan */}
              <div className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-[#121722]/75 backdrop-blur-md border border-white/[0.08] space-y-4">
                <div>
                  <span className="block text-xs font-semibold text-[#38BDF8]">
                    Tahap Akhir
                  </span>
                  <h2 className="font-display text-lg font-semibold text-slate-50 mt-0.5">
                    Rencana Jumlah &amp; Data Pemesan
                  </h2>
                </div>

                {/* Jumlah Rencana + Stepper +/- */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06]">
                  <div>
                    <span className="block text-xs font-semibold text-slate-200">
                      Rencana Jumlah Pemesanan
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Minimal 1 pcs · Satuan maupun grosir acara
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Kurangi jumlah rencana"
                      className="w-10 h-10 rounded-lg bg-[#161D2B] hover:bg-[#202B40] disabled:opacity-40 border border-white/10 text-slate-100 flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        setQuantity(Number.isNaN(parsed) || parsed < 1 ? 1 : parsed);
                      }}
                      aria-label="Rencana jumlah pesanan"
                      className="w-16 h-10 text-center rounded-lg bg-[#121722] border border-white/15 text-sm font-semibold text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="Tambah jumlah rencana"
                      className="w-10 h-10 rounded-lg bg-[#161D2B] hover:bg-[#202B40] border border-white/10 text-slate-100 flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Target Tanggal & Nama Pemesan */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="custom-target-date"
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-200 mb-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Target Tanggal (Opsional)</span>
                    </label>
                    <input
                      id="custom-target-date"
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="custom-customer-name"
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Nama Pemesan / Instansi <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="custom-customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="Nama lengkap atau instansi"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="custom-customer-wa"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Nomor WhatsApp Pemesan (Opsional)
                  </label>
                  <input
                    id="custom-customer-wa"
                    type="tel"
                    inputMode="tel"
                    value={customerWhatsApp}
                    onChange={(e) => setCustomerWhatsApp(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>

                {/* Metode Pengiriman */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-medium text-slate-200">
                    Rencana Pengiriman / Pengambilan
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {DELIVERY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const isSelected = deliveryMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDeliveryMethod(opt.id)}
                          className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 transition-colors ${
                            isSelected
                              ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-slate-50'
                              : 'bg-[#0B0E14]/75 border-white/[0.08] text-slate-400 hover:border-white/25'
                          }`}
                        >
                          <Icon className="w-4 h-4 text-[#D4AF37]" />
                          <span className="text-[11px] font-medium leading-tight">
                            {opt.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {deliveryMethod === 'pickup' ? (
                    <p className="text-xs text-slate-300 bg-[#0B0E14]/70 border border-white/[0.06] rounded-xl px-3 py-2.5">
                      Lokasi ambil: <span className="text-[#38BDF8]">{settings.storeAddress}</span>
                    </p>
                  ) : (
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="Alamat tujuan pengiriman (kota/kecamatan & jalan)"
                      aria-label="Alamat tujuan pengiriman"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                    />
                  )}
                </div>
              </div>

              {/* Kolom Kanan: Kartu Ringkasan Pesanan Custom & Aksi Kirim */}
              <aside className="lg:col-span-5 space-y-4">
                <div className="p-5 rounded-2xl bg-[#121722]/85 backdrop-blur-md border border-[#38BDF8]/25 space-y-4 shadow-xl">
                  <div className="border-b border-white/[0.08] pb-3">
                    <p className="text-xs font-semibold text-[#D4AF37]">
                      Ringkasan Pesanan Custom
                    </p>
                    <h3
                      className={`font-display text-lg sm:text-xl font-semibold mt-0.5 ${
                        resolvedProductType ? 'text-slate-50' : 'text-slate-400'
                      }`}
                    >
                      {resolvedProductType || 'Belum memilih jenis produk'}
                    </h3>
                    <p className={`text-xs mt-0.5 ${category ? 'text-[#38BDF8]' : 'text-slate-500'}`}>
                      {category || 'Pilih kategori pada Halaman 1'}
                    </p>
                  </div>

                  <dl className="space-y-2 text-xs sm:text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400 shrink-0">Ukuran / Dimensi</dt>
                      <dd className="text-slate-100 font-medium text-right">
                        {dimension.trim() || 'Sesuai konsultasi'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400 shrink-0">Nuansa Warna</dt>
                      <dd className="text-slate-100 font-medium text-right">{colorTheme}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400 shrink-0">Material</dt>
                      <dd className="text-slate-100 font-medium text-right">{material}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400 shrink-0">Rencana Jumlah</dt>
                      <dd className="text-[#EAB308] font-bold tabular-nums text-right">
                        {quantity} pcs
                      </dd>
                    </div>
                    {targetDate && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-400 shrink-0">Target Tanggal</dt>
                        <dd className="text-slate-100 font-medium tabular-nums text-right">
                          {targetDate}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400 shrink-0">Pengiriman</dt>
                      <dd className="text-slate-100 font-medium text-right">
                        {getDeliveryMethodLabel(deliveryMethod)}
                      </dd>
                    </div>
                  </dl>

                  {designDetails.trim() && (
                    <div className="p-3 rounded-xl bg-[#0B0E14]/80 border border-white/[0.06]">
                      <span className="block text-[11px] font-semibold text-[#38BDF8] mb-1">
                        Catatan Desain:
                      </span>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {designDetails}
                      </p>
                    </div>
                  )}

                  {formError && (
                    <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                      {formError}
                    </p>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="submit"
                      className="w-full h-12 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Kirim Order Custom ke WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveToDrafts}
                      className="w-full h-10 px-4 rounded-xl bg-[#161D2B] hover:bg-[#1E283B] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <BookmarkPlus className="w-4 h-4 text-[#38BDF8]" />
                      <span>Simpan ke Rekap Order</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => goToStep(2)}
                        className="h-10 px-3 rounded-xl bg-[#0B0E14]/80 hover:bg-[#161D2B] border border-white/10 text-xs font-semibold text-slate-300 inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Kembali</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleResetForm}
                        className="h-10 px-3 rounded-xl bg-[#0B0E14]/80 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-xs font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </form>
      </div>

      {/* WhatsApp Preview Modal for Custom Order */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Pesan Order Custom WhatsApp"
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] bg-[#0F141F] border border-white/15 rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0B0E14] border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-50">
                  Pratinjau Order Custom WhatsApp
                </h3>
                <p className="text-xs text-slate-400 tabular-nums">
                  Tujuan: +{settings.whatsappNumber} ({settings.storeName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Tutup pratinjau"
                className="w-9 h-9 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] border border-white/10 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Format Pesan Siap Kirim
                </span>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-sky-300"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin Pesan'}</span>
                </button>
              </div>

              <pre className="p-4 rounded-xl bg-[#0B0E14] border border-white/[0.08] text-xs sm:text-[13px] text-slate-200 font-sans whitespace-pre-wrap leading-relaxed">
                {customMessage}
              </pre>
            </div>

            <div className="px-5 py-4 bg-[#0B0E14] border-t border-white/10 space-y-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (activeDraftId) markOrderDraftSent(activeDraftId);
                }}
                className="w-full h-12 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#07140E] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Buka &amp; Kirim di WhatsApp</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
