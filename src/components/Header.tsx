import React from 'react';
import { HelpCircle, Search, ShieldCheck, ShoppingBag, User, UserCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onGoHome: () => void;
  onGoCatalog: () => void;
  onGoCustomOrder: () => void;
  onGoHistory: () => void;
  onGoProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  onGoHome,
  onGoCatalog,
  onGoCustomOrder,
  onGoHistory,
  onGoProfile,
}) => {
  const {
    cartCount,
    setIsCartOpen,
    setIsHowToOrderOpen,
    activePage,
    openAccountModal,
    isAdminAuthenticated,
    authenticatedUserProfile,
    isUserProfileSaved,
    userProfile,
    settings,
  } = useStore();

  const isLoggedInCustomer =
    Boolean(authenticatedUserProfile) &&
    authenticatedUserProfile?.role === 'pelanggan' &&
    !isAdminAuthenticated;

  const accountButtonTitle = isAdminAuthenticated
    ? 'Portal Pengelola Aktif · Ringkasan Akun'
    : isLoggedInCustomer
      ? `Akun Pelanggan (${authenticatedUserProfile?.full_name || authenticatedUserProfile?.email})`
      : isUserProfileSaved && userProfile?.name
        ? `Profil Pemesan (${userProfile.name}) · Masuk / Daftar Akun`
        : 'Pusat Akun Pengguna & Masuk';

  return (
    <header className="sticky top-0 z-40 w-full bg-[#08101C]/88 backdrop-blur-md border-b border-[#38BDF8]/15">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-[#38BDF8]/30 via-[#D4AF37]/40 to-[#38BDF8]/30 pointer-events-none"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-5">
        {/* Brand Wordmark & Slogan */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex flex-col leading-tight text-left min-w-0 shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
        >
          <span className="font-display text-lg sm:text-xl font-semibold leading-none tracking-tight text-slate-50 group-hover:text-[#D4AF37] transition-colors whitespace-nowrap">
            {settings.storeName}
          </span>
          <span className="mt-0.5 text-[10px] sm:text-[11px] font-medium leading-none tracking-wide text-[#D4AF37] whitespace-nowrap">
            Cirebon Ethnic Craft
          </span>
        </button>

        {/* Desktop Primary Navigation */}
        <nav aria-label="Menu utama" className="hidden lg:flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activePage === 'home'
                ? 'text-[#38BDF8] bg-[#38BDF8]/10'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={onGoCatalog}
            className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activePage === 'catalog'
                ? 'text-[#38BDF8] bg-[#38BDF8]/10'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={onGoCustomOrder}
            className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activePage === 'custom_order'
                ? 'text-[#38BDF8] bg-[#38BDF8]/10'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            Order Custom
          </button>
          <button
            type="button"
            onClick={onGoHistory}
            className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activePage === 'history'
                ? 'text-[#38BDF8] bg-[#38BDF8]/10'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            Riwayat
          </button>
          <button
            type="button"
            onClick={onGoProfile}
            className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activePage === 'profile'
                ? 'text-[#38BDF8] bg-[#38BDF8]/10'
                : 'text-slate-300 hover:text-slate-100 hover:bg-white/[0.05]'
            }`}
          >
            Profil
          </button>
          <button
            type="button"
            onClick={() => setIsHowToOrderOpen(true)}
            className="h-9 px-3 rounded-lg text-xs font-medium text-slate-300 hover:text-slate-100 hover:bg-white/[0.05] transition-colors whitespace-nowrap"
          >
            Cara Pesan
          </button>
        </nav>

        {/* Search Input (Desktop & Tablet inline) */}
        <div className="hidden md:flex flex-1 max-w-sm lg:max-w-md relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari souvenir, topeng, blankon, plakat..."
            aria-label="Cari produk Kirana Art"
            className="w-full h-10 pl-10 pr-9 rounded-lg bg-[#121722] border border-white/[0.08] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#38BDF8]/60 focus:ring-1 focus:ring-[#38BDF8]/40 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Actions: Cara Pesan (Mobile/Tablet icon) + Cart with Badge + Akun / Login Admin */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsHowToOrderOpen(true)}
            aria-label="Panduan Cara Pesan"
            title="Cara Pesan"
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#131926] hover:bg-[#192132] border border-white/[0.08] text-slate-300 hover:text-[#38BDF8] transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`Buka keranjang (${cartCount} item)`}
            className="relative inline-flex items-center gap-2 h-10 px-3 sm:px-3.5 rounded-lg bg-[#131926] hover:bg-[#192132] border border-white/[0.08] text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
            <span className="hidden sm:inline">Keranjang</span>
            <span
              className={`min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-md text-xs font-semibold tabular-nums ${
                cartCount > 0
                  ? 'bg-[#D4AF37] text-[#0B0E14]'
                  : 'bg-white/[0.08] text-slate-300'
              }`}
            >
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openAccountModal()}
            title={accountButtonTitle}
            aria-label={accountButtonTitle}
            className={`relative inline-flex items-center justify-center w-10 h-10 rounded-lg border transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              isAdminAuthenticated
                ? 'bg-[#D4AF37]/15 border-[#D4AF37]/45 text-[#D4AF37] hover:bg-[#D4AF37]/25'
                : isLoggedInCustomer || isUserProfileSaved
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8] hover:bg-[#38BDF8]/25'
                  : 'bg-[#131926] border-white/[0.08] text-slate-300 hover:text-slate-100 hover:border-white/20'
            }`}
          >
            {isAdminAuthenticated ? (
              <ShieldCheck className="w-4 h-4" />
            ) : isLoggedInCustomer || isUserProfileSaved ? (
              <UserCheck className="w-4 h-4" />
            ) : (
              <User className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
