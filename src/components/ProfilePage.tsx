import React, { useState } from 'react';
import {
  ArrowRight,
  Bike,
  Check,
  Clock,
  ExternalLink,
  HelpCircle,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  Store,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../utils/formatters';
import { MegaMendungCrestIcon, MegaMendungPattern } from './MegaMendungPattern';

export const ProfilePage: React.FC = () => {
  const { settings, setIsHowToOrderOpen, showToast } = useStore();

  const [copied, setCopied] = useState(false);

  const handleShareStore = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';

    let copySucceeded = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        copySucceeded = true;
      }
    } catch {
      copySucceeded = false;
    }

    if (!copySucceeded && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copySucceeded = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copySucceeded = false;
      }
    }

    if (copySucceeded) {
      setCopied(true);
      showToast('Tautan katalog Kirana Art disalin ke clipboard', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      showToast('Tidak dapat menyalin tautan otomatis.', 'warning');
    }
  };

  const craftLines = [
    {
      title: 'Souvenir & Gantungan Kunci',
      desc: 'Cenderamata akrilik potong laser dan gantungan kunci miniatur yang ringan, rapi, dan cocok untuk acara maupun koleksi harian.',
    },
    {
      title: 'Topeng 3D & Panca Wanda',
      desc: 'Topeng karakter tradisi Cirebon (Panji, Samba, Rumyang, Tumenggung, Klana) untuk pentas penari maupun koleksi pajangan.',
    },
    {
      title: 'Blankon Batik Mega Mendung',
      desc: 'Blankon khas Cirebon berbahan kain batik motif Mega Mendung yang nyaman dikenakan untuk acara adat, sanggar, maupun tamu kehormatan.',
    },
    {
      title: 'Plakat, Signage & Dekorasi Dinding',
      desc: 'Plakat penghargaan, papan nama, serta hiasan dinding akrilik berlapis bermotif awan Mega Mendung untuk kantor, rumah, atau galeri.',
    },
  ];

  const officialWhatsAppHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Halo *${settings.storeName}*, saya ingin bertanya seputar produk dan layanan sanggar.`
  );

  return (
    <section
      aria-label="Halaman Profil Sanggar Kirana Art"
      className="relative overflow-hidden min-h-[calc(100vh-4rem)] pb-24 md:pb-14"
    >
      {/* Hero Header with Mega Mendung Pattern */}
      <div className="relative border-b border-[#38BDF8]/15 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none select-none">
          <MegaMendungPattern className="w-full h-full opacity-[0.10]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#38BDF8]/[0.08] via-transparent to-[#D4AF37]/[0.07]" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#070B12]/65" />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-9">
          <div className="flex items-start justify-between gap-3">
            {/* Baris Identitas: Logo + Label + Judul */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-xl bg-[#111724]/90 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
                <MegaMendungCrestIcon className="w-7 h-5" />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium text-[#38BDF8] truncate mb-0.5">
                  Profil Sanggar &amp; Galeri Kriya Cirebon
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-50 leading-tight truncate">
                  {settings.storeName}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={handleShareStore}
              aria-label="Bagikan Toko"
              title="Bagikan Toko"
              className={`inline-flex items-center justify-center w-11 h-11 rounded-xl border backdrop-blur-md transition-colors shrink-0 shadow-[0_6px_20px_rgba(0,0,0,0.35)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                copied
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                  : 'bg-[#131926]/80 hover:bg-[#1B2436]/90 border-white/[0.12] hover:border-[#38BDF8]/40 text-[#38BDF8]'
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Paragraf Deskripsi Lebar Penuh (1 Kolom) */}
          <p className="w-full mt-3.5 text-xs sm:text-sm text-slate-300/90 leading-relaxed">
            {settings.storeName} menghadirkan karya seni kriya khas Cirebon yang memadukan motif Mega
            Mendung dan tradisi topeng—mulai dari souvenir dan gantungan kunci, dekoratif serta
            pernak-pernik akrilik motif Mega Mendung, topeng 3D berbahan cetakan resin, hingga Topeng
            Panca Wanda untuk kebutuhan pentas para penari maupun koleksi dekoratif.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {/* Lini Karya Kirana Art */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#111622]/85 backdrop-blur-md border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-100">
              Lini Karya &amp; Spesialisasi
            </h2>
            <span className="text-[11px] font-medium text-[#EAB308] whitespace-nowrap">
              Cirebon Craft
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {craftLines.map((item) => (
              <div
                key={item.title}
                className="p-3.5 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] space-y-1"
              >
                <h3 className="text-xs sm:text-sm font-semibold text-[#38BDF8]">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Workshop & Galeri + Jam Operasional + Kontak Resmi */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#111622]/85 backdrop-blur-md border border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#EAB308] flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Workshop, Jam Buka &amp; Kontak Resmi
              </h2>
              <p className="text-[11px] text-slate-400">
                Lokasi produksi, jam layanan sanggar, serta saluran komunikasi resmi
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <div className="p-3.5 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200 mb-1">Alamat Workshop</p>
                <p className="text-xs text-slate-300 leading-relaxed">{settings.storeAddress}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#EAB308] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200 mb-1">Jam Operasional</p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Senin &ndash; Sabtu, 09.00 &ndash; 17.00 WIB
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Kunjungan workshop &amp; pengambilan pesanan sesuai jam buka
                </p>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200">
                  Kontak Resmi WhatsApp Sanggar
                </p>
                <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                  +{settings.whatsappNumber}
                </p>
                {settings.storeNotes && (
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    {settings.storeNotes}
                  </p>
                )}
              </div>
            </div>

            <a
              href={officialWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Hubungi via WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>

        {/* Ringkasan Alur Konfirmasi & Pengiriman WhatsApp + Tautan Ringan Cara Pesan */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#111622]/85 backdrop-blur-md border border-white/[0.08] space-y-4">
          <div className="flex items-start gap-2.5">
            <MessageCircle className="w-4 h-4 text-[#38BDF8] shrink-0 mt-1" />
            <div className="space-y-1">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-100">
                Konfirmasi &amp; Pengiriman via WhatsApp
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Seluruh pesanan dari Katalog maupun Order Custom diteruskan dalam format ringkas ke
                WhatsApp admin {settings.storeName} untuk konfirmasi stok, estimasi produksi, ongkos
                kirim, dan detail desain sebelum pengerjaan dimulai.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] flex items-center gap-2.5">
              <Store className="w-4 h-4 text-[#EAB308] shrink-0" />
              <span className="text-xs text-slate-200">Ambil di Workshop</span>
            </div>
            <div className="p-3 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span className="text-xs text-slate-200">Kirim Ekspedisi Nasional</span>
            </div>
            <div className="p-3 rounded-xl bg-[#0B0E14]/75 border border-white/[0.06] flex items-center gap-2.5">
              <Bike className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-slate-200">Kurir Instan Cirebon</span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs text-slate-400">
              Ingin melihat langkah pemesanan selengkapnya?
            </span>

            <button
              type="button"
              onClick={() => setIsHowToOrderOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#38BDF8] hover:text-[#7DD3FC] transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Buka Panduan Cara Pesan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
