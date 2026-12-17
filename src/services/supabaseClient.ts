import { createClient } from '@supabase/supabase-js';
import { compressImageToWebP } from '../utils/imageCompression';

const PLACEHOLDER_URL = 'MASUKKAN_PROJECT_URL_ANDA';
const PLACEHOLDER_KEY = 'MASUKKAN_ANON_KEY_ANDA';
const SAFE_FALLBACK_URL = 'https://placeholder.supabase.co';
const SAFE_FALLBACK_KEY = 'placeholder-anon-key';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const rawEnvUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL
    ? String(import.meta.env.VITE_SUPABASE_URL).trim()
    : '';

const rawEnvKey =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY
    ? String(import.meta.env.VITE_SUPABASE_ANON_KEY).trim()
    : '';

export const isSupabaseConfigured =
  Boolean(rawEnvUrl) &&
  Boolean(rawEnvKey) &&
  rawEnvUrl !== PLACEHOLDER_URL &&
  rawEnvKey !== PLACEHOLDER_KEY &&
  isValidHttpUrl(rawEnvUrl);

const supabaseUrl = isSupabaseConfigured ? rawEnvUrl : SAFE_FALLBACK_URL;
const supabaseAnonKey = isSupabaseConfigured ? rawEnvKey : SAFE_FALLBACK_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export function isBase64DataImageUrl(url?: string | null): boolean {
  return typeof url === 'string' && url.trim().toLowerCase().startsWith('data:image/');
}

export function isTemporaryBlobUrl(url?: string | null): boolean {
  return typeof url === 'string' && url.trim().toLowerCase().startsWith('blob:');
}

/**
 * Mengunggah File atau Blob gambar (otomatis dikompres ke WebP maks. 1080px bila belum WebP)
 * ke bucket Supabase Storage "kirana-media" dan mengembalikan URL publik HTTPS-nya.
 */
export async function uploadImageToKiranaMedia(
  fileOrBlob: File | Blob,
  folder = 'products'
): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Konfigurasi Supabase belum aktif. Unggah foto membutuhkan bucket Storage kirana-media.'
    );
  }

  const uploadBlob =
    fileOrBlob instanceof File || fileOrBlob.type !== 'image/webp'
      ? await compressImageToWebP(fileOrBlob, 1080, 0.82)
      : fileOrBlob;

  const cleanFolder =
    folder
      .trim()
      .replace(/^\/+|\/+$/g, '')
      .replace(/[^a-zA-Z0-9/_-]/g, '-') || 'products';

  const filePath = `${cleanFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;

  const { error: uploadError } = await supabase.storage
    .from('kirana-media')
    .upload(filePath, uploadBlob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      uploadError.message || 'Gagal mengunggah foto ke bucket kirana-media.'
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from('kirana-media')
    .getPublicUrl(filePath);

  if (!publicUrlData?.publicUrl) {
    throw new Error('URL publik foto tidak tersedia setelah proses unggah.');
  }

  return publicUrlData.publicUrl;
}
