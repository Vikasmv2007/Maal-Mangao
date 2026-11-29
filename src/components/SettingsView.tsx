import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  CheckCheck,
  Clock,
  History,
  Languages,
  MessageCircle,
  Phone,
  Settings,
  Store,
  Truck,
  User,
} from 'lucide-react';
import type { DayHistoryEntry, LanguageCode, ShopSettings } from '../shared/types.ts';
import { CountRoll, ParticleButton, SmoothTabs } from './kokonut/index.ts';

export interface SettingsViewProps {
  settings: ShopSettings;
  history: DayHistoryEntry[];
  onSave: (next: ShopSettings) => void;
  onBack: () => void;
}

const LANGUAGE_OPTIONS: Array<{
  value: LanguageCode;
  label: string;
  shortLabel: string;
}> = [
  { value: 'auto', label: 'Auto-detect (Hindi / Kannada / English)', shortLabel: 'Auto' },
  { value: 'hi-IN', label: 'Hindi / Hinglish (हिन्दी)', shortLabel: 'हिन्दी' },
  { value: 'kn-IN', label: 'Kannada / Kanglish (ಕನ್ನಡ)', shortLabel: 'ಕನ್ನಡ' },
  { value: 'en-IN', label: 'English (India)', shortLabel: 'English' },
  { value: 'mr-IN', label: 'Marathi (मराठी)', shortLabel: 'मराठी' },
  { value: 'ta-IN', label: 'Tamil (தமிழ்)', shortLabel: 'தமிழ்' },
];

function formatHistoryDateAndTime(entry: DayHistoryEntry): {
  shortDate: string;
  fullDate: string;
  timeLabel: string;
} {
  if (entry.sentAt) {
    const parsed = new Date(entry.sentAt);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        shortDate: parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        fullDate: parsed.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        timeLabel: parsed.toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        }),
      };
    }
  }

  const parts = entry.date.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const local = new Date(parts[0], parts[1] - 1, parts[2]);
    if (!Number.isNaN(local.getTime())) {
      return {
        shortDate: local.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        fullDate: local.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        timeLabel: 'Saved order',
      };
    }
  }

  return {
    shortDate: entry.date,
    fullDate: entry.date,
    timeLabel: 'Saved order',
  };
}

function formatIndianPhonePreview(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return phone.trim();
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  history,
  onSave,
  onBack,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [form, setForm] = useState<ShopSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState(0);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const displayHistory = useMemo(() => history.slice(0, 10), [history]);
  const activeHistoryIdx =
    displayHistory.length > 0 ? Math.min(selectedHistoryIdx, displayHistory.length - 1) : 0;
  const maxItemCount = useMemo(
    () => Math.max(1, ...displayHistory.map((entry) => entry.items.length)),
    [displayHistory]
  );

  const selectedSnapshot = displayHistory[activeHistoryIdx] ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ownerPhone: form.ownerPhone.trim(),
      supplierName: form.supplierName.trim(),
      supplierPhone: form.supplierPhone.trim(),
      defaultLanguage: form.defaultLanguage,
    });
    setSaved(true);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setSaved(false);
      saveTimerRef.current = null;
    }, 2000);
  };

  const supplierTrimmed = form.supplierName.trim();
  const supplierPhoneFormatted = formatIndianPhonePreview(form.supplierPhone);
  const greetingPreview = supplierTrimmed
    ? `Namaste ${supplierTrimmed},`
    : 'Namaste,';

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 pb-28 sm:px-6 md:pb-10">
      <motion.button
        type="button"
        onClick={onBack}
        whileHover={prefersReducedMotion ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 450, damping: 28 }
        }
        className="min-h-[52px] inline-flex items-center gap-2 rounded-[20px] border border-[#1F2933]/10 bg-white px-5 py-3 text-base font-semibold text-[#1F2933] shadow-sm transition-colors hover:bg-stone-50"
      >
        <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        <span>Back to Counter</span>
      </motion.button>

      <motion.form
        onSubmit={handleSubmit}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
        }
        className="mt-5 space-y-5"
      >
        {/* Title Banner */}
        <div className="card-soft p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] border border-[#D9480F]/20 bg-[#D9480F]/10 text-[#D9480F]">
              <Settings className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1F2933]">
                Shop &amp; Supplier Settings
              </h1>
              <p className="mt-1 text-sm sm:text-base text-[#6B7280]">
                Saved on this phone. No extra setup needed.
              </p>
            </div>
          </div>
        </div>

        {/* Section 1: Shop & Owner WhatsApp */}
        <section aria-labelledby="settings-shop-heading" className="card-soft p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#D9480F]/18 bg-[#FFF8EF] text-[#D9480F]">
              <Store className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div>
              <h2 id="settings-shop-heading" className="text-lg font-bold text-[#1F2933]">
                Shop &amp; Owner WhatsApp
              </h2>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                Your shop WhatsApp number for quick reference
              </p>
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="owner-phone" className="block text-sm font-semibold text-[#1F2933]">
              Owner WhatsApp Number
            </label>
            <div className="relative mt-2">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-[10px] border border-[#1F2933]/12 bg-white px-2.5 py-1 text-xs font-bold text-[#1F2933] tabular-nums shadow-2xs"
              >
                +91
              </span>
              <input
                id="owner-phone"
                type="tel"
                inputMode="tel"
                placeholder="e.g. 9845012345"
                value={form.ownerPhone}
                onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
                className="input-kirana min-h-[56px] w-full rounded-[18px] pl-[4.25rem] pr-4 text-lg tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Supplier & Live WhatsApp Greeting Preview */}
        <section aria-labelledby="settings-supplier-heading" className="card-soft p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#2F9E44]/20 bg-[#2F9E44]/10 text-[#2F9E44]">
              <Truck className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div>
              <h2 id="settings-supplier-heading" className="text-lg font-bold text-[#1F2933]">
                Supplier &amp; Live WhatsApp Greeting Preview
              </h2>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                Updates your outgoing WhatsApp greeting live
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="supplier-name" className="block text-sm font-semibold text-[#1F2933]">
                Supplier Name
              </label>
              <div className="relative mt-2">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  id="supplier-name"
                  type="text"
                  placeholder="e.g. Wholesaler or distributor"
                  value={form.supplierName}
                  onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                  className="input-kirana min-h-[56px] w-full rounded-[18px] pl-10 pr-4 text-base sm:text-lg"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="supplier-phone"
                className="block text-sm font-semibold text-[#1F2933]"
              >
                Supplier WhatsApp Number
              </label>
              <div className="relative mt-2">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-[10px] border border-[#1F2933]/12 bg-white px-2.5 py-1 text-xs font-bold text-[#1F2933] tabular-nums shadow-2xs"
                >
                  +91
                </span>
                <input
                  id="supplier-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g. 9845098765"
                  value={form.supplierPhone}
                  onChange={(e) => setForm({ ...form, supplierPhone: e.target.value })}
                  className="input-kirana min-h-[56px] w-full rounded-[18px] pl-[4.25rem] pr-4 text-base sm:text-lg tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Live WhatsApp Greeting Preview Bubble */}
          <div className="mt-4 rounded-[20px] surface-inset p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#278539]">
                <MessageCircle className="h-3.5 w-3.5 text-[#2F9E44]" aria-hidden="true" />
                <span>Live WhatsApp Greeting Preview</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2F9E44]/20 bg-[#2F9E44]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#278539] tabular-nums">
                <Phone className="h-3 w-3" aria-hidden="true" />
                <span>
                  {supplierTrimmed || 'Supplier'}
                  {supplierPhoneFormatted ? ` · ${supplierPhoneFormatted}` : ''}
                </span>
              </span>
            </div>

            <div className="mt-2.5 rounded-[16px] rounded-tr-[6px] border border-[#2F9E44]/20 bg-white p-3.5 shadow-2xs">
              <p className="text-sm font-bold text-[#1F2933]">{greetingPreview}</p>
              <p className="mt-0.5 text-xs sm:text-sm text-[#6B7280]">
                Maal Mangao order (today):
              </p>
              <p className="mt-1 text-xs sm:text-sm font-medium text-[#1F2933]">
                1. Atta - 2 bori (asked 2x)
              </p>
              <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-[#6B7280]">
                <span>Please confirm delivery. Thank you.</span>
                <CheckCheck className="h-4 w-4 shrink-0 text-[#2F9E44]" aria-hidden="true" />
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Default Voice Language */}
        <section aria-labelledby="settings-language-heading" className="card-soft p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#D9480F]/18 bg-[#D9480F]/10 text-[#D9480F]">
              <Languages className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div>
              <h2 id="settings-language-heading" className="text-lg font-bold text-[#1F2933]">
                Voice Language
              </h2>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                Tap a language pill or select from the full list
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3.5">
            <SmoothTabs<LanguageCode>
              layoutId="settings-language-tabs"
              variant="saffron"
              size="md"
              layoutMode="wrap"
              ariaLabel="Quick voice language pills"
              value={form.defaultLanguage}
              onChange={(lang) => setForm((prev) => ({ ...prev, defaultLanguage: lang }))}
              className="w-full border border-[#1F2933]/10"
              items={LANGUAGE_OPTIONS.map((opt) => ({
                id: opt.value,
                label: opt.shortLabel,
                ariaLabel: opt.label,
              }))}
            />

            <div>
              <label
                htmlFor="default-language"
                className="block text-sm font-semibold text-[#1F2933]"
              >
                Default Voice Language
              </label>
              <select
                id="default-language"
                value={form.defaultLanguage}
                onChange={(e) =>
                  setForm({ ...form, defaultLanguage: e.target.value as LanguageCode })
                }
                className="input-kirana mt-2 min-h-[56px] w-full rounded-[18px] px-4 text-base sm:text-lg font-medium"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <ParticleButton
          type="submit"
          variant="saffron"
          success={saved}
          successLabel="Settings Saved"
          className="flex min-h-[60px] w-full rounded-[22px] px-6 py-4 text-lg shadow-md"
        >
          Save Settings
        </ParticleButton>
      </motion.form>

      {/* Recent Order History: Interactive Pulse Bar Strip + Vertical Timeline */}
      {displayHistory.length > 0 && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.3, delay: 0.08, ease: [0.22, 1, 0.36, 1] }
          }
          className="mt-6 card-soft p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[#1F2933]">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#D9480F]/20 bg-[#D9480F]/10 text-[#D9480F]">
                <History className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-bold">Recent Order History</h2>
                <p className="text-xs font-medium text-[#6B7280]">
                  Tap a bar or timeline card to highlight that order
                </p>
              </div>
            </div>

            <span className="inline-flex items-center rounded-full border border-[#1F2933]/10 bg-[#FFF8EF] px-3 py-1 text-xs font-bold text-[#1F2933] tabular-nums">
              <CountRoll value={displayHistory.length} />
              <span className="ml-1 text-[#6B7280] font-semibold">
                {displayHistory.length === 1 ? 'snapshot' : 'snapshots'}
              </span>
            </span>
          </div>

          {/* Interactive History Pulse Bar Strip */}
          <div
            aria-label="Order history pulse bars"
            className="mt-4 rounded-[20px] surface-inset p-4"
          >
            {selectedSnapshot && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#1F2933]">
                  Selected: {formatHistoryDateAndTime(selectedSnapshot).fullDate}
                  {selectedSnapshot.listName ? ` · ${selectedSnapshot.listName}` : ''}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#1F2933]/10 px-2.5 py-0.5 font-bold text-[#D9480F] tabular-nums">
                  <CountRoll value={selectedSnapshot.items.length} />
                  <span>{selectedSnapshot.items.length === 1 ? 'item' : 'items'}</span>
                </span>
              </div>
            )}

            <div className="mt-3 flex items-end gap-2 overflow-x-auto pb-1">
              {displayHistory.map((entry, idx) => {
                const isSelected = idx === activeHistoryIdx;
                const hasUrgent = entry.items.some((item) => item.asked_count >= 2);
                const heightPct = Math.max(
                  24,
                  Math.round((entry.items.length / maxItemCount) * 100)
                );
                const { shortDate } = formatHistoryDateAndTime(entry);

                const barColorClass = hasUrgent
                  ? isSelected
                    ? 'bg-[#D9480F]'
                    : 'bg-[#D9480F]/65 hover:bg-[#D9480F]'
                  : isSelected
                    ? 'bg-[#2F9E44]'
                    : 'bg-[#2F9E44]/65 hover:bg-[#2F9E44]';

                return (
                  <button
                    key={`pulse-${entry.date}-${entry.sentAt || idx}`}
                    type="button"
                    onClick={() => setSelectedHistoryIdx(idx)}
                    aria-pressed={isSelected}
                    aria-label={`${shortDate}${entry.listName ? `, ${entry.listName}` : ''}: ${entry.items.length} items`}
                    className="group flex min-w-[44px] flex-1 flex-col items-center gap-1.5 rounded-[12px] px-1 py-1 transition-colors hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F]"
                  >
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isSelected
                          ? hasUrgent
                            ? 'text-[#D9480F]'
                            : 'text-[#278539]'
                          : 'text-[#6B7280]'
                      }`}
                    >
                      {entry.items.length}
                    </span>

                    <div className="flex h-20 w-full items-end justify-center">
                      <motion.div
                        style={{ height: `${heightPct}%`, transformOrigin: 'bottom center' }}
                        whileHover={prefersReducedMotion ? undefined : { scaleY: 1.12 }}
                        whileTap={prefersReducedMotion ? undefined : { scaleY: 0.96 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 24 }
                        }
                        className={`w-full max-w-[30px] rounded-t-[8px] rounded-b-[4px] transition-colors ${barColorClass} ${
                          isSelected
                            ? 'ring-2 ring-[#1F2933] ring-offset-2 ring-offset-[#FFF8EF]'
                            : ''
                        }`}
                      />
                    </div>

                    <span
                      className={`text-[10px] font-semibold truncate max-w-full tabular-nums ${
                        isSelected ? 'text-[#1F2933]' : 'text-[#6B7280]'
                      }`}
                    >
                      {shortDate}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vertical Timeline */}
          <div className="relative mt-5 space-y-3.5 pl-6 before:absolute before:bottom-4 before:left-[11px] before:top-3 before:w-[2px] before:bg-[#1F2933]/10">
            {displayHistory.map((entry, idx) => {
              const isSelected = idx === activeHistoryIdx;
              const hasUrgent = entry.items.some((item) => item.asked_count >= 2);
              const { fullDate, timeLabel } = formatHistoryDateAndTime(entry);
              const visibleItems = isSelected ? entry.items : entry.items.slice(0, 6);
              const hiddenCount = Math.max(0, entry.items.length - visibleItems.length);

              return (
                <motion.div
                  key={`${entry.date}-${entry.listName || ''}-${entry.sentAt || idx}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          duration: 0.24,
                          delay: 0.06 + idx * 0.04,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                  className="relative"
                >
                  {/* Timeline Node Marker */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-6 top-5 h-3.5 w-3.5 rounded-full border-2 border-white transition-all ${
                      isSelected
                        ? hasUrgent
                          ? 'bg-[#D9480F] ring-4 ring-[#D9480F]/20'
                          : 'bg-[#2F9E44] ring-4 ring-[#2F9E44]/20'
                        : hasUrgent
                          ? 'bg-[#D9480F]/75'
                          : 'bg-[#2F9E44]/75'
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => setSelectedHistoryIdx(idx)}
                    aria-pressed={isSelected}
                    className={`w-full rounded-[20px] border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-[#D9480F]/35 bg-white shadow-sm ring-2 ring-[#D9480F]/10'
                        : 'border-[#1F2933]/8 bg-[#FFF8EF] hover:border-[#1F2933]/18'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#1F2933]">
                          {fullDate}
                          {entry.listName ? ` · ${entry.listName}` : ''}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[#6B7280] tabular-nums">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{timeLabel}</span>
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                          hasUrgent
                            ? 'bg-[#D9480F]/10 text-[#D9480F]'
                            : 'bg-[#2F9E44]/10 text-[#278539]'
                        }`}
                      >
                        {entry.items.length} {entry.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {visibleItems.map((item) => (
                        <span
                          key={`${item.id}-${item.name}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[#1F2933]/10 bg-white px-2.5 py-1 text-xs font-semibold text-[#1F2933]"
                        >
                          <span>{item.name}</span>
                          {item.quantity ? (
                            <span className="text-[#6B7280] tabular-nums">
                              {item.quantity}
                              {item.unit ? ` ${item.unit}` : ''}
                            </span>
                          ) : null}
                          {item.asked_count >= 2 && (
                            <span className="font-bold text-[#D9480F] tabular-nums">
                              {item.asked_count}×
                            </span>
                          )}
                        </span>
                      ))}
                      {hiddenCount > 0 && (
                        <span className="inline-flex items-center rounded-full border border-[#1F2933]/10 bg-[#FFF8EF] px-2.5 py-1 text-xs font-bold text-[#6B7280] tabular-nums">
                          +{hiddenCount} more
                        </span>
                      )}
                    </div>
                  </button>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
};
