import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CartItem, CheckoutFormData, DeliveryMethod } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatRupiah,
} from '../utils/formatters';
import { ResilientImage } from './ResilientImage';

const DELIVERY_OPTIONS: Array<{
  id: DeliveryMethod;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'pickup',
    title: 'Ambil di Workshop/Toko',
    subtitle: 'Tanpa ongkos kirim · Cek langsung',
    icon: Store,
  },
  {
    id: 'expedition',
    title: 'Kirim Ekspedisi (JNE/J&T/dll)',
    subtitle: 'Pengiriman luar kota & seluruh Indonesia',
    icon: Truck,
  },
  {
    id: 'instant',
    title: 'Kurir Instan',
    subtitle: 'Antar cepat area Cirebon & sekitarnya',
    icon: Bike,
  },
];

export const CartDrawer: React.FC = () => {
  const {
    cart,
    readyStockCartItems,
    preOrderCartItems,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartItemQuantity,
    removeCartItem,
    clearCart,
    recordOrderDraft,
    markOrderDraftSent,
    settings,
    userProfile,
    showToast,
  } = useStore();

  const [form, setForm] = useState<CheckoutFormData>({
    customerName: userProfile?.name ?? '',
    customerWhatsApp: userProfile?.whatsapp ?? '',
    deliveryMethod: 'expedition',
    address: '',
    additionalNotes: '',
  });
  const [formError, setFormError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // State transisi animasi geser buka-tutup CartDrawer
  const [isRendered, setIsRendered] = useState(isCartOpen);
  const [isOpen, setIsOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const handleClose = useCallback(() => {
    setIsCartOpen(false);
  }, [setIsCartOpen]);

  useEffect(() => {
    if (isCartOpen) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setIsRendered(true);
      const raf = window.requestAnimationFrame(() => {
        setIsOpen(true);
      });
      return () => window.cancelAnimationFrame(raf);
    } else if (isRendered) {
      setIsOpen(false);
      closeTimerRef.current = window.setTimeout(() => {
        setIsRendered(false);
        closeTimerRef.current = null;
      }, 280);
      return () => {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current);
        }
      };
    }
  }, [isCartOpen, isRendered]);

  useEffect(() => {
    if (!userProfile) return;
    setForm((prev) => ({
      ...prev,
      customerName: prev.customerName.trim() ? prev.customerName : userProfile.name,
      customerWhatsApp: prev.customerWhatsApp?.trim()
        ? prev.customerWhatsApp
        : userProfile.whatsapp,
    }));
  }, [userProfile]);

  useEffect(() => {
    if (!isOpen) {
      setPreviewOpen(false);
      setActiveDraftId(null);
      setFormError('');
      return;
    }
    if (userProfile) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName.trim() ? prev.customerName : userProfile.name,
        customerWhatsApp: prev.customerWhatsApp?.trim()
          ? prev.customerWhatsApp
          : userProfile.whatsapp,
      }));
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose, userProfile]);

  const hasStartingPrice = useMemo(
    () => cart.some((item) => item.pricingType === 'starting_from'),
    [cart]
  );

  const generatedMessage = useMemo(
    () => buildWhatsAppOrderMessage(cart, form, settings),
    [cart, form, settings]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(settings.whatsappNumber, generatedMessage),
    [settings.whatsappNumber, generatedMessage]
  );

  if (!isRendered) return null;

  const handleProceedPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) {
      setFormError('Mohon isi nama pemesan terlebih dahulu.');
      return;
    }
    if (form.deliveryMethod !== 'pickup' && !form.address.trim()) {
      setFormError('Mohon isi alamat pengiriman untuk metode kirim yang dipilih.');
      return;
    }
    setFormError('');

    const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    const draftId = recordOrderDraft({
      customerName: form.customerName.trim(),
      deliveryMethod: form.deliveryMethod,
      address:
        form.deliveryMethod === 'pickup'
          ? settings.storeAddress
          : form.address.trim(),
      totalItemsCount,
      readyStockCount: readyStockCartItems.length,
      preOrderCount: preOrderCartItems.length,
      totalEstimate: cartSubtotal,
      hasStartingPrice,
      additionalNotes: form.additionalNotes.trim() || undefined,
      itemSummaries: cart.map((item) => {
        const varText = [item.variantModel?.trim(), item.variantColor?.trim()]
          .filter(Boolean)
          .join(' · ');
        return `${item.productName}${varText ? ` [${varText}]` : ''} (${item.quantity} pcs)`;
      }),
      items: cart.map((item) => ({
        product_id: item.productId,
        product_name: item.productName,
        quantity: item.quantity,
        price: item.unitPrice,
        variant_id: item.variantId ?? null,
        model: item.variantModel ?? null,
        color: item.variantColor ?? null,
        custom_note: item.customNote.trim() || null,
      })),
      whatsappMessage: generatedMessage,
      whatsappUrl,
      status: 'draft',
    });
    setActiveDraftId(draftId);
    setPreviewOpen(true);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(generatedMessage);
      setCopied(true);
      showToast('Teks pesanan disalin ke clipboard', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis, silakan salin manual.', 'warning');
    }
  };

  const renderCartItemRow = (item: CartItem, index = 0) => {
    const minQty = item.availabilityType === 'pre_order' ? Math.max(1, item.minOrder) : 1;
    const isMaxStock =
      item.availabilityType === 'ready_stock' &&
      item.maxStock > 0 &&
      item.quantity >= item.maxStock;

    // Stagger delay halus (maksimal 180ms agar transisi masuk terasa cepat & responsif)
    const staggerDelay = `${Math.min(index * 45, 180)}ms`;

    return (
      <div
        key={item.cartItemId}
        style={{ animationDelay: staggerDelay }}
        className="cart-item-enter p-3 rounded-xl bg-[#121722]/90 border border-white/[0.07] flex gap-3 transition-colors hover:border-white/15"
      >
        <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#0B0E14] shrink-0 border border-white/[0.06]">
          <ResilientImage
            src={item.productImage}
            alt={item.productName}
            fallbackLabel={item.productName}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-100 leading-snug line-clamp-2">
              {item.productName}
            </h4>
            <button
              type="button"
              onClick={() => removeCartItem(item.cartItemId)}
              aria-label={`Hapus ${item.productName}`}
              className="p-1.5 -mt-1 -mr-1 text-slate-500 hover:text-rose-400 active:scale-90 transition-all duration-150 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs font-medium text-[#EAB308] tabular-nums mt-0.5">
            {item.pricingType === 'starting_from' ? 'Mulai ' : ''}
            {formatRupiah(item.unitPrice)} / pcs
            {item.availabilityType === 'pre_order' && (
              <span className="text-slate-400 font-normal"> · Est. {item.estimatedDays} hari</span>
            )}
          </p>

          {(item.variantModel || item.variantColor) && (
            <p className="mt-1 text-[11px] font-medium text-[#38BDF8]">
              Varian:{' '}
              <span className="text-slate-200">
                {[item.variantModel?.trim(), item.variantColor?.trim()]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </p>
          )}

          {item.customNote && (
            <p className="mt-1.5 text-xs text-slate-300 bg-[#0B0E14]/70 rounded-md px-2.5 py-1.5 border border-white/[0.05] break-words">
              <span className="text-[#38BDF8] font-medium">Custom:</span> {item.customNote}
            </p>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateCartItemQuantity(item.cartItemId, item.quantity - 1)}
                disabled={item.quantity <= minQty}
                aria-label="Kurangi jumlah"
                className="w-8 h-8 rounded-md bg-[#182030] hover:bg-[#212C42] active:scale-90 disabled:opacity-40 disabled:active:scale-100 border border-white/[0.08] text-slate-200 flex items-center justify-center transition-all duration-150"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center text-xs font-semibold text-slate-100 tabular-nums">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => updateCartItemQuantity(item.cartItemId, item.quantity + 1)}
                disabled={isMaxStock}
                aria-label="Tambah jumlah"
                className="w-8 h-8 rounded-md bg-[#182030] hover:bg-[#212C42] active:scale-90 disabled:opacity-40 disabled:active:scale-100 border border-white/[0.08] text-slate-200 flex items-center justify-center transition-all duration-150"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-xs sm:text-sm font-semibold text-slate-100 tabular-nums">
              {item.pricingType === 'starting_from' ? 'Est. ' : ''}
              {formatRupiah(item.unitPrice * item.quantity)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm cart-drawer-backdrop ${
        isOpen ? 'is-open pointer-events-auto' : 'pointer-events-none'
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keranjang Belanja"
    >
      <div
        className={`w-full max-w-lg h-full bg-[#0D111A] border-l border-white/10 flex flex-col shadow-2xl cart-drawer-panel ${
          isOpen ? 'is-open' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0 bg-[#090D15]/80 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            {previewOpen ? (
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Kembali ke form keranjang"
                className="p-1.5 -ml-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] active:scale-95 transition-all duration-150"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
            )}
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-50">
              {previewOpen ? 'Pratinjau Pesanan WhatsApp' : 'Keranjang Pesanan'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup keranjang"
            className="w-9 h-9 rounded-lg bg-[#141A26] hover:bg-[#1D2536] active:scale-95 border border-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition-all duration-150"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {cart.length === 0 ? (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-4 cart-subview-enter">
              <div className="w-14 h-14 rounded-2xl bg-[#131926] border border-white/[0.08] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-slate-400" />
              </div>
              <p className="font-display text-lg font-medium text-slate-200 mb-1.5">
                Keranjang Anda Masih Kosong
              </p>
              <p className="text-sm text-slate-400 max-w-xs mb-5">
                Pilih produk kriya, souvenir, blankon, atau plakat signage di katalog untuk mulai memesan.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.98] text-[#0B0E14] text-sm font-semibold transition-all duration-150 shadow-md"
              >
                Lihat Katalog Produk
              </button>
            </div>
          ) : previewOpen ? (
            <div key="preview-view" className="cart-subview-enter space-y-5">
              <div className="p-4 rounded-xl bg-[#121722] border border-[#38BDF8]/30">
                <p className="text-xs font-medium text-[#38BDF8] mb-1">
                  Nomor WhatsApp Tujuan
                </p>
                <p className="text-sm font-semibold text-slate-100 tabular-nums">
                  +{settings.whatsappNumber} ({settings.storeName})
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Format Pesan Siap Kirim
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-sky-300 active:scale-95 transition-all duration-150"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Tersalin' : 'Salin Pesan'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-xl bg-[#0B0E14] border border-white/[0.08] text-xs sm:text-[13px] text-slate-200 font-sans whitespace-pre-wrap leading-relaxed">
                  {generatedMessage}
                </pre>
              </div>

              <div className="space-y-2.5 pt-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (activeDraftId) markOrderDraftSent(activeDraftId);
                  }}
                  className="w-full h-12 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#07140E] text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 shadow-lg"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Buka &amp; Kirim di WhatsApp</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    if (activeDraftId) markOrderDraftSent(activeDraftId);
                    clearCart();
                    setPreviewOpen(false);
                    handleClose();
                    showToast('Keranjang telah dikosongkan. Terima kasih!', 'success');
                  }}
                  className="w-full h-10 px-4 rounded-lg bg-[#141A26] hover:bg-[#1C2434] active:scale-[0.98] border border-white/[0.08] text-xs font-medium text-slate-300 transition-all duration-150"
                >
                  Sudah Terkirim · Kosongkan Keranjang
                </button>
              </div>
            </div>
          ) : (
            <div key="cart-form-view" className="cart-subview-enter space-y-6">
              {/* Group 1: Ready Stock Items */}
              {readyStockCartItems.length > 0 && (
                <section aria-label="Item Ready Stock" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
                      <PackageCheck className="w-4 h-4" />
                      <span>Item Ready Stock</span>
                    </h3>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {readyStockCartItems.length} item
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {readyStockCartItems.map((item, index) => renderCartItemRow(item, index))}
                  </div>
                </section>
              )}

              {/* Group 2: Pre-Order Items */}
              {preOrderCartItems.length > 0 && (
                <section aria-label="Item Pre-Order" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <Clock className="w-4 h-4" />
                      <span>Item Pre-Order</span>
                    </h3>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {preOrderCartItems.length} item
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {preOrderCartItems.map((item, index) =>
                      renderCartItemRow(item, readyStockCartItems.length + index)
                    )}
                  </div>
                </section>
              )}

              {/* Customer & Delivery Form */}
              <form
                id="whatsapp-checkout-form"
                onSubmit={handleProceedPreview}
                className="pt-4 border-t border-white/[0.08] space-y-4"
              >
                <h3 className="text-sm font-semibold text-slate-100">
                  Data Pemesan &amp; Pengiriman
                </h3>

                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nama Pemesan <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    required
                    value={form.customerName}
                    onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                    placeholder="Masukkan nama lengkap Anda"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#121722] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-whatsapp"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nomor WhatsApp Pemesan (Opsional)
                  </label>
                  <input
                    id="customer-whatsapp"
                    type="tel"
                    inputMode="tel"
                    value={form.customerWhatsApp ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, customerWhatsApp: e.target.value }))
                    }
                    placeholder="Contoh: 081234567890"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#121722] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8]/60 transition-colors"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-300 mb-2">
                    Pilihan Pengiriman
                  </span>
                  <div className="space-y-2">
                    {DELIVERY_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      const isSelected = form.deliveryMethod === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() =>
                            setForm((f) => ({ ...f, deliveryMethod: option.id }))
                          }
                          className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 active:scale-[0.99] transition-all duration-150 ${
                            isSelected
                              ? 'bg-[#38BDF8]/10 border-[#38BDF8]/60 text-slate-50 shadow-sm'
                              : 'bg-[#121722] border-white/[0.08] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-[#38BDF8] text-[#0B0E14]'
                                : 'bg-[#182030] text-slate-400'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-semibold truncate">
                              {option.title}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {option.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {form.deliveryMethod === 'pickup' ? (
                  <div className="p-3 rounded-xl bg-[#121722] border border-white/[0.07] text-xs text-slate-300">
                    <span className="block font-semibold text-[#38BDF8] mb-0.5">
                      Alamat Pengambilan Workshop:
                    </span>
                    <span>{settings.storeAddress}</span>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="delivery-address"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      Alamat Pengiriman <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      id="delivery-address"
                      rows={2}
                      required
                      value={form.address}
                      onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                      placeholder="Jalan, nomor rumah, kecamatan, kota/kabupaten, kode pos"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#121722] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60 resize-none transition-colors"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="additional-notes"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Catatan Pembelian / Custom (Opsional)
                  </label>
                  <textarea
                    id="additional-notes"
                    rows={3}
                    value={form.additionalNotes}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, additionalNotes: e.target.value }))
                    }
                    placeholder="Contoh: Karakter Topeng Klana / Panji, warna biru Mega Mendung, ukuran, atau tulisan custom..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#121722] border border-white/[0.1] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60 resize-none transition-colors"
                  />
                </div>

                {formError && (
                  <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                    {formError}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {/* Sticky Footer Summary (only when cart has items & not in preview mode) */}
        {cart.length > 0 && !previewOpen && (
          <div className="px-5 py-4 border-t border-white/[0.08] bg-[#0B0E14] shrink-0 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm text-slate-400">
                Estimasi Total ({cart.reduce((s, i) => s + i.quantity, 0)} pcs)
              </span>
              <span className="text-base sm:text-lg font-bold text-[#EAB308] tabular-nums">
                {hasStartingPrice ? 'Mulai dari ' : ''}
                {formatRupiah(cartSubtotal)}
              </span>
            </div>

            <button
              type="submit"
              form="whatsapp-checkout-form"
              className="w-full h-12 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] active:scale-[0.98] text-[#0B0E14] text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] shadow-lg"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim Pesanan ke WhatsApp</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
