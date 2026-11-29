import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, CornerDownLeft, Plus, Search, X } from 'lucide-react';
import { SmoothTabs, type SmoothTabItem } from './SmoothTabs.tsx';

export interface ActionSearchItem {
  id: string;
  label: string;
  category: string;
  meta?: string;
  keywords?: string[];
}

export interface ActionSearchCommand {
  id: string;
  label: string;
  description?: string;
  shortcut?: string;
  icon?: React.ReactNode;
  onSelect: () => void;
}

export interface ActionSearchBarProps<T extends ActionSearchItem = ActionSearchItem> {
  items: ReadonlyArray<T>;
  categories: ReadonlyArray<string>;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  onSelectItem: (item: T) => void;
  query?: string;
  onQueryChange?: (query: string) => void;
  includeAllCategory?: boolean;
  allCategoryLabel?: string;
  searchScope?: 'all' | 'category';
  placeholder?: string;
  title?: React.ReactNode;
  countLabel?: React.ReactNode;
  emptyMessage?: string;
  recentlyAddedId?: string | null;
  layoutId?: string;
  quickCommands?: ReadonlyArray<ActionSearchCommand>;
  quickCommandsTitle?: React.ReactNode;
  autoFocusSearch?: boolean;
  showCategoryBadge?: boolean;
  className?: string;
}

function stripCategoryCount(category: string): string {
  return category.replace(/\s*\(\d+\)\s*$/, '').trim();
}

export function ActionSearchBar<T extends ActionSearchItem = ActionSearchItem>({
  items,
  categories,
  selectedCategory,
  onCategoryChange,
  onSelectItem,
  query: controlledQuery,
  onQueryChange,
  includeAllCategory = false,
  allCategoryLabel = 'All',
  searchScope = 'all',
  placeholder = 'Search kirana items (e.g. Atta, Maggi, Oil)...',
  title,
  countLabel,
  emptyMessage = 'No matching items found.',
  recentlyAddedId,
  layoutId = 'action-search-categories',
  quickCommands,
  quickCommandsTitle = 'Quick Commands',
  autoFocusSearch = false,
  showCategoryBadge,
  className = '',
}: ActionSearchBarProps<T>) {
  const prefersReducedMotion = useReducedMotion();
  const baseId = useId();
  const [internalQuery, setInternalQuery] = useState('');
  const [flashId, setFlashId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const flashTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (autoFocusSearch) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [autoFocusSearch]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const query = controlledQuery !== undefined ? controlledQuery : internalQuery;
  const setQuery = (next: string) => {
    if (controlledQuery === undefined) {
      setInternalQuery(next);
    }
    onQueryChange?.(next);
  };

  const tabItems: SmoothTabItem<string>[] = useMemo(() => {
    const base = includeAllCategory
      ? [allCategoryLabel, ...categories]
      : [...categories];
    return base.map((cat) => ({
      id: cat,
      label: cat,
    }));
  }, [allCategoryLabel, categories, includeAllCategory]);

  const filteredCommands = useMemo(() => {
    if (!quickCommands || quickCommands.length === 0) return [];
    const q = query.trim().toLowerCase().replace(/^\//, '');
    if (!q) return [...quickCommands];
    return quickCommands.filter((cmd) => {
      if (cmd.label.toLowerCase().includes(q)) return true;
      if (cmd.description && cmd.description.toLowerCase().includes(q)) return true;
      if (cmd.shortcut && cmd.shortcut.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [query, quickCommands]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const useCategoryFilter =
      !(q && searchScope === 'all') &&
      !(includeAllCategory && selectedCategory === allCategoryLabel);

    return items.filter((item) => {
      if (useCategoryFilter && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      if (item.label.toLowerCase().includes(q)) return true;
      if (item.category.toLowerCase().includes(q)) return true;
      if (item.meta && item.meta.toLowerCase().includes(q)) return true;
      return Boolean(item.keywords?.some((kw) => kw.toLowerCase().includes(q)));
    });
  }, [
    allCategoryLabel,
    includeAllCategory,
    items,
    query,
    searchScope,
    selectedCategory,
  ]);

  const totalOptions = filteredCommands.length + filteredItems.length;

  useEffect(() => {
    if (query.trim().length > 0 && totalOptions > 0) {
      setActiveIndex(0);
    } else {
      setActiveIndex(-1);
    }
  }, [query, totalOptions]);

  useEffect(() => {
    if (activeIndex >= 0 && activeIndex < totalOptions) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, totalOptions]);

  const handleSelect = (item: T) => {
    setFlashId(item.id);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setFlashId((prev) => (prev === item.id ? null : prev));
      flashTimerRef.current = null;
    }, 650);
    onSelectItem(item);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (totalOptions === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < 0 ? 0 : (prev + 1) % totalOptions));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalOptions - 1 : prev - 1));
      return;
    }

    if (e.key === 'Enter') {
      const targetIdx = activeIndex >= 0 && activeIndex < totalOptions ? activeIndex : 0;
      e.preventDefault();
      if (targetIdx < filteredCommands.length) {
        filteredCommands[targetIdx]?.onSelect();
      } else {
        const item = filteredItems[targetIdx - filteredCommands.length];
        if (item) {
          handleSelect(item);
        }
      }
    }
  };

  const isViewingAll =
    (includeAllCategory && selectedCategory === allCategoryLabel) ||
    (Boolean(query.trim()) && searchScope === 'all');
  const shouldShowCategoryBadge = showCategoryBadge ?? isViewingAll;
  const activeFlashId = recentlyAddedId ?? flashId;
  const activeOptionId =
    activeIndex >= 0 && activeIndex < totalOptions
      ? `${baseId}-opt-${activeIndex}`
      : undefined;

  return (
    <div className={`card-soft p-5 ${className}`.trim()}>
      {(title || countLabel) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title ? (
            <div className="text-base font-bold text-[#1F2933]">{title}</div>
          ) : (
            <span />
          )}
          {countLabel && (
            <span className="text-xs font-medium text-[#6B7280] tabular-nums">
              {countLabel}
            </span>
          )}
        </div>
      )}

      {/* Search Input */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-activedescendant={activeOptionId}
          className="input-kirana min-h-[50px] w-full rounded-[18px] pl-10 pr-10 text-sm font-medium"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[12px] text-[#6B7280] hover:bg-stone-100 hover:text-[#1F2933]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Optional Quick Commands (Cmd+K palette mode) */}
      {filteredCommands.length > 0 && (
        <div className="mt-3">
          {quickCommandsTitle && (
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
              {quickCommandsTitle}
            </p>
          )}
          <div className="space-y-1.5">
            {filteredCommands.map((cmd, idx) => {
              const isActive = activeIndex === idx;
              return (
                <button
                  key={cmd.id}
                  id={`${baseId}-opt-${idx}`}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={cmd.onSelect}
                  aria-current={isActive ? 'true' : undefined}
                  className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-[16px] border px-3.5 py-2 text-left transition-colors ${
                    isActive
                      ? 'border-[#D9480F]/40 bg-[#D9480F]/10 ring-2 ring-[#D9480F]/25'
                      : 'border-[#1F2933]/8 bg-[#FFF8EF] hover:bg-[#D9480F]/8'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {cmd.icon && (
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-white text-[#D9480F] border border-[#1F2933]/8">
                        {cmd.icon}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#1F2933]">
                        {cmd.label}
                      </div>
                      {cmd.description && (
                        <div className="truncate text-xs font-medium text-[#6B7280]">
                          {cmd.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {cmd.shortcut && (
                      <kbd className="rounded-[8px] border border-[#1F2933]/15 bg-white px-2 py-0.5 text-[11px] font-bold text-[#6B7280]">
                        {cmd.shortcut}
                      </kbd>
                    )}
                    {isActive && (
                      <CornerDownLeft
                        className="h-3.5 w-3.5 text-[#D9480F]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category SmoothTabs */}
      <div className="mt-3">
        <SmoothTabs
          items={tabItems}
          value={selectedCategory}
          onChange={onCategoryChange}
          layoutId={layoutId}
          variant="ink"
          size="sm"
          layoutMode="wrap"
          ariaLabel="Catalog categories"
        />
      </div>

      {/* Animated Item Grid */}
      {filteredItems.length === 0 && filteredCommands.length === 0 ? (
        <div className="mt-4 rounded-[18px] border border-[#1F2933]/8 bg-[#FFF8EF] px-4 py-6 text-center text-sm font-semibold text-[#6B7280]">
          {emptyMessage}
        </div>
      ) : filteredItems.length === 0 ? null : (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredItems.map((entry, itemIdx) => {
              const optionIndex = filteredCommands.length + itemIdx;
              const isActive = activeIndex === optionIndex;
              const justAdded = activeFlashId === entry.id;
              const categoryLabel = stripCategoryCount(entry.category);

              return (
                <motion.button
                  key={entry.id}
                  id={`${baseId}-opt-${optionIndex}`}
                  ref={(el) => {
                    optionRefs.current[optionIndex] = el;
                  }}
                  layout={!prefersReducedMotion}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, scale: 1 }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96 }
                  }
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : { duration: 0.16, ease: 'easeOut' }
                  }
                  type="button"
                  onMouseEnter={() => setActiveIndex(optionIndex)}
                  onClick={() => handleSelect(entry)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`min-h-[54px] flex items-center justify-between gap-2 rounded-[16px] border px-3.5 py-2 text-left text-sm font-semibold transition-colors ${
                    justAdded
                      ? 'border-[#2F9E44]/30 bg-[#2F9E44]/12 text-[#1F2933]'
                      : isActive
                        ? 'border-[#D9480F]/45 bg-[#D9480F]/10 text-[#1F2933] ring-2 ring-[#D9480F]/25'
                        : 'border-[#1F2933]/8 bg-[#FFF8EF] text-[#1F2933] hover:bg-[#D9480F]/10'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{entry.label}</div>
                    {(entry.meta || (shouldShowCategoryBadge && categoryLabel)) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        {entry.meta && (
                          <span className="truncate text-[11px] font-medium text-[#6B7280]">
                            {entry.meta}
                          </span>
                        )}
                        {shouldShowCategoryBadge && categoryLabel && (
                          <span className="inline-flex max-w-full truncate rounded-full border border-[#1F2933]/10 bg-white px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#6B7280]">
                            {categoryLabel}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {justAdded ? (
                    <Check
                      className="h-4 w-4 shrink-0 text-[#2F9E44]"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus
                      className="h-4 w-4 shrink-0 text-[#D9480F]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {totalOptions > 0 && (
        <div className="mt-3 hidden items-center justify-between border-t border-[#1F2933]/[0.06] pt-2.5 text-[11px] font-medium text-[#6B7280] sm:flex">
          <span>Use ↑ ↓ arrows and Enter to select</span>
          <span className="tabular-nums">
            {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>
      )}
    </div>
  );
}
