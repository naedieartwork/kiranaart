import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import {
  isBase64DataImageUrl,
  isSupabaseConfigured,
  isTemporaryBlobUrl,
  uploadImageToKiranaMedia,
} from '../services/supabaseClient';
import {
  BANNER_CATEGORIES,
  BannerCategory,
  EventBannerSlide,
  EventBannerSlideInput,
} from '../types/catalog';
import {
  convertDataImageUrlToWebPBlob,
  formatFileSize,
} from '../utils/imageCompression';
import { ImageCropModal } from './ImageCropModal';
import { ResilientImage } from './ResilientImage';

interface BannerFormProps {
  initialSlide?: EventBannerSlide | null;
  isSaving?: boolean;
  onCancel: () => void;
  onSave: (input: EventBannerSlideInput) => void | Promise<void>;
}

export const BannerForm: React.FC<BannerFormProps> = ({
  initialSlide,
  isSaving = false,
  onCancel,
  onSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const createdObjectUrlsRef = useRef<Set<string>>(new Set());

  const [category, setCategory] = useState<BannerCategory>(
    initialSlide?.category ?? 'Pameran'
  );
  const [title, setTitle] = useState(initialSlide?.title ?? '');
  const [description, setDescription] = useState(initialSlide?.description ?? '');
  const [locationOrDate, setLocationOrDate] = useState(
    initialSlide?.locationOrDate ?? ''
  );
  const [imageUrl, setImageUrl] = useState(initialSlide?.imageUrl ?? '');
  const [pendingImageBlob, setPendingImageBlob] = useState<Blob | null>(null);
  const [isActive, setIsActive] = useState<boolean>(initialSlide?.isActive ?? true);

  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [compressionNote, setCompressionNote] = useState<string>('');
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const urlSet = createdObjectUrlsRef.current;
    return () => {
      urlSet.forEach((url) => URL.revokeObjectURL(url));
      urlSet.clear();
    };
  }, []);

  const revokePreviewUrlIfOwned = (url: string) => {
    if (createdObjectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      createdObjectUrlsRef.current.delete(url);
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Mohon pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }
    setError('');
    setPendingCropFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploadingBanner) return;

    if (!title.trim()) {
      setError('Judul slide banner wajib diisi.');
      return;
    }
    if (!description.trim()) {
      setError('Deskripsi singkat 1–2 baris wajib diisi.');
      return;
    }

    let finalImageUrl = imageUrl.trim();
    if (!finalImageUrl && !pendingImageBlob) {
      setError('Mohon unggah foto dokumentasi atau acara terlebih dahulu.');
      return;
    }

    // Unggah foto baru (atau konversi foto base64 lama) ke Supabase Storage "kirana-media"
    if (pendingImageBlob || isBase64DataImageUrl(finalImageUrl)) {
      if (!isSupabaseConfigured) {
        setError(
          'Konfigurasi Supabase belum aktif. Upload foto banner membutuhkan bucket Storage kirana-media.'
        );
        return;
      }

      setIsUploadingBanner(true);
      setError('');
      try {
        const blobToUpload = pendingImageBlob
          ? pendingImageBlob
          : await convertDataImageUrlToWebPBlob(finalImageUrl, 1080, 0.82);

        const publicUrl = await uploadImageToKiranaMedia(blobToUpload, 'banners');
        revokePreviewUrlIfOwned(finalImageUrl);
        finalImageUrl = publicUrl;
        setImageUrl(publicUrl);
        setPendingImageBlob(null);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto banner ke bucket kirana-media.';
        setError(message);
        setIsUploadingBanner(false);
        return;
      } finally {
        setIsUploadingBanner(false);
      }
    }

    if (!finalImageUrl || isTemporaryBlobUrl(finalImageUrl) || isBase64DataImageUrl(finalImageUrl)) {
      setError('URL publik foto banner belum valid. Silakan pilih ulang foto dan simpan.');
      return;
    }

    await onSave({
      category,
      title: title.trim(),
      description: description.trim(),
      locationOrDate: locationOrDate.trim(),
      imageUrl: finalImageUrl,
      isActive,
    });
  };

  const isBusy = isSaving || isUploadingBanner;

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-[#38BDF8] disabled:opacity-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Banner</span>
          </button>
          <span className="text-xs font-semibold text-[#D4AF37]">
            {initialSlide ? 'Edit Slide Banner' : 'Tambah Slide Banner'}
          </span>
        </div>

        {/* Category Selector */}
        <div>
          <span className="block text-xs font-medium text-slate-200 mb-1.5">
            Kategori Slide
          </span>
          <div className="grid grid-cols-3 gap-2">
            {BANNER_CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setCategory(cat)}
                  className={`h-10 px-2.5 rounded-lg border text-xs font-semibold transition-colors truncate ${
                    selected
                      ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14]'
                      : 'bg-[#0B0E14] border-white/15 text-slate-300 hover:border-white/30'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Photo Upload with Crop, WebP Compression & Storage Upload */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-medium text-slate-200">
              Foto Acara / Pameran / Workshop <span className="text-rose-400">*</span>
            </label>
            <span className="text-[11px] text-slate-400">
              Rasio ideal 16:9 · Otomatis WebP &amp; Storage
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
          />

          {imageUrl ? (
            <div className="rounded-xl overflow-hidden bg-[#0B0E14] border border-white/15">
              <div className="relative aspect-[16/9] max-h-56 w-full bg-[#090C12]">
                <ResilientImage
                  src={imageUrl}
                  alt={title || 'Pratinjau slide banner'}
                  fallbackLabel={title || 'Pratinjau Banner'}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                <div className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                  {compressionNote ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="tabular-nums">{compressionNote}</span>
                    </>
                  ) : (
                    <span className="text-slate-400">Foto siap ditampilkan di Beranda</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] disabled:opacity-50 border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Ganti Foto</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      revokePreviewUrlIfOwned(imageUrl);
                      setImageUrl('');
                      setPendingImageBlob(null);
                      setCompressionNote('');
                    }}
                    aria-label="Hapus foto slide"
                    className="h-8 px-2.5 rounded-lg bg-[#161D2B] hover:bg-rose-500/20 disabled:opacity-50 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-8 px-4 rounded-xl bg-[#0B0E14]/80 hover:bg-[#101622] disabled:opacity-50 border border-dashed border-white/20 hover:border-[#38BDF8]/60 flex flex-col items-center justify-center gap-2 text-center transition-colors"
            >
              <div className="w-10 h-10 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center">
                <ImagePlus className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-200">
                Pilih Foto dari Perangkat
              </span>
              <span className="text-[11px] text-slate-400">
                Akan dipotong (16:9 / Bebas), dikompres WebP, lalu diunggah ke Supabase Storage
              </span>
            </button>
          )}
        </div>

        {/* Title */}
        <div>
          <label htmlFor="banner-title" className="block text-xs font-medium text-slate-200 mb-1.5">
            Judul Singkat <span className="text-rose-400">*</span>
          </label>
          <input
            id="banner-title"
            type="text"
            required
            disabled={isBusy}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="Contoh: Pameran Kriya Mega Mendung Cirebon"
            className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        {/* Short Description */}
        <div>
          <label
            htmlFor="banner-desc"
            className="block text-xs font-medium text-slate-200 mb-1.5"
          >
            Deskripsi Singkat (1–2 baris) <span className="text-rose-400">*</span>
          </label>
          <textarea
            id="banner-desc"
            rows={2}
            required
            disabled={isBusy}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (error) setError('');
            }}
            placeholder="Jelaskan singkat informasi acara, pameran, atau aktivitas workshop..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] resize-none"
          />
        </div>

        {/* Optional Location / Date */}
        <div>
          <label
            htmlFor="banner-loc"
            className="block text-xs font-medium text-slate-200 mb-1.5"
          >
            Info Lokasi / Tanggal (Opsional)
          </label>
          <input
            id="banner-loc"
            type="text"
            disabled={isBusy}
            value={locationOrDate}
            onChange={(e) => setLocationOrDate(e.target.value)}
            placeholder="Contoh: Perumnas. Green Village Blok E9 Perbutulan Sumber, Kab. Cirebon"
            className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        {/* Active Toggle */}
        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#0B0E14]/75 border border-white/[0.08] cursor-pointer select-none">
          <input
            type="checkbox"
            disabled={isBusy}
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="w-4 h-4 accent-[#38BDF8] rounded"
          />
          <div>
            <span className="block text-xs font-semibold text-slate-100">
              Aktifkan slide di halaman Beranda
            </span>
            <span className="block text-[11px] text-slate-400">
              Slide nonaktif tetap tersimpan di admin namun disembunyikan dari pengunjung.
            </span>
          </div>
        </label>

        {error && (
          <p className="text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="h-10 px-4 rounded-lg bg-[#161D2B] hover:bg-[#1F293D] disabled:opacity-50 text-xs sm:text-sm font-medium text-slate-300"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isBusy}
            className="h-10 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#0B0E14] text-xs sm:text-sm font-bold inline-flex items-center gap-2"
          >
            {isUploadingBanner ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mengunggah Foto...</span>
              </>
            ) : isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : initialSlide ? (
              <span>Simpan Perubahan</span>
            ) : (
              <span>Simpan Slide Banner</span>
            )}
          </button>
        </div>
      </form>

      <ImageCropModal
        file={pendingCropFile}
        defaultAspect="16:9"
        title="Sesuaikan & Potong Foto Banner"
        onCancel={() => setPendingCropFile(null)}
        onComplete={(result) => {
          revokePreviewUrlIfOwned(imageUrl);
          createdObjectUrlsRef.current.add(result.previewUrl);
          setImageUrl(result.previewUrl);
          setPendingImageBlob(result.blob);
          setCompressionNote(
            `Siap diunggah (WebP): ${formatFileSize(result.originalSize)} -> ${formatFileSize(
              result.compressedSize
            )}`
          );
          setPendingCropFile(null);
          setError('');
        }}
      />
    </>
  );
};
