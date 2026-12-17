import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  Eye,
  Mail,
  MessageCircle,
  Package,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  TrendingUp,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { OrderDraftRecord, UserProfileRecord } from '../types/catalog';
import { normalizeWhatsAppNumber } from '../utils/formatters';
import { ResilientImage } from './ResilientImage';

interface BuyerSummaryItem {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  normalizedWa: string;
  source: 'registered' | 'guest';
  registeredAt: string | null;
  lastOrderAt: string | null;
  lastOrderMs: number | null;
  totalOrders: number;
  hasActiveOrCompletedOrder: boolean;
  isActive: boolean;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function extractWhatsAppFromOrderMessage(message?: string): string {
  if (!message) return '';
  const match = message.match(/^WhatsApp:\s*([^\n\r]+)/im);
  return match && match[1] ? match[1].trim() : '';
}

function formatDateIndonesian(isoString: string | null): string {
  if (!isoString) return 'Belum pernah order';
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 'Belum pernah order';
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const AdminAnalyticsView: React.FC = () => {
  const {
    products,
    categories,
    orderDrafts,
    managedUsers,
    settings,
    fetchProducts,
  } = useStore();

  const [customerProfiles, setCustomerProfiles] = useState<UserProfileRecord[]>([]);
  const [analyticsOrders, setAnalyticsOrders] = useState<OrderDraftRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>('');
  const [activeBuyerTab, setActiveBuyerTab] = useState<'active' | 'inactive'>('active');
  const [buyerSearch, setBuyerSearch] = useState<string>('');

  const fetchAnalyticsData = useCallback(
    async (alsoRefreshProducts = false) => {
      if (!isSupabaseConfigured) {
        setCustomerProfiles(managedUsers.filter((u) => u.role === 'pelanggan'));
        setAnalyticsOrders(orderDrafts);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setFetchError('');

      try {
        const [profilesRes, ordersRes] = await Promise.all([
          supabase
            .from('user_profiles')
            .select('id, user_id, email, full_name, whatsapp, role, is_active, created_at')
            .eq('role', 'pelanggan')
            .order('created_at', { ascending: false }),
          supabase
            .from('orders')
            .select(
              'id, created_at, customer_name, delivery_method, address, total_items_count, total_estimate, whatsapp_message, whatsapp_url, status'
            )
            .order('created_at', { ascending: false })
            .limit(500),
          ...(alsoRefreshProducts ? [fetchProducts()] : []),
        ]);

        const errors: string[] = [];

        if (profilesRes.error) {
          errors.push(`Profil pelanggan: ${profilesRes.error.message}`);
          setCustomerProfiles(managedUsers.filter((u) => u.role === 'pelanggan'));
        } else if (Array.isArray(profilesRes.data)) {
          const mappedProfiles: UserProfileRecord[] = profilesRes.data.map((row) => ({
            id: String(row.id ?? row.user_id ?? ''),
            user_id: String(row.user_id ?? row.id ?? ''),
            email: String(row.email ?? ''),
            full_name: String(row.full_name ?? ''),
            whatsapp: String(row.whatsapp ?? ''),
            role: 'pelanggan',
            is_active: row.is_active !== false,
            created_at: row.created_at ? String(row.created_at) : undefined,
          }));
          setCustomerProfiles(mappedProfiles);
        }

        if (ordersRes.error) {
          errors.push(`Pesanan: ${ordersRes.error.message}`);
          setAnalyticsOrders(orderDrafts);
        } else if (Array.isArray(ordersRes.data)) {
          const mappedOrders: OrderDraftRecord[] = ordersRes.data.map((row) => ({
            id: String(row.id ?? ''),
            createdAt: String(row.created_at ?? new Date().toISOString()),
            customerName: String(row.customer_name ?? ''),
            deliveryMethod: (row.delivery_method ?? 'expedition') as OrderDraftRecord['deliveryMethod'],
            address: String(row.address ?? ''),
            totalItemsCount: Number(row.total_items_count ?? 0) || 0,
            readyStockCount: 0,
            preOrderCount: 0,
            totalEstimate: Number(row.total_estimate ?? 0) || 0,
            hasStartingPrice: false,
            itemSummaries: [],
            whatsappMessage: String(row.whatsapp_message ?? ''),
            whatsappUrl: String(row.whatsapp_url ?? ''),
            status: String(row.status ?? 'draft'),
          }));
          setAnalyticsOrders(mappedOrders);
        }

        if (errors.length > 0) {
          setFetchError(errors.join(' · '));
        }
      } catch (err: any) {
        setFetchError(err?.message || 'Gagal memuat data analitik dari Supabase.');
        setCustomerProfiles(managedUsers.filter((u) => u.role === 'pelanggan'));
        setAnalyticsOrders(orderDrafts);
      } finally {
        setIsLoading(false);
      }
    },
    [fetchProducts, managedUsers, orderDrafts]
  );

  useEffect(() => {
    void fetchAnalyticsData(false);
  }, [fetchAnalyticsData]);

  // 1. Statistik Katalog Produk (Total Tayangan, Top 5 Paling Dilihat, Distribusi Kategori)
  const catalogInterestStats = useMemo(() => {
    const totalViews = products.reduce((sum, p) => sum + (Number(p.viewCount) || 0), 0);
    const totalSold = products.reduce((sum, p) => sum + (Number(p.soldCount) || 0), 0);

    const topViewedProducts = [...products]
      .sort((a, b) => {
        const diffViews = (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0);
        if (diffViews !== 0) return diffViews;
        return (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0);
      })
      .slice(0, 5)
      .map((product) => {
        const views = Number(product.viewCount) || 0;
        const sold = Number(product.soldCount) || 0;
        const conversionRate = views > 0 ? (sold / views) * 100 : 0;
        return {
          id: product.id,
          name: product.name,
          category: product.category || 'Lainnya',
          thumbnail: product.images[0] || '',
          views,
          sold,
          conversionRate,
        };
      });

    const categoryAccumulator = new Map<
      string,
      { name: string; views: number; sold: number; productCount: number }
    >();

    for (const cat of categories) {
      if (cat.is_active) {
        categoryAccumulator.set(cat.name, {
          name: cat.name,
          views: 0,
          sold: 0,
          productCount: 0,
        });
      }
    }

    for (const product of products) {
      const catName = (product.category || 'Lainnya').trim() || 'Lainnya';
      const existing = categoryAccumulator.get(catName) || {
        name: catName,
        views: 0,
        sold: 0,
        productCount: 0,
      };
      existing.views += Number(product.viewCount) || 0;
      existing.sold += Number(product.soldCount) || 0;
      existing.productCount += 1;
      categoryAccumulator.set(catName, existing);
    }

    const categoryStats = Array.from(categoryAccumulator.values())
      .filter((c) => c.productCount > 0 || c.views > 0)
      .sort((a, b) => {
        if (b.views !== a.views) return b.views - a.views;
        return b.productCount - a.productCount;
      });

    const maxCategoryViews = categoryStats.reduce((max, c) => Math.max(max, c.views), 0);

    return {
      totalViews,
      totalSold,
      topViewedProducts,
      categoryStats,
      maxCategoryViews,
    };
  }, [products, categories]);

  // 2. Pengelompokan Pembeli Aktif & Non-Aktif (berbasis user_profiles + orders)
  const buyerSegmentation = useMemo(() => {
    const nowMs = Date.now();
    const cutoffMs = nowMs - THIRTY_DAYS_MS;

    const registeredBuyers = customerProfiles.map((profile) => {
      const normWa = normalizeWhatsAppNumber(profile.whatsapp || '');
      const normName = (profile.full_name || '').trim().toLowerCase();
      return {
        profile,
        normWa,
        normName,
        matchedOrders: [] as OrderDraftRecord[],
      };
    });

    const byWaIndex = new Map<string, number>();
    const byNameIndex = new Map<string, number>();
    registeredBuyers.forEach((entry, idx) => {
      if (entry.normWa && !byWaIndex.has(entry.normWa)) {
        byWaIndex.set(entry.normWa, idx);
      }
      if (entry.normName && !byNameIndex.has(entry.normName)) {
        byNameIndex.set(entry.normName, idx);
      }
    });

    const guestGroups = new Map<
      string,
      {
        id: string;
        name: string;
        whatsapp: string;
        normalizedWa: string;
        orders: OrderDraftRecord[];
      }
    >();

    for (const ord of analyticsOrders) {
      const extractedWa = extractWhatsAppFromOrderMessage(ord.whatsappMessage);
      const normOrderWa = normalizeWhatsAppNumber(extractedWa);
      const cleanName = (ord.customerName || '').trim();
      const normOrderName = cleanName.toLowerCase();

      let matchedIdx: number | undefined;
      if (normOrderWa && byWaIndex.has(normOrderWa)) {
        matchedIdx = byWaIndex.get(normOrderWa);
      } else if (normOrderName && byNameIndex.has(normOrderName)) {
        matchedIdx = byNameIndex.get(normOrderName);
      }

      if (matchedIdx !== undefined) {
        registeredBuyers[matchedIdx].matchedOrders.push(ord);
        continue;
      }

      const guestKey = normOrderWa
        ? `wa:${normOrderWa}`
        : normOrderName
        ? `name:${normOrderName}`
        : `order:${ord.id}`;

      const existingGuest = guestGroups.get(guestKey);
      if (existingGuest) {
        existingGuest.orders.push(ord);
        if (!existingGuest.whatsapp && extractedWa) {
          existingGuest.whatsapp = extractedWa;
          existingGuest.normalizedWa = normOrderWa;
        }
        if (!existingGuest.name && cleanName) {
          existingGuest.name = cleanName;
        }
      } else {
        guestGroups.set(guestKey, {
          id: `guest-${guestKey}`,
          name: cleanName || 'Pemesan Tanpa Nama',
          whatsapp: extractedWa,
          normalizedWa: normOrderWa,
          orders: [ord],
        });
      }
    }

    const evaluateOrders = (orders: OrderDraftRecord[]) => {
      let lastOrderAt: string | null = null;
      let lastOrderMs: number | null = null;
      let hasActiveOrCompletedOrder = false;

      for (const ord of orders) {
        const ts = Date.parse(ord.createdAt);
        if (!Number.isNaN(ts) && (lastOrderMs === null || ts > lastOrderMs)) {
          lastOrderMs = ts;
          lastOrderAt = ord.createdAt;
        }
        const normalizedStatus = (ord.status || '').trim().toLowerCase();
        if (normalizedStatus === 'selesai' || normalizedStatus === 'diproses') {
          hasActiveOrCompletedOrder = true;
        }
      }

      const isRecent = lastOrderMs !== null && lastOrderMs >= cutoffMs;
      const isActive = isRecent || hasActiveOrCompletedOrder;

      return {
        lastOrderAt,
        lastOrderMs,
        totalOrders: orders.length,
        hasActiveOrCompletedOrder,
        isActive,
      };
    };

    const allBuyers: BuyerSummaryItem[] = [];

    for (const reg of registeredBuyers) {
      const stats = evaluateOrders(reg.matchedOrders);
      const fallbackWaFromOrder =
        reg.profile.whatsapp ||
        reg.matchedOrders
          .map((o) => extractWhatsAppFromOrderMessage(o.whatsappMessage))
          .find(Boolean) ||
        '';
      allBuyers.push({
        id: reg.profile.user_id || reg.profile.id,
        name: reg.profile.full_name || reg.profile.email || 'Pelanggan Kirana Art',
        email: reg.profile.email || '',
        whatsapp: fallbackWaFromOrder,
        normalizedWa: normalizeWhatsAppNumber(fallbackWaFromOrder),
        source: 'registered',
        registeredAt: reg.profile.created_at || null,
        ...stats,
      });
    }

    for (const guest of guestGroups.values()) {
      const stats = evaluateOrders(guest.orders);
      allBuyers.push({
        id: guest.id,
        name: guest.name,
        email: '',
        whatsapp: guest.whatsapp,
        normalizedWa: guest.normalizedWa,
        source: 'guest',
        registeredAt: null,
        ...stats,
      });
    }

    const activeBuyers = allBuyers
      .filter((b) => b.isActive)
      .sort((a, b) => (b.lastOrderMs ?? 0) - (a.lastOrderMs ?? 0));

    const inactiveBuyers = allBuyers
      .filter((b) => !b.isActive)
      .sort((a, b) => {
        if (a.lastOrderMs === null && b.lastOrderMs !== null) return -1;
        if (a.lastOrderMs !== null && b.lastOrderMs === null) return 1;
        if (a.lastOrderMs !== null && b.lastOrderMs !== null) {
          return a.lastOrderMs - b.lastOrderMs;
        }
        return a.name.localeCompare(b.name, 'id-ID');
      });

    return { activeBuyers, inactiveBuyers };
  }, [analyticsOrders, customerProfiles]);

  const displayedBuyers = useMemo(() => {
    const baseList =
      activeBuyerTab === 'active'
        ? buyerSegmentation.activeBuyers
        : buyerSegmentation.inactiveBuyers;
    const q = buyerSearch.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter((b) => {
      return (
        b.name.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.whatsapp.toLowerCase().includes(q) ||
        b.normalizedWa.includes(q)
      );
    });
  }, [activeBuyerTab, buyerSearch, buyerSegmentation]);

  const buildCustomerWhatsAppHref = (buyer: BuyerSummaryItem): string => {
    if (!buyer.normalizedWa) return '';
    const storeName = settings.storeName || 'Kirana Art';
    const greeting =
      activeBuyerTab === 'inactive'
        ? `Halo Kak ${buyer.name}, salam hangat dari ${storeName}. Sudah cukup lama tidak berkunjung, kami memiliki beberapa koleksi karya kriya & batik Cirebon terbaru. Jika berkenan melihat katalog atau konsultasi custom, silakan balas pesan ini ya!`
        : `Halo Kak ${buyer.name}, terima kasih telah mempercayakan pesanan di ${storeName}. Bila membutuhkan informasi tambahan atau pemesanan karya lainnya, silakan hubungi kami kapan saja.`;
    return `https://wa.me/${buyer.normalizedWa}?text=${encodeURIComponent(greeting)}`;
  };

  return (
    <div className="space-y-6">
      {/* Toolbar Atas + Segarkan Data */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-400">
            Data analitik dihitung langsung dari tayangan produk, akun pelanggan, dan riwayat transaksi Supabase.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchAnalyticsData(true)}
          disabled={isLoading}
          className="h-9 px-3.5 rounded-lg bg-[#141A26] hover:bg-[#1D2536] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#38BDF8]' : ''}`} />
          <span>{isLoading ? 'Memuat Data...' : 'Segarkan Analitik'}</span>
        </button>
      </div>

      {fetchError && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          Sebagian data tidak termuat penuh: {fetchError}
        </div>
      )}

      {/* Ringkasan 3 Kartu Utama */}
      <section
        aria-label="Ringkasan analitik katalog dan pembeli"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <div className="p-4 rounded-xl bg-[#0B0E14] border border-white/10 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-400">Total Tayangan Katalog</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-50 tabular-nums leading-tight">
              {catalogInterestStats.totalViews.toLocaleString('id-ID')}{' '}
              <span className="text-xs font-medium text-slate-400">dilihat</span>
            </p>
            <p className="text-[11px] text-slate-400 tabular-nums truncate">
              {products.length} karya · {catalogInterestStats.totalSold.toLocaleString('id-ID')} terjual
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[#38BDF8] flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveBuyerTab('active')}
          className={`text-left p-4 rounded-xl bg-[#0B0E14] border transition-colors flex items-start justify-between gap-3 ${
            activeBuyerTab === 'active'
              ? 'border-emerald-400/45'
              : 'border-white/10 hover:border-emerald-400/35'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-400">Pembeli Aktif</p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums leading-tight">
              {buyerSegmentation.activeBuyers.length.toLocaleString('id-ID')}{' '}
              <span className="text-xs font-medium text-slate-400">pembeli</span>
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Transaksi 30 hari terakhir / Diproses &amp; Selesai
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveBuyerTab('inactive')}
          className={`text-left p-4 rounded-xl bg-[#0B0E14] border transition-colors flex items-start justify-between gap-3 ${
            activeBuyerTab === 'inactive'
              ? 'border-[#D4AF37]/50'
              : 'border-white/10 hover:border-[#D4AF37]/35'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-400">Pembeli Non-Aktif</p>
            <p className="text-xl sm:text-2xl font-bold text-[#EAB308] tabular-nums leading-tight">
              {buyerSegmentation.inactiveBuyers.length.toLocaleString('id-ID')}{' '}
              <span className="text-xs font-medium text-slate-400">pembeli</span>
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Belum pernah order atau &gt; 30 hari vakum
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#EAB308] flex items-center justify-center shrink-0">
            <UserX className="w-4 h-4" />
          </div>
        </button>
      </section>

      {/* Sesi 1: Statistik Minat Katalog Produk */}
      <section aria-label="Statistik minat katalog produk" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 5 Karya Paling Sering Dilihat */}
        <div className="lg:col-span-7 rounded-xl bg-[#0F1422] border border-white/10 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TrendingUp className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <h3 className="text-sm font-semibold text-slate-100 truncate">
                5 Karya Paling Sering Dilihat
              </h3>
            </div>
            <span className="text-[11px] text-slate-400 whitespace-nowrap">
              Rasio Konversi Penjualan
            </span>
          </div>

          {catalogInterestStats.topViewedProducts.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Package className="w-7 h-7 text-slate-500 mx-auto" />
              <p className="text-xs text-slate-400">
                Belum ada produk di katalog untuk dianalisis tayangannya.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {catalogInterestStats.topViewedProducts.map((item, idx) => (
                <div
                  key={item.id}
                  className="px-4 py-3 flex items-center gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <span className="w-5 text-xs font-mono font-bold text-slate-400 tabular-nums shrink-0 text-center">
                    {idx + 1}.
                  </span>

                  <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#080C14] border border-white/10 shrink-0">
                    <ResilientImage
                      src={item.thumbnail}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-1.5">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-slate-300">
                        {item.views.toLocaleString('id-ID')} dilihat
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-emerald-300">
                        {item.sold.toLocaleString('id-ID')} terjual
                      </span>
                    </p>
                  </div>

                  <div className="text-right shrink-0 pl-2">
                    <p className="text-xs sm:text-sm font-bold text-[#EAB308] tabular-nums">
                      {item.conversionRate.toFixed(1)}%
                    </p>
                    <p className="text-[10px] text-slate-500">konversi</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Distribusi Minat per Kategori */}
        <div className="lg:col-span-5 rounded-xl bg-[#0F1422] border border-white/10 overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-[#EAB308] shrink-0" />
              <h3 className="text-sm font-semibold text-slate-100 truncate">
                Distribusi Minat Kategori
              </h3>
            </div>
            <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {catalogInterestStats.categoryStats.length} kategori
            </span>
          </div>

          {catalogInterestStats.categoryStats.length === 0 ? (
            <div className="p-8 text-center flex-1 flex items-center justify-center">
              <p className="text-xs text-slate-400">Belum ada data kategori produk.</p>
            </div>
          ) : (
            <div className="p-4 space-y-3.5 flex-1">
              {catalogInterestStats.categoryStats.map((cat) => {
                const sharePct =
                  catalogInterestStats.totalViews > 0
                    ? (cat.views / catalogInterestStats.totalViews) * 100
                    : 0;
                const barWidthPct =
                  catalogInterestStats.maxCategoryViews > 0
                    ? Math.max(cat.views > 0 ? 4 : 0, (cat.views / catalogInterestStats.maxCategoryViews) * 100)
                    : 0;

                return (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-200 truncate">
                        {cat.name}{' '}
                        <span className="text-[11px] text-slate-500 font-normal">
                          ({cat.productCount})
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-300 tabular-nums shrink-0">
                        {cat.views.toLocaleString('id-ID')} dilihat{' '}
                        <span className="text-slate-500">({sharePct.toFixed(0)}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#080C14] overflow-hidden border border-white/[0.05]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#D4AF37] transition-all duration-300"
                        style={{ width: `${barWidthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Sesi 2: Daftar Pembeli Aktif & Non-Aktif */}
      <section
        aria-label="Daftar pembeli aktif dan non-aktif"
        className="rounded-xl bg-[#0F1422] border border-white/10 overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Segmented Tab Filter */}
          <div
            role="tablist"
            aria-label="Filter status keaktifan pembeli"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#080C14] border border-white/10 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeBuyerTab === 'active'}
              onClick={() => setActiveBuyerTab('active')}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeBuyerTab === 'active'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Pembeli Aktif</span>
              <span className="font-mono text-[11px] tabular-nums opacity-90">
                ({buyerSegmentation.activeBuyers.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeBuyerTab === 'inactive'}
              onClick={() => setActiveBuyerTab('inactive')}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeBuyerTab === 'inactive'
                  ? 'bg-[#D4AF37]/20 text-[#EAB308] border border-[#D4AF37]/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Pembeli Non-Aktif</span>
              <span className="font-mono text-[11px] tabular-nums opacity-90">
                ({buyerSegmentation.inactiveBuyers.length})
              </span>
            </button>
          </div>

          {/* Pencarian Pembeli */}
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={buyerSearch}
              onChange={(e) => setBuyerSearch(e.target.value)}
              placeholder="Cari nama, email, atau WhatsApp..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#080C14] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]"
            />
          </div>
        </div>

        {isLoading && displayedBuyers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Memuat daftar pembeli dari Supabase...
          </div>
        ) : displayedBuyers.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <ShoppingBag className="w-7 h-7 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-300 font-medium">
              {buyerSearch.trim()
                ? 'Tidak ada pembeli yang cocok dengan pencarian.'
                : activeBuyerTab === 'active'
                ? 'Belum ada pembeli aktif dalam 30 hari terakhir.'
                : 'Tidak ada pembeli non-aktif saat ini.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {displayedBuyers.map((buyer) => {
              const waHref = buildCustomerWhatsAppHref(buyer);
              const lastOrderLabel = formatDateIndonesian(buyer.lastOrderAt);

              return (
                <div
                  key={buyer.id}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="text-sm font-semibold text-slate-100 truncate">
                        {buyer.name}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        {buyer.source === 'registered' ? 'Akun Terdaftar' : 'Pemesan WhatsApp'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                      {buyer.email && (
                        <span className="inline-flex items-center gap-1.5 font-mono text-slate-300 truncate max-w-full">
                          <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">{buyer.email}</span>
                        </span>
                      )}

                      {buyer.whatsapp && (
                        <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-300">
                          <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>{buyer.whatsapp}</span>
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-400">
                        <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          Order terakhir:{' '}
                          <strong
                            className={
                              buyer.lastOrderAt
                                ? 'font-medium text-slate-200'
                                : 'font-medium text-amber-300/90'
                            }
                          >
                            {lastOrderLabel}
                          </strong>
                        </span>
                      </span>

                      {buyer.totalOrders > 0 && (
                        <span className="text-slate-400 tabular-nums">
                          · {buyer.totalOrders} pesanan
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end shrink-0">
                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat WA</span>
                      </a>
                    ) : (
                      <span className="h-9 px-3 rounded-lg bg-[#0B0E14] border border-white/10 text-[11px] text-slate-500 inline-flex items-center whitespace-nowrap">
                        Tanpa No. WA
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
