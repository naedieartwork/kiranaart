import React from 'react';
import {
  Award,
  Box,
  Crown,
  Drama,
  Frame,
  Gem,
  Gift,
  KeyRound,
  Lamp,
  Layers,
  LayoutGrid,
  Package,
  Palette,
  Signpost,
  Sparkles,
  Tag,
} from 'lucide-react';
import { CategoryRecord, Product } from '../types/catalog';

export const CATEGORY_ICON_OPTIONS = [
  { name: 'KeyRound', label: 'Gantungan', icon: KeyRound },
  { name: 'Drama', label: 'Topeng', icon: Drama },
  { name: 'Layers', label: 'Lapis / Kain', icon: Layers },
  { name: 'Signpost', label: 'Plakat / Papan', icon: Signpost },
  { name: 'Gift', label: 'Souvenir / Kado', icon: Gift },
  { name: 'Tag', label: 'Aksesori', icon: Tag },
  { name: 'Frame', label: 'Bingkai / Hiasan', icon: Frame },
  { name: 'Package', label: 'Kriya / Paket', icon: Package },
  { name: 'Box', label: 'Kotak / Case', icon: Box },
  { name: 'Sparkles', label: 'Unggulan', icon: Sparkles },
  { name: 'Palette', label: 'Seni / Dekorasi', icon: Palette },
  { name: 'Crown', label: 'Eksklusif', icon: Crown },
  { name: 'Award', label: 'Penghargaan', icon: Award },
  { name: 'Lamp', label: 'Lampu / Pajangan', icon: Lamp },
  { name: 'Gem', label: 'Resin / Permata', icon: Gem },
  { name: 'LayoutGrid', label: 'Umum / Grid', icon: LayoutGrid },
] as const;

export type CategoryIconName = (typeof CATEGORY_ICON_OPTIONS)[number]['name'];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {};
CATEGORY_ICON_OPTIONS.forEach((opt) => {
  ICON_MAP[opt.name.toLowerCase()] = opt.icon;
  ICON_MAP[opt.name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()] = opt.icon;
});

export function getCategoryIconComponent(
  iconName?: string | null
): React.ComponentType<{ className?: string }> {
  if (!iconName) return LayoutGrid;
  const normalized = iconName.trim().toLowerCase();
  return ICON_MAP[normalized] ?? LayoutGrid;
}

export function slugifyCategory(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const DEFAULT_CATEGORY_RECORDS: CategoryRecord[] = [
  {
    id: 'default-cat-1',
    name: 'Souvenir',
    slug: 'souvenir',
    icon_name: 'KeyRound',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'default-cat-2',
    name: 'Topeng',
    slug: 'topeng',
    icon_name: 'Drama',
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'default-cat-3',
    name: 'Blankon',
    slug: 'blankon',
    icon_name: 'Layers',
    sort_order: 3,
    is_active: true,
  },
  {
    id: 'default-cat-4',
    name: 'Plakat',
    slug: 'plakat',
    icon_name: 'Signpost',
    sort_order: 4,
    is_active: true,
  },
  {
    id: 'default-cat-5',
    name: 'Dekorasi Dinding',
    slug: 'dekorasi-dinding',
    icon_name: 'Palette',
    sort_order: 5,
    is_active: true,
  },
  {
    id: 'default-cat-6',
    name: 'Kriya Kayu',
    slug: 'kriya-kayu',
    icon_name: 'Package',
    sort_order: 6,
    is_active: true,
  },
  {
    id: 'default-cat-7',
    name: 'Case Box',
    slug: 'case-box',
    icon_name: 'Gift',
    sort_order: 7,
    is_active: true,
  },
  {
    id: 'default-cat-8',
    name: 'Aksesori',
    slug: 'aksesori',
    icon_name: 'Tag',
    sort_order: 8,
    is_active: true,
  },
];

export function productMatchesCategoryRecord(
  product: Product,
  category: CategoryRecord
): boolean {
  const targetSlug = category.slug.trim().toLowerCase();
  const targetName = category.name.trim().toLowerCase();
  const prodSlug = product.categorySlug
    ? product.categorySlug.trim().toLowerCase()
    : slugifyCategory(product.category || '');
  const prodName = (product.category || '').trim().toLowerCase();

  return (
    (targetSlug !== '' && prodSlug === targetSlug) ||
    (targetName !== '' && prodName === targetName)
  );
}

export function productMatchesCategoryFilter(
  product: Product,
  selectedCategoryNameOrSlug: string,
  categories?: CategoryRecord[]
): boolean {
  if (!selectedCategoryNameOrSlug || selectedCategoryNameOrSlug === 'Semua') {
    return true;
  }

  if (categories && categories.length > 0) {
    const matchedRecord = categories.find(
      (cat) =>
        cat.name.toLowerCase() === selectedCategoryNameOrSlug.toLowerCase() ||
        cat.slug.toLowerCase() === selectedCategoryNameOrSlug.toLowerCase()
    );
    if (matchedRecord) {
      return productMatchesCategoryRecord(product, matchedRecord);
    }
  }

  const targetLower = selectedCategoryNameOrSlug.trim().toLowerCase();
  const targetSlug = slugifyCategory(selectedCategoryNameOrSlug);
  const prodName = (product.category || '').trim().toLowerCase();
  const prodSlug = product.categorySlug
    ? product.categorySlug.trim().toLowerCase()
    : slugifyCategory(product.category || '');

  return prodName === targetLower || (targetSlug !== '' && prodSlug === targetSlug);
}
