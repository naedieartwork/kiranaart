import { StoreSettings } from '../types/catalog';
import { CompressedImageResult, compressImageFile } from '../utils/imageCompression';

const SETTINGS_STORAGE_KEY = 'kirana_art_settings_v1';
const LEGACY_DEFAULT_ADDRESS =
  'Jl. Trusmi Kulon No. 28, Plered, Kabupaten Cirebon, Jawa Barat 45154';
const LEGACY_DEFAULT_NOTES =
  'Workshop kriya khas Cirebon: souvenir & gantungan kunci akrilik/resin 3D, pernak-pernik dekoratif akrilik Mega Mendung, Topeng 3D & Topeng Panca Wanda untuk pentas tari maupun koleksi, serta plat & signage custom.';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Kirana Art',
  whatsappNumber: '6281234567890',
  storeAddress: 'Perumnas. Green Village Blok E9 Perbutulan Sumber, Kab. Cirebon',
  storeNotes:
    'Workshop kriya khas Cirebon: souvenir & gantungan kunci akrilik/resin 3D, blankon batik Mega Mendung, Topeng 3D & Panca Wanda, dekorasi dinding, serta plakat & signage custom.',
  adminPin: '1234',
};

export interface CatalogSettingsRepository {
  getSettings(): StoreSettings;
  saveSettings(settings: StoreSettings): StoreSettings;
  uploadProductImage(file: File): Promise<CompressedImageResult>;
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully without crashing UI
  }
}

export const catalogService: CatalogSettingsRepository = {
  getSettings(): StoreSettings {
    const stored = safeReadJson<Partial<StoreSettings>>(SETTINGS_STORAGE_KEY, {});
    const resolvedAddress =
      !stored.storeAddress || stored.storeAddress === LEGACY_DEFAULT_ADDRESS
        ? DEFAULT_STORE_SETTINGS.storeAddress
        : stored.storeAddress;
    const resolvedNotes =
      !stored.storeNotes || stored.storeNotes === LEGACY_DEFAULT_NOTES
        ? DEFAULT_STORE_SETTINGS.storeNotes
        : stored.storeNotes;

    return {
      ...DEFAULT_STORE_SETTINGS,
      ...stored,
      storeAddress: resolvedAddress,
      storeNotes: resolvedNotes,
    };
  },

  saveSettings(settings: StoreSettings): StoreSettings {
    const merged: StoreSettings = {
      ...DEFAULT_STORE_SETTINGS,
      ...settings,
    };
    safeWriteJson(SETTINGS_STORAGE_KEY, merged);
    return merged;
  },

  async uploadProductImage(file: File): Promise<CompressedImageResult> {
    return compressImageFile(file, {
      maxDimension: 1080,
      quality: 0.82,
    });
  },
};
