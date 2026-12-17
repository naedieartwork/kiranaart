import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  History,
  Info,
  MapPin,
  MessageCircle,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { OrderDraftRecord } from '../types/catalog';
import {
  buildWhatsAppUrl,
  formatRupiah,
  getDeliveryMethodLabel,
} from '../utils/formatters';
import { MegaMendungPattern } from './MegaMendungPattern';

type HistoryFilter = 'all' | 'catalog' | 'custom';

function getOrderTypeLabel(draft: OrderDraftRecord): string {
  if (draft.isCustomOrder) return 'Order Custom';
  if (draft.readyStockCount > 0 && draft.preOrderCount > 0) {
    return 'Katalog Ready Stock & Pre-Order';
  }
  if (draft.preOrderCount > 0) {
    return 'Katalog Pre-Order';
  }
  return 'Katalog Ready Stock';
}

function formatHistoryDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const dateStr = date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dateStr} · ${timeStr} WIB`;
}

export const OrderHistoryPage: React.FC = () => {
  const {
    orderDrafts,
    settings,
    markOrderDraftSent,
    deleteOrderDraft,
    clearOrderDrafts,
    showToast,
  } = useStore();

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [selectedDraft, setSelectedDraft] = useState<OrderDraftRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    if (!selectedDraft) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDraft(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedDraft]);

  const filteredHistory = useMemo(() => {
    if (filter === 'catalog') return orderDrafts.filter((item) => !item.isCustomOrder);
    if (filter === 'custom') return orderDrafts.filter((item) => Boolean(item.isCustomOrder));
    return orderDrafts;
  }, [orderDrafts, filter]);

  const handleCopyMessage = async (draftId: string, message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(draftId);
      showToast('Pesan pesanan disalin ke clipboard', 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Tidak dapat menyalin otomatis.', 'warning');
    }
  };

  const getResendWhatsAppUrl = (draft: OrderDraftRecord): string => {
    if (draft.whatsappMessage) {
      return buildWhatsAppUrl(settings.whatsappNumber, draft.whatsappMessage);
    }
    return draft.whatsappUrl;
  };

  return (
    <section
      aria-label="Halaman Riwayat Pesanan Kirana Art"
      className="relative overflow-hidden min-h-[calc(100vh-4rem)] pb-24 md:pb-14"
    >
      {/* Header Banner */}
      <div className="relative border-b border-[#38BDF8]/15 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none select-none">
          <MegaMendungPattern className="w-full h-full opacity-[0.10]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#38BDF8]/[0.08] via-transparent to-[#D4AF37]/[0.07]" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#070B12]/65" />
        </div>

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#38BDF8] mb-1">
                Rekap Transaksi Perangkat · {settings.storeName}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50 leading-tight">
                Riwayat Pesanan
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1.5 max-w-xl leading-relaxed">
                Daftar pesanan katalog dan Order Custom yang pernah dibuat atau dikirim ke WhatsApp
                dari perangkat ini.
              </p>
            </div>

            {orderDrafts.length > 0 && (
              <div className="shrink-0">
                {confirmClearAll ? (
                  <div className="inline-flex items-center gap-2 p-1.5 rounded-lg bg-[#121722] border border-rose-500/35">
                    <span className="text-[11px] text-rose-300 px-1.5">Hapus semua?</span>
                    <button
                      type="button"
                      onClick={() => {
                        clearOrderDrafts();
                        setConfirmClearAll(false);
                        setSelectedDraft(null);
                      }}
                      className="h-8 px-2.5 rounded-md bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="h-8 px-2.5 rounded-md bg-[#1A2233] hover:bg-[#232F47] text-slate-300 text-xs font-medium transition-colors"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#121722] hover:bg-[#192132] border border-white/10 text-xs font-medium text-slate-300 hover:text-rose-300 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Bersihkan Riwayat</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Body */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {/* Honest WhatsApp Confirmation Info */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#111724] border border-[#38BDF8]/25 text-xs text-slate-300 leading-relaxed">
          <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
          <span>
            Status riwayat mencatat proses pengiriman pesan dari perangkat ini. Pembaruan harga
            final, progres produksi, maupun resi pengiriman dikonfirmasi langsung oleh admin{' '}
            {settings.storeName} melalui WhatsApp.
          </span>
        </div>

        {orderDrafts.length === 0 ? (
          <div className="rounded-2xl bg-[#111622]/85 border border-white/[0.08] px-6 py-14 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#161E2E] border border-[#38BDF8]/25 flex items-center justify-center text-[#38BDF8] mb-4">
              <History className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-100 mb-2">
              Belum Ada Riwayat Pesanan
            </h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
              Pesanan katalog atau Order Custom yang Anda buat dan kirim ke WhatsApp akan otomatis
              tersimpan di halaman ini agar mudah dicek atau dikirim ulang kapan saja.
            </p>
          </div>
        ) : (
          <>
            {/* Filter Tabs */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div
                role="tablist"
                aria-label="Filter jenis riwayat pesanan"
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#121722] border border-white/[0.08]"
              >
                {[
                  { id: 'all' as const, label: `Semua (${orderDrafts.length})` },
                  {
                    id: 'catalog' as const,
                    label: `Katalog (${orderDrafts.filter((d) => !d.isCustomOrder).length})`,
                  },
                  {
                    id: 'custom' as const,
                    label: `Order Custom (${orderDrafts.filter((d) => d.isCustomOrder).length})`,
                  },
                ].map((tab) => {
                  const isActive = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setFilter(tab.id)}
                      className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#38BDF8] text-[#0B0E14] font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="rounded-xl bg-[#111622]/70 border border-white/[0.08] px-6 py-10 text-center">
                <p className="text-sm text-slate-300">
                  Belum ada riwayat pada kategori ini.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredHistory.map((draft) => {
                  const isSent = draft.status === 'sent';
                  const orderTypeLabel = getOrderTypeLabel(draft);
                  const resendUrl = getResendWhatsAppUrl(draft);

                  return (
                    <article
                      key={draft.id}
                      className="p-4 sm:p-5 rounded-2xl bg-[#111622]/90 border border-white/[0.08] space-y-3.5"
                    >
                      {/* Top Row: Order Type + Time + Status Badge */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center flex-wrap gap-2 text-xs">
                            <span
                              className={`font-semibold ${
                                draft.isCustomOrder ? 'text-[#EAB308]' : 'text-[#38BDF8]'
                              }`}
                            >
                              {orderTypeLabel}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              &middot;
                            </span>
                            <span className="text-slate-400 tabular-nums">
                              {formatHistoryDateTime(draft.createdAt)}
                            </span>
                          </div>

                          <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                            {draft.customerName}
                            <span className="text-xs font-normal text-slate-400">
                              {' '}
                              &middot; {getDeliveryMethodLabel(draft.deliveryMethod)} &middot;{' '}
                              {draft.totalItemsCount} pcs
                            </span>
                          </h2>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                              isSent
                                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                                : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                            }`}
                          >
                            {isSent ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {isSent
                                ? 'Terkirim ke WhatsApp'
                                : 'Menunggu Balasan / Konfirmasi WA'}
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Item / Spec Summary */}
                      <div className="p-3 rounded-xl bg-[#0B0E14]/70 border border-white/[0.06] space-y-1.5">
                        <ul className="space-y-1 text-xs sm:text-sm text-slate-200">
                          {draft.itemSummaries.map((summary, idx) => (
                            <li key={`${draft.id}_item_${idx}`} className="leading-snug">
                              &bull; {summary}
                            </li>
                          ))}
                        </ul>
                        <p className="text-xs font-semibold text-[#EAB308] tabular-nums pt-1">
                          {draft.isCustomOrder
                            ? 'Estimasi harga dikonfirmasi via WhatsApp Admin'
                            : `Estimasi Total: ${
                                draft.hasStartingPrice ? 'Mulai dari ' : ''
                              }${formatRupiah(draft.totalEstimate)}`}
                        </p>
                      </div>

                      {/* Honest WA Note + Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                        <p className="text-[11px] text-slate-400 leading-snug">
                          Pembaruan produksi/pengiriman dikonfirmasi langsung melalui WhatsApp{' '}
                          {settings.storeName}.
                        </p>

                        <div className="flex items-center flex-wrap gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedDraft(draft)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#161E2E] hover:bg-[#1F2A40] border border-white/10 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span>Lihat Detail</span>
                          </button>

                          <a
                            href={resendUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => markOrderDraftSent(draft.id)}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07140E] text-xs font-bold transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Kirim Ulang ke WhatsApp</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>

                          <button
                            type="button"
                            onClick={() => deleteOrderDraft(draft.id)}
                            aria-label={`Hapus riwayat pesanan ${draft.customerName}`}
                            title="Hapus riwayat ini"
                            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#161E2E] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/35 text-slate-400 hover:text-rose-300 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Order History Detail Modal */}
      {selectedDraft && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setSelectedDraft(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-detail-title"
        >
          <div
            className="w-full sm:max-w-lg max-h-[88vh] bg-[#0F141F] border border-white/15 rounded-t-2xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#0B0E14] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#38BDF8]">
                  {getOrderTypeLabel(selectedDraft)}
                </p>
                <h2
                  id="history-detail-title"
                  className="font-display text-lg font-semibold text-slate-50 truncate"
                >
                  Detail Pesanan · {selectedDraft.customerName}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDraft(null)}
                aria-label="Tutup detail pesanan"
                className="w-9 h-9 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs text-slate-400 tabular-nums">
                  {formatHistoryDateTime(selectedDraft.createdAt)}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                    selectedDraft.status === 'sent'
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                  }`}
                >
                  {selectedDraft.status === 'sent' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {selectedDraft.status === 'sent'
                      ? 'Terkirim ke WhatsApp'
                      : 'Menunggu Balasan / Konfirmasi WA'}
                  </span>
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#121722] border border-white/[0.08] space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Pengiriman</span>
                  <span className="font-medium text-slate-100 text-right">
                    {getDeliveryMethodLabel(selectedDraft.deliveryMethod)}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-slate-400 shrink-0 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Alamat</span>
                  </span>
                  <span className="text-slate-200 text-right leading-relaxed">
                    {selectedDraft.address || settings.storeAddress}
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-1.5 border-t border-white/[0.06]">
                  <span className="text-slate-400">Total Item</span>
                  <span className="font-semibold text-slate-100 tabular-nums">
                    {selectedDraft.totalItemsCount} pcs
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-400">Estimasi Biaya</span>
                  <span className="font-bold text-[#EAB308] tabular-nums">
                    {selectedDraft.isCustomOrder
                      ? 'Konfirmasi via Admin WA'
                      : `${selectedDraft.hasStartingPrice ? 'Mulai ' : ''}${formatRupiah(
                          selectedDraft.totalEstimate
                        )}`}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Pesan Pesanan WhatsApp
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyMessage(selectedDraft.id, selectedDraft.whatsappMessage)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-sky-300 transition-colors"
                  >
                    {copiedId === selectedDraft.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === selectedDraft.id ? 'Tersalin' : 'Salin Pesan'}</span>
                  </button>
                </div>
                <pre className="p-3.5 rounded-xl bg-[#0B0E14] border border-white/[0.08] text-xs text-slate-200 font-sans whitespace-pre-wrap leading-relaxed">
                  {selectedDraft.whatsappMessage}
                </pre>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Catatan: Seluruh konfirmasi stok, revisi desain, jadwal produksi, dan pengiriman
                dilanjutkan langsung lewat percakapan WhatsApp resmi {settings.storeName}.
              </p>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-[#0B0E14] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedDraft(null)}
                className="h-10 px-4 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] text-xs font-medium text-slate-300"
              >
                Tutup
              </button>

              <a
                href={getResendWhatsAppUrl(selectedDraft)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => markOrderDraftSent(selectedDraft.id)}
                className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07140E] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Kirim Ulang ke WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
