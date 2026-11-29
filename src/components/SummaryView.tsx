import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  ListChecks,
  MessageCircle,
  Mic,
  Pencil,
  Phone,
  ReceiptText,
  Settings,
  Square,
  Trash2,
  User,
} from 'lucide-react';
import type { ShopSettings, StockItem } from '../shared/types.ts';
import {
  MicrophoneRecorder,
  isAudioRecordingSupported,
} from '../voice/audioRecorder.ts';
import { playFeedbackBeep } from '../voice/tts.ts';
import {
  CountRoll,
  DemandBadge,
  EmptyState,
  HoldButton,
  InlineAlert,
  KiranaCategoryIcon,
  ParticleButton,
  ReactiveVoiceBar,
  SlideToConfirm,
} from './kokonut/index.ts';

export interface SummaryViewProps {
  items: StockItem[];
  listName?: string;
  settings: ShopSettings;
  authToken?: string;
  whatsappUrlOverride?: string | null;
  whatsappMessageOverride?: string | null;
  onUpdateSettings?: (next: ShopSettings) => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onClearList: () => void;
  onMarkSent: () => void;
}

function sortByDemand(items: StockItem[]): StockItem[] {
  return [...items].sort((a, b) => {
    if (b.asked_count !== a.asked_count) return b.asked_count - a.asked_count;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function buildOrderMessage(items: StockItem[], settings: ShopSettings): string {
  const sorted = sortByDemand(items);
  const greeting = settings.supplierName?.trim()
    ? `Namaste ${settings.supplierName.trim()},`
    : 'Namaste,';
  const dateLabel = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  const lines = sorted.map((item, idx) => {
    const qty =
      item.quantity && item.quantity > 0
        ? ` - ${item.quantity}${item.unit ? ' ' + item.unit : ''}`
        : item.unit
          ? ` - 1 ${item.unit}`
          : '';
    const asked = item.asked_count > 1 ? ` (asked ${item.asked_count}x)` : '';
    return `${idx + 1}. ${item.name}${qty}${asked}`;
  });
  return [
    greeting,
    `Maal Mangao order (${dateLabel}):`,
    ...lines,
    '',
    'Please confirm delivery. Thank you.',
  ].join('\n');
}

function buildWaLink(phone: string, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  items,
  listName,
  settings,
  authToken,
  whatsappUrlOverride,
  whatsappMessageOverride,
  onUpdateSettings,
  onBack,
  onOpenSettings,
  onClearList,
  onMarkSent,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new MicrophoneRecorder();
  }
  const micSupported = useMemo(() => isAudioRecordingSupported(), []);

  const [copied, setCopied] = useState(false);
  const [sentConfirmed, setSentConfirmed] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const sentTimerRef = useRef<number | null>(null);

  const [supplierNameDraft, setSupplierNameDraft] = useState(settings.supplierName || '');
  const [supplierPhoneDraft, setSupplierPhoneDraft] = useState(settings.supplierPhone || '');
  const [hasEditedSupplier, setHasEditedSupplier] = useState(false);
  const [isSupplierExpanded, setIsSupplierExpanded] = useState(
    () => !(settings.supplierName?.trim() || settings.supplierPhone?.trim())
  );
  const [isRecordingSupplier, setIsRecordingSupplier] = useState(false);
  const [isProcessingSupplier, setIsProcessingSupplier] = useState(false);
  const [supplierVoiceError, setSupplierVoiceError] = useState<string | null>(null);
  const [supplierAudioLevels, setSupplierAudioLevels] = useState<number[]>([]);
  const [supplierAudioVolume, setSupplierAudioVolume] = useState(0);
  const [supplierElapsedSeconds, setSupplierElapsedSeconds] = useState(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    const incomingName = settings.supplierName || '';
    const incomingPhone = settings.supplierPhone || '';
    setSupplierNameDraft((prev) => (prev.trim() === incomingName.trim() ? prev : incomingName));
    setSupplierPhoneDraft((prev) => (prev.trim() === incomingPhone.trim() ? prev : incomingPhone));
    if (!incomingName.trim() && !incomingPhone.trim()) {
      setIsSupplierExpanded(true);
    }
  }, [settings.supplierName, settings.supplierPhone]);

  useEffect(() => {
    if (!isRecordingSupplier) {
      setSupplierElapsedSeconds(0);
      return;
    }

    const startedAt = Date.now();
    setSupplierElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setSupplierElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);

    return () => window.clearInterval(interval);
  }, [isRecordingSupplier]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      recorderRef.current?.abort();
      setSupplierAudioLevels([]);
      setSupplierAudioVolume(0);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (sentTimerRef.current !== null) {
        window.clearTimeout(sentTimerRef.current);
      }
    };
  }, []);

  const liveSettings: ShopSettings = {
    ...settings,
    supplierName: supplierNameDraft,
    supplierPhone: supplierPhoneDraft,
  };

  const sortedItems = useMemo(() => sortByDemand(items), [items]);
  const urgentCount = useMemo(
    () => sortedItems.filter((item) => item.asked_count >= 2).length,
    [sortedItems]
  );

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
    []
  );
  const bubbleTimeLabel = useMemo(
    () =>
      new Date().toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      }),
    []
  );

  const hasSupplier = Boolean(supplierNameDraft.trim() || supplierPhoneDraft.trim());
  const showSupplierInputs = isSupplierExpanded || !hasSupplier || isRecordingSupplier || isProcessingSupplier;

  const message =
    !hasEditedSupplier && whatsappMessageOverride
      ? whatsappMessageOverride
      : buildOrderMessage(sortedItems, liveSettings);
  const waUrl =
    !hasEditedSupplier && whatsappUrlOverride
      ? whatsappUrlOverride
      : buildWaLink(supplierPhoneDraft, message);

  const applySupplierUpdate = (nextName: string, nextPhone: string) => {
    setHasEditedSupplier(true);
    setSupplierNameDraft(nextName);
    setSupplierPhoneDraft(nextPhone);
    onUpdateSettings?.({
      ...settings,
      supplierName: nextName.trim(),
      supplierPhone: nextPhone.trim(),
    });
  };

  const resetSupplierAudioMeter = () => {
    setSupplierAudioLevels([]);
    setSupplierAudioVolume(0);
  };

  const handleToggleSupplierMic = async () => {
    if (!micSupported || isProcessingSupplier) return;

    if (isRecordingSupplier) {
      setIsRecordingSupplier(false);
      resetSupplierAudioMeter();
      playFeedbackBeep('stop');
      setIsProcessingSupplier(true);
      setSupplierVoiceError(null);
      setIsSupplierExpanded(true);
      try {
        const recorded = await recorderRef.current!.stop();
        const res = await fetch('/api/transcribe-supplier', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({
            audioBase64: recorded.audioBase64,
            audioMimeType: recorded.audioMimeType,
            language: settings.defaultLanguage || 'auto',
          }),
        });
        const data = (await res.json()) as {
          supplierName?: string;
          supplierPhone?: string;
          transcript?: string;
          error?: string;
        };
        if (!res.ok || data.error) {
          if (isMountedRef.current) {
            setSupplierVoiceError(
              data.error || 'Could not catch supplier details. Please type below.'
            );
          }
          return;
        }
        const nextName = data.supplierName?.trim() || supplierNameDraft;
        const nextPhone = data.supplierPhone?.trim() || supplierPhoneDraft;
        if (!nextName && !nextPhone) {
          if (isMountedRef.current) {
            setSupplierVoiceError(
              'Could not hear a supplier name or number. Please try again or type.'
            );
          }
          return;
        }
        if (isMountedRef.current) {
          applySupplierUpdate(nextName, nextPhone);
        }
      } catch (err) {
        if (isMountedRef.current) {
          resetSupplierAudioMeter();
          setSupplierVoiceError(
            err instanceof Error ? err.message : 'Microphone error. Please type supplier name below.'
          );
        }
      } finally {
        if (isMountedRef.current) {
          setIsProcessingSupplier(false);
        }
      }
      return;
    }

    setSupplierVoiceError(null);
    resetSupplierAudioMeter();
    setIsSupplierExpanded(true);
    try {
      await recorderRef.current!.start({
        onAudioFrame: ({ levels, volume }) => {
          if (!isMountedRef.current) return;
          setSupplierAudioLevels(levels);
          setSupplierAudioVolume(volume);
        },
      });
      if (!isMountedRef.current) {
        recorderRef.current?.abort();
        return;
      }
      setIsRecordingSupplier(true);
      playFeedbackBeep('start');
    } catch {
      if (isMountedRef.current) {
        setIsRecordingSupplier(false);
        resetSupplierAudioMeter();
        setSupplierVoiceError('Microphone permission denied. Please type supplier name below.');
      }
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2400);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  const handleSendWhatsApp = () => {
    onMarkSent();
    setSentConfirmed(true);
    if (sentTimerRef.current !== null) {
      window.clearTimeout(sentTimerRef.current);
    }
    sentTimerRef.current = window.setTimeout(() => {
      setSentConfirmed(false);
      sentTimerRef.current = null;
    }, 3600);
  };

  // 3-step dispatch progress calculation
  const stockSorted = sortedItems.length > 0;
  const whatsappReady = stockSorted && (hasSupplier || sentConfirmed || copied);
  const progressRatio = !stockSorted ? 0 : whatsappReady ? 1 : 0.5;

  const dispatchSteps = [
    {
      id: 'sorted',
      stepNum: 1,
      label: '1. Stock Sorted',
      detail: stockSorted ? `${sortedItems.length} ready` : 'Add items',
      done: stockSorted,
      active: !stockSorted,
    },
    {
      id: 'supplier',
      stepNum: 2,
      label: '2. Supplier Set',
      detail: hasSupplier
        ? supplierNameDraft.trim() || supplierPhoneDraft.trim()
        : 'Optional · Tap to add',
      done: hasSupplier,
      active: stockSorted && !hasSupplier,
    },
    {
      id: 'ready',
      stepNum: 3,
      label: '3. WhatsApp Ready',
      detail: sentConfirmed
        ? 'Sent to WhatsApp'
        : copied
          ? 'Copied text'
          : stockSorted
            ? 'Ready to send'
            : 'Waiting for items',
      done: whatsappReady,
      active: stockSorted && !whatsappReady,
    },
  ];

  const supplierSummaryText = hasSupplier
    ? `Supplier: ${supplierNameDraft.trim() || 'Unnamed'}${
        supplierPhoneDraft.trim() ? ` · ${supplierPhoneDraft.trim()}` : ''
      }`
    : 'Add supplier details';

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 pb-28 sm:px-6 md:pb-10">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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

        <AnimatePresence initial={false}>
          {items.length > 0 && (
            <motion.div
              key="clear-list-action"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
            >
              <HoldButton
                variant="danger"
                onConfirm={onClearList}
                icon={<Trash2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                holdingLabel="Hold to clear..."
                completedLabel="List Cleared"
                tapHintLabel="Hold to clear list"
                confirmTapLabel="Press again to clear"
                holdDurationMs={900}
                ariaLabel={`Hold to clear all ${items.length} items from ${listName || "today's list"}`}
                className="min-h-[52px] px-5 py-3 text-base shadow-sm"
              >
                Clear List
              </HoldButton>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Summary Container */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
        }
        className="mt-5 card-soft p-5 sm:p-6"
      >
        {/* Heading + Live Item Counter */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#D9480F]">
              {listName ? `${listName} · Most asked first` : 'Evening Summary · Most asked first'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1F2933] text-balance">
              WhatsApp pe bhej doon?
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {urgentCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-[#D9480F]/20 bg-[#D9480F]/10 px-3 py-1 text-xs font-bold text-[#B83B0A] tabular-nums">
                <CountRoll value={urgentCount} />
                <span className="ml-1">urgent</span>
              </span>
            )}
            <span className="inline-flex items-center rounded-full border border-[#1F2933]/10 bg-[#FFF8EF] px-3.5 py-1.5 text-sm font-bold text-[#1F2933] tabular-nums">
              <CountRoll value={sortedItems.length} />
              <span className="ml-1 text-[#6B7280] font-semibold">
                {sortedItems.length === 1 ? 'item' : 'items'}
              </span>
            </span>
          </div>
        </div>

        {/* 3-Step Dispatch Rail */}
        <div
          aria-label="Order dispatch progress"
          className="mt-5 rounded-[20px] surface-inset p-3.5 sm:p-4"
        >
          <div className="relative mb-3 sm:px-10">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F2933]/10">
              <motion.div
                initial={prefersReducedMotion ? false : { scaleX: 0 }}
                animate={{ scaleX: progressRatio }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 260, damping: 28 }
                }
                style={{ transformOrigin: 'left center' }}
                className="h-full w-full rounded-full bg-[#2F9E44]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            {dispatchSteps.map((step) => {
              const badgeClasses = step.done
                ? 'border-[#2F9E44]/30 bg-[#2F9E44] text-white'
                : step.active
                  ? 'border-[#D9480F]/35 bg-[#D9480F] text-white'
                  : 'border-[#1F2933]/15 bg-white text-[#6B7280]';

              const cardClasses = step.done
                ? 'border-[#2F9E44]/20 bg-white'
                : step.active
                  ? 'border-[#D9480F]/25 bg-white'
                  : 'border-[#1F2933]/8 bg-white/70';

              const isSupplierInteractive = step.id === 'supplier' && stockSorted;
              const stepContent = (
                <>
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${badgeClasses}`}
                  >
                    {step.done ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      step.stepNum
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold truncate ${
                        step.done
                          ? 'text-[#278539]'
                          : step.active
                            ? 'text-[#D9480F]'
                            : 'text-[#6B7280]'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[11px] font-medium text-[#6B7280] truncate">
                      {step.detail}
                    </p>
                  </div>
                </>
              );

              if (isSupplierInteractive) {
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setIsSupplierExpanded((v) => !v)}
                    aria-expanded={showSupplierInputs}
                    className={`flex w-full items-center gap-2.5 rounded-[14px] border px-3 py-2 text-left transition-colors hover:border-[#D9480F]/40 ${cardClasses}`}
                  >
                    {stepContent}
                  </button>
                );
              }

              return (
                <div
                  key={step.id}
                  className={`flex items-center gap-2.5 rounded-[14px] border px-3 py-2 transition-colors ${cardClasses}`}
                >
                  {stepContent}
                </div>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {sortedItems.length === 0 ? (
            <motion.div
              key="summary-empty"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.22 }}
            >
              <EmptyState
                eyebrow="No items yet"
                title="Aaj ki list khaali hai"
                description="Go back and tap or hold the orange mic button whenever a customer asks for an out-of-stock item."
                icon={<ReceiptText className="h-6 w-6" strokeWidth={1.75} />}
                actions={[
                  {
                    label: 'Go Back to Counter',
                    onClick: onBack,
                    icon: <ArrowLeft className="h-4 w-4" aria-hidden="true" />,
                  },
                ]}
                className="mt-6"
              />
            </motion.div>
          ) : (
            <motion.div
              key="summary-grid"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
              className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* LEFT PANEL: Kirana Challan / Order Receipt */}
              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-[22px] border border-[#1F2933]/10 bg-white shadow-xs">
                  {/* Challan Header Metadata Strip */}
                  <div className="bg-[#FFF8EF]/75 px-4 py-4 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D9480F]">
                        <ReceiptText className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>Kirana Challan · Order Receipt</span>
                      </span>
                      <span className="rounded-full border border-[#1F2933]/10 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#6B7280] tabular-nums">
                        Demand Sorted
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-2.5">
                      <div className="col-span-3 sm:col-span-2 rounded-[12px] border border-[#1F2933]/8 bg-white px-3 py-2">
                        <p className="flex items-center gap-1 text-[11px] font-semibold text-[#6B7280]">
                          <ListChecks className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>List</span>
                        </p>
                        <p className="mt-0.5 text-xs font-bold leading-snug text-[#1F2933] break-words">
                          {listName || "Today's List"}
                        </p>
                      </div>

                      <div className="rounded-[12px] border border-[#1F2933]/8 bg-white px-2.5 py-2 sm:px-3">
                        <p className="flex items-center gap-1 text-[11px] font-semibold text-[#6B7280]">
                          <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Date</span>
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-xs font-bold text-[#1F2933] tabular-nums">
                          {todayLabel}
                        </p>
                      </div>

                      <div className="rounded-[12px] border border-[#1F2933]/8 bg-white px-2.5 py-2 sm:px-3">
                        <p className="whitespace-nowrap text-[11px] font-semibold text-[#6B7280]">
                          Total items
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#1F2933] tabular-nums">
                          <CountRoll value={sortedItems.length} />
                        </p>
                      </div>

                      <div className="rounded-[12px] border border-[#1F2933]/8 bg-white px-2.5 py-2 sm:px-3">
                        <p className="whitespace-nowrap text-[11px] font-semibold text-[#6B7280]">
                          Urgent count
                        </p>
                        <p
                          className={`mt-0.5 text-sm font-bold tabular-nums ${
                            urgentCount > 0 ? 'text-[#D9480F]' : 'text-[#2F9E44]'
                          }`}
                        >
                          <CountRoll value={urgentCount} />
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Perforated Receipt Edge */}
                  <div className="receipt-divider" aria-hidden="true" />

                  {/* Numbered ai-checkout-inspired Challan Rows */}
                  <div className="divide-y divide-[#1F2933]/[0.07] px-3 py-1 sm:px-4">
                    <AnimatePresence initial={false}>
                      {sortedItems.map((item, index) => {
                        const isUrgent = item.asked_count >= 2;
                        const qtyDisplay =
                          item.quantity && item.quantity > 0
                            ? item.quantity
                            : item.unit
                              ? 1
                              : null;

                        return (
                          <motion.div
                            key={item.id}
                            layout={!prefersReducedMotion}
                            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              prefersReducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, y: -8, scale: 0.98 }
                            }
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : {
                                    duration: 0.24,
                                    delay: Math.min(index * 0.035, 0.26),
                                    ease: [0.22, 1, 0.36, 1],
                                  }
                            }
                            className="flex items-start justify-between gap-3 rounded-[16px] px-2 py-3.5 transition-colors hover:bg-[#FFF8EF]/65"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
                              <span
                                className={`mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${
                                  isUrgent
                                    ? 'border-[#D9480F]/25 bg-[#D9480F]/10 text-[#D9480F]'
                                    : 'border-[#1F2933]/12 bg-[#FFF8EF] text-[#1F2933]'
                                }`}
                              >
                                {index + 1}
                              </span>

                              <KiranaCategoryIcon itemName={item.name} size="md" className="mt-0.5" />

                              <div className="min-w-0 flex-1">
                                <p className="text-base sm:text-lg font-bold leading-snug text-[#1F2933] break-words">
                                  {item.name}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <DemandBadge
                                    askedCount={item.asked_count}
                                    reason={item.reason}
                                    showReason
                                    compact
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="shrink-0 pt-0.5 text-right">
                              {qtyDisplay !== null ? (
                                <span className="inline-flex items-baseline gap-1 rounded-[12px] border border-[#1F2933]/10 bg-[#FFF8EF] px-2.5 py-1.5 text-sm font-bold text-[#1F2933] tabular-nums">
                                  <CountRoll value={qtyDisplay} />
                                  {item.unit && (
                                    <span className="text-xs font-semibold text-[#6B7280]">
                                      {item.unit}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-[12px] border border-[#1F2933]/10 bg-[#FFF8EF] px-2.5 py-1.5 text-xs font-semibold text-[#6B7280]">
                                  Qty not set
                                </span>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  {/* Subtle Perforated Footer */}
                  <div className="receipt-divider" aria-hidden="true" />
                  <div className="flex items-center justify-between bg-[#FFF8EF]/55 px-4 py-2.5 text-xs font-semibold text-[#6B7280] tabular-nums sm:px-5">
                    <span>Sorted by repeat demand</span>
                    <span>
                      {sortedItems.length} {sortedItems.length === 1 ? 'line item' : 'line items'}
                    </span>
                  </div>
                </div>
              </div>

              {/* RIGHT PANEL: Collapsible Supplier Pill & Outgoing WhatsApp Chat Bubble */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-[22px] border border-[#1F2933]/8 bg-[#FFF8EF] p-4 sm:p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#1F2933]">WhatsApp Order Preview</h2>
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#D9480F] hover:underline"
                    >
                      <Settings className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>All Settings</span>
                    </button>
                  </div>

                  {/* Collapsible Supplier Header Pill */}
                  <div className="mt-3 rounded-[18px] border border-[#1F2933]/10 bg-white p-3 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (hasSupplier) {
                            setIsSupplierExpanded((v) => !v);
                          } else {
                            setIsSupplierExpanded(true);
                          }
                        }}
                        aria-expanded={showSupplierInputs}
                        className="min-h-[40px] flex min-w-0 flex-1 items-center gap-2 rounded-[12px] px-1.5 py-1 text-left transition-colors hover:bg-[#FFF8EF]"
                      >
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                            hasSupplier
                              ? 'bg-[#2F9E44]/12 text-[#2F9E44]'
                              : 'bg-[#D9480F]/12 text-[#D9480F]'
                          }`}
                        >
                          <User className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-[#1F2933]">
                            {supplierSummaryText}
                          </span>
                          <span className="block text-[11px] font-medium text-[#6B7280]">
                            {showSupplierInputs ? 'Type or speak supplier info' : 'Tap to edit supplier'}
                          </span>
                        </span>
                        {hasSupplier && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#1F2933]/10 bg-[#FFF8EF] px-2 py-0.5 text-[11px] font-bold text-[#1F2933]">
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>{showSupplierInputs ? 'Hide' : 'Edit'}</span>
                            <ChevronDown
                              className={`h-3 w-3 transition-transform ${
                                showSupplierInputs ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        )}
                      </button>

                      {micSupported && (
                        <motion.button
                          type="button"
                          onClick={handleToggleSupplierMic}
                          disabled={isProcessingSupplier}
                          whileTap={
                            prefersReducedMotion || isProcessingSupplier
                              ? undefined
                              : { scale: 0.96 }
                          }
                          className="relative min-h-[40px] shrink-0 inline-flex items-center gap-1.5 overflow-visible rounded-[14px] bg-[#1F2933] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1F2933]/90 disabled:opacity-60"
                        >
                          {isRecordingSupplier && !prefersReducedMotion && (
                            <motion.span
                              aria-hidden="true"
                              animate={{ scale: [1, 1.14, 1], opacity: [0.45, 0, 0.45] }}
                              transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                              className="pointer-events-none absolute -inset-1 rounded-[16px] bg-[#1F2933]/20"
                            />
                          )}
                          {isRecordingSupplier ? (
                            <>
                              <motion.span
                                aria-hidden="true"
                                animate={
                                  prefersReducedMotion
                                    ? undefined
                                    : { scale: [1, 1.25, 1], opacity: [1, 0.5, 1] }
                                }
                                transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                                className="h-2 w-2 rounded-full bg-[#D9480F]"
                              />
                              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              <span>Tap to Stop</span>
                            </>
                          ) : (
                            <>
                              <Mic className="h-3.5 w-3.5 text-[#FFF8EF]" aria-hidden="true" />
                              <span>{isProcessingSupplier ? 'Processing...' : 'Speak Supplier'}</span>
                            </>
                          )}
                        </motion.button>
                      )}
                    </div>

                    <AnimatePresence initial={false}>
                      {(isRecordingSupplier || isProcessingSupplier) && (
                        <motion.div
                          key="supplier-voice-status"
                          initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
                          className="mt-2.5"
                        >
                          <ReactiveVoiceBar
                            variant="compact"
                            status={
                              isRecordingSupplier
                                ? 'recording'
                                : isProcessingSupplier
                                  ? 'processing'
                                  : 'idle'
                            }
                            levels={supplierAudioLevels}
                            volume={supplierAudioVolume}
                            elapsedSeconds={supplierElapsedSeconds}
                            barCount={10}
                            onToggle={handleToggleSupplierMic}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence initial={false}>
                      {showSupplierInputs && (
                        <motion.div
                          key="supplier-inputs-drawer"
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0, height: 0 }
                          }
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, height: 0 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                          }
                          className="overflow-hidden"
                        >
                          <div className="mt-2.5 space-y-2.5 pt-1">
                            <div className="relative">
                              <User
                                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <input
                                type="text"
                                aria-label="Supplier name"
                                placeholder="Supplier name (optional)"
                                value={supplierNameDraft}
                                onChange={(e) =>
                                  applySupplierUpdate(e.target.value, supplierPhoneDraft)
                                }
                                className="input-kirana min-h-[48px] w-full rounded-[14px] pl-10 pr-3.5 text-base font-medium"
                              />
                            </div>

                            <div className="relative">
                              <Phone
                                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <input
                                type="tel"
                                inputMode="tel"
                                aria-label="Supplier WhatsApp number"
                                placeholder="Supplier WhatsApp (optional)"
                                value={supplierPhoneDraft}
                                onChange={(e) =>
                                  applySupplierUpdate(supplierNameDraft, e.target.value)
                                }
                                className="input-kirana min-h-[48px] w-full rounded-[14px] pl-10 pr-3.5 text-base font-medium tabular-nums"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence initial={false}>
                      {supplierVoiceError && (
                        <InlineAlert
                          key="supplier-voice-error"
                          tone="danger"
                          onDismiss={() => setSupplierVoiceError(null)}
                          dismissLabel="Dismiss supplier error"
                          className="mt-2.5"
                        >
                          {supplierVoiceError}
                        </InlineAlert>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Outgoing WhatsApp Chat Bubble */}
                  <div className="mt-3 rounded-[20px] border border-[#1F2933]/10 bg-white p-3 shadow-xs">
                    {/* #2F9E44/10 Header Strip */}
                    <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[#2F9E44]/15 bg-[#2F9E44]/10 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2F9E44] text-white">
                          <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#1F2933]">
                            {supplierNameDraft.trim() || 'Supplier Chat'}
                          </p>
                          <p className="truncate text-[11px] font-medium text-[#278539] tabular-nums">
                            {supplierPhoneDraft.trim() || 'Ready for WhatsApp share'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopy}
                        aria-label="Quick copy WhatsApp message"
                        title={copied ? 'Copied' : 'Copy message'}
                        className="min-h-[44px] min-w-[44px] inline-flex shrink-0 items-center justify-center rounded-[10px] border border-[#2F9E44]/20 bg-white text-[#278539] transition-colors hover:bg-[#FFF8EF]"
                      >
                        {copied ? (
                          <Check className="h-4 w-4 text-[#2F9E44]" strokeWidth={2.25} aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {/* Outgoing Bubble Body */}
                    <div className="mt-2.5 rounded-[18px] rounded-tr-[6px] surface-inset border border-[#2F9E44]/18 p-3.5">
                      <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-[#1F2933]">
                        {message}
                      </pre>
                      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] font-semibold text-[#6B7280] tabular-nums">
                        <span>{bubbleTimeLabel}</span>
                        <CheckCheck
                          className="h-4 w-4 text-[#2F9E44]"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action CTAs + Confirmation Strip */}
                <div className="mt-5 space-y-3">
                  <SlideToConfirm
                    label="Slide to send on WhatsApp"
                    confirmingLabel="Opening WhatsApp"
                    doneLabel="Order ready to send"
                    tone="green"
                    resetAfter={3200}
                    onConfirm={() => {
                      handleSendWhatsApp();
                      window.open(waUrl, '_blank', 'noopener,noreferrer');
                    }}
                  />

                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleSendWhatsApp}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[16px] border border-[#2F9E44]/25 bg-white px-4 py-2.5 text-sm font-bold text-[#278539] transition-colors hover:bg-[#2F9E44]/10"
                  >
                    <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Or tap here to open WhatsApp</span>
                  </a>

                  <ParticleButton
                    type="button"
                    variant="green"
                    success={copied}
                    successLabel="Copied Message"
                    icon={<Copy className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                    onClick={handleCopy}
                    className="flex min-h-[56px] w-full px-5 py-3 text-base font-semibold"
                  >
                    Copy Message
                  </ParticleButton>

                  <AnimatePresence initial={false}>
                    {(sentConfirmed || copied) && (
                      <motion.div
                        key={sentConfirmed ? 'wa-sent-confirm' : 'wa-copy-confirm'}
                        role="status"
                        aria-live="polite"
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
                        className="flex items-center gap-2 rounded-[16px] border border-[#2F9E44]/25 bg-[#2F9E44]/10 px-3.5 py-2.5 text-xs font-bold text-[#278539]"
                      >
                        <CheckCheck className="h-4 w-4 shrink-0 text-[#2F9E44]" aria-hidden="true" />
                        <span>
                          {sentConfirmed
                            ? `Order prepared for WhatsApp · ${
                                supplierNameDraft.trim()
                                  ? `Sent to ${supplierNameDraft.trim()}`
                                  : 'Ready to send'
                              }`
                            : 'Order message copied · Paste into supplier WhatsApp chat'}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
