import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { catalogService } from '../services/catalogService';
import {
  isBase64DataImageUrl,
  isSupabaseConfigured,
  isTemporaryBlobUrl,
  supabase,
  uploadImageToKiranaMedia,
} from '../services/supabaseClient';
import {
  AvailabilityType,
  BANNER_CATEGORIES,
  BannerCategory,
  CartItem,
  CategoryInput,
  CategoryRecord,
  CreateManagedUserInput,
  EventBannerSlide,
  EventBannerSlideInput,
  MAX_PRODUCT_IMAGES,
  OrderDraftRecord,
  OrderLineItem,
  Product,
  ProductInput,
  ProductVariant,
  StoreSettings,
  ToastMessage,
  UpdateManagedUserInput,
  UserProfile,
  UserProfileRecord,
  UserRole,
  SiteHeroSettings,
} from '../types/catalog';
import {
  DEFAULT_CATEGORY_RECORDS,
  productMatchesCategoryRecord,
  slugifyCategory,
} from '../utils/categoryHelpers';
import { createId, normalizeWhatsAppNumber } from '../utils/formatters';
import { convertDataImageUrlToWebPBlob } from '../utils/imageCompression';
import { getLowestVariantPrice, normalizeProductVariants } from '../utils/variantHelpers';

const CART_STORAGE_KEY = 'kirana_art_cart_v1';
const ORDER_HISTORY_STORAGE_KEY = 'kirana_art_order_history_v1';
const LEGACY_SESSION_ORDERS_KEY = 'kirana_art_session_orders_v1';
const USER_PROFILE_STORAGE_KEY = 'kirana_art_user_profile_v1';
const LEGACY_CATEGORIES_CACHE_KEY = 'kirana_art_categories_cache_v1';

const CACHE_KEY_PRODUCTS = 'kirana_cache_v1_products';
const CACHE_KEY_CATEGORIES = 'kirana_cache_v1_categories';
const CACHE_KEY_SITE_SETTINGS = 'kirana_cache_v1_site_settings';

const PRODUCT_SELECT_COLUMNS =
  'id, name, category, category_slug, images, availability_type, stock, estimated_days, min_order, pricing_type, price, description, variants, is_featured, rating, review_count, sold_count, view_count, created_at, updated_at';
const CATEGORY_SELECT_COLUMNS =
  'id, name, slug, icon_name, sort_order, is_active, created_at, updated_at';
const SITE_SETTINGS_SELECT_COLUMNS =
  'id, hero_label, hero_title, hero_description, updated_at';
const BANNER_SELECT_COLUMNS =
  'id, category, title, description, location_or_date, image_url, is_active, created_at, updated_at';

const SAVE_MAX_ATTEMPTS = 2;
const SAVE_RETRY_DELAY_MS = 400;

function isTransientNetworkError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504')
  );
}

async function executeWithQuickRetry<T extends { error: { message?: string } | null }>(
  operation: () => PromiseLike<T>,
  maxAttempts = SAVE_MAX_ATTEMPTS,
  retryDelayMs = SAVE_RETRY_DELAY_MS
): Promise<T> {
  let lastResult!: T;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    lastResult = await operation();
    if (!lastResult.error) {
      return lastResult;
    }
    const msg = lastResult.error.message ?? '';
    if (attempt + 1 >= maxAttempts || !isTransientNetworkError(msg)) {
      return lastResult;
    }
    await new Promise((resolve) => window.setTimeout(resolve, retryDelayMs));
  }
  return lastResult;
}

export const DEFAULT_SITE_HERO: SiteHeroSettings = {
  heroLabel: 'Kurasi Seni Kriya Cirebon · Motif Mega Mendung & Topeng Panca Wanda',
  heroTitle: 'Kriya Akrilik Mega Mendung, Topeng 3D Resin & Panca Wanda Cirebon',
  heroDescription:
    'Kirana Art menghadirkan kerajinan autentik khas Cirebon—mulai dari souvenir dan gantungan kunci akrilik Mega Mendung, miniatur maupun Topeng 3D cetakan resin, Topeng Panca Wanda untuk pentas tari tradisional dan koleksi dekoratif, blankon batik, hingga dekorasi akrilik serta plakat & signage custom.',
};

export type ActiveAppPage = 'home' | 'catalog' | 'custom_order' | 'history' | 'profile';
export type AccountModalTab = 'user' | 'admin';

export interface AdminUser {
  id: string;
  email?: string;
  fullName?: string;
  role: 'superadmin' | 'admin';
}

export interface AuthEmailResult {
  ok: boolean;
  role?: UserRole;
  redirectedToProfile?: boolean;
  message?: string;
}

export interface CustomerRegisterInput {
  fullName: string;
  whatsapp: string;
  email: string;
  password: string;
}

export interface CustomerRegisterResult {
  ok: boolean;
  requiresEmailConfirmation?: boolean;
  message?: string;
}

interface StoreContextValue {
  products: Product[];
  isLoadingProducts: boolean;
  productsError: string;
  bannerSlides: EventBannerSlide[];
  activeBannerSlides: EventBannerSlide[];
  isLoadingBanners: boolean;
  bannersError: string;
  settings: StoreSettings;
  userProfile: UserProfile | null;
  isUserProfileSaved: boolean;
  authenticatedUserProfile: UserProfileRecord | null;
  cart: CartItem[];
  cartCount: number;
  readyStockCartItems: CartItem[];
  preOrderCartItems: CartItem[];
  cartSubtotal: number;
  orderDrafts: OrderDraftRecord[];
  activePage: ActiveAppPage;
  isCartOpen: boolean;
  isHowToOrderOpen: boolean;
  isAdminAuthOpen: boolean;
  authModalTab: AccountModalTab;
  isAdminPanelOpen: boolean;
  requestedAdminSubView: string | null;
  isAdminAuthenticated: boolean;
  adminUser: AdminUser | null;
  managedUsers: UserProfileRecord[];
  isLoadingManagedUsers: boolean;
  categories: CategoryRecord[];
  activeCategories: CategoryRecord[];
  isLoadingCategories: boolean;
  categoriesError: string;
  toasts: ToastMessage[];
  setActivePage: (page: ActiveAppPage) => void;
  setIsCartOpen: (open: boolean) => void;
  setIsHowToOrderOpen: (open: boolean) => void;
  setIsAdminAuthOpen: (open: boolean) => void;
  setAuthModalTab: (tab: AccountModalTab) => void;
  setIsAdminPanelOpen: (open: boolean) => void;
  openAccountModal: (tab?: AccountModalTab) => void;
  openAdminFlow: () => void;
  openAdminPanelAt: (subView?: string) => void;
  clearRequestedAdminSubView: () => void;
  authenticateAdmin: (pin: string) => boolean;
  authenticateAdminWithEmail: (
    email: string,
    password: string
  ) => Promise<AuthEmailResult>;
  registerCustomerWithEmail: (
    input: CustomerRegisterInput
  ) => Promise<CustomerRegisterResult>;
  logoutAdmin: () => Promise<void> | void;
  logoutCustomerAccount: () => Promise<void>;
  updateOwnCustomerProfile: (
    fullName: string,
    whatsapp: string
  ) => Promise<{ ok: boolean; message?: string }>;
  fetchManagedUsers: () => Promise<{ ok: boolean; message?: string }>;
  createManagedUser: (
    input: CreateManagedUserInput
  ) => Promise<{ ok: boolean; message?: string }>;
  updateManagedUser: (
    target: UserProfileRecord,
    input: UpdateManagedUserInput
  ) => Promise<{ ok: boolean; message?: string }>;
  deleteManagedUser: (
    target: UserProfileRecord
  ) => Promise<{ ok: boolean; message?: string }>;
  fetchCategories: () => Promise<{ ok: boolean; message?: string }>;
  createCategory: (
    input: CategoryInput
  ) => Promise<{ ok: boolean; category?: CategoryRecord; message?: string }>;
  updateCategory: (
    target: CategoryRecord,
    input: CategoryInput
  ) => Promise<{ ok: boolean; category?: CategoryRecord; message?: string }>;
  checkCategoryProductUsage: (
    category: CategoryRecord
  ) => Promise<{ count: number; errorMsg?: string }>;
  deleteCategory: (
    category: CategoryRecord
  ) => Promise<{ ok: boolean; blockedByCount?: number; message?: string }>;
  saveUserProfile: (profile: UserProfile) => void;
  clearUserProfile: () => void;
  fetchProducts: () => Promise<{ ok: boolean; message?: string }>;
  addProduct: (
    input: ProductInput
  ) => Promise<{ ok: boolean; product?: Product; message?: string }>;
  updateProduct: (
    id: string,
    input: ProductInput
  ) => Promise<{ ok: boolean; message?: string }>;
  quickUpdateAvailability: (id: string, availabilityType: AvailabilityType) => Promise<void>;
  toggleProductFeatured: (id: string) => Promise<void>;
  recordProductView: (productId: string) => void;
  deleteProduct: (id: string) => Promise<void>;
  clearCatalog: () => Promise<void>;
  fetchBanners: () => Promise<{ ok: boolean; message?: string }>;
  addBannerSlide: (
    input: EventBannerSlideInput
  ) => Promise<{ ok: boolean; slide?: EventBannerSlide; message?: string }>;
  updateBannerSlide: (
    id: string,
    input: EventBannerSlideInput
  ) => Promise<{ ok: boolean; message?: string }>;
  toggleBannerSlideActive: (id: string) => Promise<void>;
  deleteBannerSlide: (id: string) => Promise<void>;
  clearBannerSlides: () => Promise<void>;
  migrateLegacyBase64MediaToStorage: () => Promise<{
    ok: boolean;
    migratedImagesCount: number;
    updatedProductsCount: number;
    updatedBannersCount: number;
    failedCount: number;
    message: string;
  }>;
  updateSettings: (next: StoreSettings) => void;
  siteHeroSettings: SiteHeroSettings;
  isLoadingSiteHero: boolean;
  fetchSiteHeroSettings: () => Promise<void>;
  updateSiteHeroSettings: (next: SiteHeroSettings) => Promise<{ ok: boolean; message?: string }>;
  addToCart: (
    product: Product,
    quantity: number,
    customNote: string,
    selectedVariant?: ProductVariant | null
  ) => void;
  updateCartItemQuantity: (cartItemId: string, nextQuantity: number) => void;
  removeCartItem: (cartItemId: string) => void;
  clearCart: () => void;
  recordOrderDraft: (
    draft: Omit<OrderDraftRecord, 'id' | 'createdAt'>
  ) => string;
  markOrderDraftSent: (draftId: string) => void;
  updateOrderDraftStatus: (draftId: string, status: string) => Promise<void> | void;
  deleteOrderDraft: (draftId: string) => void;
  clearOrderDrafts: () => void;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function loadOrderHistory(): OrderDraftRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const rawLocal = window.localStorage.getItem(ORDER_HISTORY_STORAGE_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      if (Array.isArray(parsed)) return parsed as OrderDraftRecord[];
    }
    const rawLegacySession = window.sessionStorage.getItem(LEGACY_SESSION_ORDERS_KEY);
    if (rawLegacySession) {
      const parsedLegacy = JSON.parse(rawLegacySession);
      if (Array.isArray(parsedLegacy)) {
        window.localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(parsedLegacy));
        return parsedLegacy as OrderDraftRecord[];
      }
    }
    return [];
  } catch {
    return [];
  }
}

function loadInitialUserProfile(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
    const whatsapp = typeof parsed.whatsapp === 'string' ? parsed.whatsapp.trim() : '';
    if (!name && !whatsapp) return null;
    return { name, whatsapp };
  } catch {
    return null;
  }
}

function normalizeUserRole(rawRole: unknown): UserRole {
  const val = typeof rawRole === 'string' ? rawRole.trim().toLowerCase() : '';
  if (val === 'superadmin') return 'superadmin';
  if (val === 'admin') return 'admin';
  return 'pelanggan';
}

function mapUserProfileRow(row: Record<string, any>, fallbackEmail?: string): UserProfileRecord {
  return {
    id: String(row.id ?? row.user_id ?? ''),
    user_id: String(row.user_id ?? row.id ?? ''),
    email: String(row.email ?? fallbackEmail ?? ''),
    full_name: String(row.full_name ?? row.name ?? ''),
    whatsapp: String(row.whatsapp ?? row.phone ?? ''),
    role: normalizeUserRole(row.role),
    is_active: row.is_active === undefined || row.is_active === null ? true : Boolean(row.is_active),
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

async function fetchUserProfileByUserId(
  userId: string,
  fallbackEmail?: string
): Promise<{ profile: UserProfileRecord | null; errorMsg?: string }> {
  try {
    const res = await supabase
      .from('user_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (res.error) {
      return { profile: null, errorMsg: res.error.message };
    }

    if (!res.data) {
      return { profile: null };
    }

    return { profile: mapUserProfileRow(res.data, fallbackEmail) };
  } catch (err: any) {
    return {
      profile: null,
      errorMsg: err?.message || 'Gagal membaca profil pengguna dari database Supabase.',
    };
  }
}

function mapCategoryRow(row: Record<string, any>): CategoryRecord {
  const name = String(row.name ?? '').trim();
  const slug = String(row.slug ?? '').trim() || slugifyCategory(name);
  const rawOrder = Number(row.sort_order);
  return {
    id: String(row.id ?? slug),
    name,
    slug,
    icon_name: String(row.icon_name ?? 'LayoutGrid').trim() || 'LayoutGrid',
    sort_order: Number.isFinite(rawOrder) ? rawOrder : 99,
    is_active: row.is_active === undefined || row.is_active === null ? true : Boolean(row.is_active),
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function sortCategoriesAsc(list: CategoryRecord[]): CategoryRecord[] {
  return [...list].sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.name.localeCompare(b.name, 'id');
  });
}

function normalizeProductRating(value: unknown): number {
  if (value === null || value === undefined || value === '') return 5.0;
  const num = Number(value);
  if (!Number.isFinite(num)) return 5.0;
  const clamped = Math.min(5, Math.max(1, num));
  return Math.round(clamped * 10) / 10;
}

function normalizeNonNegativeInt(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.round(num));
}

function mapSupabaseProductRow(
  row: Record<string, any>,
  categories: CategoryRecord[]
): Product {
  const variants = normalizeProductVariants(row.variants);
  const lowestPrice = getLowestVariantPrice(variants);
  const rawSlug = typeof row.category_slug === 'string' ? row.category_slug.trim() : '';
  const matchedCat = categories.find(
    (c) =>
      (rawSlug && c.slug.toLowerCase() === rawSlug.toLowerCase()) ||
      (typeof row.category === 'string' &&
        c.name.toLowerCase() === row.category.trim().toLowerCase())
  );
  const rawAvail = String(row.availability_type ?? row.availabilityType ?? 'ready_stock');
  const availabilityType: AvailabilityType =
    rawAvail === 'pre_order' || rawAvail === 'out_of_stock' ? rawAvail : 'ready_stock';
  const rawPricing = String(row.pricing_type ?? row.pricingType ?? 'fixed');
  const pricingType = rawPricing === 'starting_from' ? 'starting_from' : 'fixed';

  const parsedStock =
    availabilityType === 'ready_stock'
      ? variants.length > 0
        ? variants.reduce((sum, v) => sum + v.stock, 0)
        : Math.max(0, Number(row.stock) || 0)
      : 0;

  return {
    id: String(row.id ?? createId('prd')),
    name: String(row.name ?? '').trim(),
    category: matchedCat?.name ?? (String(row.category ?? '').trim() || 'Souvenir'),
    categorySlug: rawSlug || matchedCat?.slug || slugifyCategory(String(row.category ?? '')),
    images: Array.isArray(row.images)
      ? row.images.filter((i: unknown): i is string => typeof i === 'string' && i.trim().length > 0)
      : [],
    availabilityType,
    stock: parsedStock,
    estimatedDays: Math.max(1, Number(row.estimated_days ?? row.estimatedDays) || 1),
    minOrder: Math.max(1, Number(row.min_order ?? row.minOrder) || 1),
    pricingType,
    price: lowestPrice !== null ? lowestPrice : Math.max(0, Number(row.price) || 0),
    description: String(row.description ?? ''),
    variants,
    isFeatured: Boolean(row.is_featured ?? row.isFeatured),
    rating: normalizeProductRating(row.rating),
    reviewCount: normalizeNonNegativeInt(row.review_count ?? row.reviewCount, 0),
    soldCount: normalizeNonNegativeInt(row.sold_count ?? row.soldCount, 0),
    viewCount: normalizeNonNegativeInt(row.view_count ?? row.viewCount, 0),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? row.updatedAt ?? new Date().toISOString()),
  };
}

function mapSupabaseOrderRow(row: Record<string, any>): OrderDraftRecord {
  const rawItems = Array.isArray(row.items) ? (row.items as OrderLineItem[]) : undefined;
  const rawSummaries = Array.isArray(row.item_summaries)
    ? row.item_summaries.map((s: unknown) => String(s))
    : Array.isArray(row.itemSummaries)
    ? row.itemSummaries.map((s: unknown) => String(s))
    : rawItems
    ? rawItems.map((it) => {
        const varTxt = [it.model, it.color].filter(Boolean).join(' · ');
        return `${it.product_name}${varTxt ? ` [${varTxt}]` : ''} (${it.quantity} pcs)`;
      })
    : [];

  return {
    id: String(row.id ?? createId('ord')),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
    customerName: String(row.customer_name ?? row.customerName ?? ''),
    deliveryMethod: (row.delivery_method ?? row.deliveryMethod ?? 'expedition') as any,
    address: String(row.address ?? ''),
    totalItemsCount: Number(row.total_items_count ?? row.totalItemsCount ?? 0) || 0,
    readyStockCount: Number(row.ready_stock_count ?? row.readyStockCount ?? 0) || 0,
    preOrderCount: Number(row.pre_order_count ?? row.preOrderCount ?? 0) || 0,
    totalEstimate: Number(row.total_estimate ?? row.totalEstimate ?? 0) || 0,
    hasStartingPrice: Boolean(row.has_starting_price ?? row.hasStartingPrice),
    isCustomOrder: Boolean(row.is_custom_order ?? row.isCustomOrder),
    additionalNotes:
      typeof (row.additional_notes ?? row.notes ?? row.additionalNotes) === 'string'
        ? String(row.additional_notes ?? row.notes ?? row.additionalNotes).trim() || undefined
        : undefined,
    itemSummaries: rawSummaries,
    items: rawItems,
    whatsappMessage: String(row.whatsapp_message ?? row.whatsappMessage ?? ''),
    whatsappUrl: String(row.whatsapp_url ?? row.whatsappUrl ?? ''),
    status: String(row.status ?? 'draft'),
  };
}

function mapBannerCategory(rawCategory: unknown): BannerCategory {
  const val = typeof rawCategory === 'string' ? rawCategory.trim() : '';
  if ((BANNER_CATEGORIES as string[]).includes(val)) {
    return val as BannerCategory;
  }
  return 'Dokumentasi Workshop';
}

function mapSupabaseBannerRow(row: Record<string, any>): EventBannerSlide {
  return {
    id: String(row.id ?? createId('bnr')),
    category: mapBannerCategory(row.category),
    title: String(row.title ?? '').trim(),
    description: String(row.description ?? '').trim(),
    locationOrDate: String(row.location_or_date ?? row.locationOrDate ?? '').trim(),
    imageUrl: String(row.image_url ?? row.imageUrl ?? '').trim(),
    isActive: row.is_active === undefined || row.is_active === null ? true : Boolean(row.is_active),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? row.updatedAt ?? new Date().toISOString()),
  };
}

function loadInitialCategories(): CategoryRecord[] {
  if (typeof window === 'undefined') return DEFAULT_CATEGORY_RECORDS;
  try {
    const raw =
      window.localStorage.getItem(CACHE_KEY_CATEGORIES) ??
      window.localStorage.getItem(LEGACY_CATEGORIES_CACHE_KEY);
    if (!raw) return DEFAULT_CATEGORY_RECORDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return sortCategoriesAsc(parsed.map((r) => mapCategoryRow(r)));
    }
    return DEFAULT_CATEGORY_RECORDS;
  } catch {
    return DEFAULT_CATEGORY_RECORDS;
  }
}

function loadInitialProductsCache(): { products: Product[]; hasCache: boolean } {
  if (typeof window === 'undefined') return { products: [], hasCache: false };
  try {
    const raw = window.localStorage.getItem(CACHE_KEY_PRODUCTS);
    if (!raw) return { products: [], hasCache: false };
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return { products: parsed as Product[], hasCache: true };
    }
    return { products: [], hasCache: false };
  } catch {
    return { products: [], hasCache: false };
  }
}

function persistProductsCache(list: Product[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY_PRODUCTS, JSON.stringify(list));
  } catch {
    // Abaikan apabila kapasitas localStorage penuh
  }
}

function loadInitialSiteHeroCache(): { settings: SiteHeroSettings; hasCache: boolean } {
  if (typeof window === 'undefined') {
    return { settings: DEFAULT_SITE_HERO, hasCache: false };
  }
  try {
    const raw = window.localStorage.getItem(CACHE_KEY_SITE_SETTINGS);
    if (!raw) return { settings: DEFAULT_SITE_HERO, hasCache: false };
    const parsed = JSON.parse(raw) as Partial<SiteHeroSettings>;
    if (
      parsed &&
      typeof parsed.heroTitle === 'string' &&
      typeof parsed.heroDescription === 'string'
    ) {
      return {
        settings: {
          heroLabel:
            typeof parsed.heroLabel === 'string'
              ? parsed.heroLabel
              : DEFAULT_SITE_HERO.heroLabel,
          heroTitle: parsed.heroTitle,
          heroDescription: parsed.heroDescription,
        },
        hasCache: true,
      };
    }
    return { settings: DEFAULT_SITE_HERO, hasCache: false };
  } catch {
    return { settings: DEFAULT_SITE_HERO, hasCache: false };
  }
}

function persistSiteHeroCache(next: SiteHeroSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY_SITE_SETTINGS, JSON.stringify(next));
  } catch {
    // Abaikan apabila kapasitas localStorage penuh
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [initialProductsCache] = useState(loadInitialProductsCache);
  const [initialSiteHeroCache] = useState(loadInitialSiteHeroCache);

  const [products, setProducts] = useState<Product[]>(initialProductsCache.products);
  const [isLoadingProducts, setIsLoadingProducts] = useState<boolean>(
    !initialProductsCache.hasCache
  );
  const [productsError, setProductsError] = useState<string>('');
  const [bannerSlides, setBannerSlides] = useState<EventBannerSlide[]>([]);
  const [isLoadingBanners, setIsLoadingBanners] = useState<boolean>(true);
  const [bannersError, setBannersError] = useState<string>('');
  const [settings, setSettings] = useState<StoreSettings>(() => catalogService.getSettings());
  const [siteHeroSettings, setSiteHeroSettings] = useState<SiteHeroSettings>(
    initialSiteHeroCache.settings
  );
  const [isLoadingSiteHero, setIsLoadingSiteHero] = useState<boolean>(
    !initialSiteHeroCache.hasCache
  );
  const [userProfile, setUserProfile] = useState<UserProfile | null>(loadInitialUserProfile);
  const [authenticatedUserProfile, setAuthenticatedUserProfile] =
    useState<UserProfileRecord | null>(null);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [orderDrafts, setOrderDrafts] = useState<OrderDraftRecord[]>(loadOrderHistory);

  const [activePage, setActivePageState] = useState<ActiveAppPage>('home');
  const [isCartOpen, setIsCartOpenState] = useState(false);
  const [isHowToOrderOpen, setIsHowToOrderOpenState] = useState(false);
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AccountModalTab>('user');
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [requestedAdminSubView, setRequestedAdminSubView] = useState<string | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [managedUsers, setManagedUsers] = useState<UserProfileRecord[]>([]);
  const [isLoadingManagedUsers, setIsLoadingManagedUsers] = useState(false);
  const [categories, setCategories] = useState<CategoryRecord[]>(loadInitialCategories);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [categoriesError, setCategoriesError] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const categoriesRef = useRef<CategoryRecord[]>(categories);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  const productsRef = useRef<Product[]>(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  const siteHeroRef = useRef<SiteHeroSettings>(siteHeroSettings);
  useEffect(() => {
    siteHeroRef.current = siteHeroSettings;
  }, [siteHeroSettings]);

  // Sinkronisasi & verifikasi sesi Supabase Auth berdasarkan tabel user_profiles
  useEffect(() => {
    let isMounted = true;

    const verifyActiveSession = async (userId: string, email?: string) => {
      const { profile } = await fetchUserProfileByUserId(userId, email);
      if (!isMounted) return;

      if (!profile || !profile.is_active) {
        setIsAdminAuthenticated(false);
        setAdminUser(null);
        setAuthenticatedUserProfile(null);
        if (profile && !profile.is_active) {
          await supabase.auth.signOut().catch(() => undefined);
        }
        return;
      }

      setAuthenticatedUserProfile(profile);

      if (profile.role === 'superadmin' || profile.role === 'admin') {
        setIsAdminAuthenticated(true);
        setAdminUser({
          id: userId,
          email: profile.email || email,
          fullName: profile.full_name,
          role: profile.role,
        });
      } else {
        // Akun pelanggan: tidak diberi akses Mode Pengelola, namun data nama & WA disinkronkan
        setIsAdminAuthenticated(false);
        setAdminUser(null);
        setUserProfile((prev) => {
          const syncedName = profile.full_name.trim() || prev?.name || '';
          const syncedWa = profile.whatsapp.trim() || prev?.whatsapp || '';
          if (!syncedName && !syncedWa) return prev;
          return { name: syncedName, whatsapp: syncedWa };
        });
      }
    };

    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (!isMounted) return;
        if (!error && session?.user) {
          verifyActiveSession(session.user.id, session.user.email);
        } else {
          setIsAdminAuthenticated(false);
          setAdminUser(null);
          setAuthenticatedUserProfile(null);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIsAdminAuthenticated(false);
          setAdminUser(null);
          setAuthenticatedUserProfile(null);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        setIsAdminAuthenticated(false);
        setAdminUser(null);
        setAuthenticatedUserProfile(null);
        setManagedUsers([]);
      } else if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        verifyActiveSession(session.user.id, session.user.email);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage write issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(orderDrafts));
    } catch {
      // Ignore localStorage write issues
    }
  }, [orderDrafts]);

  useEffect(() => {
    try {
      if (userProfile && (userProfile.name.trim() || userProfile.whatsapp.trim())) {
        window.localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(userProfile));
      } else {
        window.localStorage.removeItem(USER_PROFILE_STORAGE_KEY);
      }
    } catch {
      // Ignore localStorage write issues
    }
  }, [userProfile]);

  const setActivePage = useCallback((page: ActiveAppPage) => {
    setActivePageState(page);
    setIsCartOpenState(false);
    setIsHowToOrderOpenState(false);
  }, []);

  const setIsCartOpen = useCallback((open: boolean) => {
    setIsCartOpenState(open);
    if (open) {
      setIsHowToOrderOpenState(false);
    }
  }, []);

  const setIsHowToOrderOpen = useCallback((open: boolean) => {
    setIsHowToOrderOpenState(open);
    if (open) {
      setIsCartOpenState(false);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'success') => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3200);
    },
    [dismissToast]
  );

  const openAccountModal = useCallback(
    (tab?: AccountModalTab) => {
      setIsCartOpenState(false);
      setIsHowToOrderOpenState(false);
      setAuthModalTab(tab ?? (isAdminAuthenticated ? 'admin' : 'user'));
      setIsAdminAuthOpen(true);
    },
    [isAdminAuthenticated]
  );

  const openAdminFlow = useCallback(() => {
    if (isAdminAuthenticated) {
      setIsAdminPanelOpen(true);
    } else {
      setAuthModalTab('admin');
      setIsAdminAuthOpen(true);
    }
  }, [isAdminAuthenticated]);

  const openAdminPanelAt = useCallback(
    (subView?: string) => {
      if (!isAdminAuthenticated) {
        setAuthModalTab('admin');
        setIsAdminAuthOpen(true);
        return;
      }
      setRequestedAdminSubView(subView ?? null);
      setIsAdminAuthOpen(false);
      setIsAdminPanelOpen(true);
    },
    [isAdminAuthenticated]
  );

  const clearRequestedAdminSubView = useCallback(() => {
    setRequestedAdminSubView(null);
  }, []);

  const authenticateAdmin = useCallback(
    (pin: string): boolean => {
      if (pin.trim() === settings.adminPin.trim()) {
        setIsAdminAuthenticated(true);
        setAdminUser({
          id: 'local-pin-admin',
          email: 'admin@kiranaart.id',
          role: 'admin',
        });
        setIsAdminAuthOpen(false);
        setIsAdminPanelOpen(true);
        showToast('Mode Admin aktif', 'info');
        return true;
      }
      return false;
    },
    [settings.adminPin, showToast]
  );

  const authenticateAdminWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthEmailResult> => {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return { ok: false, message: 'Masukkan format alamat email yang valid.' };
      }
      if (!password.trim()) {
        return { ok: false, message: 'Masukkan kata sandi akun Anda.' };
      }

      try {
        // 1. Jalankan langsung supabase.auth.signInWithPassword
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (signInError) {
          let msg = signInError.message;
          const lower = msg.toLowerCase();
          if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
            msg = 'Email atau password salah. Silakan periksa kembali.';
          } else if (lower.includes('email not confirmed')) {
            msg = 'Email akun belum dikonfirmasi di Supabase Auth.';
          } else if (lower.includes('failed to fetch') || lower.includes('network')) {
            msg =
              'Gagal terhubung ke server Supabase. Pastikan koneksi internet Anda aktif.';
          }
          return { ok: false, message: msg };
        }

        const user = data.user;
        if (!user) {
          return { ok: false, message: 'Data pengguna tidak ditemukan dari sesi login Supabase.' };
        }

        // 2. Baca profil pengguna dari tabel user_profiles (user_id = user.id)
        const { profile, errorMsg } = await fetchUserProfileByUserId(
          user.id,
          user.email || trimmedEmail
        );

        if (errorMsg) {
          await supabase.auth.signOut().catch(() => undefined);
          setIsAdminAuthenticated(false);
          setAdminUser(null);
          setAuthenticatedUserProfile(null);
          const msg = errorMsg.toLowerCase().includes('does not exist')
            ? 'Tabel "user_profiles" belum tersedia di database Supabase Anda.'
            : `Gagal membaca profil akun: ${errorMsg}`;
          return { ok: false, message: msg };
        }

        if (!profile) {
          await supabase.auth.signOut().catch(() => undefined);
          setIsAdminAuthenticated(false);
          setAdminUser(null);
          setAuthenticatedUserProfile(null);
          return {
            ok: false,
            message: 'Profil akun Anda belum terdaftar pada tabel user_profiles Kirana Art.',
          };
        }

        if (!profile.is_active) {
          await supabase.auth.signOut().catch(() => undefined);
          setIsAdminAuthenticated(false);
          setAdminUser(null);
          setAuthenticatedUserProfile(null);
          return {
            ok: false,
            message:
              'Akun Anda saat ini sedang dinonaktifkan. Silakan hubungi Superadmin Kirana Art.',
          };
        }

        setAuthenticatedUserProfile(profile);

        // 3. Cek Role: superadmin / admin vs pelanggan
        if (profile.role === 'superadmin' || profile.role === 'admin') {
          setIsAdminAuthenticated(true);
          setAdminUser({
            id: user.id,
            email: profile.email || user.email || trimmedEmail,
            fullName: profile.full_name,
            role: profile.role,
          });
          setIsAdminAuthOpen(false);
          setIsAdminPanelOpen(true);
          showToast(
            profile.role === 'superadmin'
              ? 'Berhasil masuk sebagai Superadmin Kirana Art'
              : 'Berhasil masuk sebagai Admin Kirana Art',
            'success'
          );
          return { ok: true, role: profile.role };
        }

        // Role === 'pelanggan': tidak membuka Mode Pengelola, sinkronkan profil & tampilkan di dialog Akun Header
        setIsAdminAuthenticated(false);
        setAdminUser(null);
        setIsAdminPanelOpen(false);
        setUserProfile({
          name: profile.full_name.trim(),
          whatsapp: profile.whatsapp.trim(),
        });
        setAuthModalTab('user');
        setIsAdminAuthOpen(true);

        const customerMsg =
          'Akun ini terdaftar sebagai Pelanggan (bukan pengelola). Kelola nama dan nomor WhatsApp Anda langsung di pusat akun ini.';
        showToast('Berhasil masuk sebagai Pelanggan Kirana Art', 'success');
        return {
          ok: true,
          role: 'pelanggan',
          redirectedToProfile: true,
          message: customerMsg,
        };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Terjadi kesalahan sistem saat memproses login.',
        };
      }
    },
    [showToast]
  );

  const registerCustomerWithEmail = useCallback(
    async (input: CustomerRegisterInput): Promise<CustomerRegisterResult> => {
      const cleanName = input.fullName.trim();
      const rawWa = input.whatsapp.trim();
      const cleanWa = rawWa ? normalizeWhatsAppNumber(rawWa) || rawWa : '';
      const cleanEmail = input.email.trim().toLowerCase();

      if (!cleanName) {
        return { ok: false, message: 'Nama lengkap wajib diisi.' };
      }
      if (rawWa) {
        const digitsOnly = rawWa.replace(/\D/g, '');
        if (digitsOnly.length < 8 || digitsOnly.length > 16) {
          return { ok: false, message: 'Nomor WhatsApp harus terdiri dari 8–16 digit angka.' };
        }
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, message: 'Masukkan format alamat email yang valid.' };
      }
      if (input.password.length < 6) {
        return { ok: false, message: 'Kata sandi minimal 6 karakter.' };
      }

      try {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password: input.password,
          options: {
            data: {
              full_name: cleanName,
              whatsapp: cleanWa,
              role: 'pelanggan',
            },
          },
        });

        if (signUpError) {
          let msg = signUpError.message;
          const lower = msg.toLowerCase();
          if (lower.includes('already registered') || lower.includes('already exists')) {
            msg = 'Alamat email ini sudah terdaftar. Silakan masuk melalui tab Masuk Akun.';
          } else if (lower.includes('password')) {
            msg = 'Kata sandi minimal harus terdiri dari 6 karakter.';
          }
          return { ok: false, message: msg };
        }

        const createdUser = data.user;
        if (!createdUser) {
          return { ok: false, message: 'Gagal mendaftarkan akun baru.' };
        }

        const { data: upsertedRow } = await supabase
          .from('user_profiles')
          .upsert(
            {
              user_id: createdUser.id,
              email: cleanEmail,
              full_name: cleanName,
              whatsapp: cleanWa,
              role: 'pelanggan',
              is_active: true,
            },
            { onConflict: 'user_id' }
          )
          .select('*')
          .maybeSingle();

        if (data.session) {
          const profileRecord = upsertedRow
            ? mapUserProfileRow(upsertedRow, cleanEmail)
            : {
                id: createdUser.id,
                user_id: createdUser.id,
                email: cleanEmail,
                full_name: cleanName,
                whatsapp: cleanWa,
                role: 'pelanggan' as UserRole,
                is_active: true,
              };

          setIsAdminAuthenticated(false);
          setAdminUser(null);
          setAuthenticatedUserProfile(profileRecord);
          setUserProfile({
            name: cleanName,
            whatsapp: cleanWa,
          });
          setAuthModalTab('user');
          showToast('Akun pelanggan berhasil dibuat dan aktif', 'success');
          return { ok: true, requiresEmailConfirmation: false };
        }

        showToast('Pendaftaran berhasil! Silakan cek email verifikasi.', 'info');
        return {
          ok: true,
          requiresEmailConfirmation: true,
          message:
            'Pendaftaran berhasil! Silakan periksa email Anda untuk mengonfirmasi akun sebelum masuk.',
        };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Terjadi gangguan jaringan saat mendaftarkan akun.',
        };
      }
    },
    [showToast]
  );

  const logoutAdmin = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Supabase signOut notice:', err);
    } finally {
      setIsAdminAuthenticated(false);
      setAdminUser(null);
      setAuthenticatedUserProfile(null);
      setManagedUsers([]);
      setIsAdminPanelOpen(false);
      showToast('Keluar dari Mode Pengelola', 'info');
    }
  }, [showToast]);

  const logoutCustomerAccount = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Supabase signOut notice:', err);
    } finally {
      setIsAdminAuthenticated(false);
      setAdminUser(null);
      setAuthenticatedUserProfile(null);
      setManagedUsers([]);
      showToast('Berhasil keluar dari akun pelanggan', 'info');
    }
  }, [showToast]);

  const updateOwnCustomerProfile = useCallback(
    async (fullName: string, whatsapp: string): Promise<{ ok: boolean; message?: string }> => {
      const cleanName = fullName.trim();
      const rawWa = whatsapp.trim();
      const cleanWhatsapp = rawWa ? normalizeWhatsAppNumber(rawWa) || rawWa : '';

      if (!cleanName) {
        return { ok: false, message: 'Nama lengkap wajib diisi.' };
      }

      if (rawWa) {
        const digitsOnly = rawWa.replace(/\D/g, '');
        if (digitsOnly.length < 8 || digitsOnly.length > 16) {
          return { ok: false, message: 'Nomor WhatsApp harus berisi 8–16 digit angka.' };
        }
      }

      if (!authenticatedUserProfile?.user_id) {
        setUserProfile({ name: cleanName, whatsapp: cleanWhatsapp });
        showToast('Profil pemesan disimpan di perangkat ini', 'success');
        return { ok: true };
      }

      try {
        const { data, error } = await supabase
          .from('user_profiles')
          .update({
            full_name: cleanName,
            whatsapp: cleanWhatsapp,
          })
          .eq('user_id', authenticatedUserProfile.user_id)
          .select('*')
          .maybeSingle();

        if (error) {
          return { ok: false, message: error.message || 'Gagal menyimpan perubahan profil.' };
        }

        const updatedRecord = data
          ? mapUserProfileRow(data, authenticatedUserProfile.email)
          : {
              ...authenticatedUserProfile,
              full_name: cleanName,
              whatsapp: cleanWhatsapp,
            };

        setAuthenticatedUserProfile(updatedRecord);
        if (updatedRecord.role === 'superadmin' || updatedRecord.role === 'admin') {
          setAdminUser((prev) =>
            prev
              ? {
                  ...prev,
                  fullName: updatedRecord.full_name,
                }
              : prev
          );
        }
        setUserProfile({
          name: updatedRecord.full_name,
          whatsapp: updatedRecord.whatsapp,
        });
        showToast('Profil akun berhasil diperbarui', 'success');
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Terjadi gangguan jaringan saat memperbarui profil.',
        };
      }
    },
    [authenticatedUserProfile, showToast]
  );

  // =========================================================================
  // CRUD MANAJEMEN AKUN (KHUSUS SUPERADMIN)
  // =========================================================================
  const fetchManagedUsers = useCallback(async (): Promise<{ ok: boolean; message?: string }> => {
    if (adminUser?.role !== 'superadmin') {
      return { ok: false, message: 'Hanya Superadmin yang memiliki akses daftar akun.' };
    }

    setIsLoadingManagedUsers(true);
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        return { ok: false, message: error.message || 'Gagal memuat daftar pengguna.' };
      }

      const rows = Array.isArray(data) ? data.map((row) => mapUserProfileRow(row)) : [];
      setManagedUsers(rows);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Gagal terhubung ke server Supabase.' };
    } finally {
      setIsLoadingManagedUsers(false);
    }
  }, [adminUser?.role]);

  const createManagedUser = useCallback(
    async (input: CreateManagedUserInput): Promise<{ ok: boolean; message?: string }> => {
      if (adminUser?.role !== 'superadmin') {
        return { ok: false, message: 'Akses ditolak: hanya Superadmin yang dapat membuat akun.' };
      }

      const cleanEmail = input.email.trim().toLowerCase();
      const cleanName = input.fullName.trim();
      const rawWa = input.whatsapp.trim();
      const cleanWa = rawWa ? normalizeWhatsAppNumber(rawWa) || rawWa : '';

      if (!cleanName) {
        return { ok: false, message: 'Nama lengkap wajib diisi.' };
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, message: 'Masukkan format alamat email yang valid.' };
      }
      if (input.password.length < 6) {
        return { ok: false, message: 'Password minimal harus terdiri dari 6 karakter.' };
      }
      if (rawWa) {
        const digitsOnly = rawWa.replace(/\D/g, '');
        if (digitsOnly.length < 8 || digitsOnly.length > 16) {
          return { ok: false, message: 'Nomor WhatsApp harus terdiri dari 8–16 digit angka.' };
        }
      }
      if (input.role !== 'admin' && input.role !== 'pelanggan') {
        return { ok: false, message: 'Role akun baru hanya boleh admin atau pelanggan.' };
      }

      try {
        const { error } = await supabase.rpc('superadmin_create_user', {
          p_email: cleanEmail,
          p_password: input.password,
          p_full_name: cleanName,
          p_whatsapp: cleanWa,
          p_role: input.role,
        });

        if (error) {
          let msg = error.message;
          const lower = msg.toLowerCase();
          if (lower.includes('already') || lower.includes('duplicate') || lower.includes('exists')) {
            msg = 'Alamat email tersebut sudah terdaftar di sistem.';
          }
          return { ok: false, message: msg };
        }

        await fetchManagedUsers();
        showToast(`Akun ${input.role} "${cleanName}" berhasil dibuat`, 'success');
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Terjadi kesalahan saat membuat akun baru.',
        };
      }
    },
    [adminUser?.role, fetchManagedUsers, showToast]
  );

  const updateManagedUser = useCallback(
    async (
      target: UserProfileRecord,
      input: UpdateManagedUserInput
    ): Promise<{ ok: boolean; message?: string }> => {
      if (adminUser?.role !== 'superadmin') {
        return { ok: false, message: 'Akses ditolak: hanya Superadmin yang dapat mengubah akun.' };
      }

      const cleanName = input.fullName.trim();
      const rawWa = input.whatsapp.trim();
      const cleanWa = rawWa ? normalizeWhatsAppNumber(rawWa) || rawWa : '';

      if (!cleanName) {
        return { ok: false, message: 'Nama lengkap tidak boleh kosong.' };
      }
      if (rawWa) {
        const digitsOnly = rawWa.replace(/\D/g, '');
        if (digitsOnly.length < 8 || digitsOnly.length > 16) {
          return { ok: false, message: 'Nomor WhatsApp harus berisi 8–16 digit angka.' };
        }
      }

      // Proteksi superadmin utama / akun sendiri agar role tidak turun dan tidak nonaktif
      const isProtectedSuperadmin =
        target.role === 'superadmin' || target.user_id === adminUser.id;
      const safeRole: UserRole = isProtectedSuperadmin
        ? target.role
        : input.role === 'admin'
        ? 'admin'
        : 'pelanggan';
      const safeActive = isProtectedSuperadmin ? true : Boolean(input.isActive);

      try {
        const { error } = await supabase
          .from('user_profiles')
          .update({
            full_name: cleanName,
            whatsapp: cleanWa,
            role: safeRole,
            is_active: safeActive,
          })
          .eq('user_id', target.user_id);

        if (error) {
          return { ok: false, message: error.message || 'Gagal memperbarui profil pengguna.' };
        }

        setManagedUsers((prev) =>
          prev.map((u) =>
            u.user_id === target.user_id
              ? {
                  ...u,
                  full_name: cleanName,
                  whatsapp: cleanWa,
                  role: safeRole,
                  is_active: safeActive,
                }
              : u
          )
        );
        showToast(`Profil "${cleanName}" diperbarui`, 'success');
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Gagal menyimpan perubahan akun ke Supabase.',
        };
      }
    },
    [adminUser?.id, adminUser?.role, showToast]
  );

  const deleteManagedUser = useCallback(
    async (target: UserProfileRecord): Promise<{ ok: boolean; message?: string }> => {
      if (adminUser?.role !== 'superadmin') {
        return { ok: false, message: 'Akses ditolak: hanya Superadmin yang dapat menghapus akun.' };
      }

      if (target.role === 'superadmin' || target.user_id === adminUser.id) {
        return {
          ok: false,
          message: 'Akun Superadmin utama tidak dapat dihapus untuk keamanan sistem.',
        };
      }

      try {
        const { error } = await supabase.rpc('superadmin_delete_user', {
          p_target_user_id: target.user_id,
        });

        if (error) {
          return { ok: false, message: error.message || 'Gagal menghapus akun pengguna.' };
        }

        setManagedUsers((prev) => prev.filter((u) => u.user_id !== target.user_id));
        showToast(`Akun "${target.full_name || target.email}" dihapus`, 'info');
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Terjadi kesalahan saat menghapus akun pengguna.',
        };
      }
    },
    [adminUser?.id, adminUser?.role, showToast]
  );

  // =========================================================================
  // CRUD KATEGORI (TERHUBUNG KE TABEL `categories` SUPABASE)
  // =========================================================================
  const persistCategoriesCache = useCallback((nextList: CategoryRecord[]) => {
    try {
      window.localStorage.setItem(CACHE_KEY_CATEGORIES, JSON.stringify(nextList));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const fetchCategories = useCallback(async (): Promise<{ ok: boolean; message?: string }> => {
    if (categoriesRef.current.length === 0) {
      setIsLoadingCategories(true);
    }
    try {
      const { data, error } = await supabase
        .from('categories')
        .select(CATEGORY_SELECT_COLUMNS)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });

      if (error) {
        const msg = error.message || 'Gagal memuat daftar kategori dari Supabase.';
        if (categoriesRef.current.length === 0) {
          setCategoriesError(msg);
        }
        return { ok: false, message: msg };
      }

      const mapped = Array.isArray(data) ? sortCategoriesAsc(data.map((r) => mapCategoryRow(r))) : [];
      if (JSON.stringify(mapped) !== JSON.stringify(categoriesRef.current)) {
        categoriesRef.current = mapped;
        setCategories(mapped);
        persistCategoriesCache(mapped);
      }
      setCategoriesError('');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Gagal terhubung ke server Supabase.';
      if (categoriesRef.current.length === 0) {
        setCategoriesError(msg);
      }
      return { ok: false, message: msg };
    } finally {
      setIsLoadingCategories(false);
    }
  }, [persistCategoriesCache]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const createCategory = useCallback(
    async (
      input: CategoryInput
    ): Promise<{ ok: boolean; category?: CategoryRecord; message?: string }> => {
      const cleanName = input.name.trim();
      const cleanSlug = slugifyCategory(input.slug.trim() || cleanName);
      const cleanIcon = input.icon_name.trim() || 'LayoutGrid';
      const parsedOrder = Number.isFinite(Number(input.sort_order))
        ? Math.max(1, Math.round(Number(input.sort_order)))
        : 1;
      const cleanActive = Boolean(input.is_active);

      if (!cleanName) {
        return { ok: false, message: 'Nama kategori wajib diisi.' };
      }
      if (!cleanSlug) {
        return { ok: false, message: 'Slug kategori wajib diisi dan hanya boleh huruf/angka/tanda hubung.' };
      }

      try {
        const { data, error } = await supabase
          .from('categories')
          .insert({
            name: cleanName,
            slug: cleanSlug,
            icon_name: cleanIcon,
            sort_order: parsedOrder,
            is_active: cleanActive,
          })
          .select('*')
          .single();

        if (error) {
          let msg = error.message;
          const lower = msg.toLowerCase();
          if (lower.includes('duplicate') || lower.includes('unique')) {
            msg = `Slug "${cleanSlug}" atau nama kategori sudah digunakan. Gunakan slug lain.`;
          }
          return { ok: false, message: msg };
        }

        const created = mapCategoryRow(data);
        setCategories((prev) => {
          const next = sortCategoriesAsc([...prev, created]);
          persistCategoriesCache(next);
          return next;
        });
        showToast(`Kategori "${created.name}" berhasil ditambahkan`, 'success');
        return { ok: true, category: created };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Gagal menyimpan kategori baru ke Supabase.',
        };
      }
    },
    [persistCategoriesCache, showToast]
  );

  const updateCategory = useCallback(
    async (
      target: CategoryRecord,
      input: CategoryInput
    ): Promise<{ ok: boolean; category?: CategoryRecord; message?: string }> => {
      const cleanName = input.name.trim();
      const cleanSlug = slugifyCategory(input.slug.trim() || cleanName);
      const cleanIcon = input.icon_name.trim() || 'LayoutGrid';
      const parsedOrder = Number.isFinite(Number(input.sort_order))
        ? Math.max(1, Math.round(Number(input.sort_order)))
        : 1;
      const cleanActive = Boolean(input.is_active);

      if (!cleanName) {
        return { ok: false, message: 'Nama kategori wajib diisi.' };
      }
      if (!cleanSlug) {
        return { ok: false, message: 'Slug kategori tidak valid.' };
      }

      try {
        const { data, error } = await supabase
          .from('categories')
          .update({
            name: cleanName,
            slug: cleanSlug,
            icon_name: cleanIcon,
            sort_order: parsedOrder,
            is_active: cleanActive,
          })
          .eq('id', target.id)
          .select('*')
          .single();

        if (error) {
          let msg = error.message;
          const lower = msg.toLowerCase();
          if (lower.includes('duplicate') || lower.includes('unique')) {
            msg = `Slug "${cleanSlug}" sudah dipakai oleh kategori lain.`;
          }
          return { ok: false, message: msg };
        }

        const updated = mapCategoryRow(data);
        setCategories((prev) => {
          const next = sortCategoriesAsc(
            prev.map((c) => (c.id === target.id ? updated : c))
          );
          persistCategoriesCache(next);
          return next;
        });

        // Sinkronkan produk di Supabase yang masih memakai nama/slug kategori lama
        const matchingProducts = products.filter((p) => productMatchesCategoryRecord(p, target));
        if (matchingProducts.length > 0) {
          await supabase
            .from('products')
            .update({
              category: updated.name,
              category_slug: updated.slug,
              updated_at: new Date().toISOString(),
            })
            .in(
              'id',
              matchingProducts.map((p) => p.id)
            );
          setProducts((prev) => {
            const next = prev.map((p) =>
              productMatchesCategoryRecord(p, target)
                ? { ...p, category: updated.name, categorySlug: updated.slug }
                : p
            );
            productsRef.current = next;
            persistProductsCache(next);
            return next;
          });
        }

        showToast(`Kategori "${updated.name}" diperbarui`, 'success');
        return { ok: true, category: updated };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Gagal memperbarui kategori di Supabase.',
        };
      }
    },
    [persistCategoriesCache, products, showToast]
  );

  const checkCategoryProductUsage = useCallback(
    async (category: CategoryRecord): Promise<{ count: number; errorMsg?: string }> => {
      const localCount = products.filter((p) => productMatchesCategoryRecord(p, category)).length;

      try {
        const { count, error } = await supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('category_slug', category.slug);

        if (error) {
          // Jika tabel products belum tersedia di Supabase atau tidak memakai kolom tersebut, gunakan hasil lokal
          return { count: localCount };
        }

        const dbCount = typeof count === 'number' ? count : 0;
        return { count: Math.max(dbCount, localCount) };
      } catch {
        return { count: localCount };
      }
    },
    [products]
  );

  const deleteCategory = useCallback(
    async (
      category: CategoryRecord
    ): Promise<{ ok: boolean; blockedByCount?: number; message?: string }> => {
      // 1. Proteksi: periksa apakah masih ada produk dengan category_slug yang sama
      const { count } = await checkCategoryProductUsage(category);
      if (count > 0) {
        return {
          ok: false,
          blockedByCount: count,
          message: `Kategori "${category.name}" masih digunakan oleh ${count} produk. Pindahkan produk tersebut ke kategori lain terlebih dahulu atau nonaktifkan kategori ini.`,
        };
      }

      // 2. Hapus dari tabel categories di Supabase
      try {
        const { error } = await supabase.from('categories').delete().eq('id', category.id);
        if (error) {
          let msg = error.message;
          const lower = msg.toLowerCase();
          if (lower.includes('foreign key') || lower.includes('violates')) {
            msg = `Kategori "${category.name}" masih terhubung dengan produk di database. Pindahkan produk atau nonaktifkan kategori ini.`;
          }
          return { ok: false, message: msg };
        }

        setCategories((prev) => {
          const next = prev.filter((c) => c.id !== category.id);
          persistCategoriesCache(next);
          return next;
        });
        showToast(`Kategori "${category.name}" berhasil dihapus`, 'info');
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          message: err?.message || 'Gagal menghapus kategori dari Supabase.',
        };
      }
    },
    [checkCategoryProductUsage, persistCategoriesCache, showToast]
  );

  const saveUserProfile = useCallback(
    (profile: UserProfile) => {
      const cleanName = profile.name.trim();
      const cleanWhatsapp = normalizeWhatsAppNumber(profile.whatsapp) || profile.whatsapp.trim();
      setUserProfile({
        name: cleanName,
        whatsapp: cleanWhatsapp,
      });
      showToast('Data pemesan berhasil disimpan', 'success');
    },
    [showToast]
  );

  const clearUserProfile = useCallback(() => {
    setUserProfile(null);
    showToast('Data pengguna dihapus dari perangkat ini', 'info');
  }, [showToast]);

  const resolveCategorySlug = useCallback(
    (categoryName: string, explicitSlug?: string): string => {
      if (explicitSlug?.trim()) return slugifyCategory(explicitSlug);
      const matched = categories.find(
        (c) =>
          c.name.trim().toLowerCase() === categoryName.trim().toLowerCase() ||
          c.slug.trim().toLowerCase() === slugifyCategory(categoryName)
      );
      return matched?.slug ?? slugifyCategory(categoryName);
    },
    [categories]
  );

  const fetchProducts = useCallback(async (): Promise<{ ok: boolean; message?: string }> => {
    if (productsRef.current.length === 0) {
      setIsLoadingProducts(true);
    }
    try {
      const { data, error } = await supabase
        .from('products')
        .select(PRODUCT_SELECT_COLUMNS)
        .order('created_at', { ascending: false });

      if (error) {
        const msg = error.message || 'Gagal memuat produk dari database Supabase.';
        if (productsRef.current.length === 0) {
          setProductsError(msg);
        }
        return { ok: false, message: msg };
      }

      const mapped = Array.isArray(data)
        ? data.map((row) => mapSupabaseProductRow(row, categoriesRef.current))
        : [];
      if (JSON.stringify(mapped) !== JSON.stringify(productsRef.current)) {
        productsRef.current = mapped;
        setProducts(mapped);
        persistProductsCache(mapped);
      }
      setProductsError('');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Gagal terhubung ke database Supabase.';
      if (productsRef.current.length === 0) {
        setProductsError(msg);
      }
      return { ok: false, message: msg };
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const fetchBanners = useCallback(async (): Promise<{ ok: boolean; message?: string }> => {
    setIsLoadingBanners(true);
    try {
      const { data, error } = await supabase
        .from('home_banners')
        .select(BANNER_SELECT_COLUMNS)
        .order('created_at', { ascending: false });

      if (error) {
        const msg = error.message || 'Gagal memuat banner beranda dari Supabase.';
        setBannersError(msg);
        setBannerSlides([]);
        return { ok: false, message: msg };
      }

      const mapped = Array.isArray(data)
        ? data.map((row) => mapSupabaseBannerRow(row))
        : [];
      setBannerSlides(mapped);
      setBannersError('');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Gagal terhubung ke server Supabase.';
      setBannersError(msg);
      setBannerSlides([]);
      return { ok: false, message: msg };
    } finally {
      setIsLoadingBanners(false);
    }
  }, []);

  const fetchSiteHeroSettings = useCallback(async () => {
    if (!initialSiteHeroCache.hasCache) {
      setIsLoadingSiteHero(true);
    }
    try {
      if (!isSupabaseConfigured) {
        setIsLoadingSiteHero(false);
        return;
      }
      const { data, error } = await supabase
        .from('site_settings')
        .select(SITE_SETTINGS_SELECT_COLUMNS)
        .eq('id', 'main')
        .maybeSingle();

      if (!error && data) {
        const nextHero: SiteHeroSettings = {
          heroLabel: String(data.hero_label ?? DEFAULT_SITE_HERO.heroLabel),
          heroTitle: String(data.hero_title ?? DEFAULT_SITE_HERO.heroTitle),
          heroDescription: String(data.hero_description ?? DEFAULT_SITE_HERO.heroDescription),
        };
        const currentHero = siteHeroRef.current;
        if (
          nextHero.heroLabel !== currentHero.heroLabel ||
          nextHero.heroTitle !== currentHero.heroTitle ||
          nextHero.heroDescription !== currentHero.heroDescription
        ) {
          siteHeroRef.current = nextHero;
          setSiteHeroSettings(nextHero);
          persistSiteHeroCache(nextHero);
        } else {
          persistSiteHeroCache(nextHero);
        }
      }
    } catch {
      // Pertahankan cache/default jika tabel site_settings belum siap
    } finally {
      setIsLoadingSiteHero(false);
    }
  }, [initialSiteHeroCache.hasCache]);

  const updateSiteHeroSettings = useCallback(
    async (next: SiteHeroSettings): Promise<{ ok: boolean; message?: string }> => {
      const cleanLabel = next.heroLabel.trim();
      const cleanTitle = next.heroTitle.trim();
      const cleanDesc = next.heroDescription.trim();

      const nextPayload: SiteHeroSettings = {
        heroLabel: cleanLabel,
        heroTitle: cleanTitle,
        heroDescription: cleanDesc,
      };
      siteHeroRef.current = nextPayload;
      setSiteHeroSettings(nextPayload);
      persistSiteHeroCache(nextPayload);

      if (!isSupabaseConfigured) {
        showToast('Konfigurasi teks beranda diperbarui', 'success');
        return { ok: true };
      }

      try {
        const rowPayload = {
          id: 'main',
          hero_label: cleanLabel,
          hero_title: cleanTitle,
          hero_description: cleanDesc,
          updated_at: new Date().toISOString(),
        };

        const { error } = await supabase
          .from('site_settings')
          .upsert(rowPayload, { onConflict: 'id' });

        if (error) {
          const msg = error.message || 'Gagal menyimpan konfigurasi ke Supabase.';
          showToast(msg, 'warning');
          return { ok: false, message: msg };
        }

        showToast('Konfigurasi Header Beranda berhasil disimpan', 'success');
        return { ok: true };
      } catch (err: any) {
        const msg = err?.message || 'Gagal menyimpan ke database.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }
    },
    [showToast]
  );

  // Muat produk, banner, dan riwayat pesanan murni dari Supabase saat aplikasi dibuka/di-refresh
  useEffect(() => {
    let active = true;

    void fetchProducts();
    void fetchBanners();
    void fetchSiteHeroSettings();

    const loadOrdersFromSupabase = async () => {
      if (!isSupabaseConfigured) return;
      try {
        const { data: orderRows, error: orderErr } = await supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);

        if (active && !orderErr && Array.isArray(orderRows)) {
          const mappedOrders = orderRows.map((r) => mapSupabaseOrderRow(r));
          setOrderDrafts(mappedOrders);
        }
      } catch {
        // Biarkan state pesanan tetap bersih bila tabel orders belum tersedia
      }
    };

    void loadOrdersFromSupabase();
    return () => {
      active = false;
    };
  }, [fetchProducts, fetchBanners, fetchSiteHeroSettings]);

  const buildSupabaseProductPayload = useCallback(
    (input: ProductInput) => {
      const variants = normalizeProductVariants(input.variants).map((v) => {
        const cleanVarImg =
          v.image_url && !isTemporaryBlobUrl(v.image_url) ? v.image_url.trim() : '';
        return {
          ...v,
          ...(cleanVarImg ? { image_url: cleanVarImg } : { image_url: undefined }),
          stock: input.availabilityType === 'ready_stock' ? Math.max(0, v.stock) : 0,
        };
      });
      const lowestPrice = getLowestVariantPrice(variants);
      const finalPrice =
        lowestPrice !== null ? lowestPrice : Math.max(0, Number(input.price) || 0);
      const finalStock =
        input.availabilityType === 'ready_stock'
          ? variants.length > 0
            ? variants.reduce((sum, v) => sum + v.stock, 0)
            : Math.max(0, Number(input.stock) || 0)
          : 0;
      const cleanedImages = input.images
        .filter(
          (img) =>
            typeof img === 'string' &&
            img.trim().length > 0 &&
            !isTemporaryBlobUrl(img)
        )
        .map((img) => img.trim())
        .slice(0, MAX_PRODUCT_IMAGES);
      const resolvedSlug = resolveCategorySlug(input.category, input.categorySlug);

      return {
        name: input.name.trim(),
        category: input.category,
        category_slug: resolvedSlug,
        images: cleanedImages,
        availability_type: input.availabilityType,
        stock: finalStock,
        estimated_days: Math.max(1, Number(input.estimatedDays) || 1),
        min_order: input.availabilityType === 'pre_order' ? Math.max(1, Number(input.minOrder) || 1) : 1,
        pricing_type: input.pricingType,
        price: finalPrice,
        description: input.description,
        variants,
        is_featured: Boolean(input.isFeatured),
        rating: normalizeProductRating(input.rating),
        review_count: normalizeNonNegativeInt(input.reviewCount, 0),
        sold_count: normalizeNonNegativeInt(input.soldCount, 0),
      };
    },
    [resolveCategorySlug]
  );

  const addProduct = useCallback(
    async (input: ProductInput): Promise<{ ok: boolean; product?: Product; message?: string }> => {
      const payload = buildSupabaseProductPayload(input);
      try {
        let { data, error } = await executeWithQuickRetry(() =>
          supabase
            .from('products')
            .insert(payload)
            .select(PRODUCT_SELECT_COLUMNS)
            .single()
        );

        if (error && error.message.toLowerCase().includes('null value in column "id"')) {
          const retry = await executeWithQuickRetry(() =>
            supabase
              .from('products')
              .insert({
                id: createId('prd'),
                ...payload,
              })
              .select(PRODUCT_SELECT_COLUMNS)
              .single()
          );
          data = retry.data;
          error = retry.error;
        }

        if (error) {
          const msg = error.message || 'Gagal menambahkan produk ke database Supabase.';
          showToast(msg, 'warning');
          return { ok: false, message: msg };
        }

        const created = mapSupabaseProductRow(
          data ?? { id: createId('prd'), ...payload },
          categoriesRef.current
        );

        setProducts((prev) => {
          const next = [created, ...prev.filter((item) => item.id !== created.id)];
          productsRef.current = next;
          persistProductsCache(next);
          return next;
        });
        setProductsError('');

        showToast(`"${created.name}" berhasil ditambahkan`, 'success');
        return { ok: true, product: created };
      } catch (err: any) {
        const msg = err?.message || 'Gagal terhubung ke server Supabase saat menambah produk.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }
    },
    [buildSupabaseProductPayload, showToast]
  );

  const updateProduct = useCallback(
    async (id: string, input: ProductInput): Promise<{ ok: boolean; message?: string }> => {
      const payload = {
        ...buildSupabaseProductPayload(input),
        updated_at: new Date().toISOString(),
      };
      try {
        const { data, error } = await executeWithQuickRetry(() =>
          supabase
            .from('products')
            .update(payload)
            .eq('id', id)
            .select(PRODUCT_SELECT_COLUMNS)
            .single()
        );

        if (error) {
          const msg = error.message || 'Gagal memperbarui produk di database Supabase.';
          showToast(msg, 'warning');
          return { ok: false, message: msg };
        }

        const updatedProduct = data
          ? mapSupabaseProductRow(data, categoriesRef.current)
          : mapSupabaseProductRow(
              {
                id,
                ...payload,
                created_at:
                  productsRef.current.find((item) => item.id === id)?.createdAt ??
                  new Date().toISOString(),
                view_count:
                  productsRef.current.find((item) => item.id === id)?.viewCount ?? 0,
              },
              categoriesRef.current
            );

        setProducts((prev) => {
          const exists = prev.some((item) => item.id === id);
          const next = exists
            ? prev.map((item) => (item.id === id ? updatedProduct : item))
            : [updatedProduct, ...prev];
          productsRef.current = next;
          persistProductsCache(next);
          return next;
        });
        setProductsError('');

        showToast('Perubahan produk disimpan ke database', 'success');
        return { ok: true };
      } catch (err: any) {
        const msg = err?.message || 'Gagal terhubung ke server Supabase saat memperbarui produk.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }
    },
    [buildSupabaseProductPayload, showToast]
  );

  const quickUpdateAvailability = useCallback(
    async (id: string, availabilityType: AvailabilityType) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;

      const existingVariants = normalizeProductVariants(target.variants).map((v) => ({
        ...v,
        stock:
          availabilityType === 'ready_stock'
            ? v.stock > 0
              ? v.stock
              : 5
            : 0,
      }));
      const nextStock =
        availabilityType === 'ready_stock'
          ? existingVariants.length > 0
            ? existingVariants.reduce((sum, v) => sum + v.stock, 0)
            : target.stock === 0
            ? 5
            : target.stock
          : 0;
      const updatedAt = new Date().toISOString();

      try {
        const { error } = await executeWithQuickRetry(() =>
          supabase
            .from('products')
            .update({
              availability_type: availabilityType,
              stock: nextStock,
              variants: existingVariants,
              updated_at: updatedAt,
            })
            .eq('id', id)
        );

        if (error) {
          showToast(`Gagal mengubah status produk: ${error.message}`, 'warning');
          return;
        }

        setProducts((prev) => {
          const next = prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  availabilityType,
                  stock: nextStock,
                  variants: existingVariants,
                  updatedAt,
                }
              : item
          );
          productsRef.current = next;
          persistProductsCache(next);
          return next;
        });
        showToast('Status produk diperbarui', 'info');
      } catch {
        showToast('Gagal mengubah status produk di Supabase', 'warning');
      }
    },
    [products, showToast]
  );

  const toggleProductFeatured = useCallback(
    async (id: string) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const nextFeatured = !target.isFeatured;
      const updatedAt = new Date().toISOString();

      try {
        const { error } = await executeWithQuickRetry(() =>
          supabase
            .from('products')
            .update({
              is_featured: nextFeatured,
              updated_at: updatedAt,
            })
            .eq('id', id)
        );

        if (error) {
          showToast(`Gagal memperbarui produk unggulan: ${error.message}`, 'warning');
          return;
        }

        setProducts((prev) => {
          const next = prev.map((item) =>
            item.id === id
              ? { ...item, isFeatured: nextFeatured, updatedAt }
              : item
          );
          productsRef.current = next;
          persistProductsCache(next);
          return next;
        });
        showToast(
          nextFeatured
            ? `"${target.name}" ditandai sebagai produk unggulan Beranda`
            : `"${target.name}" dihapus dari produk unggulan`,
          'info'
        );
      } catch {
        showToast('Gagal memperbarui produk unggulan di Supabase', 'warning');
      }
    },
    [products, showToast]
  );

  const recordProductView = useCallback((productId: string) => {
    if (!productId || typeof window === 'undefined') return;
    const sessionKey = `viewed_product_${productId}`;
    try {
      if (window.sessionStorage.getItem(sessionKey)) {
        return;
      }
      window.sessionStorage.setItem(sessionKey, '1');
    } catch {
      // Abaikan apabila akses sessionStorage dibatasi
    }

    setProducts((prev) => {
      const next = prev.map((item) =>
        item.id === productId
          ? { ...item, viewCount: Math.max(0, Number(item.viewCount) || 0) + 1 }
          : item
      );
      productsRef.current = next;
      persistProductsCache(next);
      return next;
    });

    if (isSupabaseConfigured) {
      void Promise.resolve(
        supabase.rpc('increment_product_view', { p_product_id: productId })
      )
        .then(({ error }) => {
          if (error) {
            console.warn('Gagal mencatat tayangan produk:', error.message);
          }
        })
        .catch(() => {
          // Abaikan kegagalan jaringan latar belakang agar pembukaan modal tidak terganggu
        });
    }
  }, []);

  const deleteProduct = useCallback(
    async (id: string) => {
      try {
        const { error } = await executeWithQuickRetry(() =>
          supabase.from('products').delete().eq('id', id)
        );
        if (error) {
          showToast(`Gagal menghapus produk: ${error.message}`, 'warning');
          return;
        }

        setCart((prev) => prev.filter((item) => item.productId !== id));
        setProducts((prev) => {
          const next = prev.filter((item) => item.id !== id);
          productsRef.current = next;
          persistProductsCache(next);
          return next;
        });
        showToast('Produk dihapus dari katalog', 'info');
      } catch {
        showToast('Gagal menghapus produk dari database Supabase', 'warning');
      }
    },
    [showToast]
  );

  const clearCatalog = useCallback(async () => {
    if (products.length === 0) {
      setCart([]);
      showToast('Katalog produk sudah kosong', 'info');
      return;
    }

    try {
      const ids = products.map((p) => p.id);
      const { error } = await executeWithQuickRetry(() =>
        supabase.from('products').delete().in('id', ids)
      );
      if (error) {
        showToast(`Gagal mengosongkan katalog: ${error.message}`, 'warning');
        return;
      }

      setCart([]);
      productsRef.current = [];
      setProducts([]);
      persistProductsCache([]);
      showToast('Seluruh produk katalog telah dikosongkan dari database', 'info');
    } catch {
      showToast('Gagal mengosongkan katalog produk di Supabase', 'warning');
    }
  }, [products, showToast]);

  const addBannerSlide = useCallback(
    async (
      input: EventBannerSlideInput
    ): Promise<{ ok: boolean; slide?: EventBannerSlide; message?: string }> => {
      const cleanImageUrl = input.imageUrl.trim();
      if (isTemporaryBlobUrl(cleanImageUrl) || isBase64DataImageUrl(cleanImageUrl)) {
        const msg =
          'Foto banner harus berupa URL publik Storage (bukan base64 atau blob sementara).';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }

      const payload = {
        category: mapBannerCategory(input.category),
        title: input.title.trim(),
        description: input.description.trim(),
        location_or_date: input.locationOrDate?.trim() || '',
        image_url: cleanImageUrl,
        is_active: Boolean(input.isActive),
      };

      try {
        let { data, error } = await supabase
          .from('home_banners')
          .insert(payload)
          .select('*')
          .single();

        if (error && error.message.toLowerCase().includes('null value in column "id"')) {
          const retry = await supabase
            .from('home_banners')
            .insert({ id: createId('bnr'), ...payload })
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error) {
          const msg = error.message || 'Gagal menambahkan slide banner ke Supabase.';
          showToast(msg, 'warning');
          return { ok: false, message: msg };
        }

        const created = data ? mapSupabaseBannerRow(data) : undefined;
        await fetchBanners();
        showToast(`Slide "${created?.title || payload.title}" ditambahkan`, 'success');
        return { ok: true, slide: created };
      } catch (err: any) {
        const msg = err?.message || 'Gagal terhubung ke Supabase saat menyimpan banner.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }
    },
    [fetchBanners, showToast]
  );

  const updateBannerSlide = useCallback(
    async (
      id: string,
      input: EventBannerSlideInput
    ): Promise<{ ok: boolean; message?: string }> => {
      const cleanImageUrl = input.imageUrl.trim();
      if (isTemporaryBlobUrl(cleanImageUrl) || isBase64DataImageUrl(cleanImageUrl)) {
        const msg =
          'Foto banner harus berupa URL publik Storage (bukan base64 atau blob sementara).';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }

      try {
        const { error } = await supabase
          .from('home_banners')
          .update({
            category: mapBannerCategory(input.category),
            title: input.title.trim(),
            description: input.description.trim(),
            location_or_date: input.locationOrDate?.trim() || '',
            image_url: cleanImageUrl,
            is_active: Boolean(input.isActive),
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);

        if (error) {
          const msg = error.message || 'Gagal memperbarui slide banner di Supabase.';
          showToast(msg, 'warning');
          return { ok: false, message: msg };
        }

        await fetchBanners();
        showToast('Perubahan slide banner disimpan', 'success');
        return { ok: true };
      } catch (err: any) {
        const msg = err?.message || 'Gagal terhubung ke Supabase saat memperbarui banner.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }
    },
    [fetchBanners, showToast]
  );

  const toggleBannerSlideActive = useCallback(
    async (id: string) => {
      const target = bannerSlides.find((s) => s.id === id);
      if (!target) return;
      const nextActive = !target.isActive;

      try {
        const { error } = await supabase
          .from('home_banners')
          .update({
            is_active: nextActive,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);

        if (error) {
          showToast(`Gagal mengubah status banner: ${error.message}`, 'warning');
          return;
        }

        await fetchBanners();
        showToast(nextActive ? 'Slide banner diaktifkan' : 'Slide banner dinonaktifkan', 'info');
      } catch {
        showToast('Gagal mengubah status slide banner di Supabase', 'warning');
      }
    },
    [bannerSlides, fetchBanners, showToast]
  );

  const deleteBannerSlide = useCallback(
    async (id: string) => {
      try {
        const { error } = await supabase.from('home_banners').delete().eq('id', id);
        if (error) {
          showToast(`Gagal menghapus slide banner: ${error.message}`, 'warning');
          return;
        }

        await fetchBanners();
        showToast('Slide banner dihapus', 'info');
      } catch {
        showToast('Gagal menghapus slide banner di Supabase', 'warning');
      }
    },
    [fetchBanners, showToast]
  );

  const clearBannerSlides = useCallback(async () => {
    if (bannerSlides.length === 0) {
      showToast('Daftar slide banner sudah kosong', 'info');
      return;
    }

    try {
      const ids = bannerSlides.map((b) => b.id);
      const { error } = await supabase.from('home_banners').delete().in('id', ids);
      if (error) {
        showToast(`Gagal mengosongkan slide banner: ${error.message}`, 'warning');
        return;
      }

      await fetchBanners();
      showToast('Seluruh slide banner telah dikosongkan dari database', 'info');
    } catch {
      showToast('Gagal mengosongkan slide banner di Supabase', 'warning');
    }
  }, [bannerSlides, fetchBanners, showToast]);

  const migrateLegacyBase64MediaToStorage = useCallback(async () => {
    if (!isSupabaseConfigured) {
      const msg = 'Konfigurasi Supabase belum aktif. Migrasi membutuhkan bucket kirana-media.';
      showToast(msg, 'warning');
      return {
        ok: false,
        migratedImagesCount: 0,
        updatedProductsCount: 0,
        updatedBannersCount: 0,
        failedCount: 0,
        message: msg,
      };
    }

    try {
      const [productsRes, bannersRes] = await Promise.all([
        supabase.from('products').select('id, images, variants'),
        supabase.from('home_banners').select('id, image_url'),
      ]);

      if (productsRes.error) {
        throw new Error(`Gagal membaca tabel products: ${productsRes.error.message}`);
      }
      if (bannersRes.error) {
        throw new Error(`Gagal membaca tabel home_banners: ${bannersRes.error.message}`);
      }

      const productRows = Array.isArray(productsRes.data) ? productsRes.data : [];
      const bannerRows = Array.isArray(bannersRes.data) ? bannersRes.data : [];

      const uniqueLegacyTasks = new Map<string, 'products' | 'variants' | 'banners'>();

      for (const row of productRows) {
        const imgs = Array.isArray(row.images) ? row.images : [];
        imgs.forEach((img: unknown) => {
          if (typeof img === 'string' && isBase64DataImageUrl(img)) {
            uniqueLegacyTasks.set(img.trim(), 'products');
          }
        });
        const vars = normalizeProductVariants(row.variants);
        vars.forEach((v) => {
          if (v.image_url && isBase64DataImageUrl(v.image_url)) {
            if (!uniqueLegacyTasks.has(v.image_url.trim())) {
              uniqueLegacyTasks.set(v.image_url.trim(), 'variants');
            }
          }
        });
      }

      for (const row of bannerRows) {
        if (typeof row.image_url === 'string' && isBase64DataImageUrl(row.image_url)) {
          uniqueLegacyTasks.set(row.image_url.trim(), 'banners');
        }
      }

      if (uniqueLegacyTasks.size === 0) {
        const msg = 'Seluruh foto produk & banner sudah tersimpan sebagai URL publik di Storage.';
        showToast(msg, 'info');
        return {
          ok: true,
          migratedImagesCount: 0,
          updatedProductsCount: 0,
          updatedBannersCount: 0,
          failedCount: 0,
          message: msg,
        };
      }

      const entries = Array.from(uniqueLegacyTasks.entries());
      const uploadedUrlMap = new Map<string, string>();
      let failedCount = 0;

      // Unggah paralel dalam batch 4 agar cepat dan stabil
      const BATCH_SIZE = 4;
      for (let i = 0; i < entries.length; i += BATCH_SIZE) {
        const chunk = entries.slice(i, i + BATCH_SIZE);
        await Promise.all(
          chunk.map(async ([dataUrl, folder]) => {
            try {
              const webpBlob = await convertDataImageUrlToWebPBlob(dataUrl, 1080, 0.82);
              const publicUrl = await uploadImageToKiranaMedia(webpBlob, folder);
              uploadedUrlMap.set(dataUrl, publicUrl);
            } catch {
              failedCount += 1;
            }
          })
        );
      }

      let updatedProductsCount = 0;
      let updatedBannersCount = 0;
      const nowIso = new Date().toISOString();

      await Promise.all(
        productRows.map(async (row) => {
          const origImgs = Array.isArray(row.images) ? row.images : [];
          let changed = false;
          const nextImgs = origImgs.map((img: unknown) => {
            if (typeof img === 'string') {
              const replacement = uploadedUrlMap.get(img.trim());
              if (replacement) {
                changed = true;
                return replacement;
              }
            }
            return img;
          });

          const origVars = normalizeProductVariants(row.variants);
          const nextVars = origVars.map((v) => {
            if (v.image_url) {
              const replacement = uploadedUrlMap.get(v.image_url.trim());
              if (replacement) {
                changed = true;
                return { ...v, image_url: replacement };
              }
            }
            return v;
          });

          if (!changed) return;

          const { error: updErr } = await supabase
            .from('products')
            .update({
              images: nextImgs,
              variants: nextVars,
              updated_at: nowIso,
            })
            .eq('id', row.id);

          if (!updErr) {
            updatedProductsCount += 1;
          } else {
            failedCount += 1;
          }
        })
      );

      await Promise.all(
        bannerRows.map(async (row) => {
          if (typeof row.image_url !== 'string') return;
          const replacement = uploadedUrlMap.get(row.image_url.trim());
          if (!replacement) return;

          const { error: updErr } = await supabase
            .from('home_banners')
            .update({
              image_url: replacement,
              updated_at: nowIso,
            })
            .eq('id', row.id);

          if (!updErr) {
            updatedBannersCount += 1;
          } else {
            failedCount += 1;
          }
        })
      );

      await Promise.all([fetchProducts(), fetchBanners()]);

      const migratedImagesCount = uploadedUrlMap.size;
      const msg =
        failedCount === 0
          ? `${migratedImagesCount} foto base64 berhasil dioptimalkan ke Storage (${updatedProductsCount} produk, ${updatedBannersCount} banner diperbarui).`
          : `${migratedImagesCount} foto berhasil diunggah ke Storage, namun ${failedCount} item gagal diproses.`;

      showToast(msg, failedCount === 0 ? 'success' : 'warning');
      return {
        ok: failedCount === 0,
        migratedImagesCount,
        updatedProductsCount,
        updatedBannersCount,
        failedCount,
        message: msg,
      };
    } catch (err: any) {
      const msg = err?.message || 'Gagal mengoptimalkan foto lama ke Supabase Storage.';
      showToast(msg, 'warning');
      return {
        ok: false,
        migratedImagesCount: 0,
        updatedProductsCount: 0,
        updatedBannersCount: 0,
        failedCount: 1,
        message: msg,
      };
    }
  }, [fetchBanners, fetchProducts, showToast]);

  const updateSettings = useCallback(
    (next: StoreSettings) => {
      const saved = catalogService.saveSettings(next);
      setSettings(saved);
      showToast('Pengaturan toko disimpan', 'success');
    },
    [showToast]
  );

  const addToCart = useCallback(
    (
      product: Product,
      quantity: number,
      customNote: string,
      selectedVariant?: ProductVariant | null
    ) => {
      if (product.availabilityType === 'out_of_stock') return;

      const variants = normalizeProductVariants(product.variants);
      const activeVariant =
        selectedVariant ?? (variants.length > 0 ? variants[0] : null);

      const itemAvailability: 'ready_stock' | 'pre_order' =
        product.availabilityType === 'ready_stock' ? 'ready_stock' : 'pre_order';

      const effectiveStock = activeVariant ? activeVariant.stock : product.stock;
      if (itemAvailability === 'ready_stock' && effectiveStock <= 0) {
        showToast('Stok varian yang dipilih sedang habis', 'warning');
        return;
      }

      const effectivePrice = activeVariant ? activeVariant.price : product.price;
      const normalizedNote = customNote.trim();
      const safeMinOrder = itemAvailability === 'pre_order' ? Math.max(1, product.minOrder) : 1;
      const safeQty = Math.max(safeMinOrder, quantity);
      const variantImage = activeVariant?.image_url?.trim() || '';
      const primaryImage = variantImage || (product.images[0] ?? '');
      const targetVariantId = activeVariant?.id ?? '';

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.productId === product.id &&
            (item.variantId ?? '') === targetVariantId &&
            item.customNote.trim() === normalizedNote
        );

        if (existingIndex >= 0) {
          return prev.map((item, idx) => {
            if (idx !== existingIndex) return item;
            const combinedQty = item.quantity + safeQty;
            const cappedQty =
              itemAvailability === 'ready_stock' && effectiveStock > 0
                ? Math.min(combinedQty, effectiveStock)
                : combinedQty;
            return {
              ...item,
              productImage: primaryImage || item.productImage,
              unitPrice: effectivePrice,
              maxStock: effectiveStock,
              quantity: cappedQty,
            };
          });
        }

        const newItem: CartItem = {
          cartItemId: createId('cart'),
          productId: product.id,
          productName: product.name,
          productImage: primaryImage,
          category: product.category,
          availabilityType: itemAvailability,
          pricingType: product.pricingType,
          unitPrice: effectivePrice,
          quantity:
            itemAvailability === 'ready_stock' && effectiveStock > 0
              ? Math.min(safeQty, effectiveStock)
              : safeQty,
          minOrder: safeMinOrder,
          maxStock: effectiveStock,
          estimatedDays: product.estimatedDays,
          customNote: normalizedNote,
          variantId: activeVariant?.id,
          variantModel: activeVariant?.model,
          variantColor: activeVariant?.color,
        };
        return [...prev, newItem];
      });

      const varText = [activeVariant?.model, activeVariant?.color].filter(Boolean).join(' · ');
      showToast(
        `"${product.name}"${varText ? ` (${varText})` : ''} masuk keranjang`,
        'success'
      );
    },
    [showToast]
  );

  const updateCartItemQuantity = useCallback((cartItemId: string, nextQuantity: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.cartItemId !== cartItemId) return item;
        const minQty = item.availabilityType === 'pre_order' ? Math.max(1, item.minOrder) : 1;
        let clamped = Math.max(minQty, nextQuantity);
        if (item.availabilityType === 'ready_stock' && item.maxStock > 0) {
          clamped = Math.min(clamped, item.maxStock);
        }
        return { ...item, quantity: clamped };
      })
    );
  }, []);

  const removeCartItem = useCallback((cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const recordOrderDraft = useCallback(
    (draft: Omit<OrderDraftRecord, 'id' | 'createdAt'>): string => {
      const id = createId('ord');
      const createdAt = new Date().toISOString();
      const record: OrderDraftRecord = {
        ...draft,
        id,
        createdAt,
      };
      setOrderDrafts((prev) => {
        const filtered = prev.filter(
          (item) => item.whatsappMessage !== record.whatsappMessage
        );
        return [record, ...filtered].slice(0, 50);
      });

      if (isSupabaseConfigured) {
        const basePayload = {
          id: record.id,
          created_at: record.createdAt,
          customer_name: record.customerName,
          delivery_method: record.deliveryMethod,
          address: record.address,
          total_items_count: record.totalItemsCount,
          ready_stock_count: record.readyStockCount,
          pre_order_count: record.preOrderCount,
          total_estimate: record.totalEstimate,
          has_starting_price: record.hasStartingPrice,
          is_custom_order: Boolean(record.isCustomOrder),
          item_summaries: record.itemSummaries,
          items: record.items ?? [],
          whatsapp_message: record.whatsappMessage,
          whatsapp_url: record.whatsappUrl,
          status: record.status,
        };
        const trimmedNote = record.additionalNotes?.trim() || null;

        void (async () => {
          try {
            const { error: errWithAdditional } = await supabase.from('orders').insert({
              ...basePayload,
              additional_notes: trimmedNote,
            });
            if (!errWithAdditional) return;

            const { error: errWithNotes } = await supabase.from('orders').insert({
              ...basePayload,
              notes: trimmedNote,
            });
            if (!errWithNotes) return;

            await supabase.from('orders').insert(basePayload);
          } catch {
            // Abaikan error sinkronisasi draf pesanan
          }
        })();
      }

      return id;
    },
    []
  );

  const markOrderDraftSent = useCallback((draftId: string) => {
    setOrderDrafts((prev) =>
      prev.map((item) => (item.id === draftId ? { ...item, status: 'sent' } : item))
    );
    if (isSupabaseConfigured) {
      void Promise.resolve(
        supabase.from('orders').update({ status: 'sent' }).eq('id', draftId)
      ).catch(() => undefined);
    }
  }, []);

  const updateOrderDraftStatus = useCallback(
    async (draftId: string, status: string) => {
      const targetOrder = orderDrafts.find((item) => item.id === draftId);
      const isTransitionToCompleted = Boolean(
        targetOrder && targetOrder.status !== 'selesai' && status === 'selesai'
      );

      setOrderDrafts((prev) =>
        prev.map((item) => (item.id === draftId ? { ...item, status: status as any } : item))
      );

      if (isSupabaseConfigured) {
        try {
          await supabase.from('orders').update({ status }).eq('id', draftId);
        } catch {
          // Abaikan jika tabel orders belum siap
        }

        if (isTransitionToCompleted && targetOrder?.items && targetOrder.items.length > 0) {
          const qtyByProductId = new Map<string, number>();
          for (const item of targetOrder.items) {
            const pid = typeof item.product_id === 'string' ? item.product_id.trim() : '';
            const qty = Math.max(0, Math.round(Number(item.quantity) || 0));
            if (!pid || pid.startsWith('custom') || qty <= 0) continue;
            qtyByProductId.set(pid, (qtyByProductId.get(pid) ?? 0) + qty);
          }

          const productIds = Array.from(qtyByProductId.keys());
          if (productIds.length > 0) {
            try {
              const { data: currentRows, error: selectErr } = await supabase
                .from('products')
                .select('id, sold_count')
                .in('id', productIds);

              if (!selectErr && Array.isArray(currentRows) && currentRows.length > 0) {
                const updatedSoldMap = new Map<string, number>();
                await Promise.all(
                  currentRows.map((row) => {
                    const pid = String(row.id);
                    const delta = qtyByProductId.get(pid) ?? 0;
                    const nextSold = normalizeNonNegativeInt(row.sold_count, 0) + delta;
                    updatedSoldMap.set(pid, nextSold);
                    return supabase
                      .from('products')
                      .update({ sold_count: nextSold })
                      .eq('id', row.id);
                  })
                );
                setProducts((prev) => {
                  const next = prev.map((item) =>
                    updatedSoldMap.has(item.id)
                      ? { ...item, soldCount: updatedSoldMap.get(item.id) ?? item.soldCount }
                      : item
                  );
                  productsRef.current = next;
                  persistProductsCache(next);
                  return next;
                });
                showToast('Pesanan selesai & jumlah terjual produk otomatis bertambah', 'success');
                return;
              }
            } catch {
              // Tetap pertahankan pembaruan status pesanan apabila sinkronisasi sold_count gagal
            }
          }
        }
      }

      showToast('Status pesanan diperbarui', 'success');
    },
    [orderDrafts, showToast]
  );

  const deleteOrderDraft = useCallback(
    (draftId: string) => {
      setOrderDrafts((prev) => prev.filter((item) => item.id !== draftId));
      if (isSupabaseConfigured) {
        void Promise.resolve(supabase.from('orders').delete().eq('id', draftId)).catch(
          () => undefined
        );
      }
      showToast('Item riwayat pesanan dihapus', 'info');
    },
    [showToast]
  );

  const clearOrderDrafts = useCallback(() => {
    setOrderDrafts([]);
    showToast('Seluruh riwayat pesanan dibersihkan', 'info');
  }, [showToast]);

  const activeBannerSlides = useMemo(
    () => bannerSlides.filter((slide) => slide.isActive && slide.imageUrl.trim().length > 0),
    [bannerSlides]
  );

  const readyStockCartItems = useMemo(
    () => cart.filter((item) => item.availabilityType === 'ready_stock'),
    [cart]
  );

  const preOrderCartItems = useMemo(
    () => cart.filter((item) => item.availabilityType === 'pre_order'),
    [cart]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const isUserProfileSaved = useMemo(
    () => Boolean(userProfile && (userProfile.name.trim().length > 0 || userProfile.whatsapp.trim().length > 0)),
    [userProfile]
  );

  const activeCategories = useMemo(
    () => sortCategoriesAsc(categories.filter((cat) => cat.is_active)),
    [categories]
  );

  const value: StoreContextValue = {
    products,
    isLoadingProducts,
    productsError,
    bannerSlides,
    activeBannerSlides,
    isLoadingBanners,
    bannersError,
    siteHeroSettings,
    isLoadingSiteHero,
    fetchSiteHeroSettings,
    updateSiteHeroSettings,
    settings,
    userProfile,
    isUserProfileSaved,
    authenticatedUserProfile,
    cart,
    cartCount,
    readyStockCartItems,
    preOrderCartItems,
    cartSubtotal,
    orderDrafts,
    activePage,
    isCartOpen,
    isHowToOrderOpen,
    isAdminAuthOpen,
    authModalTab,
    isAdminPanelOpen,
    requestedAdminSubView,
    isAdminAuthenticated,
    adminUser,
    managedUsers,
    isLoadingManagedUsers,
    categories,
    activeCategories,
    isLoadingCategories,
    categoriesError,
    toasts,
    setActivePage,
    setIsCartOpen,
    setIsHowToOrderOpen,
    setIsAdminAuthOpen,
    setAuthModalTab,
    setIsAdminPanelOpen,
    openAccountModal,
    openAdminFlow,
    openAdminPanelAt,
    clearRequestedAdminSubView,
    authenticateAdmin,
    authenticateAdminWithEmail,
    registerCustomerWithEmail,
    logoutAdmin,
    logoutCustomerAccount,
    updateOwnCustomerProfile,
    fetchManagedUsers,
    createManagedUser,
    updateManagedUser,
    deleteManagedUser,
    fetchCategories,
    createCategory,
    updateCategory,
    checkCategoryProductUsage,
    deleteCategory,
    saveUserProfile,
    clearUserProfile,
    fetchProducts,
    addProduct,
    updateProduct,
    quickUpdateAvailability,
    toggleProductFeatured,
    recordProductView,
    deleteProduct,
    clearCatalog,
    fetchBanners,
    addBannerSlide,
    updateBannerSlide,
    toggleBannerSlideActive,
    deleteBannerSlide,
    clearBannerSlides,
    migrateLegacyBase64MediaToStorage,
    updateSettings,
    addToCart,
    updateCartItemQuantity,
    removeCartItem,
    clearCart,
    recordOrderDraft,
    markOrderDraftSent,
    updateOrderDraftStatus,
    deleteOrderDraft,
    clearOrderDrafts,
    showToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
