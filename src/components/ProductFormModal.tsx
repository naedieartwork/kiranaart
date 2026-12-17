import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Crop,
  ImagePlus,
  Info,
  Layers,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  isBase64DataImageUrl,
  isSupabaseConfigured,
  isTemporaryBlobUrl,
  uploadImageToKiranaMedia,
} from '../services/supabaseClient';
import {
  AvailabilityType,
  MAX_PRODUCT_IMAGES,
  PRODUCT_CATEGORIES,
  PricingType,
  Product,
  ProductCategory,
  ProductInput,
  ProductVariant,
} from '../types/catalog';
import { slugifyCategory } from '../utils/categoryHelpers';
import { createId, formatRupiah } from '../utils/formatters';
import {
  CompressedImageResult,
  compressImageToWebP,
  convertDataImageUrlToWebPBlob,
  formatFileSize,
} from '../utils/imageCompression';
import { getLowestVariantPrice, normalizeProductVariants } from '../utils/variantHelpers';
import { ImageCropModal } from './ImageCropModal';
import { ResilientImage } from './ResilientImage';

interface ProductFormProps {
  initialProduct?: Product | null;
  isSaving?: boolean;
  onCancel: () => void;
  onSave: (input: ProductInput) => void | Promise<void>;
}

interface CompressionFeedback {
  originalSize: number;
  compressedSize: number;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
}

const SLOT_LABELS = [
  'Foto 1 · Utama',
  'Foto 2 · Detail',
  'Foto 3 · Sisi Lain',
  'Foto 4 · Tambahan',
  'Foto 5 · Tambahan',
] as const;

export const ProductForm: React.FC<ProductFormProps> = ({
  initialProduct,
  isSaving = false,
  onCancel,
  onSave,
}) => {
  const { categories } = useStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const variantFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadVariantIdRef = useRef<string | null>(null);
  const createdObjectUrlsRef = useRef<Set<string>>(new Set());

  const categoryOptions = useMemo(() => {
    const baseList =
      categories.length > 0
        ? categories.map((c) => ({
            name: c.name,
            slug: c.slug,
            isActive: c.is_active,
          }))
        : PRODUCT_CATEGORIES.map((name) => ({
            name,
            slug: slugifyCategory(name),
            isActive: true,
          }));

    if (
      initialProduct?.category &&
      !baseList.some(
        (c) => c.name.toLowerCase() === initialProduct.category.toLowerCase()
      )
    ) {
      baseList.push({
        name: initialProduct.category,
        slug: initialProduct.categorySlug || slugifyCategory(initialProduct.category),
        isActive: true,
      });
    }

    return baseList;
  }, [categories, initialProduct]);

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [category, setCategory] = useState<ProductCategory>(
    () =>
      initialProduct?.category ??
      categoryOptions.find((c) => c.isActive)?.name ??
      categoryOptions[0]?.name ??
      'Souvenir'
  );

  // 5 slot tetap agar pengelola awam mudah mengganti atau menghapus foto per slot
  const [imageSlots, setImageSlots] = useState<string[]>(() => {
    const existing = initialProduct?.images ?? [];
    return Array.from({ length: MAX_PRODUCT_IMAGES }, (_, idx) => existing[idx] ?? '');
  });
  const [slotFiles, setSlotFiles] = useState<(File | null)[]>(() =>
    Array.from({ length: MAX_PRODUCT_IMAGES }, () => null)
  );
  const [slotBlobs, setSlotBlobs] = useState<(Blob | null)[]>(() =>
    Array.from({ length: MAX_PRODUCT_IMAGES }, () => null)
  );
  const [slotFeedback, setSlotFeedback] = useState<(CompressionFeedback | null)[]>(() =>
    Array.from({ length: MAX_PRODUCT_IMAGES }, () => null)
  );

  const [activeUploadSlot, setActiveUploadSlot] = useState<number>(0);
  const [isCompressingBatch, setIsCompressingBatch] = useState(false);
  const [isUploadingSlots, setIsUploadingSlots] = useState(false);
  const [pendingCrop, setPendingCrop] = useState<{ slotIndex: number; file: File } | null>(
    null
  );

  const [availabilityType, setAvailabilityType] = useState<AvailabilityType>(
    initialProduct?.availabilityType ?? 'ready_stock'
  );
  const [stock, setStock] = useState<string>(
    String(initialProduct?.stock ?? 10)
  );
  const [estimatedDays, setEstimatedDays] = useState<string>(
    String(initialProduct?.estimatedDays ?? 7)
  );
  const [minOrder, setMinOrder] = useState<string>(
    String(initialProduct?.minOrder ?? 1)
  );
  const [pricingType, setPricingType] = useState<PricingType>(
    initialProduct?.pricingType ?? 'fixed'
  );
  const [price, setPrice] = useState<string>(
    initialProduct ? String(initialProduct.price) : ''
  );
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [isFeatured, setIsFeatured] = useState<boolean>(Boolean(initialProduct?.isFeatured));
  const [rating, setRating] = useState<string>(
    initialProduct?.rating !== undefined ? String(initialProduct.rating) : '5.0'
  );
  const [reviewCount, setReviewCount] = useState<string>(
    String(initialProduct?.reviewCount ?? 0)
  );
  const [soldCount, setSoldCount] = useState<string>(
    String(initialProduct?.soldCount ?? 0)
  );
  const [variants, setVariants] = useState<ProductVariant[]>(() =>
    normalizeProductVariants(initialProduct?.variants)
  );

  const [activeVariantPickerId, setActiveVariantPickerId] = useState<string | null>(null);
  const [uploadingVariantId, setUploadingVariantId] = useState<string | null>(null);
  const [variantImageError, setVariantImageError] = useState('');
  const [imageError, setImageError] = useState('');
  const [error, setError] = useState('');

  const hasVariants = variants.length > 0;
  const lowestVariantPrice = useMemo(() => getLowestVariantPrice(variants), [variants]);
  const totalVariantStock = useMemo(
    () => variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0),
    [variants]
  );

  const availableProductPhotos = useMemo(
    () =>
      imageSlots
        .map((url, idx) => ({ slotNumber: idx + 1, url: url.trim() }))
        .filter((item) => item.url.length > 0),
    [imageSlots]
  );

  const filledCount = imageSlots.filter((url) => url.trim().length > 0).length;
  const isMaxReached = filledCount >= MAX_PRODUCT_IMAGES;

  useEffect(() => {
    const urlSet = createdObjectUrlsRef.current;
    return () => {
      urlSet.forEach((url) => URL.revokeObjectURL(url));
      urlSet.clear();
    };
  }, []);

  const revokeObjectUrlIfOwned = (url: string) => {
    if (createdObjectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      createdObjectUrlsRef.current.delete(url);
    }
  };

  const triggerSlotPicker = (slotIndex: number) => {
    // Jika slot kosong dan kuota 5 foto sudah tercapai, cegah penambahan foto ke-6
    if (!imageSlots[slotIndex]?.trim() && isMaxReached) {
      setImageError('Maksimal 5 foto per produk tercapai.');
      return;
    }
    setActiveUploadSlot(slotIndex);
    setImageError('');
    fileInputRef.current?.click();
  };

  const handleAddNextPhoto = () => {
    const nextEmptySlot = imageSlots.findIndex((url) => !url.trim());
    if (nextEmptySlot === -1 || isMaxReached) {
      setImageError('Maksimal 5 foto per produk tercapai.');
      return;
    }
    triggerSlotPicker(nextEmptySlot);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selectedList.length === 0) return;

    setImageError('');
    setError('');

    const invalidFile = selectedList.find((file) => !file.type.startsWith('image/'));
    if (invalidFile) {
      setImageError(
        'Format berkas tidak didukung. Harap pilih berkas gambar (JPG, PNG, atau WebP).'
      );
      return;
    }

    const startSlot = Math.max(0, Math.min(MAX_PRODUCT_IMAGES - 1, activeUploadSlot));

    // 1 foto: buka Cropper interaktif (kompresi WebP 1080px dilakukan saat Apply / Use Full Image)
    if (selectedList.length === 1) {
      const singleFile = selectedList[0];
      if (!imageSlots[startSlot]?.trim() && isMaxReached) {
        setImageError('Maksimal 5 foto per produk tercapai.');
        return;
      }
      setPendingCrop({ slotIndex: startSlot, file: singleFile });
      return;
    }

    // Banyak foto sekaligus: isi slot mulai dari slot target atau slot kosong, kompres paralel ke WebP
    const targetSlots: number[] = [];
    if (!imageSlots[startSlot]?.trim() || selectedList.length > 1) {
      targetSlots.push(startSlot);
    }
    for (let i = 0; i < MAX_PRODUCT_IMAGES; i += 1) {
      if (i !== startSlot && !imageSlots[i]?.trim()) {
        targetSlots.push(i);
      }
    }

    const slotsToFill = targetSlots.slice(0, selectedList.length);
    const filesToCompress = selectedList.slice(0, slotsToFill.length);

    if (slotsToFill.length === 0) {
      setImageError('Maksimal 5 foto per produk tercapai.');
      return;
    }

    setIsCompressingBatch(true);
    try {
      const compressedEntries = await Promise.all(
        filesToCompress.map(async (file, idx) => {
          const webpBlob = await compressImageToWebP(file, 1080, 0.82);
          const previewBlobUrl = URL.createObjectURL(webpBlob);
          createdObjectUrlsRef.current.add(previewBlobUrl);
          return {
            slotIndex: slotsToFill[idx],
            file,
            blob: webpBlob,
            previewBlobUrl,
            mimeType: (webpBlob.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp') as
              | 'image/webp'
              | 'image/jpeg',
          };
        })
      );

      setImageSlots((prev) => {
        const next = [...prev];
        compressedEntries.forEach((entry) => {
          revokeObjectUrlIfOwned(next[entry.slotIndex] ?? '');
          next[entry.slotIndex] = entry.previewBlobUrl;
        });
        return next;
      });
      setSlotFiles((prev) => {
        const next = [...prev];
        compressedEntries.forEach((entry) => {
          next[entry.slotIndex] = entry.file;
        });
        return next;
      });
      setSlotBlobs((prev) => {
        const next = [...prev];
        compressedEntries.forEach((entry) => {
          next[entry.slotIndex] = entry.blob;
        });
        return next;
      });
      setSlotFeedback((prev) => {
        const next = [...prev];
        compressedEntries.forEach((entry) => {
          next[entry.slotIndex] = {
            originalSize: entry.file.size,
            compressedSize: entry.blob.size,
            mimeType: entry.mimeType,
            width: 1080,
            height: 1080,
          };
        });
        return next;
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengompresi foto yang dipilih.';
      setImageError(msg);
    } finally {
      setIsCompressingBatch(false);
    }
  };

  const handleCropComplete = (result: CompressedImageResult) => {
    if (!pendingCrop) return;
    const { slotIndex, file } = pendingCrop;

    createdObjectUrlsRef.current.add(result.previewUrl);

    setImageSlots((prev) => {
      const next = [...prev];
      revokeObjectUrlIfOwned(next[slotIndex] ?? '');
      next[slotIndex] = result.previewUrl;
      return next;
    });
    setSlotFiles((prev) => {
      const next = [...prev];
      next[slotIndex] = file;
      return next;
    });
    setSlotBlobs((prev) => {
      const next = [...prev];
      next[slotIndex] = result.blob;
      return next;
    });
    setSlotFeedback((prev) => {
      const next = [...prev];
      next[slotIndex] = {
        originalSize: result.originalSize,
        compressedSize: result.compressedSize,
        mimeType: result.mimeType,
        width: result.width,
        height: result.height,
      };
      return next;
    });

    setImageError('');
    setPendingCrop(null);
  };

  const handleRemoveSlot = (slotIndex: number) => {
    setImageSlots((prev) => {
      const next = [...prev];
      revokeObjectUrlIfOwned(next[slotIndex] ?? '');
      next[slotIndex] = '';
      return next;
    });
    setSlotFiles((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setSlotBlobs((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setSlotFeedback((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setImageError('');
  };

  const handleSlotUrlChange = (slotIndex: number, value: string) => {
    setImageSlots((prev) => {
      const next = [...prev];
      revokeObjectUrlIfOwned(next[slotIndex] ?? '');
      next[slotIndex] = value;
      return next;
    });
    setSlotFiles((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setSlotBlobs((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setSlotFeedback((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setImageError('');
  };

  const handleAddVariant = () => {
    const basePriceNum = Number(price);
    const defaultPrice =
      Number.isFinite(basePriceNum) && basePriceNum >= 0 ? Math.round(basePriceNum) : 0;
    const defaultStock =
      availabilityType === 'ready_stock'
        ? Math.max(0, parseInt(stock, 10) || 0)
        : 0;
    setVariants((prev) => [
      ...prev,
      {
        id: createId('var'),
        model: '',
        color: '',
        price: defaultPrice,
        stock: defaultStock,
      },
    ]);
    setError('');
  };

  const handleUpdateVariantField = <K extends keyof ProductVariant>(
    variantId: string,
    field: K,
    value: ProductVariant[K]
  ) => {
    setVariants((prev) =>
      prev.map((v) => (v.id === variantId ? { ...v, [field]: value } : v))
    );
  };

  const handleRemoveVariant = (variantId: string) => {
    setVariants((prev) => prev.filter((v) => v.id !== variantId));
    if (activeVariantPickerId === variantId) {
      setActiveVariantPickerId(null);
      setVariantImageError('');
    }
  };

  const handleToggleVariantPhotoPicker = (variantId: string) => {
    setVariantImageError('');
    setActiveVariantPickerId((prev) => (prev === variantId ? null : variantId));
  };

  const handleSelectVariantGalleryPhoto = (variantId: string, photoUrl: string) => {
    handleUpdateVariantField(variantId, 'image_url', photoUrl);
    setVariantImageError('');
    setActiveVariantPickerId(null);
  };

  const handleClearVariantPhoto = (variantId: string) => {
    handleUpdateVariantField(variantId, 'image_url', undefined);
    setVariantImageError('');
  };

  const handleTriggerVariantUpload = (variantId: string) => {
    if (uploadingVariantId) return;
    pendingUploadVariantIdRef.current = variantId;
    setVariantImageError('');
    variantFileInputRef.current?.click();
  };

  const handleVariantFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetVariantId = pendingUploadVariantIdRef.current;
    pendingUploadVariantIdRef.current = null;

    if (!file || !targetVariantId) return;

    if (!file.type.startsWith('image/')) {
      setVariantImageError(
        'Format berkas tidak didukung. Harap pilih berkas gambar (JPG, PNG, atau WebP).'
      );
      return;
    }

    setUploadingVariantId(targetVariantId);
    setVariantImageError('');

    try {
      if (!isSupabaseConfigured) {
        throw new Error(
          'Konfigurasi Supabase belum aktif. Unggah foto varian membutuhkan bucket Storage kirana-media.'
        );
      }

      const webpBlob = await compressImageToWebP(file, 1080, 0.82);
      const publicUrl = await uploadImageToKiranaMedia(webpBlob, 'variants');

      handleUpdateVariantField(targetVariantId, 'image_url', publicUrl);
      setActiveVariantPickerId(null);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal memproses atau mengunggah foto varian ke Storage.';
      setVariantImageError(message);
    } finally {
      setUploadingVariantId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploadingSlots || isCompressingBatch) return;

    if (!name.trim()) {
      setError('Nama produk wajib diisi.');
      return;
    }

    const cleanedVariants: ProductVariant[] = [];
    if (variants.length > 0) {
      for (let i = 0; i < variants.length; i += 1) {
        const v = variants[i];
        const cleanModel = v.model.trim();
        const cleanColor = v.color.trim();
        if (!cleanModel && !cleanColor) {
          setError(
            `Varian #${i + 1}: isi minimal salah satu kolom Model / Tipe atau Warna / Finishing.`
          );
          return;
        }
        const parsedVarPrice = Number(v.price);
        if (!Number.isFinite(parsedVarPrice) || parsedVarPrice < 0) {
          setError(`Varian #${i + 1}: nominal harga harus berupa angka valid.`);
          return;
        }
        const parsedVarStock = Math.max(0, Math.round(Number(v.stock) || 0));
        const cleanImageUrl = v.image_url?.trim() || '';
        cleanedVariants.push({
          id: v.id || createId('var'),
          model: cleanModel,
          color: cleanColor,
          price: Math.round(parsedVarPrice),
          stock: availabilityType === 'ready_stock' ? parsedVarStock : 0,
          ...(cleanImageUrl ? { image_url: cleanImageUrl } : {}),
        });
      }
    }

    const parsedBasePrice = Number(price);
    if (cleanedVariants.length === 0 && (!Number.isFinite(parsedBasePrice) || parsedBasePrice < 0)) {
      setError('Nominal harga harus berupa angka yang valid.');
      return;
    }

    const syncedLowestPrice = getLowestVariantPrice(cleanedVariants);
    const finalPrice =
      syncedLowestPrice !== null ? syncedLowestPrice : Math.round(parsedBasePrice);

    const parsedStock = Math.max(0, parseInt(stock, 10) || 0);
    const finalStock =
      availabilityType === 'ready_stock'
        ? cleanedVariants.length > 0
          ? cleanedVariants.reduce((sum, v) => sum + v.stock, 0)
          : parsedStock
        : 0;

    const parsedDays = Math.max(1, parseInt(estimatedDays, 10) || 1);
    const parsedMinOrder = Math.max(1, parseInt(minOrder, 10) || 1);

    const parsedRating = rating.trim() === '' ? 5.0 : Number(rating);
    if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      setError('Rating produk harus berada di antara 1.0 hingga 5.0.');
      return;
    }
    const finalRating = Math.round(parsedRating * 10) / 10;
    const finalReviewCount = Math.max(0, parseInt(reviewCount, 10) || 0);
    const finalSoldCount = Math.max(0, parseInt(soldCount, 10) || 0);

    setError('');

    let finalSlots = [...imageSlots];
    let finalVariants = cleanedVariants;

    // 1. Kumpulkan semua foto baru (slotBlobs) & data:image lama yang perlu diunggah paralel ke kirana-media
    const pendingUploads = finalSlots
      .map((previewUrl, idx) => ({
        idx,
        previewUrl: previewUrl.trim(),
        blob: slotBlobs[idx],
      }))
      .filter(
        (item): item is { idx: number; previewUrl: string; blob: Blob } =>
          item.previewUrl.length > 0 && item.blob !== null
      );

    const legacyBase64Set = new Set<string>();
    finalSlots.forEach((url, idx) => {
      const trimmed = url.trim();
      if (slotBlobs[idx] === null && isBase64DataImageUrl(trimmed)) {
        legacyBase64Set.add(trimmed);
      }
    });
    cleanedVariants.forEach((variant) => {
      const imgUrl = variant.image_url?.trim() || '';
      if (isBase64DataImageUrl(imgUrl)) {
        legacyBase64Set.add(imgUrl);
      }
    });

    if (pendingUploads.length > 0 || legacyBase64Set.size > 0) {
      if (!isSupabaseConfigured) {
        setError(
          'Konfigurasi Supabase belum aktif. Foto produk harus diunggah ke bucket Storage kirana-media (tidak lagi disimpan sebagai base64).'
        );
        return;
      }

      setIsUploadingSlots(true);
      try {
        const [uploadedSlots, uploadedLegacyList] = await Promise.all([
          Promise.all(
            pendingUploads.map(async (item) => {
              const publicUrl = await uploadImageToKiranaMedia(item.blob, 'products');
              return {
                idx: item.idx,
                previewUrl: item.previewUrl,
                publicUrl,
              };
            })
          ),
          Promise.all(
            Array.from(legacyBase64Set).map(async (legacyUrl) => {
              const webpBlob = await convertDataImageUrlToWebPBlob(legacyUrl, 1080, 0.82);
              const publicUrl = await uploadImageToKiranaMedia(webpBlob, 'products');
              return { legacyUrl, publicUrl };
            })
          ),
        ]);

        const urlMap = new Map<string, string>();
        uploadedSlots.forEach(({ idx, previewUrl, publicUrl }) => {
          revokeObjectUrlIfOwned(previewUrl);
          finalSlots[idx] = publicUrl;
          urlMap.set(previewUrl, publicUrl);
        });

        uploadedLegacyList.forEach(({ legacyUrl, publicUrl }) => {
          urlMap.set(legacyUrl, publicUrl);
        });

        finalSlots = finalSlots.map((url) => {
          const trimmed = url.trim();
          return urlMap.get(trimmed) ?? trimmed;
        });

        // Sinkronkan state lokal agar jika simpan ke DB gagal & dicoba ulang, foto tidak perlu diunggah ulang
        setImageSlots(finalSlots);
        setSlotBlobs((prev) => {
          const next = [...prev];
          uploadedSlots.forEach(({ idx }) => {
            next[idx] = null;
          });
          return next;
        });

        // Remap foto varian jika memilih foto pratinjau galeri yang baru diunggah / base64 lama
        if (urlMap.size > 0) {
          finalVariants = cleanedVariants.map((variant) => {
            if (!variant.image_url) return variant;
            const mappedUrl = urlMap.get(variant.image_url.trim());
            return mappedUrl ? { ...variant, image_url: mappedUrl } : variant;
          });
          setVariants(finalVariants);
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto produk ke bucket kirana-media.';
        setError(message);
        setIsUploadingSlots(false);
        return;
      } finally {
        setIsUploadingSlots(false);
      }
    }

    // Pastikan tidak ada blob: atau data:image/ tersisa sebelum disimpan ke database
    const cleanedImages = finalSlots
      .map((url) => url.trim())
      .filter(
        (url) =>
          url.length > 0 && !isTemporaryBlobUrl(url) && !isBase64DataImageUrl(url)
      )
      .slice(0, MAX_PRODUCT_IMAGES);

    finalVariants = finalVariants.map((variant) => {
      const vUrl = variant.image_url?.trim() || '';
      if (!vUrl || isTemporaryBlobUrl(vUrl) || isBase64DataImageUrl(vUrl)) {
        const { image_url: _removed, ...rest } = variant;
        return rest;
      }
      return { ...variant, image_url: vUrl };
    });

    const matchedCategory = categoryOptions.find(
      (c) => c.name.toLowerCase() === category.toLowerCase()
    );

    await onSave({
      name: name.trim(),
      category,
      categorySlug: matchedCategory?.slug ?? slugifyCategory(category),
      images: cleanedImages,
      availabilityType,
      stock: finalStock,
      estimatedDays: parsedDays,
      minOrder: availabilityType === 'pre_order' ? parsedMinOrder : 1,
      pricingType,
      price: finalPrice,
      description: description.trim(),
      variants: finalVariants,
      isFeatured,
      rating: finalRating,
      reviewCount: finalReviewCount,
      soldCount: finalSoldCount,
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Produk</span>
          </button>
          <span className="text-xs font-semibold text-[#38BDF8]">
            {initialProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
          </span>
        </div>

        {/* Multi-Photo Upload Section (Max 5 Slots) */}
        <div className="p-4 rounded-xl bg-[#0B0E14]/80 border border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-slate-100 tabular-nums">
                Galeri Foto Produk ({filledCount} / {MAX_PRODUCT_IMAGES})
              </p>
              <p className="text-[11px] text-slate-400">
                Foto 1 tampil sebagai sampul katalog. Setiap foto otomatis dipotong &amp; dikompresi.
              </p>
            </div>

            <button
              type="button"
              disabled={isMaxReached || isCompressingBatch}
              onClick={handleAddNextPhoto}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1A2233] hover:bg-[#243047] disabled:opacity-45 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-slate-100 transition-colors shrink-0"
            >
              {isCompressingBatch ? (
                <Loader2 className="w-3.5 h-3.5 text-[#38BDF8] animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5 text-[#38BDF8]" />
              )}
              <span>{isCompressingBatch ? 'Mengompres...' : 'Tambah Foto'}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          {isMaxReached && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-400/30 text-xs font-medium text-amber-200">
              <Info className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Maksimal 5 foto per produk tercapai. Anda tetap dapat mengganti atau menghapus salah satu foto di bawah.
              </span>
            </div>
          )}

          {imageError && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{imageError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SLOT_LABELS.map((slotLabel, idx) => {
              const currentUrl = imageSlots[idx] ?? '';
              const feedback = slotFeedback[idx] ?? null;
              const sourceFile = slotFiles[idx] ?? null;
              const hasPhoto = currentUrl.trim().length > 0;

              return (
                <div
                  key={slotLabel}
                  className="p-2.5 sm:p-3 rounded-xl bg-[#111622] border border-white/[0.08] flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-[11px] font-semibold truncate ${
                        idx === 0 ? 'text-[#D4AF37]' : 'text-slate-300'
                      }`}
                    >
                      {slotLabel}
                    </span>
                    {hasPhoto && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(idx)}
                        aria-label={`Hapus ${slotLabel}`}
                        className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Square 1:1 Preview Box */}
                  <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-[#0B0E14] border border-white/10">
                    {hasPhoto ? (
                      <ResilientImage
                        src={currentUrl}
                        alt={slotLabel}
                        fallbackLabel={slotLabel}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => triggerSlotPicker(idx)}
                        className="w-full h-full flex flex-col items-center justify-center p-2 text-center text-slate-400 hover:text-[#38BDF8] transition-colors"
                      >
                        <ImagePlus className="w-5 h-5 sm:w-6 sm:h-6 mb-1" />
                        <span className="text-[11px] font-medium">Unggah Foto</span>
                      </button>
                    )}
                  </div>

                  {/* Compression Summary for Slot */}
                  {feedback && (
                    <div className="flex items-start gap-1.5 px-2 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[10px] sm:text-[11px] text-emerald-300 tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="leading-snug">
                        {formatFileSize(feedback.originalSize)} &rarr;{' '}
                        {formatFileSize(feedback.compressedSize)}
                      </span>
                    </div>
                  )}

                  {/* Slot Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => triggerSlotPicker(idx)}
                      className="flex-1 h-8 px-2 rounded-md bg-[#192132] hover:bg-[#232F47] border border-white/10 text-[11px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <Upload className="w-3 h-3 text-[#38BDF8] shrink-0" />
                      <span>{hasPhoto ? 'Ganti' : 'Pilih'}</span>
                    </button>

                    {sourceFile && (
                      <button
                        type="button"
                        onClick={() => setPendingCrop({ slotIndex: idx, file: sourceFile })}
                        className="h-8 px-2 rounded-md bg-[#141D2D] hover:bg-[#1D2A40] border border-[#38BDF8]/30 text-[11px] font-semibold text-[#38BDF8] inline-flex items-center justify-center gap-1 transition-colors shrink-0"
                      >
                        <Crop className="w-3 h-3" />
                        <span>Crop</span>
                      </button>
                    )}
                  </div>

                  {/* Optional Direct Image URL Input */}
                  <input
                    type="text"
                    value={isTemporaryBlobUrl(currentUrl) ? '' : currentUrl}
                    readOnly={Boolean(slotBlobs[idx])}
                    onChange={(e) => handleSlotUrlChange(idx, e.target.value)}
                    aria-label={`URL ${slotLabel}`}
                    placeholder={
                      slotBlobs[idx]
                        ? 'Foto WebP siap diunggah ke Storage...'
                        : 'Atau tempel URL foto HTTPS...'
                    }
                    className="w-full h-8 px-2 rounded-md bg-[#0B0E14] border border-white/10 text-[11px] text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-[#38BDF8] read-only:text-emerald-300/80"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Product Name & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-7">
            <label htmlFor="prod-name" className="block text-xs font-medium text-slate-200 mb-1.5">
              Nama Produk <span className="text-rose-400">*</span>
            </label>
            <input
              id="prod-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Gantungan Kunci Akrilik Mega Mendung"
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="sm:col-span-5">
            <label htmlFor="prod-category" className="block text-xs font-medium text-slate-200 mb-1.5">
              Kategori
            </label>
            <select
              id="prod-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="w-full h-11 px-3 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8]"
            >
              {categoryOptions.map((cat) => (
                <option key={cat.slug} value={cat.name}>
                  {cat.name}
                  {!cat.isActive ? ' (Nonaktif)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Availability Type & Conditional Fields */}
        <div className="p-4 rounded-xl bg-[#0B0E14]/70 border border-white/[0.08] space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-200 mb-2">
              Tipe Ketersediaan
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'ready_stock', label: 'Ready Stock' },
                { id: 'pre_order', label: 'Pre-Order' },
                { id: 'out_of_stock', label: 'Habis' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAvailabilityType(opt.id as AvailabilityType)}
                  className={`h-10 rounded-lg text-xs sm:text-sm font-medium border transition-colors ${
                    availabilityType === opt.id
                      ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0E14] font-semibold'
                      : 'bg-[#121722] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {availabilityType === 'ready_stock' && (
            <div>
              <label htmlFor="prod-stock" className="block text-xs font-medium text-slate-200 mb-1.5">
                Jumlah Stok Tersedia (pcs)
              </label>
              {hasVariants ? (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#121722] border border-[#38BDF8]/30 text-xs text-slate-300 flex items-center justify-between max-w-md">
                  <span>Total stok dihitung otomatis dari seluruh varian:</span>
                  <span className="font-bold text-[#38BDF8] tabular-nums">{totalVariantStock} pcs</span>
                </div>
              ) : (
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full sm:w-48 h-11 px-3.5 rounded-lg bg-[#121722] border border-white/15 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                />
              )}
            </div>
          )}

          {availabilityType === 'pre_order' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-est-days" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Estimasi Pengerjaan (Hari)
                </label>
                <input
                  id="prod-est-days"
                  type="number"
                  min={1}
                  value={estimatedDays}
                  onChange={(e) => setEstimatedDays(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121722] border border-white/15 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
              <div>
                <label htmlFor="prod-min-order" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Minimal Order (pcs)
                </label>
                <input
                  id="prod-min-order"
                  type="number"
                  min={1}
                  value={minOrder}
                  onChange={(e) => setMinOrder(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121722] border border-white/15 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Pricing Type & Nominal Price */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-5">
            <span className="block text-xs font-medium text-slate-200 mb-1.5">Tipe Harga</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'fixed', label: 'Harga Pasti' },
                { id: 'starting_from', label: 'Mulai Dari' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPricingType(opt.id as PricingType)}
                  className={`h-11 rounded-lg text-xs sm:text-sm font-medium border transition-colors ${
                    pricingType === opt.id
                      ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0B0E14] font-semibold'
                      : 'bg-[#0B0E14] border-white/15 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-7">
            <label htmlFor="prod-price" className="block text-xs font-medium text-slate-200 mb-1.5">
              Nominal Harga Utama (Rp) <span className="text-rose-400">*</span>
            </label>
            <input
              id="prod-price"
              type="number"
              min={0}
              step={500}
              required={!hasVariants}
              disabled={hasVariants}
              value={hasVariants && lowestVariantPrice !== null ? String(lowestVariantPrice) : price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Contoh: 35000"
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 tabular-nums placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-70 disabled:bg-[#0E131D]"
            />
            {hasVariants && lowestVariantPrice !== null && (
              <p className="text-[11px] text-[#EAB308] mt-1">
                Otomatis disinkronkan dari harga varian terendah ({formatRupiah(lowestVariantPrice)}).
              </p>
            )}
          </div>
        </div>

        {/* Optional Product Variants Section */}
        <div className="p-4 rounded-xl bg-[#0B0E14]/80 border border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-slate-100">
                  Varian Produk (Warna / Model / Harga)
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Opsional. Kosongkan jika produk hanya memiliki satu model/warna dan satu harga utama.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddVariant}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1A2233] hover:bg-[#243047] border border-[#38BDF8]/35 text-xs font-semibold text-[#38BDF8] transition-colors shrink-0 self-start sm:self-center"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Tambah Varian</span>
            </button>
          </div>

          <input
            ref={variantFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleVariantFileChange}
            className="hidden"
          />

          {variants.length === 0 ? (
            <div className="p-3.5 rounded-lg bg-[#111622]/70 border border-dashed border-white/10 text-xs text-slate-400">
              Belum ada varian ditambahkan. Produk akan menggunakan harga utama (
              <span className="text-slate-200 font-medium">
                {price ? formatRupiah(Number(price) || 0) : 'belum diisi'}
              </span>
              ) dan stok utama.
            </div>
          ) : (
            <div className="space-y-3">
              {variants.map((variant, idx) => {
                const variantImg = variant.image_url?.trim() || '';
                const isPickerOpen = activeVariantPickerId === variant.id;
                const isUploadingThisVariant = uploadingVariantId === variant.id;

                return (
                  <div
                    key={variant.id}
                    className="p-3.5 rounded-xl bg-[#111622] border border-white/[0.08] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                      <span className="text-xs font-semibold text-[#EAB308]">
                        Varian #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(variant.id)}
                        aria-label={`Hapus Varian ${idx + 1}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-[11px] font-medium text-rose-300 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus Varian</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                      <div className="lg:col-span-4">
                        <label
                          htmlFor={`var-model-${variant.id}`}
                          className="block text-[11px] font-medium text-slate-300 mb-1"
                        >
                          Model / Tipe
                        </label>
                        <input
                          id={`var-model-${variant.id}`}
                          type="text"
                          value={variant.model}
                          onChange={(e) =>
                            handleUpdateVariantField(variant.id, 'model', e.target.value)
                          }
                          placeholder='Contoh: Panji, Kelana, Ukuran Besar'
                          className="w-full h-10 px-3 rounded-lg bg-[#0B0E14] border border-white/15 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                        />
                      </div>

                      <div className="lg:col-span-4">
                        <label
                          htmlFor={`var-color-${variant.id}`}
                          className="block text-[11px] font-medium text-slate-300 mb-1"
                        >
                          Warna / Finishing
                        </label>
                        <input
                          id={`var-color-${variant.id}`}
                          type="text"
                          value={variant.color}
                          onChange={(e) =>
                            handleUpdateVariantField(variant.id, 'color', e.target.value)
                          }
                          placeholder='Contoh: Biru Mega Mendung, Natural Kayu'
                          className="w-full h-10 px-3 rounded-lg bg-[#0B0E14] border border-white/15 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                        />
                      </div>

                      <div className={availabilityType === 'ready_stock' ? 'lg:col-span-2' : 'lg:col-span-4'}>
                        <label
                          htmlFor={`var-price-${variant.id}`}
                          className="block text-[11px] font-medium text-slate-300 mb-1"
                        >
                          Harga (Rp)
                        </label>
                        <input
                          id={`var-price-${variant.id}`}
                          type="number"
                          min={0}
                          step={500}
                          value={variant.price}
                          onChange={(e) =>
                            handleUpdateVariantField(
                              variant.id,
                              'price',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="w-full h-10 px-3 rounded-lg bg-[#0B0E14] border border-white/15 text-xs sm:text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                        />
                      </div>

                      {availabilityType === 'ready_stock' && (
                        <div className="lg:col-span-2">
                          <label
                            htmlFor={`var-stock-${variant.id}`}
                            className="block text-[11px] font-medium text-slate-300 mb-1"
                          >
                            Stok
                          </label>
                          <input
                            id={`var-stock-${variant.id}`}
                            type="number"
                            min={0}
                            value={variant.stock}
                            onChange={(e) =>
                              handleUpdateVariantField(
                                variant.id,
                                'stock',
                                Math.max(0, parseInt(e.target.value, 10) || 0)
                              )
                            }
                            className="w-full h-10 px-3 rounded-lg bg-[#0B0E14] border border-white/15 text-xs sm:text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                          />
                        </div>
                      )}
                    </div>

                    {/* Compact Per-Variant Photo Selector */}
                    <div className="pt-2.5 border-t border-white/[0.06] space-y-2.5">
                      <div className="flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleVariantPhotoPicker(variant.id)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
                        >
                          <div
                            className={`w-11 h-11 rounded-lg overflow-hidden shrink-0 border flex items-center justify-center transition-colors ${
                              variantImg
                                ? 'bg-[#0B0E14] border-[#38BDF8]/45'
                                : 'bg-[#0B0E14] border-dashed border-white/20 group-hover:border-[#38BDF8]/60 text-slate-400 group-hover:text-[#38BDF8]'
                            }`}
                          >
                            {isUploadingThisVariant ? (
                              <Loader2 className="w-4 h-4 text-[#38BDF8] animate-spin" />
                            ) : variantImg ? (
                              <ResilientImage
                                src={variantImg}
                                alt={`Foto Varian ${idx + 1}`}
                                fallbackLabel={`V${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Camera className="w-4 h-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-slate-200 group-hover:text-[#38BDF8] transition-colors truncate">
                              Foto Varian #{idx + 1}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {variantImg
                                ? 'Foto terhubung · Ketuk untuk ubah'
                                : 'Belum dipilih · Ketuk untuk pilih atau unggah'}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleVariantPhotoPicker(variant.id)}
                            className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                              isPickerOpen
                                ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#38BDF8]'
                                : 'bg-[#0B0E14] hover:bg-[#172030] border-white/15 text-slate-200'
                            }`}
                          >
                            {isPickerOpen ? 'Tutup' : variantImg ? 'Ganti' : 'Pilih Foto'}
                          </button>

                          {variantImg && (
                            <button
                              type="button"
                              onClick={() => handleClearVariantPhoto(variant.id)}
                              title="Kosongkan foto varian"
                              aria-label={`Hapus foto Varian ${idx + 1}`}
                              className="w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 flex items-center justify-center transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isPickerOpen && (
                        <div className="p-3 rounded-xl bg-[#0B0E14] border border-[#38BDF8]/30 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-200">
                              Pilih Cepat dari Foto Produk
                            </span>
                            {variantImg && (
                              <button
                                type="button"
                                onClick={() => handleClearVariantPhoto(variant.id)}
                                className="text-[11px] font-medium text-rose-300 hover:text-rose-200 transition-colors"
                              >
                                Kosongkan Foto
                              </button>
                            )}
                          </div>

                          {availableProductPhotos.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {availableProductPhotos.map((photo) => {
                                const isPicked = variantImg === photo.url;
                                return (
                                  <button
                                    key={`${variant.id}_slot_${photo.slotNumber}`}
                                    type="button"
                                    onClick={() =>
                                      handleSelectVariantGalleryPhoto(variant.id, photo.url)
                                    }
                                    title={`Gunakan Foto #${photo.slotNumber}`}
                                    className={`relative w-12 h-12 rounded-lg overflow-hidden border transition-all ${
                                      isPicked
                                        ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/50'
                                        : 'border-white/15 hover:border-[#38BDF8]/60 opacity-85 hover:opacity-100'
                                    }`}
                                  >
                                    <ResilientImage
                                      src={photo.url}
                                      alt={`Foto produk #${photo.slotNumber}`}
                                      fallbackLabel={`#${photo.slotNumber}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-[#0B0E14]/85 text-[9px] font-bold text-slate-100 tabular-nums">
                                      #{photo.slotNumber}
                                    </span>
                                    {isPicked && (
                                      <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#D4AF37] text-[#0B0E14] flex items-center justify-center">
                                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-400">
                              Belum ada foto di galeri produk di atas. Anda dapat langsung mengunggah foto khusus untuk varian ini.
                            </p>
                          )}

                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={Boolean(uploadingVariantId)}
                              onClick={() => handleTriggerVariantUpload(variant.id)}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#192235] hover:bg-[#23304A] disabled:opacity-50 border border-[#38BDF8]/35 text-[11px] font-semibold text-[#38BDF8] transition-colors"
                            >
                              {isUploadingThisVariant ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {isUploadingThisVariant
                                  ? 'Mengunggah...'
                                  : 'Upload Foto Baru'}
                              </span>
                            </button>
                          </div>

                          {variantImageError && (
                            <div className="flex items-start gap-1.5 px-2.5 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{variantImageError}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sales Rating, Review Count & Sold Count */}
        <div className="p-4 rounded-xl bg-[#0B0E14]/80 border border-white/[0.08] space-y-3">
          <div>
            <p className="text-xs sm:text-sm font-semibold text-slate-100">
              Rating &amp; Rekap Penjualan
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Jumlah terjual bertambah otomatis saat pesanan berstatus &ldquo;Selesai&rdquo;, dan dapat diisi manual untuk rekap offline/pameran.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="prod-rating" className="block text-xs font-medium text-slate-200 mb-1.5">
                Rating Produk (1.0 - 5.0)
              </label>
              <input
                id="prod-rating"
                type="number"
                min={1}
                max={5}
                step={0.1}
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                placeholder="5.0"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 tabular-nums placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <label htmlFor="prod-review-count" className="block text-xs font-medium text-slate-200 mb-1.5">
                Jumlah Ulasan
              </label>
              <input
                id="prod-review-count"
                type="number"
                min={0}
                step={1}
                value={reviewCount}
                onChange={(e) => setReviewCount(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 tabular-nums placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <div>
              <label htmlFor="prod-sold-count" className="block text-xs font-medium text-slate-200 mb-1.5">
                Jumlah Terjual
              </label>
              <input
                id="prod-sold-count"
                type="number"
                min={0}
                step={1}
                value={soldCount}
                onChange={(e) => setSoldCount(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 tabular-nums placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
          </div>
        </div>

        {/* Description & Material Specs */}
        <div>
          <label htmlFor="prod-desc" className="block text-xs font-medium text-slate-200 mb-1.5">
            Spesifikasi Bahan &amp; Deskripsi
          </label>
          <textarea
            id="prod-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Akrilik 3mm UV Print, Resin 3D Solid, Topeng Tari Panca Wanda (Klana/Panji/Samba), ukuran & finishing, serta opsi custom..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] resize-none"
          />
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0B0E14]/70 border border-white/[0.08] cursor-pointer hover:border-[#38BDF8]/35 transition-colors">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-[#D4AF37]"
          />
          <div className="min-w-0">
            <span className="block text-xs sm:text-sm font-medium text-slate-100">
              Tampilkan sebagai Produk Rekomendasi di Beranda
            </span>
            <span className="block text-[11px] text-slate-400 mt-0.5">
              Diprioritaskan tampil pada 4 slot unggulan di halaman Beranda Kirana Art.
            </span>
          </div>
        </label>

        {error && (
          <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            disabled={isSaving || isUploadingSlots || isCompressingBatch}
            onClick={onCancel}
            className="h-11 px-5 rounded-lg bg-[#182030] hover:bg-[#222D44] disabled:opacity-50 text-sm font-medium text-slate-200 transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSaving || isUploadingSlots || isCompressingBatch}
            className="h-11 px-6 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#0B0E14] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {(isSaving || isUploadingSlots) && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isUploadingSlots
                ? 'Mengunggah Foto WebP...'
                : isSaving
                ? 'Menyimpan Produk...'
                : initialProduct
                ? 'Simpan Perubahan'
                : 'Tambahkan ke Katalog'}
            </span>
          </button>
        </div>
      </form>

      {/* Interactive Cropper Modal */}
      <ImageCropModal
        file={pendingCrop?.file ?? null}
        onCancel={() => setPendingCrop(null)}
        onComplete={handleCropComplete}
      />
    </>
  );
};
