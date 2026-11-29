import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ClipboardList,
  LogIn,
  Mic,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Send,
  Store,
  Trash2,
} from 'lucide-react';
import { ClarificationModal } from './ClarificationModal.tsx';
import {
  ActivityRings,
  type ActivityRingDatum,
  AiVoiceConsole,
  BackgroundPaths,
  CountRoll,
  DemandBadge,
  DynamicText,
  EmptyState,
  InlineAlert,
  KiranaCategoryIcon,
  ReactiveVoiceBar,
  SmoothTabs,
  StatusIsland,
  getCategoryMeta,
} from './kokonut/index.ts';
import { SummaryView } from './SummaryView.tsx';
import type {
  AgentRequest,
  AgentResponse,
  ClarificationRequest,
  FuzzyMatchHint,
  LanguageCode,
  ShopSettings,
  StockItem,
} from '../shared/types.ts';
import { DEMO_SAMPLE_ITEMS } from '../storage/shopStorage.ts';
import {
  MicrophoneRecorder,
  isAudioRecordingSupported,
} from '../voice/audioRecorder.ts';
import { playFeedbackBeep } from '../voice/tts.ts';

interface DemoViewProps {
  authToken: string;
  onBackToLogin: () => void;
}

type DemoNavTab = 'demo' | 'summary' | 'login';
type DemoSortMode = 'recent' | 'urgent';

interface DemoTraceMeta {
  language: string;
  source: 'voice' | 'text';
  itemCount: number;
  fuzzyHints: FuzzyMatchHint[];
}

const INITIAL_DEMO_SETTINGS: ShopSettings = {
  ownerPhone: '',
  supplierName: '',
  supplierPhone: '',
  defaultLanguage: 'auto',
};

const QUICK_DEMO_SAMPLES: string[] = [
  'Maida is over',
  'Atta khatam ho gaya',
  'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ',
];

const DEMO_SENTENCES: Array<{
  langPill: 'EN' | 'HI' | 'KN' | 'MIX';
  label: string;
  text: string;
  lang: LanguageCode;
}> = [
  { langPill: 'EN', label: 'Maida over', text: 'Maida is over', lang: 'en-IN' },
  { langPill: 'HI', label: 'Single item', text: 'Atta khatam ho gaya', lang: 'hi-IN' },
  { langPill: 'KN', label: 'ಕನ್ನಡ · ಅಕ್ಕಿ', text: 'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ', lang: 'kn-IN' },
  {
    langPill: 'MIX',
    label: 'Maggi + Oil',
    text: 'Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು',
    lang: 'kn-IN',
  },
  {
    langPill: 'HI',
    label: 'Customer asked',
    text: 'Customer ne Parle-G maanga, nahi hai',
    lang: 'hi-IN',
  },
  { langPill: 'HI', label: 'Evening Summary', text: 'Aaj kya khatam hua?', lang: 'hi-IN' },
];

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ' },
  { code: 'en-IN', label: 'English' },
];

const DEMO_SLASH_HINTS: Array<{ command: string; description: string }> = [
  { command: '/summary', description: 'Preview WhatsApp summary' },
  { command: '/reset', description: 'Reset 10 sample items' },
  { command: '/clear', description: 'Clear demo items' },
];

export const DemoView: React.FC<DemoViewProps> = ({ authToken, onBackToLogin }) => {
  const prefersReducedMotion = useReducedMotion();
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new MicrophoneRecorder();
  }
  const micSupported = useMemo(() => isAudioRecordingSupported(), []);

  const [demoItems, setDemoItems] = useState<StockItem[]>(() =>
    DEMO_SAMPLE_ITEMS.map((item) => ({ ...item }))
  );
  const [demoSettings, setDemoSettings] = useState<ShopSettings>(INITIAL_DEMO_SETTINGS);
  const [language, setLanguage] = useState<LanguageCode>('auto');
  const [sortMode, setSortMode] = useState<DemoSortMode>('recent');
  const [showSummary, setShowSummary] = useState(false);
  const [summaryShown, setSummaryShown] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [tapLockedRecording, setTapLockedRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>([]);
  const [audioVolume, setAudioVolume] = useState<number>(0);
  const [recordingElapsedSeconds, setRecordingElapsedSeconds] = useState<number>(0);
  const [heardText, setHeardText] = useState('');
  const [typedText, setTypedText] = useState('');
  const [replyText, setReplyText] = useState(
    'Demo ready. Tap any sentence or speak (e.g. "Maida is over").'
  );
  const [lastTrace, setLastTrace] = useState<DemoTraceMeta | null>(null);
  const [showTraceDetails, setShowTraceDetails] = useState(false);
  const [clarification, setClarification] = useState<ClarificationRequest | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [whatsappMessage, setWhatsappMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pressStartRef = useRef<number>(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      recorderRef.current?.abort();
      setAudioLevels([]);
      setAudioVolume(0);
    };
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingElapsedSeconds(0);
      return;
    }

    const startedAt = Date.now();
    setRecordingElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setRecordingElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);

    return () => window.clearInterval(interval);
  }, [isRecording]);

  const displayedItems = useMemo(() => {
    if (sortMode === 'recent') return demoItems;
    return [...demoItems].sort((a, b) => {
      if (b.asked_count !== a.asked_count) {
        return b.asked_count - a.asked_count;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [demoItems, sortMode]);

  const urgentCount = useMemo(
    () => demoItems.filter((it) => it.asked_count >= 2).length,
    [demoItems]
  );

  const readyCount = useMemo(
    () =>
      demoItems.filter(
        (it) => typeof it.quantity === 'number' && it.quantity > 0 && Boolean(it.unit?.trim())
      ).length,
    [demoItems]
  );

  const totalUnits = useMemo(
    () => demoItems.reduce((sum, it) => sum + (it.quantity ?? 1), 0),
    [demoItems]
  );

  const activityRings: ActivityRingDatum[] = useMemo(() => {
    const safeMax = Math.max(1, demoItems.length);
    return [
      {
        id: 'urgent',
        label: 'Urgent 2×+',
        value: urgentCount,
        max: safeMax,
        displayValue: `${urgentCount}/${demoItems.length}`,
        color: 'saffron',
      },
      {
        id: 'ready',
        label: 'Qty Ready',
        value: readyCount,
        max: safeMax,
        displayValue: `${readyCount}/${demoItems.length}`,
        color: 'green',
      },
    ];
  }, [demoItems.length, readyCount, urgentCount]);

  const matchingSlashHints = useMemo(() => {
    const trimmed = typedText.trim().toLowerCase();
    if (!trimmed.startsWith('/')) return DEMO_SLASH_HINTS;
    return DEMO_SLASH_HINTS.filter((hint) => hint.command.startsWith(trimmed));
  }, [typedText]);

  const sendDemoPayload = useCallback(
    async (input: { transcript?: string; audioBase64?: string; audioMimeType?: string }) => {
      const hasAudio = Boolean(input.audioBase64?.trim());
      if (input.transcript) {
        setHeardText(input.transcript);
      }
      setErrorMsg(null);
      setIsProcessing(true);

      const payload: AgentRequest = {
        transcript: input.transcript,
        audioBase64: input.audioBase64,
        audioMimeType: input.audioMimeType,
        items: demoItems,
        language,
        settings: demoSettings,
        summaryShown,
        pendingClarification: clarification,
        pendingClearConfirmation: false,
      };

      try {
        const res = await fetch('/api/agent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as AgentResponse;

        if (data.heard_transcript) {
          setHeardText(data.heard_transcript);
        }
        if (Array.isArray(data.list)) {
          setDemoItems(data.list);
        }
        if (typeof data.summary_shown === 'boolean') {
          setSummaryShown(data.summary_shown);
        }

        setLastTrace({
          language: data.language || language,
          source: hasAudio ? 'voice' : 'text',
          itemCount: Array.isArray(data.list) ? data.list.length : demoItems.length,
          fuzzyHints: Array.isArray(data.fuzzy_hints) ? data.fuzzy_hints : [],
        });

        if (data.clarification) {
          setClarification(data.clarification);
          setReplyText(data.clarification.question);
        } else {
          setClarification(null);
          if (data.reply_text) {
            setReplyText(data.reply_text);
          }
        }
        if (data.whatsapp_url) {
          setWhatsappUrl(data.whatsapp_url);
          setWhatsappMessage(data.whatsapp_message ?? null);
          setShowSummary(true);
        } else if (data.summary_shown) {
          setShowSummary(true);
        }
        if (data.error) {
          setErrorMsg(data.error);
        }
      } catch {
        setErrorMsg('Could not reach the demo agent. Check your connection.');
      } finally {
        setIsProcessing(false);
      }
    },
    [authToken, clarification, demoItems, demoSettings, language, summaryShown]
  );

  const stopAndSendRecording = useCallback(async () => {
    setIsRecording(false);
    setTapLockedRecording(false);
    setAudioLevels([]);
    setAudioVolume(0);
    playFeedbackBeep('stop');
    try {
      const recorded = await recorderRef.current!.stop();
      await sendDemoPayload({
        audioBase64: recorded.audioBase64,
        audioMimeType: recorded.audioMimeType,
      });
    } catch (err) {
      setAudioLevels([]);
      setAudioVolume(0);
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not capture audio. Please try again.'
      );
    }
  }, [sendDemoPayload]);

  const handleMicPointerDown = async () => {
    if (!micSupported || isProcessing) return;

    if (isRecording) {
      await stopAndSendRecording();
      return;
    }

    setErrorMsg(null);
    setHeardText('');
    setAudioLevels([]);
    setAudioVolume(0);
    pressStartRef.current = Date.now();
    try {
      await recorderRef.current!.start({
        onAudioFrame: ({ levels, volume }) => {
          if (!isMountedRef.current) return;
          setAudioLevels(levels);
          setAudioVolume(volume);
        },
      });
      if (!isMountedRef.current) {
        recorderRef.current?.abort();
        return;
      }
      setIsRecording(true);
      setTapLockedRecording(false);
      playFeedbackBeep('start');
    } catch {
      if (!isMountedRef.current) return;
      setIsRecording(false);
      setTapLockedRecording(false);
      setAudioLevels([]);
      setAudioVolume(0);
      setErrorMsg(
        'Microphone permission denied. Allow mic access or use quick sentences below.'
      );
    }
  };

  const handleMicPointerUp = async () => {
    if (!isRecording || tapLockedRecording) return;
    const heldMs = Date.now() - pressStartRef.current;
    if (heldMs >= 450) {
      await stopAndSendRecording();
    } else {
      setTapLockedRecording(true);
    }
  };

  const handleCancelRecording = () => {
    recorderRef.current?.abort();
    setIsRecording(false);
    setTapLockedRecording(false);
    setAudioLevels([]);
    setAudioVolume(0);
  };

  const handleResetDemo = useCallback(() => {
    setDemoItems(DEMO_SAMPLE_ITEMS.map((item) => ({ ...item })));
    setSummaryShown(false);
    setShowSummary(false);
    setWhatsappUrl(null);
    setWhatsappMessage(null);
    setClarification(null);
    setHeardText('');
    setLastTrace(null);
    setShowTraceDetails(false);
    setReplyText('Demo reset with 10 sample items.');
    setErrorMsg(null);
  }, []);

  const executeDemoSlashCommand = useCallback(
    (command: string): boolean => {
      const normalized = command.trim().toLowerCase();
      if (normalized === '/summary') {
        setTypedText('');
        setSummaryShown(true);
        setShowSummary(true);
        return true;
      }
      if (normalized === '/reset') {
        setTypedText('');
        handleResetDemo();
        return true;
      }
      if (normalized === '/clear') {
        setTypedText('');
        setDemoItems([]);
        setSummaryShown(false);
        setLastTrace(null);
        setReplyText('Demo list cleared. Speak or tap Reset 10 Items.');
        return true;
      }
      return false;
    },
    [handleResetDemo]
  );

  const adjustDemoItemQuantity = (id: string, delta: number) => {
    setDemoItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const current = it.quantity ?? 1;
        const next = Math.max(1, current + delta);
        return {
          ...it,
          quantity: next,
          unit: it.unit || 'packet',
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const removeDemoItemById = (id: string) => {
    setDemoItems((prev) => prev.filter((it) => it.id !== id));
  };

  const activeLanguageLabel =
    LANGUAGES.find((lang) => lang.code === language)?.label ?? 'Auto';

  return (
    <div className="min-h-screen bg-kokonut-cream text-[#1F2933] flex flex-col">
      {/* Floating Morphic Glass Header Capsule */}
      <header className="sticky top-2.5 z-30 mx-auto w-full max-w-6xl px-3 sm:px-6 pointer-events-none">
        <div className="pointer-events-auto flex h-14 items-center justify-between gap-2 rounded-full border border-[#1F2933]/[0.09] bg-[#FFF8EF]/85 px-2.5 sm:px-4 backdrop-blur-xl shadow-[0_8px_24px_-10px_rgba(31,41,51,0.12),inset_0_1px_0_rgba(255,255,255,0.85)]">
          <div className="flex items-center gap-2 min-w-0">
            <motion.button
              type="button"
              onClick={onBackToLogin}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-[#1F2933]/10 bg-white px-3 py-1 text-xs sm:text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Login</span>
            </motion.button>

            <div className="flex items-center gap-2 shrink-0">
              <span
                aria-hidden="true"
                className="relative hidden sm:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D9480F]/20 bg-[#D9480F]/12 text-[#D9480F]"
              >
                <Store className="h-4 w-4" strokeWidth={2} />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1F2933] text-white">
                  <Mic className="h-2 w-2" strokeWidth={2.5} />
                </span>
              </span>
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#1F2933] whitespace-nowrap shrink-0">
                Maal Mangao
              </span>
              <span className="inline-flex shrink-0 items-center rounded-full border border-[#D9480F]/25 bg-[#D9480F]/10 px-2 py-0.5 text-[11px] font-bold text-[#D9480F]">
                Demo
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <StatusIsland
              tone="saffron"
              pulseDot
              align="right"
              ariaLabel="Demo sandbox details"
              className="hidden sm:inline-flex"
              label="Sandbox"
              sublabel={activeLanguageLabel}
              badge={`${demoItems.length} items`}
              details={
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-[#1F2933]/[0.08] pb-2">
                    <span className="font-bold text-[#1F2933]">Interactive Demo</span>
                    <span className="rounded-full bg-[#2F9E44]/12 px-2 py-0.5 text-[11px] font-bold text-[#278539]">
                      Live Gemini
                    </span>
                  </div>
                  <p className="font-medium text-[#6B7280] leading-relaxed">
                    Speaks directly to Gemini models using temporary demo items without touching your shop storage.
                  </p>
                  <div className="flex items-center justify-between text-[#6B7280] pt-1">
                    <span>Urgent items</span>
                    <span className="font-bold text-[#D9480F] tabular-nums">
                      {urgentCount} items (2×+)
                    </span>
                  </div>
                </div>
              }
            />

            <div className="hidden md:flex items-center gap-2">
              <SmoothTabs<Exclude<DemoNavTab, 'login'>>
                layoutId="demo-header-tabs"
                variant="cream-white"
                size="sm"
                ariaLabel="Demo workspace view"
                value={showSummary ? 'summary' : 'demo'}
                onChange={(tab) => {
                  if (tab === 'summary') {
                    setSummaryShown(true);
                    setShowSummary(true);
                  } else {
                    setShowSummary(false);
                  }
                }}
                className="border border-[#1F2933]/[0.08] bg-[#1F2933]/[0.04] p-1 rounded-full"
                indicatorClassName="rounded-full bg-white shadow-xs"
                items={[
                  { id: 'demo', label: 'Demo List' },
                  {
                    id: 'summary',
                    label: 'Summary',
                    badge: (
                      <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#D9480F]/12 px-1.5 py-0.5 text-[11px] font-bold text-[#D9480F] tabular-nums">
                        {demoItems.length}
                      </span>
                    ),
                  },
                ]}
              />

              <motion.button
                type="button"
                onClick={onBackToLogin}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#D9480F] px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#B83B0A] whitespace-nowrap shrink-0 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Sign In to Shop</span>
              </motion.button>
            </div>
          </div>
        </div>
      </header>

      {showSummary ? (
        <div className="flex-1 pb-28 md:pb-10">
          <SummaryView
            items={demoItems}
            listName="Demo Shop Stock Notes"
            settings={demoSettings}
            authToken={authToken}
            whatsappUrlOverride={whatsappUrl}
            whatsappMessageOverride={whatsappMessage}
            onUpdateSettings={(next) => {
              setDemoSettings(next);
              setWhatsappUrl(null);
              setWhatsappMessage(null);
            }}
            onBack={() => setShowSummary(false)}
            onOpenSettings={onBackToLogin}
            onClearList={handleResetDemo}
            onMarkSent={() => {}}
          />
        </div>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pt-6 md:pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <SmoothTabs<LanguageCode>
              layoutId="demo-language-tabs"
              variant="saffron"
              size="md"
              layoutMode="wrap"
              ariaLabel="Demo voice language"
              value={language}
              onChange={setLanguage}
              className="border border-[#1F2933]/10"
              items={LANGUAGES.map((lang) => ({
                id: lang.code,
                label: lang.label,
              }))}
            />

            <motion.button
              type="button"
              onClick={handleResetDemo}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 480, damping: 30 }
              }
              className="min-h-[44px] inline-flex items-center gap-2 rounded-[18px] border border-[#1F2933]/10 bg-white px-4 py-2 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Reset 10 Items</span>
            </motion.button>
          </div>

          <div className="mt-1 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* LEFT: Unified Sticky Voice Studio + One-Tap Demo Sentences */}
            <section className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
              <AiVoiceConsole
                className="relative overflow-hidden"
                headerSlot={
                  <BackgroundPaths
                    opacity={0.78}
                    pathCount={4}
                    className="pointer-events-none"
                  />
                }
                status={isRecording ? 'recording' : isProcessing ? 'processing' : 'idle'}
                tapLocked={tapLockedRecording}
                micSupported={micSupported}
                disabled={!micSupported || isProcessing}
                audioLevels={audioLevels}
                audioVolume={audioVolume}
                statusPrompt={
                  isRecording
                    ? tapLockedRecording
                      ? 'Listening... (Tap to Send)'
                      : 'Listening...'
                    : isProcessing
                      ? 'Processing'
                      : 'Ready · Tap or Hold'
                }
                processingPhrases={[
                  'Processing',
                  'Gemini is listening & adding...',
                  'Updating demo stock list...',
                ]}
                idleLabel="Speak Now"
                recordingLabel="Tap to Send"
                processingLabel="Working..."
                cancelLabel="Cancel"
                onMicPointerDown={handleMicPointerDown}
                onMicPointerUp={handleMicPointerUp}
                onCancel={handleCancelRecording}
                samplesSlot={
                  !isRecording && !isProcessing ? (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {QUICK_DEMO_SAMPLES.map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => sendDemoPayload({ transcript: sample })}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#1F2933]/10 bg-[#FFF8EF] px-3 py-1 text-xs font-semibold text-[#1F2933] hover:border-[#D9480F]/35 hover:bg-[#D9480F]/8 transition-colors"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#D9480F]" aria-hidden="true" />
                          <span>&ldquo;{sample}&rdquo;</span>
                        </button>
                      ))}
                    </div>
                  ) : null
                }
                inlineFlowSlot={
                  <div className="space-y-3">
                    {/* Heard Transcript */}
                    <AnimatePresence initial={false}>
                      {heardText && (
                        <motion.div
                          key="demo-heard-text"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 6 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, y: 0 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -4 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.01 }
                              : { duration: 0.2, ease: 'easeOut' }
                          }
                          className="surface-inset rounded-[18px] p-3.5"
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                            Heard
                          </p>
                          <p className="mt-1 text-lg font-bold leading-snug text-[#1F2933] break-words">
                            &ldquo;{heardText}&rdquo;
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Demo Agent Note + Collapsible Trace Pill */}
                    <AnimatePresence initial={false}>
                      {replyText && (
                        <motion.div
                          key="demo-agent-note"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 8, scale: 0.99 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, y: 0, scale: 1 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -6, scale: 0.99 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.01 }
                              : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                          }
                          className="rounded-[18px] border border-[#2F9E44]/20 bg-[#2F9E44]/[0.05] p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#2F9E44]">
                              Demo Agent Note
                            </span>

                            {lastTrace && (
                              <button
                                type="button"
                                onClick={() => setShowTraceDetails((open) => !open)}
                                aria-expanded={showTraceDetails}
                                className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[#1F2933]/10 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1F2933] hover:bg-[#FFF8EF] transition-colors"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-[#2F9E44]"
                                  aria-hidden="true"
                                />
                                <span>
                                  Matched · {lastTrace.language} {showTraceDetails ? '▴' : '▾'}
                                </span>
                              </button>
                            )}
                          </div>

                          <AnimatePresence initial={false}>
                            {showTraceDetails && lastTrace && (
                              <motion.div
                                key="demo-trace-details"
                                initial={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, height: 0 }
                                }
                                animate={
                                  prefersReducedMotion
                                    ? { opacity: 1 }
                                    : { opacity: 1, height: 'auto' }
                                }
                                exit={
                                  prefersReducedMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, height: 0 }
                                }
                                transition={
                                  prefersReducedMotion ? { duration: 0.01 } : { duration: 0.16 }
                                }
                                className="overflow-hidden"
                              >
                                <div className="mt-2 flex flex-wrap gap-1.5 rounded-[12px] border border-[#1F2933]/8 bg-white px-2.5 py-2 text-[11px] font-medium text-[#6B7280] tabular-nums">
                                  <span>
                                    Input: <strong className="text-[#1F2933]">{lastTrace.source}</strong>
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    Demo items:{' '}
                                    <strong className="text-[#1F2933]">{lastTrace.itemCount}</strong>
                                  </span>
                                  {lastTrace.fuzzyHints.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        Hints:{' '}
                                        <strong className="text-[#1F2933]">
                                          {lastTrace.fuzzyHints
                                            .slice(0, 2)
                                            .map((h) => h.canonicalName)
                                            .join(', ')}
                                        </strong>
                                      </span>
                                    </>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          <DynamicText
                            text={replyText}
                            as="p"
                            className="mt-1.5 text-lg font-bold leading-snug text-[#1F2933]"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Notice / Error */}
                    <AnimatePresence initial={false}>
                      {errorMsg && (
                        <InlineAlert
                          key="demo-error-msg"
                          tone="danger"
                          onDismiss={() => setErrorMsg(null)}
                          dismissLabel="Dismiss error"
                        >
                          {errorMsg}
                        </InlineAlert>
                      )}
                    </AnimatePresence>

                    {/* Unified AiPrompt-style Typed Composer */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = typedText.trim();
                        if (!val) return;
                        if (executeDemoSlashCommand(val)) return;
                        setTypedText('');
                        sendDemoPayload({ transcript: val });
                      }}
                      className="rounded-[20px] border border-[#1F2933]/12 bg-[#FFF8EF] p-2 transition-shadow focus-within:border-[#D9480F] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#D9480F]/12"
                    >
                      <label htmlFor="demo-typed-composer" className="sr-only">
                        Or type a demo command
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="demo-typed-composer"
                          type="text"
                          value={typedText}
                          onChange={(e) => setTypedText(e.target.value)}
                          placeholder="Type item or /command..."
                          className="input-kirana min-h-[46px] flex-1 rounded-[14px] px-3.5 text-sm sm:text-base font-medium"
                        />
                        <motion.button
                          type="submit"
                          disabled={isProcessing || !typedText.trim()}
                          aria-label="Send demo command"
                          whileTap={
                            prefersReducedMotion || isProcessing || !typedText.trim()
                              ? undefined
                              : { scale: 0.95 }
                          }
                          className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-[14px] bg-[#D9480F] px-3.5 text-white hover:bg-[#B83B0A] disabled:opacity-45 transition-colors shrink-0"
                        >
                          <Send className="h-4 w-4" strokeWidth={2} />
                        </motion.button>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1">
                        <span className="text-[11px] font-bold text-[#6B7280]">Commands:</span>
                        {matchingSlashHints.map((hint) => (
                          <button
                            key={hint.command}
                            type="button"
                            title={hint.description}
                            onClick={() => executeDemoSlashCommand(hint.command)}
                            className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[#1F2933]/10 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1F2933] hover:border-[#D9480F]/35 hover:text-[#D9480F] transition-colors"
                          >
                            <span className="text-[#D9480F]">{hint.command}</span>
                          </button>
                        ))}
                      </div>
                    </form>
                  </div>
                }
              />

              {/* One-Tap Demo Sentences (Non-truncated 2-line readable cards with language pills & play cue) */}
              <div className="card-soft p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-[#1F2933]">
                    One-Tap Demo Sentences
                  </h2>
                  <span className="text-xs font-semibold text-[#2F9E44]">
                    Tap to run
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {DEMO_SENTENCES.map((demo, index) => (
                    <motion.button
                      key={demo.text}
                      type="button"
                      disabled={isProcessing}
                      onClick={() => sendDemoPayload({ transcript: demo.text })}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : { opacity: 0, y: 10 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      whileTap={
                        prefersReducedMotion || isProcessing
                          ? undefined
                          : { scale: 0.97 }
                      }
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.2, delay: index * 0.035, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="group min-h-[68px] flex flex-col justify-between rounded-[18px] border border-[#1F2933]/8 bg-[#FFF8EF] px-3.5 py-2.5 text-left hover:border-[#D9480F]/30 hover:bg-[#D9480F]/8 disabled:opacity-50 transition-colors"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="shrink-0 rounded-full border border-[#D9480F]/20 bg-white px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#D9480F]">
                            {demo.langPill}
                          </span>
                          <span className="truncate text-[11px] font-semibold text-[#6B7280]">
                            {demo.label}
                          </span>
                        </span>
                        <Play
                          className="h-3.5 w-3.5 shrink-0 text-[#D9480F] opacity-75 group-hover:opacity-100 transition-opacity"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-1.5 text-sm font-bold leading-snug text-[#1F2933] line-clamp-2 break-words">
                        {demo.text}
                      </div>
                    </motion.button>
                  ))}
                </div>
              </div>
            </section>

            {/* RIGHT: Bento KPI Strip + Demo Stock Notes */}
            <section className="lg:col-span-7 space-y-4">
              {/* Bento KPI Strip with ActivityRings */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="card-soft p-4 sm:col-span-5 flex items-center">
                  <ActivityRings
                    rings={activityRings}
                    size={72}
                    strokeWidth={6}
                    gap={3}
                    centerLabel={<CountRoll value={demoItems.length} />}
                    className="w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:col-span-7">
                  <div className="card-soft p-3.5 flex flex-col justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Total Items
                    </span>
                    <div className="mt-1">
                      <CountRoll
                        value={demoItems.length}
                        className="text-2xl font-extrabold text-[#1F2933]"
                      />
                    </div>
                    <span className="mt-0.5 text-[11px] font-semibold text-[#6B7280] tabular-nums">
                      {totalUnits} {totalUnits === 1 ? 'unit' : 'units'}
                    </span>
                  </div>

                  <div className="card-soft p-3.5 flex flex-col justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Urgent 2×+
                    </span>
                    <div className="mt-1">
                      <CountRoll
                        value={urgentCount}
                        className="text-2xl font-extrabold text-[#D9480F]"
                      />
                    </div>
                    <span className="mt-0.5 text-[11px] font-semibold text-[#6B7280]">
                      repeat asks
                    </span>
                  </div>

                  <div className="card-soft col-span-2 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                        Active List
                      </span>
                      <div className="mt-0.5 text-sm sm:text-base font-bold leading-snug text-[#1F2933]">
                        Demo Sandbox
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSummaryShown(true);
                        setShowSummary(true);
                      }}
                      className="min-h-[40px] inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[14px] bg-[#2F9E44] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#278539] transition-colors whitespace-nowrap"
                    >
                      <ClipboardList className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>Preview WhatsApp</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Stock List Header + Sort Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#1F2933]">
                    Demo Shop Stock Notes
                  </h1>
                  <p className="text-sm font-medium text-[#6B7280] tabular-nums">
                    {demoItems.length} items · Speaks directly to Gemini models
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <SmoothTabs<DemoSortMode>
                    layoutId="demo-stock-sort"
                    variant="cream-white"
                    size="sm"
                    ariaLabel="Sort demo stock items"
                    value={sortMode}
                    onChange={setSortMode}
                    className="border border-[#1F2933]/10 bg-white/80"
                    items={[
                      { id: 'recent', label: 'Recent' },
                      { id: 'urgent', label: 'Most Urgent' },
                    ]}
                  />

                  <motion.button
                    type="button"
                    onClick={() => {
                      setSummaryShown(true);
                      setShowSummary(true);
                    }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 480, damping: 30 }
                    }
                    className="min-h-[48px] inline-flex items-center gap-2 rounded-[18px] bg-[#2F9E44] px-4 py-2.5 text-sm sm:text-base font-bold text-white shadow-sm hover:bg-[#278539]"
                  >
                    <ClipboardList className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Preview WhatsApp Order</span>
                  </motion.button>
                </div>
              </div>

              {demoItems.length === 0 ? (
                <EmptyState
                  eyebrow="Nothing here yet"
                  title="Demo list is empty"
                  description="Speak an item, tap any demo sentence, or reset the 10 sample items to explore the full flow."
                  actions={[
                    {
                      label: 'Reset 10 Items',
                      onClick: handleResetDemo,
                      icon: <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
                    },
                  ]}
                />
              ) : (
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {displayedItems.map((item) => {
                      const categoryMeta = getCategoryMeta(item.name);
                      return (
                        <motion.div
                          key={item.id}
                          layout={!prefersReducedMotion}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 10, scale: 0.98 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, y: 0, scale: 1 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, x: -16, scale: 0.96 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.01 }
                              : { type: 'spring', stiffness: 420, damping: 32 }
                          }
                          className="card-soft flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <KiranaCategoryIcon itemName={item.name} size="md" className="mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-lg sm:text-xl font-bold text-[#1F2933] leading-tight">
                                  {item.name}
                                </h2>
                                <DemandBadge
                                  askedCount={item.asked_count}
                                  reason={item.reason}
                                  compact
                                />
                              </div>
                              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs sm:text-sm font-medium text-[#6B7280]">
                                <span className="font-semibold text-[#1F2933] tabular-nums">
                                  {item.quantity !== undefined ? (
                                    <>
                                      <CountRoll value={item.quantity} /> {item.unit || 'packet'}
                                    </>
                                  ) : (
                                    item.unit || 'Qty not set'
                                  )}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{categoryMeta.category}</span>
                              </p>
                            </div>
                          </div>

                          {/* Unified Segmented Stepper Pill + Trash */}
                          <div className="flex items-center justify-end gap-2 shrink-0">
                            <div className="inline-flex items-center rounded-[16px] border border-[#1F2933]/10 bg-[#FFF8EF] p-0.5">
                              <motion.button
                                type="button"
                                onClick={() => adjustDemoItemQuantity(item.id, -1)}
                                aria-label={`Decrease ${item.name} quantity`}
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0 }
                                    : { type: 'spring', stiffness: 520, damping: 28 }
                                }
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[13px] text-[#1F2933] hover:bg-stone-200/70 transition-colors"
                              >
                                <Minus className="h-4 w-4" strokeWidth={2} />
                              </motion.button>

                              <div className="min-w-[68px] px-2 text-center text-sm font-bold text-[#1F2933] tabular-nums flex items-baseline justify-center gap-1">
                                <CountRoll value={item.quantity ?? 1} />
                                <span className="text-xs font-semibold text-[#6B7280] truncate max-w-[48px]">
                                  {item.unit || 'pkt'}
                                </span>
                              </div>

                              <motion.button
                                type="button"
                                onClick={() => adjustDemoItemQuantity(item.id, 1)}
                                aria-label={`Increase ${item.name} quantity`}
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0 }
                                    : { type: 'spring', stiffness: 520, damping: 28 }
                                }
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[13px] text-[#1F2933] hover:bg-stone-200/70 transition-colors"
                              >
                                <Plus className="h-4 w-4" strokeWidth={2} />
                              </motion.button>
                            </div>

                            <motion.button
                              type="button"
                              onClick={() => removeDemoItemById(item.id)}
                              aria-label={`Remove ${item.name}`}
                              whileTap={prefersReducedMotion ? undefined : { scale: 0.9 }}
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { type: 'spring', stiffness: 520, damping: 28 }
                              }
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[16px] bg-red-50 text-[#D9480F] hover:bg-red-100 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.85} />
                            </motion.button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </section>
          </div>
        </main>
      )}

      {/* Mobile-only Floating Compact Reactive Voicebar */}
      <AnimatePresence>
        {(isRecording || isProcessing) && (
          <motion.div
            key="demo-mobile-floating-voicebar"
            role="region"
            aria-label="Live voice status"
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }
            }
            animate={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 420, damping: 30 }
            }
            className="md:hidden fixed bottom-[5.35rem] inset-x-3 z-20 mx-auto max-w-md"
          >
            <ReactiveVoiceBar
              variant="compact"
              barCount={12}
              status={isRecording ? 'recording' : 'processing'}
              levels={audioLevels}
              volume={audioVolume}
              elapsedSeconds={recordingElapsedSeconds}
              tapLocked={tapLockedRecording}
              onToggle={isRecording ? stopAndSendRecording : undefined}
              onCancel={isRecording ? handleCancelRecording : undefined}
              className="shadow-[0_14px_34px_-10px_rgba(31,41,51,0.18),inset_0_1px_0_rgba(255,255,255,0.9)]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Glass Mobile Dock */}
      <nav
        aria-label="Demo navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-30 mx-auto max-w-md rounded-[26px] border border-[#1F2933]/[0.1] bg-white/92 px-2 py-1 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] shadow-[0_14px_34px_-10px_rgba(31,41,51,0.18),inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <SmoothTabs<DemoNavTab>
          layoutId="demo-bottom-nav"
          variant="bottom-nav"
          layoutMode="grid"
          columns={3}
          ariaLabel="Demo navigation"
          value={showSummary ? 'summary' : 'demo'}
          onChange={(tab) => {
            if (tab === 'demo') {
              setShowSummary(false);
            } else if (tab === 'summary') {
              setSummaryShown(true);
              setShowSummary(true);
            } else {
              onBackToLogin();
            }
          }}
          className="mx-auto h-full max-w-md items-center"
          tabClassName="h-full"
          items={[
            {
              id: 'demo',
              label: 'Demo',
              icon: <Play className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
            },
            {
              id: 'summary',
              label: `Summary (${demoItems.length})`,
              icon: <ClipboardList className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
            },
            {
              id: 'login',
              label: 'Shop Login',
              icon: <LogIn className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
            },
          ]}
        />
      </nav>

      {clarification && (
        <ClarificationModal
          clarification={clarification}
          isBusy={isProcessing}
          onSelectOption={(opt) => {
            setClarification(null);
            sendDemoPayload({ transcript: `${opt} is over` });
          }}
          onDismiss={() => setClarification(null)}
        />
      )}
    </div>
  );
};
