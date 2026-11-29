import React from 'react';
import {
  Carrot,
  Cookie,
  Droplets,
  Flame,
  Milk,
  Nut,
  Package,
  Sparkles,
  Sun,
  Wheat,
  type LucideIcon,
} from 'lucide-react';
import { KIRANA_CATALOG } from '../../shared/kiranaCatalog.ts';
import type { StockReason } from '../../shared/types.ts';

export interface KiranaCategoryMeta {
  category: string;
  icon: LucideIcon;
  badgeClassName: string;
  iconClassName: string;
}

const CATEGORY_VISUAL_MAP: Record<
  string,
  {
    icon: LucideIcon;
    badgeClassName: string;
    iconClassName: string;
  }
> = {
  'Grains & Flours': {
    icon: Wheat,
    badgeClassName: 'border-[#D9480F]/15 bg-[#FFF8EF] text-[#D9480F]',
    iconClassName: 'text-[#D9480F]',
  },
  'Oils & Staples': {
    icon: Droplets,
    badgeClassName: 'border-[#D9480F]/15 bg-[#D9480F]/8 text-[#B83B0A]',
    iconClassName: 'text-[#B83B0A]',
  },
  'Spices & Masala': {
    icon: Flame,
    badgeClassName: 'border-[#D9480F]/20 bg-[#D9480F]/10 text-[#D9480F]',
    iconClassName: 'text-[#D9480F]',
  },
  'Dry Fruits': {
    icon: Nut,
    badgeClassName: 'border-[#1F2933]/10 bg-[#FFF8EF] text-[#1F2933]',
    iconClassName: 'text-[#B83B0A]',
  },
  'Snacks & Instant': {
    icon: Cookie,
    badgeClassName: 'border-[#D9480F]/15 bg-[#FFF8EF] text-[#D9480F]',
    iconClassName: 'text-[#D9480F]',
  },
  'Dairy & Drinks': {
    icon: Milk,
    badgeClassName: 'border-[#2F9E44]/18 bg-[#2F9E44]/10 text-[#278539]',
    iconClassName: 'text-[#2F9E44]',
  },
  'Fresh Counter': {
    icon: Carrot,
    badgeClassName: 'border-[#2F9E44]/18 bg-[#2F9E44]/10 text-[#2F9E44]',
    iconClassName: 'text-[#2F9E44]',
  },
  'Cleaning & Care': {
    icon: Sparkles,
    badgeClassName: 'border-[#1F2933]/10 bg-[#FFF8EF] text-[#1F2933]',
    iconClassName: 'text-[#1F2933]',
  },
  'Pooja & Utility': {
    icon: Sun,
    badgeClassName: 'border-[#D9480F]/15 bg-[#FFF8EF] text-[#B83B0A]',
    iconClassName: 'text-[#D9480F]',
  },
};

const DEFAULT_META: KiranaCategoryMeta = {
  category: 'General Kirana',
  icon: Package,
  badgeClassName: 'border-[#1F2933]/10 bg-[#FFF8EF] text-[#1F2933]',
  iconClassName: 'text-[#6B7280]',
};

/**
 * Resolves a kirana item's catalog category, Lucide icon, and color-locked styling tokens.
 */
export function getCategoryMeta(itemName: string): KiranaCategoryMeta {
  const normalized = itemName.trim().toLowerCase();
  if (!normalized) return DEFAULT_META;

  // 1. Exact canonical name or alias match
  for (const entry of KIRANA_CATALOG) {
    if (entry.name.toLowerCase() === normalized) {
      const style = CATEGORY_VISUAL_MAP[entry.category];
      if (style) return { category: entry.category, ...style };
    }
    if (entry.aliases.some((alias) => alias.toLowerCase() === normalized)) {
      const style = CATEGORY_VISUAL_MAP[entry.category];
      if (style) return { category: entry.category, ...style };
    }
  }

  // 2. Qualified brand/variety fallback (e.g. "Nandi Maida", "Sunpure Sunflower Oil")
  let bestEntry: (typeof KIRANA_CATALOG)[number] | null = null;
  let bestLen = 0;

  for (const entry of KIRANA_CATALOG) {
    const candidates = [entry.name.toLowerCase(), ...entry.aliases.map((a) => a.toLowerCase())];
    for (const candidate of candidates) {
      if (candidate.length < 3) continue;
      if (normalized.includes(candidate) && candidate.length > bestLen) {
        bestEntry = entry;
        bestLen = candidate.length;
      }
    }
  }

  if (bestEntry) {
    const style = CATEGORY_VISUAL_MAP[bestEntry.category];
    if (style) return { category: bestEntry.category, ...style };
  }

  return DEFAULT_META;
}

export interface KiranaCategoryIconProps {
  itemName: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const KiranaCategoryIcon: React.FC<KiranaCategoryIconProps> = ({
  itemName,
  size = 'md',
  className = '',
}) => {
  const meta = getCategoryMeta(itemName);
  const Icon = meta.icon;
  const sizeCls = size === 'sm' ? 'h-8 w-8 rounded-[12px]' : 'h-10 w-10 rounded-[14px]';
  const iconCls = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <span
      title={meta.category}
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border ${sizeCls} ${meta.badgeClassName} ${className}`.trim()}
    >
      <Icon className={iconCls} strokeWidth={1.85} />
    </span>
  );
};

export interface DemandBadgeProps {
  askedCount: number;
  reason?: StockReason;
  showReason?: boolean;
  compact?: boolean;
  className?: string;
}

const REASON_CONFIG: Record<StockReason, { label: string; className: string }> = {
  customer_asked: {
    label: 'Customer asked',
    className: 'bg-[#D9480F]/10 text-[#D9480F]',
  },
  running_low: {
    label: 'Running low',
    className: 'bg-[#2F9E44]/10 text-[#278539]',
  },
  out_of_stock: {
    label: 'Out of stock',
    className: 'bg-[#1F2933]/8 text-[#1F2933]',
  },
};

/**
 * Displays a 3-bar demand urgency meter (`High Demand` / `Repeat` / `Noted`)
 * and optional stock reason pill strictly within the #4 palette.
 */
export const DemandBadge: React.FC<DemandBadgeProps> = ({
  askedCount,
  reason,
  showReason = true,
  compact = false,
  className = '',
}) => {
  const count = Math.max(1, askedCount);
  const tier = count >= 3 ? 3 : count === 2 ? 2 : 1;

  const tierLabel = tier === 3 ? 'High Demand' : tier === 2 ? 'Repeat' : 'Noted';
  const pillClasses =
    tier === 3
      ? 'border-[#D9480F]/25 bg-[#D9480F]/12 text-[#B83B0A]'
      : tier === 2
        ? 'border-[#D9480F]/18 bg-[#D9480F]/8 text-[#D9480F]'
        : 'border-[#1F2933]/10 bg-[#FFF8EF] text-[#6B7280]';

  const activeBarColor = tier >= 2 ? 'bg-[#D9480F]' : 'bg-[#1F2933]/70';
  const inactiveBarColor = 'bg-[#1F2933]/14';
  const reasonMeta = reason ? REASON_CONFIG[reason] : null;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`.trim()}>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-bold tabular-nums ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
        } ${pillClasses}`}
      >
        <span aria-hidden="true" className="inline-flex items-end gap-[2px]">
          <span
            className={`h-2 w-[3px] rounded-full ${
              tier >= 1 ? activeBarColor : inactiveBarColor
            }`}
          />
          <span
            className={`h-2.5 w-[3px] rounded-full ${
              tier >= 2 ? activeBarColor : inactiveBarColor
            }`}
          />
          <span
            className={`h-3.5 w-[3px] rounded-full ${
              tier >= 3 ? activeBarColor : inactiveBarColor
            }`}
          />
        </span>
        <span>{tierLabel}</span>
        <span className="opacity-75">· {count}×</span>
      </span>

      {showReason && reasonMeta && (
        <span
          className={`inline-flex items-center rounded-full font-semibold ${
            compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
          } ${reasonMeta.className}`}
        >
          {reasonMeta.label}
        </span>
      )}
    </span>
  );
};
