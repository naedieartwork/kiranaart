import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Images,
  KeyRound,
  Layout,
  LayoutGrid,
  List,
  ListFilter,
  Loader2,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  PlusCircle,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Star,
  Tags,
  Trash2,
  User,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
  FileText,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isBase64DataImageUrl } from '../services/supabaseClient';
import {
  AvailabilityType,
  CategoryInput,
  CategoryRecord,
  EventBannerSlide,
  EventBannerSlideInput,
  OrderDraftRecord,
  Product,
  ProductCategory,
  ProductInput,
  StoreSettings,
  UserProfileRecord,
  UserRole,
} from '../types/catalog';
import {
  CATEGORY_ICON_OPTIONS,
  getCategoryIconComponent,
  productMatchesCategoryFilter,
  productMatchesCategoryRecord,
  slugifyCategory,
} from '../utils/categoryHelpers';
import {
  formatProductPrice,
  formatRupiah,
  getDeliveryMethodLabel,
  normalizeWhatsAppNumber,
} from '../utils/formatters';
import {
  getLowestVariantPrice,
  hasDifferentVariantPrices,
  normalizeProductVariants,
} from '../utils/variantHelpers';
import { AdminAnalyticsView } from './AdminAnalyticsView';
import { BannerForm } from './BannerForm';
import { MegaMendungCrestIcon } from './MegaMendungPattern';
import { ProductForm } from './ProductFormModal';
import { ResilientImage } from './ResilientImage';

export type AdminSubView =
  | 'products-list'
  | 'products-new'
  | 'products-categories'
  | 'home-banners'
  | 'home-featured'
  | 'orders-history'
  | 'analytics'
  | 'settings-contact'
  | 'settings-utilities'
  | 'settings-profile'
  | 'home-hero-text'
  | 'accounts-list'
  | 'accounts-new';

export const AdminPanelModal: React.FC = () => {
  const {
    isAdminPanelOpen,
    setIsAdminPanelOpen,
    requestedAdminSubView,
    clearRequestedAdminSubView,
    isAdminAuthenticated,
    adminUser,
    authenticatedUserProfile,
    updateOwnCustomerProfile,
    logoutAdmin,
    products,
    isLoadingProducts,
    productsError,
    fetchProducts,
    bannerSlides,
    isLoadingBanners,
    bannersError,
    fetchBanners,
    settings,
    orderDrafts,
    categories,
    isLoadingCategories,
    categoriesError,
    fetchCategories,
    createCategory,
    updateCategory,
    checkCategoryProductUsage,
    deleteCategory,
    managedUsers,
    isLoadingManagedUsers,
    fetchManagedUsers,
    createManagedUser,
    updateManagedUser,
    deleteManagedUser,
    addProduct,
    updateProduct,
    quickUpdateAvailability,
    toggleProductFeatured,
    deleteProduct,
    clearCatalog,
    addBannerSlide,
    updateBannerSlide,
    toggleBannerSlideActive,
    deleteBannerSlide,
    clearBannerSlides,
    migrateLegacyBase64MediaToStorage,
    updateSettings,
    updateOrderDraftStatus,
    deleteOrderDraft,
    siteHeroSettings,
    isLoadingSiteHero,
    fetchSiteHeroSettings,
    updateSiteHeroSettings,
    showToast,
  } = useStore();

  const isSuperadmin = adminUser?.role === 'superadmin';

  // Sub-view aktif
  const [activeSubView, setActiveSubView] = useState<AdminSubView>('products-list');

  // Accordion state (Katalog Produk terbuka default)
  const [openAccordions, setOpenAccordions] = useState<{
    catalog: boolean;
    home: boolean;
    settings: boolean;
    accounts: boolean;
  }>({
    catalog: true,
    home: false,
    settings: false,
    accounts: false,
  });

  // Mobile Slide-over Drawer state
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // State produk
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<'Semua' | ProductCategory>('Semua');
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [isMigratingLegacyMedia, setIsMigratingLegacyMedia] = useState(false);
  const [legacyMigrationResult, setLegacyMigrationResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // State mode tampilan daftar produk ('list' | 'grid') tersimpan di localStorage
  const [productViewMode, setProductViewMode] = useState<'list' | 'grid'>(() => {
    try {
      const saved = localStorage.getItem('kirana_admin_product_view_mode');
      if (saved === 'grid' || saved === 'list') return saved;
    } catch {
      // ignore fallback
    }
    return 'list';
  });

  // State paginasi produk (opsi 5, 10, 20 - default 10)
  const [productPageSize, setProductPageSize] = useState<number>(10);
  const [productCurrentPage, setProductCurrentPage] = useState<number>(1);

  // State banner acara & dokumentasi
  const [editingSlide, setEditingSlide] = useState<EventBannerSlide | null>(null);
  const [isBannerFormOpen, setIsBannerFormOpen] = useState(false);
  const [isSavingBanner, setIsSavingBanner] = useState(false);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | null>(null);

  // State pengaturan toko
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);
  const [heroForm, setHeroForm] = useState(siteHeroSettings);
  const [isSavingHero, setIsSavingHero] = useState(false);

  // State profil pengelola sendiri
  const [ownProfileName, setOwnProfileName] = useState('');
  const [ownProfileWhatsapp, setOwnProfileWhatsapp] = useState('');
  const [ownProfileError, setOwnProfileError] = useState('');
  const [isSavingOwnProfile, setIsSavingOwnProfile] = useState(false);

  // State utilitas konfirmasi hapus
  const [confirmClearProducts, setConfirmClearProducts] = useState(false);
  const [confirmClearBanners, setConfirmClearBanners] = useState(false);

  // State riwayat pesanan
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<OrderDraftRecord | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // State Manajemen Akun (Khusus Superadmin)
  const [accountSearchQuery, setAccountSearchQuery] = useState('');
  const [accountRoleFilter, setAccountRoleFilter] = useState<'all' | 'admin' | 'pelanggan'>('all');
  const [accountsFetchError, setAccountsFetchError] = useState('');
  const [confirmDeleteAccountId, setConfirmDeleteAccountId] = useState<string | null>(null);
  const [deletingAccountId, setDeletingAccountId] = useState<string | null>(null);

  // State Form Tambah Akun Baru
  const [newAccountForm, setNewAccountForm] = useState<{
    fullName: string;
    email: string;
    password: string;
    whatsapp: string;
    role: 'admin' | 'pelanggan';
  }>({
    fullName: '',
    email: '',
    password: '',
    whatsapp: '',
    role: 'admin',
  });
  const [showNewAccountPassword, setShowNewAccountPassword] = useState(false);
  const [newAccountError, setNewAccountError] = useState('');
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);

  // State Modal Edit Akun
  const [editingAccount, setEditingAccount] = useState<UserProfileRecord | null>(null);
  const [editAccountForm, setEditAccountForm] = useState<{
    fullName: string;
    whatsapp: string;
    role: UserRole;
    isActive: boolean;
  }>({
    fullName: '',
    whatsapp: '',
    role: 'pelanggan',
    isActive: true,
  });
  const [editAccountError, setEditAccountError] = useState('');
  const [isUpdatingAccount, setIsUpdatingAccount] = useState(false);

  // State CRUD Kelola Kategori
  const [isCategoryFormOpen, setIsCategoryFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryRecord | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryInput>({
    name: '',
    slug: '',
    icon_name: 'LayoutGrid',
    sort_order: 1,
    is_active: true,
  });
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [categoryFormError, setCategoryFormError] = useState('');
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // State Hapus Kategori dengan Proteksi
  const [deletingCategoryTarget, setDeletingCategoryTarget] = useState<CategoryRecord | null>(null);
  const [deleteCheckLoading, setDeleteCheckLoading] = useState(false);
  const [deleteBlockedCount, setDeleteBlockedCount] = useState<number>(0);
  const [deleteCategoryError, setDeleteCategoryError] = useState('');
  const [isDeletingCategory, setIsDeletingCategory] = useState(false);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    setHeroForm(siteHeroSettings);
  }, [siteHeroSettings]);

  useEffect(() => {
    setOwnProfileName(
      authenticatedUserProfile?.full_name || adminUser?.fullName || ''
    );
    setOwnProfileWhatsapp(authenticatedUserProfile?.whatsapp || '');
    setOwnProfileError('');
  }, [authenticatedUserProfile, adminUser?.fullName, isAdminPanelOpen]);

  useEffect(() => {
    if (!isAdminPanelOpen || !requestedAdminSubView) return;
    if (requestedAdminSubView === 'settings-profile') {
      setActiveSubView('settings-profile');
      setOpenAccordions((prev) => ({ ...prev, settings: true }));
    } else if (requestedAdminSubView === 'products-list') {
      setActiveSubView('products-list');
      setOpenAccordions((prev) => ({ ...prev, catalog: true }));
    }
    clearRequestedAdminSubView();
  }, [isAdminPanelOpen, requestedAdminSubView, clearRequestedAdminSubView]);

  // Reset ke halaman 1 saat pencarian, filter kategori, atau jumlah item per halaman berubah
  useEffect(() => {
    setProductCurrentPage(1);
  }, [productSearch, productCategoryFilter, productPageSize]);

  // Muat ulang kategori dari Supabase saat panel admin dibuka
  useEffect(() => {
    if (!isAdminPanelOpen || !isAdminAuthenticated) return;
    fetchCategories();
  }, [isAdminPanelOpen, isAdminAuthenticated, fetchCategories]);

  // Muat daftar akun otomatis saat Superadmin membuka panel
  useEffect(() => {
    if (!isAdminPanelOpen || !isAdminAuthenticated || !isSuperadmin) return;
    let active = true;
    fetchManagedUsers().then((res) => {
      if (active && !res.ok && res.message) {
        setAccountsFetchError(res.message);
      } else if (active) {
        setAccountsFetchError('');
      }
    });
    return () => {
      active = false;
    };
  }, [isAdminPanelOpen, isAdminAuthenticated, isSuperadmin, fetchManagedUsers]);

  // Kembalikan sub-view ke products-list jika bukan superadmin tapi sedang di sub-view akun
  useEffect(() => {
    if (!isSuperadmin && (activeSubView === 'accounts-list' || activeSubView === 'accounts-new')) {
      setActiveSubView('products-list');
    }
  }, [isSuperadmin, activeSubView]);

  useEffect(() => {
    if (!isAdminPanelOpen) {
      setIsMobileDrawerOpen(false);
      setEditingProduct(null);
      setConfirmDeleteProductId(null);
      setConfirmClearProducts(false);
      setIsBannerFormOpen(false);
      setEditingSlide(null);
      setConfirmDeleteBannerId(null);
      setConfirmClearBanners(false);
      setSelectedOrderDetails(null);
      setEditingAccount(null);
      setConfirmDeleteAccountId(null);
      setNewAccountError('');
      setEditAccountError('');
      setIsCategoryFormOpen(false);
      setEditingCategory(null);
      setCategoryFormError('');
      setDeletingCategoryTarget(null);
      setDeleteBlockedCount(0);
      setDeleteCategoryError('');
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deletingCategoryTarget) {
          setDeletingCategoryTarget(null);
          return;
        }
        if (isCategoryFormOpen) {
          setIsCategoryFormOpen(false);
          setEditingCategory(null);
          return;
        }
        if (editingAccount) {
          setEditingAccount(null);
          return;
        }
        if (selectedOrderDetails) {
          setSelectedOrderDetails(null);
          return;
        }
        if (isMobileDrawerOpen) {
          setIsMobileDrawerOpen(false);
          return;
        }
        setIsAdminPanelOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isAdminPanelOpen,
    isMobileDrawerOpen,
    selectedOrderDetails,
    editingAccount,
    isCategoryFormOpen,
    deletingCategoryTarget,
    setIsAdminPanelOpen,
  ]);

  // Jumlah produk unggulan aktif (isFeatured === true)
  const featuredProducts = useMemo(
    () => products.filter((p) => Boolean(p.isFeatured)),
    [products]
  );

  // Filter daftar produk
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (
        productCategoryFilter !== 'Semua' &&
        !productMatchesCategoryFilter(p, productCategoryFilter, categories)
      ) {
        return false;
      }
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchDesc = p.description.toLowerCase().includes(q);
        const matchCat = p.category.toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchCat) return false;
      }
      return true;
    });
  }, [products, productCategoryFilter, productSearch, categories]);

  // Total halaman dan data produk terpaginasi
  const totalProductPages = Math.max(1, Math.ceil(filteredProducts.length / productPageSize));
  const safeProductPage = Math.min(productCurrentPage, totalProductPages);
  const paginatedProducts = useMemo(() => {
    const startIdx = (safeProductPage - 1) * productPageSize;
    return filteredProducts.slice(startIdx, startIdx + productPageSize);
  }, [filteredProducts, safeProductPage, productPageSize]);

  // Filter pesanan
  const filteredOrders = useMemo(() => {
    const q = orderSearchQuery.trim().toLowerCase();
    return orderDrafts.filter((ord) => {
      if (orderStatusFilter !== 'all' && ord.status !== orderStatusFilter) {
        return false;
      }
      if (q) {
        const matchName = ord.customerName.toLowerCase().includes(q);
        const matchId = ord.id.toLowerCase().includes(q);
        const matchMsg = ord.whatsappMessage.toLowerCase().includes(q);
        if (!matchName && !matchId && !matchMsg) return false;
      }
      return true;
    });
  }, [orderDrafts, orderStatusFilter, orderSearchQuery]);

  // Ringkasan statistik pesanan (pesanan selesai, pendapatan, dan produk terlaris)
  const orderStats = useMemo(() => {
    const completedOrders = orderDrafts.filter((ord) => ord.status === 'selesai');
    const completedCount = completedOrders.length;
    const totalRevenue = completedOrders.reduce(
      (sum, ord) => sum + Math.max(0, Number(ord.totalEstimate) || 0),
      0
    );
    const completedItemsCount = completedOrders.reduce((sum, ord) => {
      if (Array.isArray(ord.items) && ord.items.length > 0) {
        return (
          sum +
          ord.items.reduce(
            (itemSum, it) => itemSum + Math.max(0, Math.round(Number(it.quantity) || 0)),
            0
          )
        );
      }
      return sum + Math.max(0, Math.round(Number(ord.totalItemsCount) || 0));
    }, 0);

    const sortedProducts = [...products].sort(
      (a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0)
    );
    const topCatalogProduct = sortedProducts[0];
    const topCatalogSold = topCatalogProduct
      ? Math.max(0, Math.round(Number(topCatalogProduct.soldCount) || 0))
      : 0;

    const completedQtyByProduct = new Map<string, { name: string; qty: number }>();
    for (const ord of completedOrders) {
      if (!Array.isArray(ord.items)) continue;
      for (const it of ord.items) {
        const key = (it.product_id || it.product_name || '').trim();
        const name = (it.product_name || '').trim();
        const qty = Math.max(0, Math.round(Number(it.quantity) || 0));
        if (!key || !name || qty <= 0) continue;
        const existing = completedQtyByProduct.get(key);
        completedQtyByProduct.set(key, {
          name,
          qty: (existing?.qty ?? 0) + qty,
        });
      }
    }

    let topFromOrdersName = '';
    let topFromOrdersQty = 0;
    completedQtyByProduct.forEach((entry) => {
      if (entry.qty > topFromOrdersQty) {
        topFromOrdersQty = entry.qty;
        topFromOrdersName = entry.name;
      }
    });

    const bestSellerCount = topCatalogSold > 0 ? topCatalogSold : topFromOrdersQty;
    const bestSellerName =
      topCatalogSold > 0 && topCatalogProduct ? topCatalogProduct.name : topFromOrdersName;

    const activeOrdersCount = orderDrafts.filter((ord) => ord.status !== 'selesai').length;

    return {
      completedCount,
      totalOrdersCount: orderDrafts.length,
      activeOrdersCount,
      totalRevenue,
      completedItemsCount,
      bestSellerCount,
      bestSellerName,
    };
  }, [orderDrafts, products]);

  // Filter akun pengguna (Manajemen Akun)
  const filteredManagedUsers = useMemo(() => {
    const q = accountSearchQuery.trim().toLowerCase();
    return managedUsers.filter((usr) => {
      if (accountRoleFilter === 'admin' && usr.role !== 'admin' && usr.role !== 'superadmin') {
        return false;
      }
      if (accountRoleFilter === 'pelanggan' && usr.role !== 'pelanggan') {
        return false;
      }
      if (q) {
        const matchName = usr.full_name.toLowerCase().includes(q);
        const matchEmail = usr.email.toLowerCase().includes(q);
        const matchWa = usr.whatsapp.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchWa) return false;
      }
      return true;
    });
  }, [managedUsers, accountRoleFilter, accountSearchQuery]);

  // Hitung sisa foto base64 lama (data:image/...) pada produk & banner
  const legacyBase64Stats = useMemo(() => {
    let productImagesCount = 0;
    let variantImagesCount = 0;
    let bannerImagesCount = 0;

    for (const prod of products) {
      for (const img of prod.images) {
        if (isBase64DataImageUrl(img)) productImagesCount += 1;
      }
      for (const variant of normalizeProductVariants(prod.variants)) {
        if (isBase64DataImageUrl(variant.image_url)) variantImagesCount += 1;
      }
    }

    for (const slide of bannerSlides) {
      if (isBase64DataImageUrl(slide.imageUrl)) bannerImagesCount += 1;
    }

    return {
      productImagesCount,
      variantImagesCount,
      bannerImagesCount,
      totalImages: productImagesCount + variantImagesCount + bannerImagesCount,
    };
  }, [products, bannerSlides]);

  const handleRunLegacyMediaMigration = async () => {
    if (isMigratingLegacyMedia) return;
    setIsMigratingLegacyMedia(true);
    setLegacyMigrationResult(null);
    try {
      const res = await migrateLegacyBase64MediaToStorage();
      setLegacyMigrationResult({
        ok: res.ok,
        message: res.message,
      });
    } finally {
      setIsMigratingLegacyMedia(false);
    }
  };

  if (!isAdminPanelOpen || !isAdminAuthenticated) return null;

  const toggleAccordion = (key: 'catalog' | 'home' | 'settings' | 'accounts') => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSetProductViewMode = (mode: 'list' | 'grid') => {
    setProductViewMode(mode);
    try {
      localStorage.setItem('kirana_admin_product_view_mode', mode);
    } catch {
      // ignore
    }
  };

  const navigateTo = (view: AdminSubView) => {
    setActiveSubView(view);
    setIsMobileDrawerOpen(false);
    if (view === 'products-new') {
      setEditingProduct(null);
    }
    if (view === 'products-categories') {
      fetchCategories();
    }
    if (view === 'home-hero-text') {
      void fetchSiteHeroSettings();
    }
    if (view === 'accounts-list' && isSuperadmin) {
      fetchManagedUsers().then((res) => {
        setAccountsFetchError(res.ok ? '' : res.message || '');
      });
    }
  };

  const handleSaveProduct = async (input: ProductInput) => {
    setIsSavingProduct(true);
    try {
      const res = editingProduct
        ? await updateProduct(editingProduct.id, input)
        : await addProduct(input);
      if (!res.ok) return;
      setEditingProduct(null);
      setActiveSubView('products-list');
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleSaveBanner = async (input: EventBannerSlideInput) => {
    setIsSavingBanner(true);
    try {
      const res = editingSlide
        ? await updateBannerSlide(editingSlide.id, input)
        : await addBannerSlide(input);
      if (!res.ok) return;
      setIsBannerFormOpen(false);
      setEditingSlide(null);
    } finally {
      setIsSavingBanner(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      ...settingsForm,
      whatsappNumber: normalizeWhatsAppNumber(settingsForm.whatsappNumber),
      adminPin: settingsForm.adminPin.trim() || '1234',
    });
  };

  const handleSaveOwnManagerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnProfileError('');
    setIsSavingOwnProfile(true);
    try {
      const res = await updateOwnCustomerProfile(ownProfileName, ownProfileWhatsapp);
      if (!res.ok) {
        setOwnProfileError(res.message || 'Gagal menyimpan profil pengelola.');
      }
    } finally {
      setIsSavingOwnProfile(false);
    }
  };

  const handleCopyOrderText = async (order: OrderDraftRecord) => {
    try {
      await navigator.clipboard.writeText(order.whatsappMessage);
      setCopiedOrderId(order.id);
      showToast('Pesan pesanan berhasil disalin', 'success');
      window.setTimeout(() => setCopiedOrderId(null), 2000);
    } catch {
      showToast('Gagal menyalin ke clipboard', 'warning');
    }
  };

  const handleRefreshManagedUsers = async () => {
    const res = await fetchManagedUsers();
    setAccountsFetchError(res.ok ? '' : res.message || '');
  };

  const handleCreateManagedAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewAccountError('');
    setIsCreatingAccount(true);
    try {
      const res = await createManagedUser(newAccountForm);
      if (!res.ok) {
        setNewAccountError(res.message || 'Gagal membuat akun baru.');
        return;
      }
      setNewAccountForm({
        fullName: '',
        email: '',
        password: '',
        whatsapp: '',
        role: 'admin',
      });
      setShowNewAccountPassword(false);
      setActiveSubView('accounts-list');
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const handleOpenEditAccount = (user: UserProfileRecord) => {
    setEditingAccount(user);
    setEditAccountForm({
      fullName: user.full_name || '',
      whatsapp: user.whatsapp || '',
      role: user.role,
      isActive: user.is_active,
    });
    setEditAccountError('');
  };

  const handleSaveEditAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setEditAccountError('');
    setIsUpdatingAccount(true);
    try {
      const res = await updateManagedUser(editingAccount, editAccountForm);
      if (!res.ok) {
        setEditAccountError(res.message || 'Gagal menyimpan perubahan akun.');
        return;
      }
      setEditingAccount(null);
    } finally {
      setIsUpdatingAccount(false);
    }
  };

  const handleDeleteManagedAccount = async (user: UserProfileRecord) => {
    setDeletingAccountId(user.user_id);
    try {
      const res = await deleteManagedUser(user);
      if (!res.ok && res.message) {
        showToast(res.message, 'warning');
      }
      setConfirmDeleteAccountId(null);
    } finally {
      setDeletingAccountId(null);
    }
  };

  // Handlers CRUD Kategori
  const handleOpenCreateCategory = () => {
    const nextOrder =
      categories.length > 0
        ? Math.max(...categories.map((c) => Number(c.sort_order) || 0)) + 1
        : 1;
    setEditingCategory(null);
    setCategoryForm({
      name: '',
      slug: '',
      icon_name: 'LayoutGrid',
      sort_order: nextOrder,
      is_active: true,
    });
    setIsSlugManuallyEdited(false);
    setCategoryFormError('');
    setIsCategoryFormOpen(true);
  };

  const handleOpenEditCategory = (cat: CategoryRecord) => {
    setEditingCategory(cat);
    setCategoryForm({
      name: cat.name,
      slug: cat.slug,
      icon_name: cat.icon_name || 'LayoutGrid',
      sort_order: cat.sort_order || 1,
      is_active: cat.is_active,
    });
    setIsSlugManuallyEdited(true);
    setCategoryFormError('');
    setIsCategoryFormOpen(true);
  };

  const handleCategoryNameChange = (value: string) => {
    setCategoryForm((prev) => ({
      ...prev,
      name: value,
      slug: !editingCategory && !isSlugManuallyEdited ? slugifyCategory(value) : prev.slug,
    }));
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryFormError('');
    setIsSavingCategory(true);
    try {
      const payload: CategoryInput = {
        ...categoryForm,
        slug: slugifyCategory(categoryForm.slug || categoryForm.name),
      };
      const res = editingCategory
        ? await updateCategory(editingCategory, payload)
        : await createCategory(payload);

      if (!res.ok) {
        setCategoryFormError(res.message || 'Gagal menyimpan kategori.');
        return;
      }

      if (
        editingCategory &&
        res.category &&
        (productCategoryFilter === editingCategory.name ||
          productCategoryFilter === editingCategory.slug)
      ) {
        setProductCategoryFilter(res.category.name);
      }

      setIsCategoryFormOpen(false);
      setEditingCategory(null);
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleRequestDeleteCategory = async (cat: CategoryRecord) => {
    setDeletingCategoryTarget(cat);
    setDeleteCheckLoading(true);
    setDeleteBlockedCount(0);
    setDeleteCategoryError('');
    try {
      const { count } = await checkCategoryProductUsage(cat);
      setDeleteBlockedCount(count);
    } finally {
      setDeleteCheckLoading(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCategoryTarget) return;
    setIsDeletingCategory(true);
    setDeleteCategoryError('');
    try {
      const res = await deleteCategory(deletingCategoryTarget);
      if (!res.ok) {
        if (typeof res.blockedByCount === 'number' && res.blockedByCount > 0) {
          setDeleteBlockedCount(res.blockedByCount);
        }
        setDeleteCategoryError(res.message || 'Gagal menghapus kategori.');
        return;
      }
      if (
        productCategoryFilter === deletingCategoryTarget.name ||
        productCategoryFilter === deletingCategoryTarget.slug
      ) {
        setProductCategoryFilter('Semua');
      }
      setDeletingCategoryTarget(null);
    } finally {
      setIsDeletingCategory(false);
    }
  };

  const handleDeactivateBlockedCategory = async () => {
    if (!deletingCategoryTarget) return;
    setIsDeletingCategory(true);
    setDeleteCategoryError('');
    try {
      const res = await updateCategory(deletingCategoryTarget, {
        name: deletingCategoryTarget.name,
        slug: deletingCategoryTarget.slug,
        icon_name: deletingCategoryTarget.icon_name,
        sort_order: deletingCategoryTarget.sort_order,
        is_active: false,
      });
      if (!res.ok) {
        setDeleteCategoryError(res.message || 'Gagal menonaktifkan kategori.');
        return;
      }
      setDeletingCategoryTarget(null);
    } finally {
      setIsDeletingCategory(false);
    }
  };

  // Helper judul & breadcrumb
  const getViewMeta = (view: AdminSubView) => {
    switch (view) {
      case 'products-list':
        return { section: 'Katalog Produk', title: 'Daftar Produk', icon: Package };
      case 'products-new':
        return {
          section: 'Katalog Produk',
          title: editingProduct ? `Edit "${editingProduct.name}"` : 'Tambah Produk Baru',
          icon: PlusCircle,
        };
      case 'products-categories':
        return { section: 'Katalog Produk', title: 'Kelola Kategori', icon: Tags };
      case 'home-banners':
        return { section: 'Tampilan Beranda', title: 'Banner Acara & Dokumentasi', icon: Images };
      case 'home-featured':
        return { section: 'Tampilan Beranda', title: 'Produk Unggulan (Featured)', icon: Star };
      case 'home-hero-text':
        return { section: 'Tampilan Beranda', title: 'Header & Teks Beranda', icon: FileText };
      case 'orders-history':
        return { section: 'Riwayat Pesanan', title: 'Daftar Pesanan Masuk', icon: ClipboardList };
      case 'analytics':
        return {
          section: 'Analitik & Pengunjung',
          title: 'Analitik & Pengunjung',
          icon: BarChart3,
        };
      case 'settings-contact':
        return { section: 'Pengaturan Toko', title: 'Kontak WhatsApp & Jam Buka', icon: PhoneCall };
      case 'settings-profile':
        return { section: 'Pengaturan Toko', title: 'Profil Pengelola', icon: User };
      case 'settings-utilities':
        return { section: 'Pengaturan Toko', title: 'Utilitas Katalog', icon: Wrench };
      case 'accounts-list':
        return { section: 'Manajemen Akun', title: 'Daftar Pengguna & Admin', icon: Users };
      case 'accounts-new':
        return { section: 'Manajemen Akun', title: 'Tambah Akun Baru', icon: UserPlus };
    }
  };

  const currentMeta = getViewMeta(activeSubView);
  const CurrentIcon = currentMeta.icon;

  // Komponen Navigasi Menu Sidebar / Drawer
  const renderNavMenu = () => (
    <nav className="flex-1 overflow-y-auto p-3 space-y-2 select-none" aria-label="Menu Admin">
      {/* 1. Accordion: Katalog Produk */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0E131F]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleAccordion('catalog')}
          className="w-full h-11 px-3 flex items-center justify-between text-left text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Package className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">Katalog Produk</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/[0.08] text-slate-300">
              {products.length}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                openAccordions.catalog ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {openAccordions.catalog && (
          <div className="px-2 pb-2 pt-0.5 space-y-1 bg-[#090D15]/40 border-t border-white/[0.04]">
            <button
              type="button"
              onClick={() => navigateTo('products-list')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                activeSubView === 'products-list'
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ListFilter className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">Daftar Produk</span>
              </div>
              <span className="text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded bg-white/[0.06]">
                {products.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('products-new')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                activeSubView === 'products-new'
                  ? 'bg-[#D4AF37]/20 text-[#EAB308] border border-[#D4AF37]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="truncate">Tambah Produk Baru</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('products-categories')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                activeSubView === 'products-categories'
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Tags className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">Kelola Kategori</span>
              </div>
              <span className="text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded bg-white/[0.06]">
                {categories.length}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Accordion: Tampilan Beranda */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0E131F]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleAccordion('home')}
          className="w-full h-11 px-3 flex items-center justify-between text-left text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-[#D4AF37]/15 text-[#EAB308] flex items-center justify-center shrink-0">
              <Layout className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">Tampilan Beranda</span>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
              openAccordions.home ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openAccordions.home && (
          <div className="px-2 pb-2 pt-0.5 space-y-1 bg-[#090D15]/40 border-t border-white/[0.04]">
            <button
              type="button"
              onClick={() => navigateTo('home-banners')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                activeSubView === 'home-banners'
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Images className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">Banner Acara</span>
              </div>
              <span className="text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded bg-white/[0.06]">
                {bannerSlides.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('home-featured')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                activeSubView === 'home-featured'
                  ? 'bg-[#D4AF37]/20 text-[#EAB308] border border-[#D4AF37]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Star className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">Produk Unggulan</span>
              </div>
              <span className="text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#EAB308]">
                {products.filter((p) => Boolean(p.isFeatured)).length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('home-hero-text')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                activeSubView === 'home-hero-text'
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">Header &amp; Teks Beranda</span>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* 3. Direct Menu: Riwayat Pesanan */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0E131F]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => navigateTo('orders-history')}
          className={`w-full h-11 px-3 flex items-center justify-between text-left text-xs transition-colors ${
            activeSubView === 'orders-history'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
              : 'text-slate-200 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardList className="w-3.5 h-3.5" />
            </div>
            <span className="truncate font-semibold">Riwayat Pesanan</span>
          </div>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 font-bold">
            {orderDrafts.length}
          </span>
        </button>
      </div>

      {/* 3b. Direct Menu: Analitik & Pengunjung */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0E131F]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => navigateTo('analytics')}
          className={`w-full h-11 px-3 flex items-center justify-between text-left text-xs transition-colors ${
            activeSubView === 'analytics'
              ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40 font-semibold'
              : 'text-slate-200 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
              <BarChart3 className="w-3.5 h-3.5" />
            </div>
            <span className="truncate font-semibold">Analitik &amp; Pengunjung</span>
          </div>
        </button>
      </div>

      {/* 4. Accordion: Pengaturan Toko */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0E131F]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleAccordion('settings')}
          className="w-full h-11 px-3 flex items-center justify-between text-left text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-md bg-white/[0.08] text-slate-300 flex items-center justify-center shrink-0">
              <Settings className="w-3.5 h-3.5" />
            </div>
            <span className="truncate">Pengaturan Toko</span>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
              openAccordions.settings ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openAccordions.settings && (
          <div className="px-2 pb-2 pt-0.5 space-y-1 bg-[#090D15]/40 border-t border-white/[0.04]">
            <button
              type="button"
              onClick={() => navigateTo('settings-contact')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                activeSubView === 'settings-contact'
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="truncate">Kontak &amp; Jam Buka</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('settings-profile')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                activeSubView === 'settings-profile'
                  ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="truncate">Profil Pengelola</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('settings-utilities')}
              className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                activeSubView === 'settings-utilities'
                  ? 'bg-[#D4AF37]/20 text-[#EAB308] border border-[#D4AF37]/35 font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span className="truncate">Utilitas Katalog</span>
            </button>
          </div>
        )}
      </div>

      {/* 5. Accordion Khusus Superadmin: Manajemen Akun */}
      {isSuperadmin && (
        <div className="rounded-xl border border-[#D4AF37]/20 bg-[#0E131F]/70 overflow-hidden">
          <button
            type="button"
            onClick={() => toggleAccordion('accounts')}
            className="w-full h-11 px-3 flex items-center justify-between text-left text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.04] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[#D4AF37]/15 text-[#EAB308] flex items-center justify-center shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
              <span className="truncate">Manajemen Akun</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#D4AF37]/15 text-[#EAB308]">
                {managedUsers.length}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  openAccordions.accounts ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {openAccordions.accounts && (
            <div className="px-2 pb-2 pt-0.5 space-y-1 bg-[#090D15]/40 border-t border-white/[0.04]">
              <button
                type="button"
                onClick={() => navigateTo('accounts-list')}
                className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                  activeSubView === 'accounts-list'
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/35 font-semibold'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span className="truncate">Daftar Pengguna &amp; Admin</span>
                </div>
                <span className="text-[10px] tabular-nums font-mono px-1.5 py-0.2 rounded bg-white/[0.06]">
                  {managedUsers.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateTo('accounts-new')}
                className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                  activeSubView === 'accounts-new'
                    ? 'bg-[#D4AF37]/20 text-[#EAB308] border border-[#D4AF37]/35 font-semibold'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="truncate">Tambah Akun Baru</span>
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );

  const renderUserRoleFooterBadge = () => {
    const isSuper = adminUser?.role === 'superadmin';
    return (
      <div className="px-2.5 py-2 rounded-lg bg-white/[0.04] border border-white/[0.06] space-y-1.5">
        {adminUser?.email && (
          <p className="text-[11px] text-slate-300 font-mono truncate">{adminUser.email}</p>
        )}
        <div>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
              isSuper
                ? 'bg-[#D4AF37]/20 text-[#EAB308] border-[#D4AF37]/40'
                : 'bg-[#38BDF8]/20 text-[#38BDF8] border-[#38BDF8]/40'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            <span>{isSuper ? 'Superadmin' : 'Admin'}</span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 bg-black/80 backdrop-blur-md"
      onClick={() => setIsAdminPanelOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Panel Pengelola Admin Kirana Art"
    >
      <div
        className="w-full md:max-w-6xl h-full md:h-[92vh] bg-[#0A0E17] border-0 md:border md:border-white/15 md:rounded-2xl flex overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ======================================================== */}
        {/* DESKTOP FIXED SIDEBAR (>= 768px, lebar 260px)            */}
        {/* ======================================================== */}
        <aside
          aria-label="Sidebar Admin Kirana Art"
          className="hidden md:flex w-[260px] shrink-0 border-r border-white/10 bg-[#090D15]/95 flex-col h-full"
        >
          {/* Header Sidebar Desktop */}
          <div className="p-4 border-b border-white/[0.08] flex items-center gap-3 bg-[#080C14]">
            <div className="w-10 h-10 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] shrink-0">
              <MegaMendungCrestIcon className="w-6 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-sm font-bold text-slate-100 truncate">
                Kirana Art
              </h1>
              <span className="inline-block text-[10px] font-semibold text-[#D4AF37] uppercase tracking-wider">
                Portal Pengelola
              </span>
            </div>
          </div>

          {/* Navigasi Desktop */}
          {renderNavMenu()}

          {/* Footer Sidebar Desktop: User Info, Role Badge & Keluar */}
          <div className="p-3 border-t border-white/[0.08] bg-[#070A10] space-y-2 shrink-0">
            {renderUserRoleFooterBadge()}
            <button
              type="button"
              onClick={logoutAdmin}
              className="w-full h-9 rounded-lg bg-[#141A26] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/40 text-xs font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Mode Admin</span>
            </button>
          </div>
        </aside>

        {/* ======================================================== */}
        {/* MOBILE SLIDE-OVER DRAWER (< 768px, Burger Menu Laci)     */}
        {/* ======================================================== */}
        {isMobileDrawerOpen && (
          <div
            className="md:hidden fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm"
            onClick={() => setIsMobileDrawerOpen(false)}
          >
            <div
              className="w-[280px] max-w-[85vw] h-full bg-[#090D15]/95 backdrop-blur-md border-r border-white/15 flex flex-col shadow-2xl animate-in slide-in-from-left duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Drawer Mobile */}
              <div className="p-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#080C14]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] shrink-0">
                    <MegaMendungCrestIcon className="w-5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-bold text-slate-100 truncate">
                      Kirana Art
                    </h2>
                    <span className="text-[10px] font-semibold text-[#D4AF37] uppercase tracking-wider">
                      Menu Pengelola
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  aria-label="Tutup menu laci"
                  className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigasi Drawer Mobile */}
              {renderNavMenu()}

              {/* Footer Drawer Mobile: Email, Role Badge & Keluar */}
              <div className="p-3 border-t border-white/[0.08] bg-[#070A10] space-y-2 shrink-0">
                {renderUserRoleFooterBadge()}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileDrawerOpen(false);
                    logoutAdmin();
                  }}
                  className="w-full h-9 rounded-lg bg-[#141A26] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/40 text-xs font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar Admin</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* KONTEN UTAMA KANAN (Header Top + Canvas Sub-view)        */}
        {/* ======================================================== */}
        <div className="flex-1 flex flex-col min-w-0 h-full bg-[#0D121C]">
          {/* Header Bar Responsif */}
          <header className="px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0A0E17]/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {/* Tombol Burger (< 768px) */}
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(true)}
                aria-label="Buka menu navigasi admin"
                className="md:hidden w-9 h-9 rounded-lg bg-[#141A26] hover:bg-[#1D2536] active:scale-95 border border-white/10 text-slate-200 flex items-center justify-center transition-all shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Breadcrumb Title */}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                  <span className="hidden sm:inline">{currentMeta.section}</span>
                  <ChevronRight className="hidden sm:inline w-3 h-3 text-slate-500 shrink-0" />
                  <span className="text-[#38BDF8] truncate font-semibold">
                    {currentMeta.title}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-50 truncate">
                  {currentMeta.title}
                </h2>
              </div>
            </div>

            {/* Quick Actions Header Kanan */}
            <div className="flex items-center gap-2 shrink-0">
              {activeSubView === 'products-list' && (
                <button
                  type="button"
                  onClick={() => navigateTo('products-new')}
                  className="h-9 px-3 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] active:scale-95 text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tambah Produk</span>
                </button>
              )}

              <button
                type="button"
                onClick={logoutAdmin}
                title="Keluar Mode Admin"
                aria-label="Keluar Mode Admin"
                className="hidden sm:inline-flex h-9 px-3 rounded-lg bg-[#141A26] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-xs font-medium text-slate-300 hover:text-rose-300 items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAdminPanelOpen(false)}
                aria-label="Tutup panel admin"
                className="w-9 h-9 rounded-lg bg-[#141A26] hover:bg-[#1D2536] active:scale-95 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Area Konten Sub-View (Scrollable) */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6">
            {/* Kartu Ringkasan Statistik Pesanan (khusus halaman Riwayat Pesanan) */}
            {activeSubView === 'orders-history' && (
              <section
                aria-label="Ringkasan statistik pesanan"
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5"
              >
                <button
                  type="button"
                  onClick={() => setOrderStatusFilter('selesai')}
                  className="text-left p-4 rounded-xl bg-[#0B0E14] border border-white/10 hover:border-emerald-400/40 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-slate-400">
                      Total Pesanan Selesai
                    </p>
                    <p className="text-xl sm:text-2xl font-bold text-slate-50 tabular-nums leading-tight">
                      {orderStats.completedCount}{' '}
                      <span className="text-xs font-medium text-slate-400">pesanan</span>
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums truncate">
                      {orderStats.totalOrdersCount} total masuk · {orderStats.activeOrdersCount} aktif
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setOrderStatusFilter('selesai')}
                  className="text-left p-4 rounded-xl bg-[#0B0E14] border border-white/10 hover:border-[#D4AF37]/45 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-slate-400">Total Pendapatan</p>
                    <p className="text-xl sm:text-2xl font-bold text-[#EAB308] tabular-nums leading-tight truncate">
                      {formatRupiah(orderStats.totalRevenue)}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums truncate">
                      {orderStats.completedItemsCount} pcs dari pesanan selesai
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#EAB308] flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('products-list')}
                  title={orderStats.bestSellerName || 'Produk terlaris Kirana Art'}
                  className="text-left p-4 rounded-xl bg-[#0B0E14] border border-white/10 hover:border-[#38BDF8]/40 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1 flex-1">
                    <p className="text-xs font-medium text-slate-400">Produk Terlaris</p>
                    <p className="text-xl sm:text-2xl font-bold text-slate-50 tabular-nums leading-tight">
                      {orderStats.bestSellerCount}{' '}
                      <span className="text-xs font-medium text-slate-400">pcs terjual</span>
                    </p>
                    <p className="text-[11px] text-[#38BDF8] font-medium truncate">
                      {orderStats.bestSellerCount > 0 && orderStats.bestSellerName
                        ? orderStats.bestSellerName
                        : 'Belum ada produk terjual'}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                </button>
              </section>
            )}

            {/* 1. Sub-view: Daftar Produk */}
            {activeSubView === 'products-list' && (
              <div className="space-y-4">
                {/* Bar Pencarian & Filter Kategori */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Cari nama, kategori, atau deskripsi..."
                      className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#080C14] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Switcher 2 Mode Tampilan: Baris Ramping (list) vs Grid Thumbnail (grid) */}
                    <div className="inline-flex items-center p-0.5 rounded-xl bg-[#080C14] border border-white/10 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSetProductViewMode('list')}
                        title="Mode Baris Ramping"
                        aria-label="Mode Baris Ramping"
                        className={`h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                          productViewMode === 'list'
                            ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <List className="w-4 h-4" />
                        <span className="hidden sm:inline">Baris</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetProductViewMode('grid')}
                        title="Mode Grid Thumbnail"
                        aria-label="Mode Grid Thumbnail"
                        className={`h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                          productViewMode === 'grid'
                            ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <LayoutGrid className="w-4 h-4" />
                        <span className="hidden sm:inline">Grid</span>
                      </button>
                    </div>

                    <select
                      aria-label="Filter kategori produk"
                      value={productCategoryFilter}
                      onChange={(e) => setProductCategoryFilter(e.target.value as any)}
                      className="h-10 px-3 rounded-xl bg-[#080C14] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="Semua">Semua Kategori ({products.length})</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                          {!cat.is_active ? ' [Nonaktif]' : ''} (
                          {products.filter((p) => productMatchesCategoryRecord(p, cat)).length})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => void fetchProducts()}
                      disabled={isLoadingProducts}
                      aria-label="Segarkan daftar produk"
                      className="h-10 px-3 rounded-xl bg-[#080C14] hover:bg-[#141A26] border border-white/10 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingProducts ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">Segarkan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('products-new')}
                      className="sm:hidden h-10 px-3.5 rounded-xl bg-[#D4AF37] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah</span>
                    </button>
                  </div>
                </div>

                {legacyBase64Stats.totalImages > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#0F1422] border border-[#38BDF8]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Images className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-300 leading-relaxed">
                        <span className="font-semibold text-slate-100">
                          Terdeteksi {legacyBase64Stats.totalImages} foto lama format base64
                        </span>{' '}
                        (tetap tampil sementara). Pindahkan ke Supabase Storage{' '}
                        <span className="font-mono text-[#38BDF8]">kirana-media</span> agar muat katalog lebih cepat.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRunLegacyMediaMigration()}
                      disabled={isMigratingLegacyMedia}
                      className="h-9 px-3.5 rounded-lg bg-[#38BDF8] hover:bg-sky-300 disabled:opacity-60 text-[#0B0E14] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
                    >
                      {isMigratingLegacyMedia ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengoptimalkan...</span>
                        </>
                      ) : (
                        <>
                          <Images className="w-3.5 h-3.5" />
                          <span>Optimalkan Foto Lama ke Storage</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {productsError && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Sinkronisasi Supabase perlu diperhatikan</p>
                      <p className="text-amber-200/80 mt-0.5">{productsError}</p>
                    </div>
                  </div>
                )}

                {/* Daftar Produk (Loading / Kosong / Data Terpaginasi) */}
                {isLoadingProducts && products.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-white/10 flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
                    <p className="text-xs">Memuat daftar produk dari database Supabase...</p>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-dashed border-white/15 text-center space-y-3">
                    <Package className="w-10 h-10 text-slate-500 mx-auto opacity-70" />
                    <p className="text-sm font-semibold text-slate-200">
                      {products.length === 0
                        ? 'Belum ada produk di katalog'
                        : 'Tidak ada produk yang sesuai dengan filter pencarian.'}
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                      {products.length === 0
                        ? 'Tambahkan produk kriya asli Kirana Art langsung ke database Supabase menggunakan tombol "+ Tambah Produk Baru".'
                        : 'Ubah kata kunci pencarian atau ganti filter kategori untuk melihat karya lainnya.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo('products-new')}
                      className="h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Produk Baru</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Mode Baris Ramping (list) */}
                    {productViewMode === 'list' && (
                      <div className="space-y-2">
                        {paginatedProducts.map((product) => {
                          const isFeatured = Boolean(product.isFeatured);
                          const prodVariants = normalizeProductVariants(product.variants);
                          const hasVariedPrices = hasDifferentVariantPrices(prodVariants);
                          const lowestVarPrice = getLowestVariantPrice(prodVariants);
                          const formattedPrice =
                            hasVariedPrices && lowestVarPrice !== null
                              ? `Mulai ${formatRupiah(lowestVarPrice)}`
                              : formatProductPrice(
                                  lowestVarPrice !== null ? lowestVarPrice : product.price,
                                  product.pricingType
                                );

                          return (
                            <div
                              key={product.id}
                              className="p-2.5 sm:p-3 rounded-xl bg-[#0F1422] border border-white/[0.08] hover:border-white/15 flex items-center justify-between gap-2.5 sm:gap-3 transition-all"
                            >
                              {/* Kiri: Thumbnail persegi kecil w-12 h-12 dengan indikator titik warna status stok */}
                              <div className="w-12 h-12 rounded-lg overflow-hidden relative bg-[#080C14] border border-white/10 shrink-0">
                                <ResilientImage
                                  src={product.images[0] ?? ''}
                                  alt={product.name}
                                  fallbackLabel={product.name}
                                  className="w-full h-full object-cover"
                                />
                                <span
                                  className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#0F1422] ${
                                    product.availabilityType === 'ready_stock'
                                      ? 'bg-emerald-400'
                                      : product.availabilityType === 'pre_order'
                                      ? 'bg-amber-400'
                                      : 'bg-slate-400'
                                  }`}
                                  title={
                                    product.availabilityType === 'ready_stock'
                                      ? 'Ready Stock'
                                      : product.availabilityType === 'pre_order'
                                      ? 'Pre-Order'
                                      : 'Stok Habis'
                                  }
                                />
                              </div>

                              {/* Tengah: min-w-0 flex-1 */}
                              <div className="min-w-0 flex-1">
                                <h3
                                  className="truncate font-semibold text-sm text-slate-100"
                                  title={product.name}
                                >
                                  {product.name}
                                </h3>
                                <div className="flex items-center gap-1.5 text-xs text-slate-400 truncate mt-0.5">
                                  <span className="text-[11px] font-semibold text-[#38BDF8] shrink-0">
                                    {product.category}
                                  </span>
                                  <span className="text-slate-600 shrink-0">•</span>
                                  <span className="font-bold text-amber-300 tabular-nums shrink-0">
                                    {formattedPrice}
                                  </span>
                                  {prodVariants.length > 0 && (
                                    <>
                                      <span className="text-slate-600 shrink-0">•</span>
                                      <span className="text-[11px] text-slate-300 shrink-0">
                                        {prodVariants.length} varian
                                      </span>
                                    </>
                                  )}
                                  <span className="text-slate-600 shrink-0">•</span>
                                  <span
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums shrink-0"
                                    title={`${Math.max(0, Math.round(Number(product.viewCount) || 0))} kali dilihat`}
                                  >
                                    <Eye className="w-3 h-3 text-sky-400/80" />
                                    <span>
                                      {Math.max(0, Math.round(Number(product.viewCount) || 0)).toLocaleString('id-ID')}
                                    </span>
                                  </span>
                                  <span className="text-slate-600 shrink-0">•</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                                      product.availabilityType === 'ready_stock'
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : product.availabilityType === 'pre_order'
                                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                        : 'bg-slate-800 text-slate-400 border border-white/10'
                                    }`}
                                  >
                                    {product.availabilityType === 'ready_stock'
                                      ? 'Ready'
                                      : product.availabilityType === 'pre_order'
                                      ? 'PO'
                                      : 'Habis'}
                                  </span>
                                  {isFeatured && (
                                    <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-semibold bg-[#D4AF37]/20 text-[#EAB308] border border-[#D4AF37]/35 shrink-0">
                                      <Star className="w-2.5 h-2.5 fill-current" />
                                      <span className="hidden sm:inline">Unggulan</span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Kanan: shrink-0 flex items-center gap-1.5 */}
                              <div className="shrink-0 flex items-center gap-1.5">
                                {/* Toggle Unggulan */}
                                <button
                                  type="button"
                                  onClick={() => toggleProductFeatured(product.id)}
                                  title={
                                    isFeatured
                                      ? 'Hapus dari produk unggulan Beranda'
                                      : 'Jadikan produk unggulan di Beranda'
                                  }
                                  aria-label={isFeatured ? 'Hapus dari unggulan' : 'Jadikan unggulan'}
                                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${
                                    isFeatured
                                      ? 'bg-[#D4AF37]/20 border-[#D4AF37]/40 text-[#EAB308]'
                                      : 'bg-[#141A26] border-white/10 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  <Star className={`w-3.5 h-3.5 ${isFeatured ? 'fill-current' : ''}`} />
                                </button>

                                {/* Edit */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setActiveSubView('products-new');
                                  }}
                                  title={`Edit ${product.name}`}
                                  aria-label={`Edit ${product.name}`}
                                  className="w-8 h-8 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-slate-200 flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>

                                {/* Hapus */}
                                {confirmDeleteProductId === product.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteProduct(product.id);
                                        setConfirmDeleteProductId(null);
                                      }}
                                      className="h-8 px-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                                    >
                                      Ya
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteProductId(null)}
                                      className="h-8 px-1.5 rounded-lg bg-white/10 text-slate-300 text-xs"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProductId(product.id)}
                                    title={`Hapus ${product.name}`}
                                    aria-label={`Hapus ${product.name}`}
                                    className="w-8 h-8 rounded-lg bg-[#141A26] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 flex items-center justify-center transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Mode Grid Thumbnail (grid) */}
                    {productViewMode === 'grid' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {paginatedProducts.map((product) => {
                          const isFeatured = Boolean(product.isFeatured);
                          const prodVariants = normalizeProductVariants(product.variants);
                          const hasVariedPrices = hasDifferentVariantPrices(prodVariants);
                          const lowestVarPrice = getLowestVariantPrice(prodVariants);
                          const formattedPrice =
                            hasVariedPrices && lowestVarPrice !== null
                              ? `Mulai ${formatRupiah(lowestVarPrice)}`
                              : formatProductPrice(
                                  lowestVarPrice !== null ? lowestVarPrice : product.price,
                                  product.pricingType
                                );

                          return (
                            <div
                              key={product.id}
                              className="rounded-xl bg-[#0F1422] border border-white/[0.08] hover:border-white/15 overflow-hidden flex flex-col justify-between transition-all group"
                            >
                              {/* Foto produk rasio aspect-square */}
                              <div className="aspect-square relative overflow-hidden bg-[#080C14]">
                                <ResilientImage
                                  src={product.images[0] ?? ''}
                                  alt={product.name}
                                  fallbackLabel={product.name}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />

                                {/* Overlay badge status Ready / PO di pojok kiri atas */}
                                <div className="absolute top-2 left-2 z-10 pointer-events-none">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider backdrop-blur-md shadow-sm ${
                                      product.availabilityType === 'ready_stock'
                                        ? 'bg-emerald-950/85 text-emerald-300 border border-emerald-500/40'
                                        : product.availabilityType === 'pre_order'
                                        ? 'bg-amber-950/85 text-amber-300 border border-amber-500/40'
                                        : 'bg-slate-900/85 text-slate-400 border border-white/20'
                                    }`}
                                  >
                                    {product.availabilityType === 'ready_stock'
                                      ? 'Ready'
                                      : product.availabilityType === 'pre_order'
                                      ? 'PO'
                                      : 'Habis'}
                                  </span>
                                </div>

                                {/* Tombol toggle bintang Unggulan di pojok kanan atas */}
                                <button
                                  type="button"
                                  onClick={() => toggleProductFeatured(product.id)}
                                  title={
                                    isFeatured
                                      ? 'Hapus dari produk unggulan Beranda'
                                      : 'Jadikan produk unggulan di Beranda'
                                  }
                                  aria-label={isFeatured ? 'Hapus dari unggulan' : 'Jadikan unggulan'}
                                  className={`absolute top-2 right-2 z-10 w-7 h-7 rounded-lg backdrop-blur-md border flex items-center justify-center transition-all shadow-sm ${
                                    isFeatured
                                      ? 'bg-amber-950/85 border-[#D4AF37]/60 text-[#EAB308]'
                                      : 'bg-black/60 border-white/20 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  <Star className={`w-3.5 h-3.5 ${isFeatured ? 'fill-current' : ''}`} />
                                </button>
                              </div>

                              {/* Konten bawah ringkas p-2.5 */}
                              <div className="p-2.5 flex flex-col justify-between flex-1">
                                <div>
                                  <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400">
                                    <span className="font-semibold text-[#38BDF8] truncate">
                                      {product.category}
                                    </span>
                                    {prodVariants.length > 0 && (
                                      <span className="shrink-0 text-slate-400">
                                        {prodVariants.length} var
                                      </span>
                                    )}
                                  </div>
                                  <h3
                                    className="line-clamp-1 text-sm font-semibold text-slate-100 mt-0.5"
                                    title={product.name}
                                  >
                                    {product.name}
                                  </h3>
                                  <div className="flex items-center justify-between gap-1.5 mt-0.5">
                                    <p className="text-xs font-bold text-amber-300 tabular-nums truncate">
                                      {formattedPrice}
                                    </p>
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] text-slate-400 tabular-nums shrink-0"
                                      title={`${Math.max(0, Math.round(Number(product.viewCount) || 0))} kali dilihat`}
                                    >
                                      <Eye className="w-3 h-3 text-sky-400/80" />
                                      <span>
                                        {Math.max(0, Math.round(Number(product.viewCount) || 0)).toLocaleString('id-ID')}
                                      </span>
                                    </span>
                                  </div>
                                </div>

                                {/* 2 tombol aksi sejajar di bagian bawah Edit dan Hapus */}
                                <div className="mt-2.5 pt-2 border-t border-white/[0.06]">
                                  {confirmDeleteProductId === product.id ? (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          deleteProduct(product.id);
                                          setConfirmDeleteProductId(null);
                                        }}
                                        className="h-7 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition-colors"
                                      >
                                        Hapus
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteProductId(null)}
                                        className="h-7 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300 text-[11px] transition-colors"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingProduct(product);
                                          setActiveSubView('products-new');
                                        }}
                                        aria-label={`Edit ${product.name}`}
                                        className="h-7 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-slate-200 text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteProductId(product.id)}
                                        aria-label={`Hapus ${product.name}`}
                                        className="h-7 rounded-lg bg-[#141A26] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>Hapus</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Paginasi Daftar Produk (Opsi 5, 10, 20) */}
                    <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
                      {/* Info Rentang Data & Pilihan Item Per Halaman */}
                      <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
                        <span className="tabular-nums">
                          Menampilkan{' '}
                          <strong className="text-slate-200 font-semibold">
                            {(safeProductPage - 1) * productPageSize + 1}–
                            {Math.min(safeProductPage * productPageSize, filteredProducts.length)}
                          </strong>{' '}
                          dari{' '}
                          <strong className="text-slate-200 font-semibold">
                            {filteredProducts.length}
                          </strong>{' '}
                          produk
                        </span>

                        <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
                          <span className="text-slate-500">Tampil:</span>
                          <div className="inline-flex items-center rounded-lg bg-[#080C14] border border-white/10 p-0.5">
                            {[5, 10, 20].map((size) => (
                              <button
                                key={size}
                                type="button"
                                onClick={() => setProductPageSize(size)}
                                className={`h-7 px-2.5 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                                  productPageSize === size
                                    ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {size}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Tombol Navigasi Halaman */}
                      {totalProductPages > 1 && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setProductCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={safeProductPage <= 1}
                            aria-label="Halaman sebelumnya"
                            className="h-8 px-2.5 rounded-lg bg-[#080C14] hover:bg-[#141A26] border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Prev</span>
                          </button>

                          <div className="flex items-center gap-1">
                            {Array.from({ length: totalProductPages }, (_, i) => i + 1).map((pageNum) => {
                              if (
                                totalProductPages > 7 &&
                                Math.abs(pageNum - safeProductPage) > 2 &&
                                pageNum !== 1 &&
                                pageNum !== totalProductPages
                              ) {
                                if (
                                  (pageNum === 2 && safeProductPage > 4) ||
                                  (pageNum === totalProductPages - 1 &&
                                    safeProductPage < totalProductPages - 3)
                                ) {
                                  return (
                                    <span key={pageNum} className="px-1 text-slate-500">
                                      …
                                    </span>
                                  );
                                }
                                return null;
                              }

                              return (
                                <button
                                  key={pageNum}
                                  type="button"
                                  onClick={() => setProductCurrentPage(pageNum)}
                                  aria-current={safeProductPage === pageNum ? 'page' : undefined}
                                  className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums transition-all ${
                                    safeProductPage === pageNum
                                      ? 'bg-[#D4AF37] text-[#0B0E14] font-bold shadow-sm'
                                      : 'bg-[#080C14] hover:bg-[#141A26] border border-white/10 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setProductCurrentPage((p) => Math.min(totalProductPages, p + 1))
                            }
                            disabled={safeProductPage >= totalProductPages}
                            aria-label="Halaman berikutnya"
                            className="h-8 px-2.5 rounded-lg bg-[#080C14] hover:bg-[#141A26] border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors"
                          >
                            <span className="hidden sm:inline">Next</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 2. Sub-view: Tambah / Edit Produk Baru */}
            {activeSubView === 'products-new' && (
              <div className="max-w-3xl">
                <div className="mb-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setActiveSubView('products-list');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-sky-300 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Daftar Produk</span>
                  </button>
                </div>
                <ProductForm
                  initialProduct={editingProduct}
                  isSaving={isSavingProduct}
                  onCancel={() => {
                    setEditingProduct(null);
                    setActiveSubView('products-list');
                  }}
                  onSave={handleSaveProduct}
                />
              </div>
            )}

            {/* 3. Sub-view: Kelola Kategori */}
            {activeSubView === 'products-categories' && (
              <div className="space-y-5">
                {/* Header & Tombol Aksi */}
                <div className="p-4 rounded-xl bg-[#080C14] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5">
                      <Tags className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        Kelola Kategori Kirana Art
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                        Urutan <span className="text-[#38BDF8] font-semibold">1–6</span> tampil di grid utama Katalog, sedangkan urutan <span className="text-[#EAB308] font-semibold">7+</span> masuk ke pop-up &quot;Lainnya&quot;. Perubahan langsung tersinkron ke seluruh toko.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fetchCategories()}
                      disabled={isLoadingCategories}
                      aria-label="Segarkan daftar kategori"
                      className="h-9 px-3 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCategories ? 'animate-spin' : ''}`} />
                      <span>Segarkan</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenCreateCategory}
                      className="h-9 px-3.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] active:scale-95 text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Tambah Kategori</span>
                    </button>
                  </div>
                </div>

                {categoriesError && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Sinkronisasi Supabase perlu diperhatikan</p>
                      <p className="text-amber-200/80 mt-0.5">{categoriesError}</p>
                    </div>
                  </div>
                )}

                {isLoadingCategories && categories.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-white/10 flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
                    <p className="text-xs">Memuat daftar kategori dari Supabase...</p>
                  </div>
                ) : categories.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-dashed border-white/15 text-center space-y-3">
                    <Tags className="w-10 h-10 text-slate-500 mx-auto opacity-70" />
                    <p className="text-sm font-semibold text-slate-200">
                      Belum ada kategori di database.
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Tambahkan kategori pertama agar produk dapat dikelompokkan di halaman katalog.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenCreateCategory}
                      className="h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Tambah Kategori</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {categories.map((cat) => {
                      const CatIcon = getCategoryIconComponent(cat.icon_name);
                      const matchedProducts = products.filter((p) =>
                        productMatchesCategoryRecord(p, cat)
                      );
                      const count = matchedProducts.length;
                      const readyCount = matchedProducts.filter(
                        (p) => p.availabilityType === 'ready_stock'
                      ).length;
                      const isMainGrid = cat.sort_order <= 6;

                      return (
                        <div
                          key={cat.id}
                          className={`relative p-4 rounded-xl border transition-all space-y-3.5 overflow-hidden ${
                            cat.is_active
                              ? 'bg-[#0F1422] border-white/[0.08] hover:border-[#38BDF8]/35'
                              : 'bg-[#0A0E17]/80 border-white/[0.05] opacity-80 hover:opacity-100'
                          }`}
                        >
                          {/* Aksen Mega Mendung halus */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-[#38BDF8]/[0.06] via-[#D4AF37]/[0.03] to-transparent rounded-bl-full"
                          />

                          {/* Baris Atas: Ikon + Nama + Status */}
                          <div className="relative flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                                  cat.is_active
                                    ? 'bg-[#38BDF8]/15 border-[#38BDF8]/30 text-[#38BDF8]'
                                    : 'bg-slate-800/70 border-white/10 text-slate-400'
                                }`}
                              >
                                <CatIcon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-sm font-bold text-slate-100 truncate">
                                  {cat.name}
                                </h4>
                                <p className="text-[11px] font-mono text-slate-400 truncate">
                                  /{cat.slug}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                cat.is_active
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                  : 'bg-slate-700/40 text-slate-400 border-white/10'
                              }`}
                            >
                              {cat.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>

                          {/* Metadata: Urutan & Jumlah Produk */}
                          <div className="relative flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-md bg-[#141A26] border border-white/10 text-[11px] font-mono font-bold text-[#EAB308]">
                                #{cat.sort_order}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {isMainGrid ? 'Grid Utama' : 'Pop-up Lainnya'}
                              </span>
                            </div>

                            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30">
                              {count} produk
                            </span>
                          </div>

                          <div className="relative text-[11px] text-slate-400 flex items-center justify-between">
                            <span>Ready Stock: {readyCount}</span>
                            <span>Pre-Order / Lainnya: {Math.max(0, count - readyCount)}</span>
                          </div>

                          {/* Tombol Aksi */}
                          <div className="relative flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setProductCategoryFilter(cat.name);
                                setActiveSubView('products-list');
                              }}
                              className="flex-1 h-8 px-2.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-[11px] font-semibold text-[#38BDF8] inline-flex items-center justify-center gap-1 transition-colors"
                            >
                              <span>Produk ({count})</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditCategory(cat)}
                              aria-label={`Edit kategori ${cat.name}`}
                              className="h-8 px-2.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRequestDeleteCategory(cat)}
                              aria-label={`Hapus kategori ${cat.name}`}
                              className="h-8 px-2.5 rounded-lg bg-[#141A26] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-[11px] font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 4. Sub-view: Banner Acara & Dokumentasi */}
            {activeSubView === 'home-banners' && (
              isBannerFormOpen ? (
                <div className="max-w-2xl">
                  <div className="mb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setIsBannerFormOpen(false);
                        setEditingSlide(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-sky-300 transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Kembali ke Daftar Banner</span>
                    </button>
                  </div>
                  <BannerForm
                    initialSlide={editingSlide}
                    isSaving={isSavingBanner}
                    onCancel={() => {
                      setIsBannerFormOpen(false);
                      setEditingSlide(null);
                    }}
                    onSave={handleSaveBanner}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSlide(null);
                          setIsBannerFormOpen(true);
                        }}
                        className="h-10 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Slide Banner</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void fetchBanners()}
                        disabled={isLoadingBanners}
                        aria-label="Segarkan daftar banner"
                        className="h-10 px-3 rounded-xl bg-[#080C14] hover:bg-[#141A26] border border-white/10 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoadingBanners ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">Segarkan</span>
                      </button>
                    </div>

                    <span className="text-xs text-slate-400 tabular-nums">
                      {bannerSlides.length} slide terdaftar
                    </span>
                  </div>

                  {bannersError && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <p>{bannersError}</p>
                    </div>
                  )}

                  {isLoadingBanners && bannerSlides.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-white/10 flex flex-col items-center justify-center gap-2 text-slate-400">
                      <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
                      <p className="text-xs">Memuat daftar slide banner dari database Supabase...</p>
                    </div>
                  ) : bannerSlides.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-[#080C14]/70 border border-dashed border-white/15 text-center space-y-3">
                      <Images className="w-10 h-10 text-slate-500 mx-auto opacity-70" />
                      <p className="text-sm font-semibold text-slate-200">
                        Belum ada slide banner acara atau workshop.
                      </p>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                        Slide banner akan tampil di bagian atas halaman Beranda Kirana Art. Klik &ldquo;+ Tambah Slide Banner&rdquo; untuk mengunggah dokumentasi Anda.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {bannerSlides.map((slide) => (
                        <div
                          key={slide.id}
                          className="p-3.5 rounded-xl bg-[#0F1422] border border-white/[0.08] hover:border-white/15 flex flex-col sm:flex-row sm:items-center gap-3.5 transition-all"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-20 h-12 rounded-lg overflow-hidden bg-[#080C14] border border-white/10 shrink-0">
                              <ResilientImage
                                src={slide.imageUrl}
                                alt={slide.title}
                                fallbackLabel={slide.title}
                                className="w-full h-full object-cover"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold text-[#38BDF8] truncate">
                                {slide.category}
                                {slide.locationOrDate && (
                                  <span className="text-slate-400 font-normal">
                                    {' '}
                                    · {slide.locationOrDate}
                                  </span>
                                )}
                              </p>
                              <h3 className="text-sm font-semibold text-slate-100 truncate">
                                {slide.title}
                              </h3>
                              <p className="text-xs text-slate-400 truncate">
                                {slide.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => toggleBannerSlideActive(slide.id)}
                              className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                                slide.isActive
                                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                                  : 'bg-slate-900 border-white/15 text-slate-400'
                              }`}
                            >
                              {slide.isActive ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Aktif</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Nonaktif</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingSlide(slide);
                                setIsBannerFormOpen(true);
                              }}
                              className="h-9 px-3 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            {confirmDeleteBannerId === slide.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteBannerSlide(slide.id);
                                    setConfirmDeleteBannerId(null);
                                  }}
                                  className="h-9 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteBannerId(null)}
                                  className="h-9 px-2 rounded-lg bg-white/10 text-slate-300 text-xs"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBannerId(slide.id)}
                                aria-label={`Hapus ${slide.title}`}
                                className="w-9 h-9 rounded-lg bg-[#141A26] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}

            {/* 5. Sub-view: Produk Unggulan (Featured) */}
            {activeSubView === 'home-featured' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[#EAB308]">
                      <Star className="w-4 h-4 fill-current" />
                      <h3 className="text-sm font-bold">Produk Unggulan Beranda</h3>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Produk bertanda bintang akan diprioritaskan tampil pada baris &ldquo;Produk Rekomendasi&rdquo; di halaman Beranda (maksimal 4 produk).
                    </p>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-xs font-bold text-[#EAB308] shrink-0 self-start sm:self-center">
                    {featuredProducts.length} Produk Ditandai
                  </span>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Pilih Produk untuk Ditampilkan di Beranda
                  </h4>

                  {isLoadingProducts && products.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-white/10 flex flex-col items-center justify-center gap-2 text-slate-400">
                      <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
                      <p className="text-xs">Memuat daftar produk dari Supabase...</p>
                    </div>
                  ) : products.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-[#080C14]/70 border border-dashed border-white/15 text-center space-y-2">
                      <Package className="w-9 h-9 text-slate-500 mx-auto opacity-70" />
                      <p className="text-sm font-semibold text-slate-200">
                        Belum ada produk di katalog
                      </p>
                      <p className="text-xs text-slate-400">
                        Tambahkan produk terlebih dahulu agar dapat dipilih sebagai produk unggulan Beranda.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {products.map((p) => {
                        const isFeatured = Boolean(p.isFeatured);
                        return (
                          <div
                            key={p.id}
                            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                              isFeatured
                                ? 'bg-[#151B2A] border-[#D4AF37]/45 shadow-sm'
                                : 'bg-[#0E131F] border-white/[0.07] opacity-80 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#080C14] border border-white/10 shrink-0">
                                <ResilientImage
                                  src={p.images[0] ?? ''}
                                  alt={p.name}
                                  fallbackLabel={p.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[11px] text-[#38BDF8] font-medium truncate">
                                  {p.category}
                                </p>
                                <h5 className="text-xs font-bold text-slate-100 truncate">
                                  {p.name}
                                </h5>
                                <p className="text-[11px] text-[#EAB308] font-semibold tabular-nums">
                                  {formatRupiah(p.price)}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => void toggleProductFeatured(p.id)}
                              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all shrink-0 ${
                                isFeatured
                                  ? 'bg-[#D4AF37] text-[#0B0E14] hover:bg-[#E5C158]'
                                  : 'bg-[#141A26] border border-white/10 text-slate-300 hover:text-white hover:border-[#D4AF37]/40'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${isFeatured ? 'fill-current' : ''}`} />
                              <span>{isFeatured ? 'Unggulan' : 'Jadikan Unggulan'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 6. Sub-view: Header & Teks Beranda */}
            {activeSubView === 'home-hero-text' && (
              <div className="space-y-5 max-w-4xl">
                <div className="p-4 rounded-xl bg-[#080C14] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        Konfigurasi Header &amp; Teks Beranda
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                        Atur Label Atas (Eyebrow), Judul Utama, dan Deskripsi Header di halaman utama Kirana Art yang tersimpan di Supabase (<span className="font-mono text-[#38BDF8]">site_settings</span>).
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void fetchSiteHeroSettings()}
                    disabled={isLoadingSiteHero}
                    className="h-9 px-3 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0 self-start sm:self-center"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSiteHero ? 'animate-spin' : ''}`} />
                    <span>Muat Ulang</span>
                  </button>
                </div>

                {/* Pratinjau Langsung (Live Preview Card) */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-[#111622] via-[#0F1422] to-[#0A0E17] border border-[#38BDF8]/30 shadow-xl space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#38BDF8] border-b border-white/[0.08] pb-2">
                    <span className="uppercase tracking-wider">Pratinjau Langsung Header Beranda</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8]">Live Preview</span>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium tracking-wide text-[#38BDF8]">
                      {heroForm.heroLabel || '(Label Atas belum diisi)'}
                    </p>
                    <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-50 leading-snug">
                      {heroForm.heroTitle || '(Judul utama belum diisi)'}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {heroForm.heroDescription || '(Deskripsi header belum diisi)'}
                    </p>
                  </div>
                </div>

                {/* Form Editor */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setIsSavingHero(true);
                    try {
                      await updateSiteHeroSettings(heroForm);
                    } finally {
                      setIsSavingHero(false);
                    }
                  }}
                  className="space-y-4 p-5 rounded-2xl bg-[#0B0E14] border border-white/10"
                >
                  <div>
                    <label htmlFor="hero-label-input" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Label Atas (Eyebrow Text)
                    </label>
                    <input
                      id="hero-label-input"
                      type="text"
                      value={heroForm.heroLabel}
                      onChange={(e) => setHeroForm({ ...heroForm, heroLabel: e.target.value })}
                      placeholder="Contoh: Kurasi Seni Kriya Cirebon · Motif Mega Mendung"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="hero-title-input" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Judul Utama Beranda (Hero Title) <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      id="hero-title-input"
                      rows={2}
                      required
                      value={heroForm.heroTitle}
                      onChange={(e) => setHeroForm({ ...heroForm, heroTitle: e.target.value })}
                      placeholder="Kriya Akrilik Mega Mendung, Topeng 3D Resin & Panca Wanda Cirebon"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8] resize-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="hero-desc-input" className="block text-xs font-medium text-slate-200 mb-1.5">
                      Deskripsi Header Beranda
                    </label>
                    <textarea
                      id="hero-desc-input"
                      rows={4}
                      value={heroForm.heroDescription}
                      onChange={(e) => setHeroForm({ ...heroForm, heroDescription: e.target.value })}
                      placeholder="Kirana Art menghadirkan kerajinan autentik khas Cirebon..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8] resize-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setHeroForm(siteHeroSettings)}
                      className="h-10 px-4 rounded-xl bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-300 hover:text-white"
                    >
                      Reset Perubahan
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setHeroForm({
                          heroLabel: 'Kurasi Seni Kriya Cirebon · Motif Mega Mendung & Topeng Panca Wanda',
                          heroTitle: 'Kriya Akrilik Mega Mendung, Topeng 3D Resin & Panca Wanda Cirebon',
                          heroDescription: 'Kirana Art menghadirkan kerajinan autentik khas Cirebon—mulai dari souvenir dan gantungan kunci akrilik Mega Mendung, miniatur maupun Topeng 3D cetakan resin, Topeng Panca Wanda untuk pentas tari tradisional dan koleksi dekoratif, blankon batik, hingga dekorasi akrilik serta plakat & signage custom.',
                        })}
                        className="h-10 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-200"
                      >
                        Reset ke Default
                      </button>

                      <button
                        type="submit"
                        disabled={isSavingHero}
                        className="h-10 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
                      >
                        {isSavingHero ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Menyimpan...</span>
                          </>
                        ) : (
                          <span>Simpan Perubahan</span>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* 7. Sub-view: Riwayat & Kelola Pesanan */}
            {activeSubView === 'orders-history' && (
              <div className="space-y-4">
                {/* Filter & Search Bar Pesanan */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={orderSearchQuery}
                      onChange={(e) => setOrderSearchQuery(e.target.value)}
                      placeholder="Cari nama pemesan atau ID pesanan..."
                      className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#080C14] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {[
                      { id: 'all', label: 'Semua' },
                      { id: 'draft', label: 'Baru/Draft' },
                      { id: 'sent', label: 'Terkirim WA' },
                      { id: 'diproses', label: 'Diproses' },
                      { id: 'selesai', label: 'Selesai' },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setOrderStatusFilter(st.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                          orderStatusFilter === st.id
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-[#141A26] text-slate-400 hover:text-slate-200 border border-white/[0.06]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* List Kartu Pesanan */}
                {filteredOrders.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-dashed border-white/15 text-center space-y-2">
                    <ClipboardList className="w-10 h-10 text-slate-500 mx-auto opacity-70" />
                    <p className="text-sm font-semibold text-slate-200">
                      Tidak ada data pesanan yang ditemukan.
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Pesanan yang dikirim melalui keranjang atau form order custom akan tercatat di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredOrders.map((ord) => {
                      const isSent = ord.status === 'sent';
                      const isProcessing = ord.status === 'diproses';
                      const isCompleted = ord.status === 'selesai';

                      return (
                        <div
                          key={ord.id}
                          className="p-4 rounded-xl bg-[#0F1422] border border-white/[0.08] hover:border-white/15 space-y-3 transition-all"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-slate-300">
                                  #{ord.id}
                                </span>
                                <span className="text-xs text-slate-500">·</span>
                                <span className="text-xs text-slate-400">
                                  {new Date(ord.createdAt).toLocaleString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <h4 className="text-sm font-bold text-slate-100 mt-0.5">
                                {ord.customerName}
                              </h4>
                            </div>

                            {/* Status Selector */}
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-400 font-medium">
                                Status:
                              </span>
                              <select
                                aria-label="Ubah status pesanan"
                                value={ord.status}
                                onChange={(e) => updateOrderDraftStatus(ord.id, e.target.value)}
                                className={`h-8 px-2.5 rounded-lg text-xs font-bold border focus:outline-none ${
                                  isCompleted
                                    ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                                    : isProcessing
                                    ? 'bg-sky-950/80 border-sky-500/50 text-sky-300'
                                    : isSent
                                    ? 'bg-amber-950/80 border-amber-500/50 text-amber-300'
                                    : 'bg-slate-900 border-white/20 text-slate-300'
                                }`}
                              >
                                <option value="draft">Draft / Baru</option>
                                <option value="sent">Terkirim WA</option>
                                <option value="diproses">Diproses</option>
                                <option value="selesai">Selesai</option>
                              </select>
                            </div>
                          </div>

                          {/* Ringkasan Item & Pengiriman */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
                            <div>
                              <p className="font-medium text-slate-400 mb-1">
                                Item Pesanan ({ord.totalItemsCount} pcs):
                              </p>
                              {ord.items && ord.items.length > 0 ? (
                                <ul className="space-y-1 text-slate-200">
                                  {ord.items.map((it, itemIdx) => {
                                    const varLabel = [it.model, it.color].filter(Boolean).join(' · ');
                                    return (
                                      <li key={`${ord.id}_it_${itemIdx}`} className="leading-snug">
                                        <span>
                                          {it.product_name} ({it.quantity} pcs)
                                        </span>
                                        {varLabel && (
                                          <span className="text-[#38BDF8]">
                                            {' '}
                                            · {varLabel} ({formatRupiah(it.price)})
                                          </span>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : (
                                <p className="line-clamp-2 leading-relaxed text-slate-200">
                                  {ord.itemSummaries.join(', ') || 'Item kriya'}
                                </p>
                              )}
                            </div>

                            <div>
                              <p className="font-medium text-slate-400 mb-1">
                                Pengiriman &amp; Alamat:
                              </p>
                              <p className="line-clamp-2 leading-relaxed text-slate-200">
                                <span className="text-[#38BDF8] font-semibold">
                                  {getDeliveryMethodLabel(ord.deliveryMethod)}
                                </span>{' '}
                                · {ord.address}
                              </p>
                            </div>
                          </div>

                          {/* Total Estimasi & Tombol Aksi */}
                          <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs">
                              <span className="text-slate-400">Total Estimasi: </span>
                              <span className="font-bold text-[#EAB308] text-sm tabular-nums">
                                {formatRupiah(ord.totalEstimate)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedOrderDetails(ord)}
                                className="h-8 px-2.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#38BDF8]" />
                                <span>Rincian WA</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCopyOrderText(ord)}
                                className="h-8 px-2.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                              >
                                {copiedOrderId === ord.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedOrderId === ord.id ? 'Tersalin' : 'Salin'}</span>
                              </button>

                              {ord.whatsappUrl && (
                                <a
                                  href={ord.whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Buka WA</span>
                                </a>
                              )}

                              {confirmDeleteOrderId === ord.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteOrderDraft(ord.id);
                                      setConfirmDeleteOrderId(null);
                                    }}
                                    className="h-8 px-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteOrderId(null)}
                                    className="h-8 px-2 rounded-lg bg-white/10 text-slate-300 text-xs"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteOrderId(ord.id)}
                                  aria-label={`Hapus pesanan #${ord.id}`}
                                  className="w-8 h-8 rounded-lg bg-[#141A26] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-white/10 flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 7. Sub-view: Pengaturan Kontak WhatsApp & Jam Buka */}
            {activeSubView === 'settings-contact' && (
              <form onSubmit={handleSaveSettings} className="max-w-xl space-y-4">
                <div>
                  <label htmlFor="adm-store-wa" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Nomor WhatsApp Tujuan (Format 628xxx)
                  </label>
                  <input
                    id="adm-store-wa"
                    type="text"
                    required
                    value={settingsForm.whatsappNumber}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, whatsappNumber: e.target.value }))
                    }
                    placeholder="Contoh: 6281234567890"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Seluruh pesanan keranjang &amp; order custom akan diteruskan ke nomor ini.
                  </p>
                </div>

                <div>
                  <label htmlFor="adm-store-address" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Alamat Workshop / Galeri
                  </label>
                  <textarea
                    id="adm-store-address"
                    rows={2}
                    required
                    value={settingsForm.storeAddress}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, storeAddress: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8] resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="adm-store-notes" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Jam Operasional &amp; Catatan Toko
                  </label>
                  <textarea
                    id="adm-store-notes"
                    rows={3}
                    value={settingsForm.storeNotes}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, storeNotes: e.target.value }))
                    }
                    placeholder="Contoh: Buka Senin - Sabtu 09.00 - 17.00 WIB"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8] resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="adm-store-pin" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Kode PIN Akses Admin Cadangan
                  </label>
                  <input
                    id="adm-store-pin"
                    type="text"
                    required
                    value={settingsForm.adminPin}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, adminPin: e.target.value }))
                    }
                    className="w-full sm:w-48 h-11 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-bold transition-colors"
                  >
                    Simpan Pengaturan Toko
                  </button>
                </div>
              </form>
            )}

            {/* 7b. Sub-view: Profil Pengelola */}
            {activeSubView === 'settings-profile' && (
              <form onSubmit={handleSaveOwnManagerProfile} className="space-y-4 max-w-xl">
                <div className="p-4 rounded-xl bg-[#111622] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-300">Akun Pengelola Aktif</span>
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wider ${
                        isSuperadmin ? 'text-[#EAB308]' : 'text-[#38BDF8]'
                      }`}
                    >
                      {isSuperadmin ? 'Superadmin' : 'Admin'}
                    </span>
                  </div>
                  <p className="text-sm font-mono text-slate-100 truncate">
                    {adminUser?.email || authenticatedUserProfile?.email || '-'}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="adm-own-fullname"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Nama Lengkap Pengelola <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="adm-own-fullname"
                      type="text"
                      required
                      value={ownProfileName}
                      onChange={(e) => {
                        setOwnProfileName(e.target.value);
                        if (ownProfileError) setOwnProfileError('');
                      }}
                      placeholder="Nama pengelola Kirana Art"
                      disabled={isSavingOwnProfile}
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="adm-own-whatsapp"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Nomor WhatsApp Aktif
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="adm-own-whatsapp"
                      type="tel"
                      inputMode="tel"
                      value={ownProfileWhatsapp}
                      onChange={(e) => {
                        setOwnProfileWhatsapp(e.target.value);
                        if (ownProfileError) setOwnProfileError('');
                      }}
                      placeholder="Contoh: 081234567890"
                      disabled={isSavingOwnProfile}
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                    />
                  </div>
                </div>

                {ownProfileError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-300">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <p>{ownProfileError}</p>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={isSavingOwnProfile}
                    className="h-11 px-6 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-sm font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {isSavingOwnProfile ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 shrink-0" />
                        <span>Simpan Profil Pengelola</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* 8. Sub-view: Utilitas Katalog */}
            {activeSubView === 'settings-utilities' && (
              <div className="space-y-4 max-w-2xl">
                <div className="p-4 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Pusat Utilitas Database Katalog
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      Kelola optimasi penyimpanan foto ke bucket Storage maupun pembersihan menyeluruh untuk daftar produk dan slide banner di Supabase Kirana Art.
                    </p>
                  </div>
                </div>

                {/* Kartu Migrasi Foto Base64 Lama -> Supabase Storage kirana-media */}
                <div className="p-4 rounded-xl bg-[#0F1422] border border-[#38BDF8]/30 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5">
                        <Images className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-slate-100">
                          Optimalkan Foto Lama ke Storage
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                          Mengonversi gambar lama berformat base64 (<code className="text-[#38BDF8]">data:image/...</code>) di tabel <code className="text-slate-300">products</code> dan <code className="text-slate-300">home_banners</code> menjadi WebP dan mengunggahnya ke bucket <code className="text-[#EAB308]">kirana-media</code>.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleRunLegacyMediaMigration()}
                      disabled={isMigratingLegacyMedia}
                      className="h-10 px-4 rounded-lg bg-[#38BDF8] hover:bg-sky-300 disabled:opacity-60 text-[#0B0E14] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
                    >
                      {isMigratingLegacyMedia ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengoptimalkan...</span>
                        </>
                      ) : (
                        <>
                          <Images className="w-3.5 h-3.5" />
                          <span>Optimalkan Foto Lama ke Storage</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300 tabular-nums pt-2 border-t border-white/[0.06]">
                    <span>
                      Status saat ini:{' '}
                      <strong className={legacyBase64Stats.totalImages > 0 ? 'text-[#EAB308]' : 'text-emerald-300'}>
                        {legacyBase64Stats.totalImages > 0
                          ? `${legacyBase64Stats.totalImages} foto base64 ditemukan`
                          : 'Semua foto sudah di Storage'}
                      </strong>
                    </span>
                    {legacyBase64Stats.totalImages > 0 && (
                      <span className="text-slate-400">
                        ({legacyBase64Stats.productImagesCount} galeri produk · {legacyBase64Stats.variantImagesCount} varian · {legacyBase64Stats.bannerImagesCount} banner)
                      </span>
                    )}
                  </div>

                  {legacyMigrationResult && (
                    <div
                      className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                        legacyMigrationResult.ok
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{legacyMigrationResult.message}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Kartu 1: Kosongkan Seluruh Katalog */}
                  <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-3">
                    <div className="flex items-center gap-2 text-rose-400">
                      <AlertTriangle className="w-4 h-4" />
                      <h4 className="text-sm font-semibold">Kosongkan Produk</h4>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Menghapus seluruh daftar produk dari database Supabase untuk mulai mengisi karya asli dari awal.
                    </p>
                    {confirmClearProducts ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await clearCatalog();
                            setConfirmClearProducts(false);
                            navigateTo('products-list');
                          }}
                          className="flex-1 h-10 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                        >
                          Ya, Bersihkan Sekarang
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearProducts(false)}
                          className="px-3 h-10 rounded-lg bg-white/10 text-slate-300 text-xs"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearProducts(true)}
                        className="w-full h-10 rounded-lg bg-[#1A121A] hover:bg-rose-500/20 border border-rose-500/40 text-xs font-semibold text-rose-300 transition-colors"
                      >
                        Kosongkan Katalog Produk
                      </button>
                    )}
                  </div>

                  {/* Kartu 2: Kosongkan Banner */}
                  <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-3">
                    <div className="flex items-center gap-2 text-rose-400">
                      <AlertTriangle className="w-4 h-4" />
                      <h4 className="text-sm font-semibold">Kosongkan Slide Banner</h4>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Menghapus seluruh slide dokumentasi acara &amp; pameran dari database banner Beranda.
                    </p>
                    {confirmClearBanners ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await clearBannerSlides();
                            setConfirmClearBanners(false);
                            navigateTo('home-banners');
                          }}
                          className="flex-1 h-10 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                        >
                          Ya, Bersihkan Semua Banner
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearBanners(false)}
                          className="px-3 h-10 rounded-lg bg-white/10 text-slate-300 text-xs"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearBanners(true)}
                        className="w-full h-10 rounded-lg bg-[#1A121A] hover:bg-rose-500/20 border border-rose-500/40 text-xs font-semibold text-rose-300 transition-colors"
                      >
                        Kosongkan Seluruh Banner
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
            {/* 9. Sub-view: Daftar Pengguna & Admin (Khusus Superadmin) */}
            {isSuperadmin && activeSubView === 'accounts-list' && (
              <div className="space-y-4">
                {/* Bar Atas: Pencarian, Filter Role & Tombol Tambah/Refresh */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={accountSearchQuery}
                        onChange={(e) => setAccountSearchQuery(e.target.value)}
                        placeholder="Cari nama, email, atau WhatsApp..."
                        className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#080C14] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {[
                        { id: 'all', label: `Semua (${managedUsers.length})` },
                        {
                          id: 'admin',
                          label: `Admin (${managedUsers.filter((u) => u.role === 'admin' || u.role === 'superadmin').length})`,
                        },
                        {
                          id: 'pelanggan',
                          label: `Pelanggan (${managedUsers.filter((u) => u.role === 'pelanggan').length})`,
                        },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAccountRoleFilter(tab.id as any)}
                          className={`h-9 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                            accountRoleFilter === tab.id
                              ? 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40'
                              : 'bg-[#141A26] text-slate-400 hover:text-slate-200 border border-white/[0.06]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleRefreshManagedUsers}
                      disabled={isLoadingManagedUsers}
                      aria-label="Muat ulang daftar akun"
                      className="h-9 px-3 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingManagedUsers ? 'animate-spin' : ''}`}
                      />
                      <span>Segarkan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('accounts-new')}
                      className="h-9 px-3.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Tambah Akun Baru</span>
                    </button>
                  </div>
                </div>

                {accountsFetchError && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <p>{accountsFetchError}</p>
                  </div>
                )}

                {isLoadingManagedUsers && managedUsers.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-white/10 text-center space-y-2">
                    <Loader2 className="w-7 h-7 text-[#38BDF8] animate-spin mx-auto" />
                    <p className="text-xs text-slate-300">Memuat daftar pengguna dari Supabase...</p>
                  </div>
                ) : filteredManagedUsers.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-[#080C14]/70 border border-dashed border-white/15 text-center space-y-3">
                    <Users className="w-10 h-10 text-slate-500 mx-auto opacity-70" />
                    <p className="text-sm font-semibold text-slate-200">
                      {managedUsers.length === 0
                        ? 'Belum ada akun pengguna terdaftar.'
                        : 'Tidak ada akun yang cocok dengan filter pencarian.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo('accounts-new')}
                      className="h-9 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Tambah Akun Baru</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredManagedUsers.map((usr) => {
                      const isTargetSuperadmin = usr.role === 'superadmin';
                      const isSelf = usr.user_id === adminUser?.id;
                      const isProtected = isTargetSuperadmin || isSelf;

                      const roleBadgeClass =
                        usr.role === 'superadmin'
                          ? 'bg-[#D4AF37]/20 text-[#EAB308] border-[#D4AF37]/40'
                          : usr.role === 'admin'
                          ? 'bg-[#38BDF8]/20 text-[#38BDF8] border-[#38BDF8]/40'
                          : 'bg-slate-500/20 text-slate-300 border-slate-500/35';

                      const roleLabel =
                        usr.role === 'superadmin'
                          ? 'Superadmin'
                          : usr.role === 'admin'
                          ? 'Admin'
                          : 'Pelanggan';

                      return (
                        <div
                          key={usr.user_id || usr.id}
                          className="p-3.5 sm:p-4 rounded-xl bg-[#0F1422] border border-white/[0.08] hover:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold text-slate-100 truncate">
                                {usr.full_name || 'Tanpa Nama'}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${roleBadgeClass}`}
                              >
                                {usr.role === 'superadmin' && <ShieldCheck className="w-3 h-3" />}
                                <span>{roleLabel}</span>
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                  usr.is_active
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                    : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                                }`}
                              >
                                {usr.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                              {isSelf && (
                                <span className="text-[10px] text-[#38BDF8] font-semibold">
                                  (Akun Anda)
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                              <span className="inline-flex items-center gap-1.5 font-mono text-slate-300 truncate">
                                <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                {usr.email || '-'}
                              </span>
                              {usr.whatsapp && (
                                <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-300">
                                  <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                  {usr.whatsapp}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => handleOpenEditAccount(usr)}
                              className="h-9 px-3 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            {!isProtected &&
                              (confirmDeleteAccountId === usr.user_id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteManagedAccount(usr)}
                                    disabled={deletingAccountId === usr.user_id}
                                    className="h-9 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                                  >
                                    {deletingAccountId === usr.user_id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <span>Hapus</span>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAccountId(null)}
                                    className="h-9 px-2 rounded-lg bg-white/10 text-slate-300 text-xs"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAccountId(usr.user_id)}
                                  aria-label={`Hapus akun ${usr.full_name || usr.email}`}
                                  className="w-9 h-9 rounded-lg bg-[#141A26] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 10. Sub-view: Tambah Akun Baru (Khusus Superadmin) */}
            {isSuperadmin && activeSubView === 'accounts-new' && (
              <div className="max-w-xl space-y-4">
                <div className="mb-2">
                  <button
                    type="button"
                    onClick={() => navigateTo('accounts-list')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-sky-300 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Daftar Pengguna &amp; Admin</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-start gap-3">
                  <Shield className="w-5 h-5 text-[#EAB308] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Buat Akun Admin atau Pelanggan Baru
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      Akun baru akan langsung didaftarkan ke Supabase Auth beserta profil dan hak akses role pada tabel <code className="text-[#EAB308]">user_profiles</code>.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleCreateManagedAccount}
                  className="p-5 rounded-2xl bg-[#0F1422] border border-white/10 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="new-acc-fullname"
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Nama Lengkap <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="new-acc-fullname"
                      type="text"
                      required
                      value={newAccountForm.fullName}
                      onChange={(e) =>
                        setNewAccountForm((s) => ({ ...s, fullName: e.target.value }))
                      }
                      placeholder="Contoh: Ayu Kirana / Sanggar Sekar"
                      disabled={isCreatingAccount}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="new-acc-email"
                        className="block text-xs font-medium text-slate-200 mb-1.5"
                      >
                        Email <span className="text-rose-400">*</span>
                      </label>
                      <input
                        id="new-acc-email"
                        type="email"
                        required
                        value={newAccountForm.email}
                        onChange={(e) =>
                          setNewAccountForm((s) => ({ ...s, email: e.target.value }))
                        }
                        placeholder="nama@kiranaart.id"
                        disabled={isCreatingAccount}
                        className="w-full h-11 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-acc-whatsapp"
                        className="block text-xs font-medium text-slate-200 mb-1.5"
                      >
                        Nomor WhatsApp
                      </label>
                      <input
                        id="new-acc-whatsapp"
                        type="tel"
                        inputMode="tel"
                        value={newAccountForm.whatsapp}
                        onChange={(e) =>
                          setNewAccountForm((s) => ({ ...s, whatsapp: e.target.value }))
                        }
                        placeholder="081234567890"
                        disabled={isCreatingAccount}
                        className="w-full h-11 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="new-acc-password"
                        className="block text-xs font-medium text-slate-200 mb-1.5"
                      >
                        Password (min. 6 karakter) <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="new-acc-password"
                          type={showNewAccountPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={newAccountForm.password}
                          onChange={(e) =>
                            setNewAccountForm((s) => ({ ...s, password: e.target.value }))
                          }
                          placeholder="Minimal 6 karakter"
                          disabled={isCreatingAccount}
                          className="w-full h-11 pl-9 pr-10 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewAccountPassword((v) => !v)}
                          aria-label={
                            showNewAccountPassword ? 'Sembunyikan password' : 'Tampilkan password'
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200"
                        >
                          {showNewAccountPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="new-acc-role"
                        className="block text-xs font-medium text-slate-200 mb-1.5"
                      >
                        Role Akun <span className="text-rose-400">*</span>
                      </label>
                      <select
                        id="new-acc-role"
                        value={newAccountForm.role}
                        onChange={(e) =>
                          setNewAccountForm((s) => ({
                            ...s,
                            role: e.target.value as 'admin' | 'pelanggan',
                          }))
                        }
                        disabled={isCreatingAccount}
                        className="w-full h-11 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#D4AF37] disabled:opacity-60"
                      >
                        <option value="admin">Admin (Pengelola Katalog &amp; Toko)</option>
                        <option value="pelanggan">Pelanggan (Akun Pembeli)</option>
                      </select>
                    </div>
                  </div>

                  {newAccountError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <p>{newAccountError}</p>
                    </div>
                  )}

                  <div className="pt-2 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigateTo('accounts-list')}
                      disabled={isCreatingAccount}
                      className="h-11 px-4 rounded-xl bg-[#141A26] hover:bg-[#1E2536] text-xs sm:text-sm font-medium text-slate-300 transition-colors disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingAccount}
                      className="h-11 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {isCreatingAccount ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Membuat Akun...</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" />
                          <span>Simpan Akun Baru</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* 11. Sub-view: Analitik & Pengunjung */}
            {activeSubView === 'analytics' && <AdminAnalyticsView />}
          </main>
        </div>
      </div>

      {/* Modal Edit Profil & Role Akun (Khusus Superadmin) */}
      {isSuperadmin && editingAccount && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => !isUpdatingAccount && setEditingAccount(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0D121C] border border-white/15 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-slate-100">
                  Edit Profil &amp; Role Pengguna
                </h3>
                <p className="text-xs text-slate-400 font-mono truncate mt-0.5">
                  {editingAccount.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isUpdatingAccount && setEditingAccount(null)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditAccount} className="space-y-3.5">
              <div>
                <label
                  htmlFor="edit-acc-fullname"
                  className="block text-xs font-medium text-slate-200 mb-1.5"
                >
                  Nama Lengkap <span className="text-rose-400">*</span>
                </label>
                <input
                  id="edit-acc-fullname"
                  type="text"
                  required
                  value={editAccountForm.fullName}
                  onChange={(e) =>
                    setEditAccountForm((s) => ({ ...s, fullName: e.target.value }))
                  }
                  disabled={isUpdatingAccount}
                  className="w-full h-10 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-acc-wa"
                  className="block text-xs font-medium text-slate-200 mb-1.5"
                >
                  Nomor WhatsApp
                </label>
                <input
                  id="edit-acc-wa"
                  type="tel"
                  inputMode="tel"
                  value={editAccountForm.whatsapp}
                  onChange={(e) =>
                    setEditAccountForm((s) => ({ ...s, whatsapp: e.target.value }))
                  }
                  placeholder="081234567890"
                  disabled={isUpdatingAccount}
                  className="w-full h-10 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                />
              </div>

              {editingAccount.role === 'superadmin' ||
              editingAccount.user_id === adminUser?.id ? (
                <div className="p-3 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-xs text-amber-200 leading-relaxed">
                  Role dan status aktif akun <span className="font-semibold">Superadmin</span>{' '}
                  dilindungi sistem agar akses pengelola utama tetap aman.
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="edit-acc-role"
                      className="block text-xs font-medium text-slate-200 mb-1.5"
                    >
                      Role Akses
                    </label>
                    <select
                      id="edit-acc-role"
                      value={editAccountForm.role}
                      onChange={(e) =>
                        setEditAccountForm((s) => ({
                          ...s,
                          role: e.target.value as 'admin' | 'pelanggan',
                        }))
                      }
                      disabled={isUpdatingAccount}
                      className="w-full h-10 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 focus:outline-none focus:border-[#D4AF37] disabled:opacity-60"
                    >
                      <option value="admin">Admin</option>
                      <option value="pelanggan">Pelanggan</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#080C14] border border-white/10">
                    <div>
                      <p className="text-xs font-semibold text-slate-200">Status Akun</p>
                      <p className="text-[11px] text-slate-400">
                        Akun nonaktif tidak dapat masuk ke aplikasi
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editAccountForm.isActive}
                      onClick={() =>
                        setEditAccountForm((s) => ({ ...s, isActive: !s.isActive }))
                      }
                      className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        editAccountForm.isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      {editAccountForm.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>
                </>
              )}

              {editAccountError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p>{editAccountError}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  disabled={isUpdatingAccount}
                  className="h-9 px-3.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] text-xs font-medium text-slate-300 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingAccount}
                  className="h-9 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {isUpdatingAccount ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Format Pesan WhatsApp */}
      {selectedOrderDetails && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelectedOrderDetails(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#0D121C] border border-white/15 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-100">
                  Rincian Pesan WhatsApp #{selectedOrderDetails.id}
                </h3>
                <p className="text-xs text-slate-400">
                  Pemesan: {selectedOrderDetails.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-[#080C14] border border-white/10 text-xs text-slate-200 font-sans whitespace-pre-wrap leading-relaxed max-h-[50vh] overflow-y-auto">
              {selectedOrderDetails.whatsappMessage}
            </pre>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => handleCopyOrderText(selectedOrderDetails)}
                className="h-9 px-3.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Teks Pesan</span>
              </button>

              {selectedOrderDetails.whatsappUrl && (
                <a
                  href={selectedOrderDetails.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka di WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah & Edit Kategori */}
      {isCategoryFormOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            if (!isSavingCategory) {
              setIsCategoryFormOpen(false);
              setEditingCategory(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingCategory ? 'Edit Kategori' : 'Tambah Kategori Baru'}
            className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[#0D121C] border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 bg-[#0A0E17] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#EAB308] flex items-center justify-center shrink-0">
                  <Tags className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-100 truncate">
                    {editingCategory ? `Edit Kategori: ${editingCategory.name}` : 'Tambah Kategori Baru'}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    Terhubung ke tabel categories Supabase
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!isSavingCategory) {
                    setIsCategoryFormOpen(false);
                    setEditingCategory(null);
                  }
                }}
                aria-label="Tutup form kategori"
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Nama Kategori */}
              <div>
                <label
                  htmlFor="cat-form-name"
                  className="block text-xs font-medium text-slate-200 mb-1.5"
                >
                  Nama Kategori
                </label>
                <input
                  id="cat-form-name"
                  type="text"
                  required
                  value={categoryForm.name}
                  onChange={(e) => handleCategoryNameChange(e.target.value)}
                  placeholder="Contoh: Lampu Hias Batik"
                  disabled={isSavingCategory}
                  className="w-full h-10 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                />
              </div>

              {/* Slug Kategori */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="cat-form-slug"
                    className="block text-xs font-medium text-slate-200"
                  >
                    Slug URL
                  </label>
                  {!editingCategory && isSlugManuallyEdited && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSlugManuallyEdited(false);
                        setCategoryForm((prev) => ({
                          ...prev,
                          slug: slugifyCategory(prev.name),
                        }));
                      }}
                      className="text-[11px] text-[#38BDF8] hover:underline"
                    >
                      Ikuti Nama Otomatis
                    </button>
                  )}
                </div>
                <input
                  id="cat-form-slug"
                  type="text"
                  required
                  value={categoryForm.slug}
                  onChange={(e) => {
                    setIsSlugManuallyEdited(true);
                    setCategoryForm((prev) => ({
                      ...prev,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
                    }));
                  }}
                  placeholder="lampu-hias-batik"
                  disabled={isSavingCategory}
                  className="w-full h-10 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm font-mono text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Huruf kecil dipisah tanda hubung. Pembaruan slug otomatis menyinkronkan produk terkait via relasi database.
                </p>
              </div>

              {/* Pemilih Ikon Visual (16 ikon Lucide) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-200">
                    Pemilih Ikon (Lucide)
                  </span>
                  <span className="text-[11px] font-mono text-[#38BDF8]">
                    {categoryForm.icon_name}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const IconComp = opt.icon;
                    const isSelected =
                      categoryForm.icon_name.toLowerCase() === opt.name.toLowerCase();
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        onClick={() =>
                          setCategoryForm((prev) => ({ ...prev, icon_name: opt.name }))
                        }
                        className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all ${
                          isSelected
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8] shadow-[0_0_0_1px_rgba(56,189,248,0.35)]'
                            : 'bg-[#080C14] border-white/10 text-slate-300 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        <IconComp className="w-4 h-4 shrink-0" />
                        <span className="text-[10px] leading-tight truncate w-full">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Urutan Tampil & Status Aktif */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="cat-form-order"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Urutan Tampil
                  </label>
                  <input
                    id="cat-form-order"
                    type="number"
                    min={1}
                    max={999}
                    required
                    value={categoryForm.sort_order}
                    onChange={(e) =>
                      setCategoryForm((prev) => ({
                        ...prev,
                        sort_order: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    disabled={isSavingCategory}
                    className="w-full h-10 px-3.5 rounded-lg bg-[#080C14] border border-white/15 text-sm font-mono text-slate-100 focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {categoryForm.sort_order <= 6
                      ? 'Posisi 1–6: tampil di grid utama katalog.'
                      : 'Posisi 7+: tampil di pop-up "Lainnya".'}
                  </p>
                </div>

                <div className="flex flex-col justify-between p-3 rounded-xl bg-[#080C14] border border-white/10">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">Status Tampil</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {categoryForm.is_active
                        ? 'Ditampilkan di katalog pelanggan'
                        : 'Disembunyikan dari halaman pelanggan'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={categoryForm.is_active}
                    onClick={() =>
                      setCategoryForm((prev) => ({ ...prev, is_active: !prev.is_active }))
                    }
                    className={`mt-2 h-8 px-3 rounded-lg text-xs font-semibold border transition-colors self-start ${
                      categoryForm.is_active
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border-white/15'
                    }`}
                  >
                    {categoryForm.is_active ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              </div>

              {categoryFormError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p>{categoryFormError}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setIsCategoryFormOpen(false);
                    setEditingCategory(null);
                  }}
                  disabled={isSavingCategory}
                  className="h-9 px-3.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] text-xs font-medium text-slate-300 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingCategory}
                  className="h-9 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#0B0E14] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {isSavingCategory ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingCategory ? 'Simpan Perubahan' : 'Simpan Kategori'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Proteksi & Konfirmasi Hapus Kategori */}
      {deletingCategoryTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            if (!isDeletingCategory && !deleteCheckLoading) {
              setDeletingCategoryTarget(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Hapus Kategori"
            className="w-full max-w-md rounded-2xl bg-[#0D121C] border border-white/15 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                    deleteBlockedCount > 0
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                      : 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    {deleteCheckLoading
                      ? 'Memeriksa Keterkaitan Produk...'
                      : deleteBlockedCount > 0
                      ? 'Kategori Tidak Dapat Dihapus'
                      : 'Konfirmasi Hapus Kategori'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Kategori: <span className="text-slate-200 font-semibold">{deletingCategoryTarget.name}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDeletingCategoryTarget(null)}
                disabled={isDeletingCategory}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {deleteCheckLoading ? (
              <div className="py-6 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-[#38BDF8]" />
                <p className="text-xs">Memeriksa produk dengan slug /{deletingCategoryTarget.slug}...</p>
              </div>
            ) : deleteBlockedCount > 0 ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100 leading-relaxed space-y-1.5">
                  <p className="font-semibold text-amber-300">
                    Masih ada {deleteBlockedCount} produk yang menggunakan kategori &quot;{deletingCategoryTarget.name}&quot;.
                  </p>
                  <p className="text-amber-100/85">
                    Untuk menjaga integritas data katalog, silakan pindahkan produk terkait ke kategori lain terlebih dahulu, atau cukup nonaktifkan kategori ini agar tidak tampil di halaman pelanggan.
                  </p>
                </div>

                {deleteCategoryError && (
                  <p className="text-xs text-rose-300">{deleteCategoryError}</p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      const targetName = deletingCategoryTarget.name;
                      setDeletingCategoryTarget(null);
                      setProductCategoryFilter(targetName);
                      setActiveSubView('products-list');
                    }}
                    className="h-9 px-3 rounded-lg bg-[#141A26] hover:bg-[#1E2536] border border-white/10 text-xs font-semibold text-[#38BDF8]"
                  >
                    Lihat Produk Terkait
                  </button>

                  {deletingCategoryTarget.is_active && (
                    <button
                      type="button"
                      onClick={handleDeactivateBlockedCategory}
                      disabled={isDeletingCategory}
                      className="h-9 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-200 disabled:opacity-50"
                    >
                      {isDeletingCategory ? 'Memproses...' : 'Nonaktifkan Kategori'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeletingCategoryTarget(null)}
                    className="h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Belum ada produk yang menggunakan kategori{' '}
                  <span className="font-semibold text-white">
                    &quot;{deletingCategoryTarget.name}&quot;
                  </span>{' '}
                  (<span className="font-mono text-[#38BDF8]">/{deletingCategoryTarget.slug}</span>).
                  Yakin ingin menghapus kategori ini secara permanen dari Supabase?
                </p>

                {deleteCategoryError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                    {deleteCategoryError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setDeletingCategoryTarget(null)}
                    disabled={isDeletingCategory}
                    className="h-9 px-3.5 rounded-lg bg-[#141A26] hover:bg-[#1E2536] text-xs font-medium text-slate-300 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteCategory}
                    disabled={isDeletingCategory}
                    className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isDeletingCategory ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menghapus...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Permanen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
