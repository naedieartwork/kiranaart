import React, { useEffect, useState } from 'react';
import {
  Bike,
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  HelpCircle,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppUrl,
  formatRupiah,
  getDeliveryMethodLabel,
} from '../utils/formatters';

export const HowToOrderModal: React.FC = () => {
  const {
    isHowToOrderOpen,
    setIsHowToOrderOpen,
    setIsCartOpen,
    setActivePage,
    cartCount,
    settings,
    orderDrafts,
    markOrderDraftSent,
    clearOrderDrafts,
    showToast,
  } = useStore();

  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isHowToOrderOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsHowToOrderOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHowToOrderOpen, setIsHowToOrderOpen]);

  if (!isHowToOrderOpen) return null;

  const handleCopyDraft = async (draftId: string, message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(draftId);
      showToast('Format pesanan disalin ke clipboard', 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis.', 'warning');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
      onClick={() => setIsHowToOrderOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-order-title"
    >
      <div
        className="w-full sm:max-w-xl max-h-[88vh] bg-[#0F141F] border border-white/15 rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#0B0E14] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="how-to-order-title"
                className="font-display text-lg font-semibold text-slate-50"
              >
                Cara Pesan · {settings.storeName}
              </h2>
              <p className="text-[11px] text-slate-400">
                Panduan alur pemesanan WhatsApp, info workshop &amp; rekap order
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsHowToOrderOpen(false)}
            aria-label="Tutup panduan cara pesan"
            className="w-9 h-9 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Panduan Alur Pemesanan WhatsApp */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-[#D4AF37]">
              Panduan Alur Pemesanan
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  step: '01',
                  title: 'Pilih Karya & Catatan Custom',
                  desc: 'Pilih produk Ready Stock, Pre-Order beserta catatan khusus, atau susun desain di halaman Pesan Kustom.',
                },
                {
                  step: '02',
                  title: 'Periksa Keranjang',
                  desc: 'Item Ready Stock dan Pre-Order otomatis dipisahkan agar estimasi pengerjaan dan stok jelas.',
                },
                {
                  step: '03',
                  title: 'Pilih Pengiriman',
                  desc: 'Ambil langsung di workshop Sumber, kirim ekspedisi, atau kurir instan area Cirebon.',
                },
                {
                  step: '04',
                  title: 'Kirim ke WhatsApp',
                  desc: 'Format pesanan terstruktur langsung dikirim ke admin Kirana Art untuk konfirmasi.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-3 rounded-xl bg-[#121722]/90 border border-white/[0.07] space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-[#38BDF8] tabular-nums">
                      {item.step}.
                    </span>
                    <span className="text-xs font-semibold text-slate-100">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Info Pengambilan & Pengiriman Workshop */}
          <section className="p-4 rounded-xl bg-[#121722] border border-white/[0.08] space-y-3">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-slate-100">
                  Alamat Workshop &amp; Pengambilan Langsung
                </p>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  {settings.storeAddress}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span className="truncate">Ambil Toko</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span className="truncate">Ekspedisi</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Bike className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">Kurir Instan</span>
              </div>
            </div>
          </section>

          {/* 3. Rekap & Riwayat Draf Order Sesi Ini */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200">
                Riwayat &amp; Draf Order ({orderDrafts.length})
              </h3>
              <div className="flex items-center gap-3">
                {orderDrafts.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('history');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        setIsHowToOrderOpen(false);
                      }}
                      className="text-[11px] font-semibold text-[#38BDF8] hover:text-sky-300 transition-colors"
                    >
                      Buka Halaman Riwayat
                    </button>
                    <button
                      type="button"
                      onClick={clearOrderDrafts}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Bersihkan</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {orderDrafts.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#0B0E14]/70 border border-dashed border-white/10 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  Belum ada rekap order yang dibuat pada sesi ini.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {cartCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsHowToOrderOpen(false);
                        setIsCartOpen(true);
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Keranjang ({cartCount})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('custom_order');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        setIsHowToOrderOpen(false);
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-[#161E2E] hover:bg-[#1E2A40] border border-[#38BDF8]/35 text-xs font-semibold text-[#38BDF8] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                    >
                      <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Pesan Kustom</span>
                    </button>
                  )}

                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsappNumber,
                      `Halo ${settings.storeName}, saya ingin bertanya mengenai cara pemesanan produk kriya Cirebon.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-10 px-3 rounded-xl bg-[#161E2E] hover:bg-[#1E2A40] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">Tanya Admin WA</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {orderDrafts.map((draft) => {
                  const timeLabel = new Date(draft.createdAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={draft.id}
                      className="p-3.5 rounded-xl bg-[#121722] border border-white/[0.08] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-100 truncate">
                            {draft.customerName}
                            <span className="text-slate-400 font-normal">
                              {' '}
                              · {timeLabel}
                            </span>
                            {draft.isCustomOrder && (
                              <span className="text-[#38BDF8] font-medium">
                                {' '}
                                · Pesan Kustom
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {getDeliveryMethodLabel(draft.deliveryMethod)} ·{' '}
                            {draft.totalItemsCount} pcs
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                            draft.status === 'sent'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {draft.status === 'sent'
                            ? 'Terkirim ke WA'
                            : 'Menunggu Konfirmasi WA'}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 line-clamp-2">
                        {draft.itemSummaries.join(', ')}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                        <span className="text-xs font-bold text-[#EAB308] tabular-nums">
                          {draft.isCustomOrder
                            ? 'Estimasi harga via Admin'
                            : `${draft.hasStartingPrice ? 'Mulai ' : ''}${formatRupiah(
                                draft.totalEstimate
                              )}`}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyDraft(draft.id, draft.whatsappMessage)}
                            className="h-8 px-2.5 rounded-lg bg-[#1A2233] hover:bg-[#232F47] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1"
                          >
                            {copiedId === draft.id ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === draft.id ? 'Disalin' : 'Salin'}</span>
                          </button>

                          <a
                            href={draft.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => markOrderDraftSent(draft.id)}
                            className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07140E] text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <span>Kirim WA</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Footer Quick Action */}
        <div className="px-5 py-3.5 bg-[#0B0E14] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsHowToOrderOpen(false)}
            className="h-10 px-4 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] text-xs font-medium text-slate-300"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              setIsHowToOrderOpen(false);
              setIsCartOpen(true);
            }}
            className="h-10 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buka Keranjang ({cartCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
