export interface CompressImageOptions {
  maxDimension?: number;
  maxWidth?: number;
  quality?: number;
}

export interface CompressedImageResult {
  blob: Blob;
  file: File;
  dataUrl: string;
  originalSize: number;
  compressedSize: number;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
}

export interface PixelCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Memformat ukuran berkas dalam byte ke format ringkas (B, KB, MB)
 * yang mudah dibaca oleh pengguna awam.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Berkas gambar tidak dapat dibaca atau formatnya rusak.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca berkas gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal mengonversi hasil kompresi gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal memproses pratinjau gambar terkompresi.'));
    reader.readAsDataURL(blob);
  });
}

function buildCompressedFileName(
  originalName: string,
  mimeType: 'image/webp' | 'image/jpeg'
): string {
  const baseName = originalName.replace(/\.[^/.]+$/, '') || 'kirana-produk';
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${baseName}.${ext}`;
}

interface InternalWebPOutput {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
}

async function renderCompressedWebPInternal(
  file: File,
  maxDimension = 1080,
  quality = 0.82
): Promise<InternalWebPOutput> {
  if (!file) {
    throw new Error('Tidak ada berkas gambar yang dipilih.');
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Format berkas tidak valid. Harap pilih berkas gambar (JPG, PNG, atau WebP).');
  }

  let objectUrl: string | null = null;
  try {
    let imageSource: string;
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(file);
      imageSource = objectUrl;
    } else {
      imageSource = await readFileAsDataUrl(file);
    }

    const img = await loadImageElement(imageSource);
    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;

    if (!originalWidth || !originalHeight) {
      throw new Error('Dimensi gambar tidak terbaca. Silakan coba berkas foto lain.');
    }

    const largestSide = Math.max(originalWidth, originalHeight);
    let targetWidth = originalWidth;
    let targetHeight = originalHeight;

    if (largestSide > maxDimension) {
      const scale = maxDimension / largestSide;
      targetWidth = Math.max(1, Math.round(originalWidth * scale));
      targetHeight = Math.max(1, Math.round(originalHeight * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Peramban tidak mendukung pemrosesan kanvas gambar.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // Konversi utama ke WebP agar ukuran file jauh lebih ringan (~100-150 KB)
    let selectedMimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
    let outputBlob = await canvasToBlobAsync(canvas, 'image/webp', quality);

    // Fallback ke JPEG jika browser tidak mendukung encoding WebP
    if (!outputBlob || outputBlob.type !== 'image/webp') {
      selectedMimeType = 'image/jpeg';
      outputBlob = await canvasToBlobAsync(canvas, 'image/jpeg', quality);
    }

    if (!outputBlob) {
      throw new Error('Gagal menghasilkan berkas gambar terkompresi.');
    }

    return {
      blob: outputBlob,
      mimeType: selectedMimeType,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    if (objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Helper utama kompresi gambar di sisi browser menggunakan HTML5 <canvas> ke format WebP.
 * - Sisi terpanjang maksimal: 1080px (rasio aspek asli terjaga, tidak memperbesar gambar kecil).
 * - Kualitas WebP default: 0.82 (menghasilkan ukuran ~100–150 KB yang tajam & cepat diunggah).
 */
export async function compressImageToWebP(
  file: File,
  maxDimension = 1080,
  quality = 0.82
): Promise<Blob> {
  const result = await renderCompressedWebPInternal(file, maxDimension, quality);
  return result.blob;
}

/**
 * Menghasilkan File gambar baru yang telah dipotong (crop) berdasarkan koordinat piksel asli
 * dari elemen gambar sumber, lalu siap diteruskan ke compressImageFile / compressImageToWebP.
 */
export async function cropImageToFile(
  image: HTMLImageElement,
  cropRect: PixelCropRect,
  originalFileName: string
): Promise<File> {
  const naturalW = image.naturalWidth || image.width;
  const naturalH = image.naturalHeight || image.height;

  if (!naturalW || !naturalH) {
    throw new Error('Dimensi gambar asli tidak valid.');
  }

  const sx = Math.max(0, Math.min(naturalW - 1, Math.round(cropRect.x)));
  const sy = Math.max(0, Math.min(naturalH - 1, Math.round(cropRect.y)));
  const sWidth = Math.max(1, Math.min(naturalW - sx, Math.round(cropRect.width)));
  const sHeight = Math.max(1, Math.min(naturalH - sy, Math.round(cropRect.height)));

  const canvas = document.createElement('canvas');
  canvas.width = sWidth;
  canvas.height = sHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung pemotongan kanvas gambar.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png', 1);
    } catch {
      resolve(null);
    }
  });

  if (!blob) {
    throw new Error('Gagal memotong area gambar yang dipilih.');
  }

  const cleanBase = originalFileName.replace(/\.[^/.]+$/, '') || 'kirana-produk';
  return new File([blob], `${cleanBase}-cropped.png`, {
    type: 'image/png',
    lastModified: Date.now(),
  });
}

/**
 * Mengompres dan menyesuaikan ukuran gambar di sisi browser menjadi WebP (maks. 1080px, kualitas 0.82),
 * mengembalikan Blob, File siap unggah ke Supabase Storage, serta Data URL pratinjau beserta metrik ukuran.
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? options.maxWidth ?? 1080;
  const quality = options.quality ?? 0.82;

  const { blob, mimeType, width, height } = await renderCompressedWebPInternal(
    file,
    maxDimension,
    quality
  );

  const dataUrl = await blobToDataUrl(blob);
  const compressedFile = new File(
    [blob],
    buildCompressedFileName(file.name, mimeType),
    {
      type: mimeType,
      lastModified: Date.now(),
    }
  );

  return {
    blob,
    file: compressedFile,
    dataUrl,
    originalSize: file.size,
    compressedSize: blob.size,
    mimeType,
    width,
    height,
  };
}
