import React from 'react';
import { ClipboardList, History, Home, LayoutGrid, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export type MobileNavTab = 'beranda' | 'katalog' | 'order' | 'riwayat' | 'profil';

interface MobileBottomNavProps {
  onGoHome: () => void;
  onGoCatalog: () => void;
  onGoCustomOrder: () => void;
  onGoHistory: () => void;
  onGoProfile: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onGoHome,
  onGoCatalog,
  onGoCustomOrder,
  onGoHistory,
  onGoProfile,
}) => {
  const { activePage } = useStore();

  const currentTab: MobileNavTab =
    activePage === 'profile'
      ? 'profil'
      : activePage === 'history'
      ? 'riwayat'
      : activePage === 'custom_order'
      ? 'order'
      : activePage === 'catalog'
      ? 'katalog'
      : 'beranda';

  const navItems: Array<{
    id: MobileNavTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    onClick: () => void;
  }> = [
    {
      id: 'beranda',
      label: 'Beranda',
      icon: Home,
      onClick: onGoHome,
    },
    {
      id: 'katalog',
      label: 'Katalog',
      icon: LayoutGrid,
      onClick: onGoCatalog,
    },
    {
      id: 'order',
      label: 'Pesan Kustom',
      icon: ClipboardList,
      onClick: onGoCustomOrder,
    },
    {
      id: 'riwayat',
      label: 'Riwayat',
      icon: History,
      onClick: onGoHistory,
    },
    {
      id: 'profil',
      label: 'Profil',
      icon: Store,
      onClick: onGoProfile,
    },
  ];

  return (
    <nav
      aria-label="Navigasi utama mobile"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#08101C]/90 backdrop-blur-md border-t border-[#38BDF8]/20 shadow-[0_-8px_28px_rgba(0,0,0,0.55)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* Subtle Mega Mendung Gold-Cerulean top hairline accent */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-[#38BDF8]/35 via-[#D4AF37]/45 to-[#38BDF8]/35 pointer-events-none"
      />

      <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          const isGoldAccent = item.id === 'profil' && isActive;

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-w-0 px-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8] ${
                isActive
                  ? isGoldAccent
                    ? 'text-[#EAB308]'
                    : 'text-[#38BDF8]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {/* Top active bar indicator */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className={`absolute top-0 w-7 h-0.5 rounded-full ${
                    isGoldAccent ? 'bg-[#EAB308]' : 'bg-[#38BDF8]'
                  }`}
                />
              )}

              <div className="relative flex items-center justify-center">
                <Icon className="w-[19px] h-[19px]" />
              </div>

              <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
