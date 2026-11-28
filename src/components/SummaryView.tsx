import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  MessageCircle,
  Mic,
  Settings,
  Square,
  Trash2,
} from 'lucide-react';
import type { ShopSettings, StockItem } from '../shared/types.ts';
import {
  MicrophoneRecorder,
  isAudioRecordingSupported,
} from '../voice/audioRecorder.ts';
import { playFeedbackBeep } from '../voice/tts.ts';

interface SummaryViewProps {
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
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new MicrophoneRecorder();
  }
  const micSupported = useMemo(() => isAudioRecordingSupported(), []);

  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [supplierNameDraft, setSupplierNameDraft] = useState(settings.supplierName || '');
  const [supplierPhoneDraft, setSupplierPhoneDraft] = useState(settings.supplierPhone || '');
  const [hasEditedSupplier, setHasEditedSupplier] = useState(false);
  const [isRecordingSupplier, setIsRecordingSupplier] = useState(false);
  const [isProcessingSupplier, setIsProcessingSupplier] = useState(false);
  const [supplierVoiceError, setSupplierVoiceError] = useState<string | null>(null);

  useEffect(() => {
    setSupplierNameDraft(settings.supplierName || '');
    setSupplierPhoneDraft(settings.supplierPhone || '');
  }, [settings.supplierName, settings.supplierPhone]);

  useEffect(() => {
    return () => {
      recorderRef.current?.abort();
    };
  }, []);

  const liveSettings: ShopSettings = {
    ...settings,
    supplierName: supplierNameDraft,
    supplierPhone: supplierPhoneDraft,
  };

  const sortedItems = sortByDemand(items);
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

  const handleToggleSupplierMic = async () => {
    if (!micSupported || isProcessingSupplier) return;

    if (isRecordingSupplier) {
      setIsRecordingSupplier(false);
      playFeedbackBeep('stop');
      setIsProcessingSupplier(true);
      setSupplierVoiceError(null);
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
          setSupplierVoiceError(data.error || 'Could not catch supplier details. Please type below.');
          return;
        }
        const nextName = data.supplierName?.trim() || supplierNameDraft;
        const nextPhone = data.supplierPhone?.trim() || supplierPhoneDraft;
        if (!nextName && !nextPhone) {
          setSupplierVoiceError('Could not hear a supplier name or number. Please try again or type.');
          return;
        }
        applySupplierUpdate(nextName, nextPhone);
      } catch (err) {
        setSupplierVoiceError(
          err instanceof Error ? err.message : 'Microphone error. Please type supplier name below.'
        );
      } finally {
        setIsProcessingSupplier(false);
      }
      return;
    }

    setSupplierVoiceError(null);
    try {
      await recorderRef.current!.start();
      setIsRecordingSupplier(true);
      playFeedbackBeep('start');
    } catch {
      setIsRecordingSupplier(false);
      setSupplierVoiceError('Microphone permission denied. Please type supplier name below.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-5 pb-28 sm:px-6 md:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[56px] inline-flex items-center gap-2 rounded-[20px] bg-white px-5 py-3 text-base font-semibold text-[#1F2933] shadow-sm hover:bg-stone-50"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Counter</span>
        </button>

        {items.length > 0 && !confirmClear && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[56px] inline-flex items-center gap-2 rounded-[20px] bg-white px-5 py-3 text-base font-semibold text-[#D9480F] shadow-sm hover:bg-red-50"
          >
            <Trash2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Clear List</span>
          </button>
        )}
      </div>

      {confirmClear && (
        <div className="mt-4 rounded-[24px] border border-[#D9480F]/30 bg-white p-5 shadow-md">
          <p className="text-lg font-bold text-[#1F2933]">
            Clear all {items.length} items from {listName || "today's list"}?
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                onClearList();
                setConfirmClear(false);
              }}
              className="min-h-[56px] rounded-[20px] bg-[#D9480F] px-6 py-3 text-base font-bold text-white hover:bg-[#B83B0A]"
            >
              Haan, Clear Karo
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[56px] rounded-[20px] bg-[#FFF8EF] px-6 py-3 text-base font-semibold text-[#1F2933] hover:bg-stone-100"
            >
              Nahi, Keep List
            </button>
          </div>
        </div>
      )}

      <div className="mt-5 card-soft p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-[#D9480F]">
              {listName ? `${listName} · Most asked first` : 'Evening Summary · Most asked first'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#1F2933] text-balance">
              WhatsApp pe bhej doon?
            </h1>
          </div>
          <span className="text-base font-bold text-[#6B7280] tabular-nums">
            {sortedItems.length} {sortedItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {sortedItems.length === 0 ? (
          <div className="mt-6 rounded-[22px] bg-[#FFF8EF] p-8 text-center">
            <p className="text-xl font-bold text-[#1F2933]">Aaj ki list khaali hai</p>
            <p className="mt-2 text-base text-[#6B7280]">
              Go back and tap or hold the orange mic button whenever a customer asks for an out-of-stock item.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3">
              {sortedItems.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-[20px] bg-[#FFF8EF] px-5 py-4 min-h-[72px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-sm font-bold text-[#6B7280] tabular-nums">
                        {index + 1}.
                      </span>
                      <span className="text-xl font-bold text-[#1F2933] truncate">
                        {item.name}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#6B7280]">
                      {item.quantity ? `${item.quantity} ${item.unit || ''}`.trim() : item.unit || 'Qty not set'}
                      <span aria-hidden="true"> · </span>
                      <span>
                        {item.reason === 'customer_asked'
                          ? 'Customer asked'
                          : item.reason === 'running_low'
                            ? 'Running low'
                            : 'Out of stock'}
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="text-base font-bold text-[#D9480F] tabular-nums">
                      {item.asked_count}× asked
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between rounded-[22px] bg-[#FFF8EF] p-5">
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

                {/* Ask user to type or speak Supplier Name & Number right here */}
                <div className="mt-3 rounded-[18px] bg-white p-3.5 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#D9480F]">
                      Supplier Name &amp; Number (Type or Speak)
                    </p>
                    {micSupported && (
                      <button
                        type="button"
                        onClick={handleToggleSupplierMic}
                        disabled={isProcessingSupplier}
                        className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-[14px] px-3 py-1.5 text-xs font-bold text-white transition-colors ${
                          isRecordingSupplier
                            ? 'bg-[#1F2933]'
                            : 'bg-[#D9480F] hover:bg-[#B83B0A]'
                        } disabled:opacity-60`}
                      >
                        {isRecordingSupplier ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            <span>Tap to Stop</span>
                          </>
                        ) : (
                          <>
                            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isProcessingSupplier ? 'Listening...' : 'Speak Supplier'}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    aria-label="Supplier name"
                    placeholder="Type supplier name (optional)"
                    value={supplierNameDraft}
                    onChange={(e) => applySupplierUpdate(e.target.value, supplierPhoneDraft)}
                    className="min-h-[48px] w-full rounded-[14px] border border-stone-200 bg-[#FFF8EF] px-3.5 text-base font-medium text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />

                  <input
                    type="tel"
                    inputMode="tel"
                    aria-label="Supplier WhatsApp number"
                    placeholder="WhatsApp number (optional, e.g. 9845098765)"
                    value={supplierPhoneDraft}
                    onChange={(e) => applySupplierUpdate(supplierNameDraft, e.target.value)}
                    className="min-h-[48px] w-full rounded-[14px] border border-stone-200 bg-[#FFF8EF] px-3.5 text-base font-medium text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />

                  {supplierVoiceError && (
                    <p className="text-xs font-semibold text-[#D9480F]">{supplierVoiceError}</p>
                  )}
                </div>

                <pre className="mt-3 whitespace-pre-wrap rounded-[20px] bg-white p-4 font-sans text-sm leading-relaxed text-[#1F2933] shadow-xs">
                  {message}
                </pre>
              </div>

              <div className="mt-5 space-y-3">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onMarkSent}
                  className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-[22px] bg-[#2F9E44] px-6 py-4 text-lg font-bold text-white shadow-md hover:bg-[#278539] active:scale-[0.98] transition-transform"
                >
                  <MessageCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Send on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[20px] bg-white px-5 py-3 text-base font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-5 w-5 text-[#2F9E44]" strokeWidth={1.75} aria-hidden="true" />
                      <span className="text-[#2F9E44]">Copied Message</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-5 w-5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                      <span>Copy Message</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
