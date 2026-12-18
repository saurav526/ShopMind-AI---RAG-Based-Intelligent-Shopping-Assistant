import type { LucideIcon } from 'lucide-react';
import {
  Laptop,
  Smartphone,
  Headphones,
  Footprints,
  Shirt,
  Lamp,
  UtensilsCrossed,
  Watch,
  Tablet,
  Monitor,
  Cable,
  Package,
} from 'lucide-react';

export interface CategoryTheme {
  icon: LucideIcon;
  stageGradient: string;
  spotGlow: string;
  pillTint: string;
  accentText: string;
}

const DEFAULT_THEME: CategoryTheme = {
  icon: Package,
  stageGradient: 'from-slate-100 via-stone-50 to-orange-50/40',
  spotGlow: 'bg-white/85',
  pillTint: 'bg-slate-100 text-slate-700 border-slate-200',
  accentText: 'text-slate-600',
};

const CATEGORY_THEME_MAP: Record<string, CategoryTheme> = {
  Laptops: {
    icon: Laptop,
    stageGradient: 'from-[#EFF4FA] via-[#F8FAFC] to-[#E6EEF8]',
    spotGlow: 'bg-sky-100/70',
    pillTint: 'bg-sky-50 text-sky-800 border-sky-200',
    accentText: 'text-sky-700',
  },
  Smartphones: {
    icon: Smartphone,
    stageGradient: 'from-[#F5F4F8] via-[#FAFAFA] to-[#FEF3C7]/45',
    spotGlow: 'bg-amber-100/60',
    pillTint: 'bg-amber-50 text-amber-800 border-amber-200',
    accentText: 'text-amber-700',
  },
  Headphones: {
    icon: Headphones,
    stageGradient: 'from-[#FFF7ED] via-[#FFFBF5] to-[#F3EDE4]',
    spotGlow: 'bg-orange-100/75',
    pillTint: 'bg-orange-50 text-orange-800 border-orange-200',
    accentText: 'text-orange-700',
  },
  Shoes: {
    icon: Footprints,
    stageGradient: 'from-[#FEF2E8] via-[#FFF9F3] to-[#F5EBE0]',
    spotGlow: 'bg-orange-200/50',
    pillTint: 'bg-orange-50 text-orange-800 border-orange-200',
    accentText: 'text-orange-700',
  },
  Clothing: {
    icon: Shirt,
    stageGradient: 'from-[#FDF2F5] via-[#FFF9FA] to-[#F8ECEF]',
    spotGlow: 'bg-rose-100/70',
    pillTint: 'bg-rose-50 text-rose-800 border-rose-200',
    accentText: 'text-rose-700',
  },
  'Room Decor': {
    icon: Lamp,
    stageGradient: 'from-[#FAF5EC] via-[#FFFDF9] to-[#F2E9DC]',
    spotGlow: 'bg-amber-100/70',
    pillTint: 'bg-amber-50 text-amber-900 border-amber-200',
    accentText: 'text-amber-700',
  },
  Utensils: {
    icon: UtensilsCrossed,
    stageGradient: 'from-[#EEF9F5] via-[#F7FCFA] to-[#E3F3EC]',
    spotGlow: 'bg-emerald-100/65',
    pillTint: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accentText: 'text-emerald-700',
  },
  Smartwatches: {
    icon: Watch,
    stageGradient: 'from-[#F4F3F0] via-[#FAF9F6] to-[#FDEFD9]/65',
    spotGlow: 'bg-amber-100/60',
    pillTint: 'bg-amber-50 text-amber-800 border-amber-200',
    accentText: 'text-amber-700',
  },
  Tablets: {
    icon: Tablet,
    stageGradient: 'from-[#F0F7FA] via-[#F9FCFE] to-[#E7EFF5]',
    spotGlow: 'bg-teal-100/60',
    pillTint: 'bg-teal-50 text-teal-800 border-teal-200',
    accentText: 'text-teal-700',
  },
  Monitors: {
    icon: Monitor,
    stageGradient: 'from-[#EDF2F7] via-[#F8FAFC] to-[#E6F2F1]',
    spotGlow: 'bg-teal-100/65',
    pillTint: 'bg-teal-50 text-teal-800 border-teal-200',
    accentText: 'text-teal-700',
  },
  Accessories: {
    icon: Cable,
    stageGradient: 'from-[#F3F4F6] via-[#FAFAFA] to-[#FCEEE5]',
    spotGlow: 'bg-orange-100/55',
    pillTint: 'bg-slate-100 text-slate-800 border-slate-200',
    accentText: 'text-slate-700',
  },
};

export function getCategoryTheme(category?: string): CategoryTheme {
  if (!category) return DEFAULT_THEME;
  return CATEGORY_THEME_MAP[category] || DEFAULT_THEME;
}
