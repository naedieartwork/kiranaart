export type ProductCategory = string;

export const PRODUCT_CATEGORIES: string[] = [
  'Souvenir',
  'Topeng',
  'Blankon',
  'Plakat',
  'Dekorasi Dinding',
  'Kriya Kayu',
];

export const COMING_SOON_CATEGORIES: string[] = ['Case Box', 'Aksesori'];

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  icon_name: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CategoryInput {
  name: string;
  slug: string;
  icon_name: string;
  sort_order: number;
  is_active: boolean;
}

export interface CatalogCategoryConfig {
  id: string;
  shortLabel: string;
  subtitle: string;
  comingSoon?: boolean;
}

export const CATALOG_CATEGORY_LIST: CatalogCategoryConfig[] = [
  {
    id: 'Semua',
    shortLabel: 'Semua',
    subtitle: 'Seluruh koleksi Kirana Art',
  },
  {
    id: 'Souvenir',
    shortLabel: 'Souvenir',
    subtitle: 'Gantungan kunci & cenderamata',
  },
  {
    id: 'Topeng',
    shortLabel: 'Topeng',
    subtitle: 'Topeng 3D resin & Panca Wanda',
  },
  {
    id: 'Blankon',
    shortLabel: 'Blankon',
    subtitle: 'Blankon batik & motif Cirebon',
  },
  {
    id: 'Plakat',
    shortLabel: 'Plakat',
    subtitle: 'Plakat penghargaan, nama & signage',
  },
  {
    id: 'Case Box',
    shortLabel: 'Case Box',
    subtitle: 'Kotak koleksi & kemasan eksklusif',
    comingSoon: true,
  },
  {
    id: 'Aksesori',
    shortLabel: 'Aksesori',
    subtitle: 'Pin, bros & pelengkap busana kriya',
    comingSoon: true,
  },
  {
    id: 'Dekorasi Dinding',
    shortLabel: 'Dekorasi Dinding',
    subtitle: 'Hiasan akrilik & relief Mega Mendung',
  },
  {
    id: 'Kriya Kayu',
    shortLabel: 'Kriya Kayu',
    subtitle: 'Kotak ukir & kerajinan kayu jati',
  },
];

export const MAX_PRODUCT_IMAGES = 5;

export type AvailabilityType = 'ready_stock' | 'pre_order' | 'out_of_stock';

export type AvailabilityFilter = 'all' | 'ready_stock' | 'pre_order';

export type PricingType = 'fixed' | 'starting_from';

export interface ProductVariant {
  id: string;
  model: string;
  color: string;
  price: number;
  stock: number;
  image_url?: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  categorySlug?: string;
  /** Daftar maksimal 5 foto produk; images[0] adalah foto utama pada kartu katalog */
  images: string[];
  availabilityType: AvailabilityType;
  stock: number;
  estimatedDays: number;
  minOrder: number;
  pricingType: PricingType;
  price: number;
  description: string;
  /** Varian opsional produk (model/tipe, warna/finishing, harga, stok, foto varian opsional) */
  variants?: ProductVariant[];
  /** Penanda produk unggulan/rekomendasi untuk ditampilkan di Beranda */
  isFeatured?: boolean;
  /** Rating rata-rata produk (1.0 - 5.0) */
  rating: number;
  /** Total ulasan produk */
  reviewCount: number;
  /** Jumlah produk terjual (termasuk rekap offline & otomatis dari pesanan selesai) */
  soldCount: number;
  /** Jumlah tayangan/dilihat pengunjung pada detail produk */
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'viewCount'> & {
  viewCount?: number;
};

export type BannerCategory = 'Pameran' | 'Acara' | 'Dokumentasi Workshop';

export const BANNER_CATEGORIES: BannerCategory[] = [
  'Pameran',
  'Acara',
  'Dokumentasi Workshop',
];

export interface EventBannerSlide {
  id: string;
  category: BannerCategory;
  title: string;
  description: string;
  locationOrDate?: string;
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type EventBannerSlideInput = Omit<
  EventBannerSlide,
  'id' | 'createdAt' | 'updatedAt'
>;

export interface CartItem {
  cartItemId: string;
  productId: string;
  productName: string;
  productImage: string;
  category: ProductCategory;
  availabilityType: 'ready_stock' | 'pre_order';
  pricingType: PricingType;
  unitPrice: number;
  quantity: number;
  minOrder: number;
  maxStock: number;
  estimatedDays: number;
  customNote: string;
  variantId?: string;
  variantModel?: string;
  variantColor?: string;
}

export interface OrderLineItem {
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  variant_id?: string | null;
  model?: string | null;
  color?: string | null;
  custom_note?: string | null;
}

export type DeliveryMethod = 'pickup' | 'expedition' | 'instant';

export interface UserProfile {
  name: string;
  whatsapp: string;
}

export interface CheckoutFormData {
  customerName: string;
  customerWhatsApp?: string;
  deliveryMethod: DeliveryMethod;
  address: string;
  additionalNotes: string;
}

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  storeAddress: string;
  storeNotes: string;
  adminPin: string;
}

export interface SiteHeroSettings {
  heroLabel: string;
  heroTitle: string;
  heroDescription: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warning';
}

export interface OrderDraftRecord {
  id: string;
  createdAt: string;
  customerName: string;
  deliveryMethod: DeliveryMethod;
  address: string;
  totalItemsCount: number;
  readyStockCount: number;
  preOrderCount: number;
  totalEstimate: number;
  hasStartingPrice: boolean;
  isCustomOrder?: boolean;
  additionalNotes?: string;
  itemSummaries: string[];
  items?: OrderLineItem[];
  whatsappMessage: string;
  whatsappUrl: string;
  status: 'draft' | 'sent' | 'diproses' | 'selesai' | string;
}

export type UserRole = 'superadmin' | 'admin' | 'pelanggan';

export interface UserProfileRecord {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  whatsapp: string;
  role: UserRole;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateManagedUserInput {
  email: string;
  password: string;
  fullName: string;
  whatsapp: string;
  role: 'admin' | 'pelanggan';
}

export interface UpdateManagedUserInput {
  fullName: string;
  whatsapp: string;
  role: UserRole;
  isActive: boolean;
}
