import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  LogIn,
  Mic,
  Play,
  RotateCcw,
  Send,
  Square,
  X,
} from 'lucide-react';
import { ClarificationModal } from './ClarificationModal.tsx';
import { SummaryView } from './SummaryView.tsx';
import type {
  AgentRequest,
  AgentResponse,
  ClarificationRequest,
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

const INITIAL_DEMO_SETTINGS: ShopSettings = {
  ownerPhone: '',
  supplierName: '',
  supplierPhone: '',
  defaultLanguage: 'auto',
};

const DEMO_SENTENCES: Array<{ label: string; text: string; lang: LanguageCode }> = [
  { label: 'English · Maida over', text: 'Maida is over', lang: 'en-IN' },
  { label: 'Hindi · Single item', text: 'Atta khatam ho gaya', lang: 'hi-IN' },
  { label: 'ಕನ್ನಡ · ಅಕ್ಕಿ', text: 'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ', lang: 'kn-IN' },
  { label: 'Mixed · Maggi + Oil', text: 'Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು', lang: 'kn-IN' },
  { label: 'Customer asked · Parle-G', text: 'Customer ne Parle-G maanga, nahi hai', lang: 'hi-IN' },
  { label: 'Evening Summary', text: 'Aaj kya khatam hua?', lang: 'hi-IN' },
];

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ' },
  { code: 'en-IN', label: 'English' },
];

export const DemoView: React.FC<DemoViewProps> = ({ authToken, onBackToLogin }) => {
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
  const [showSummary, setShowSummary] = useState(false);
  const [summaryShown, setSummaryShown] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [tapLockedRecording, setTapLockedRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [typedText, setTypedText] = useState('');
  const [replyText, setReplyText] = useState(
    'Demo ready. Tap any sentence or speak (e.g. "Maida is over").'
  );
  const [clarification, setClarification] = useState<ClarificationRequest | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [whatsappMessage, setWhatsappMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pressStartRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      recorderRef.current?.abort();
    };
  }, []);

  const sendDemoPayload = useCallback(
    async (input: { transcript?: string; audioBase64?: string; audioMimeType?: string }) => {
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
    playFeedbackBeep('stop');
    try {
      const recorded = await recorderRef.current!.stop();
      await sendDemoPayload({
        audioBase64: recorded.audioBase64,
        audioMimeType: recorded.audioMimeType,
      });
    } catch (err) {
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
    pressStartRef.current = Date.now();
    try {
      await recorderRef.current!.start();
      setIsRecording(true);
      setTapLockedRecording(false);
      playFeedbackBeep('start');
    } catch {
      setIsRecording(false);
      setErrorMsg('Microphone permission denied. Allow mic access or use quick sentences below.');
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
  };

  const handleResetDemo = () => {
    setDemoItems(DEMO_SAMPLE_ITEMS.map((item) => ({ ...item })));
    setSummaryShown(false);
    setShowSummary(false);
    setWhatsappUrl(null);
    setWhatsappMessage(null);
    setClarification(null);
    setHeardText('');
    setReplyText('Demo reset with 10 sample items.');
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-[#FFF8EF] text-[#1F2933] flex flex-col">
      <header className="sticky top-0 z-30 h-14 border-b border-[#1F2933]/10 bg-[#FFF8EF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToLogin}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[18px] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Login</span>
            </button>
            <span className="text-lg font-bold tracking-tight text-[#1F2933] truncate">
              Maal Mangao · Demo
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSummaryShown(true);
                setShowSummary((s) => !s);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-[18px] bg-white px-4 py-2 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <ClipboardList className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
              <span>{showSummary ? 'Demo List' : 'Summary'}</span>
            </button>
            <button
              type="button"
              onClick={onBackToLogin}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[18px] bg-[#D9480F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B83B0A] whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Sign In to Shop</span>
            </button>
          </div>
        </div>
      </header>

      {showSummary ? (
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
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-28 sm:px-6 md:pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`min-h-[48px] rounded-[18px] px-4 py-2 text-base font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    language === lang.code
                      ? 'bg-[#D9480F] text-white shadow-sm'
                      : 'bg-white text-[#1F2933] shadow-xs hover:bg-stone-50'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-[18px] bg-white px-4 py-2 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
              <span>Reset 10 Items</span>
            </button>
          </div>

          <div className="mt-2 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <section className="lg:col-span-5 space-y-5">
              {/* Orange Microphone with Soft Glowing Rings */}
              <div className="card-soft p-6 text-center">
                <p className="text-sm font-semibold text-[#6B7280]">
                  {isRecording
                    ? tapLockedRecording
                      ? 'Listening... Tap mic again to add item'
                      : 'Sun rahe hain... Release or tap to send'
                    : isProcessing
                      ? 'Gemini is listening & adding...'
                      : 'Tap or Hold mic and say any item (e.g. "Maida is over")'}
                </p>

                <div className="mt-5 flex justify-center">
                  <div
                    className={`rounded-full p-4 transition-transform ${
                      isRecording ? 'bg-[#D9480F]/20 scale-105' : 'bg-[#D9480F]/10'
                    }`}
                  >
                    <div
                      className={`rounded-full p-3 ${
                        isRecording ? 'bg-[#D9480F]/30' : 'bg-[#D9480F]/15'
                      }`}
                    >
                      <button
                        type="button"
                        onPointerDown={handleMicPointerDown}
                        onPointerUp={handleMicPointerUp}
                        onContextMenu={(e) => e.preventDefault()}
                        disabled={!micSupported || isProcessing}
                        aria-label={isRecording ? 'Stop and send voice' : 'Tap or hold and speak'}
                        className={`flex h-36 w-36 select-none flex-col items-center justify-center rounded-full text-white shadow-[0_14px_30px_-6px_rgba(217,72,15,0.55)] transition-transform active:scale-95 touch-none disabled:opacity-60 ${
                          isRecording
                            ? 'bg-[#B83B0A]'
                            : isProcessing
                              ? 'bg-[#1F2933]'
                              : 'bg-[#D9480F] hover:bg-[#B83B0A]'
                        }`}
                      >
                        {isRecording ? (
                          <Square className="h-10 w-10 fill-current" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Mic className="h-11 w-11" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span className="mt-2 text-base font-bold">
                          {isRecording
                            ? 'Tap to Send'
                            : isProcessing
                              ? 'Working...'
                              : 'Speak Now'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {isRecording && (
                  <button
                    type="button"
                    onClick={handleCancelRecording}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-[16px] bg-[#FFF8EF] px-4 py-2 text-sm font-semibold text-[#6B7280] hover:text-[#1F2933]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                )}

                {heardText && (
                  <p className="mt-4 text-lg font-bold text-[#1F2933]">
                    Heard: &ldquo;{heardText}&rdquo;
                  </p>
                )}
              </div>

              <div className="card-soft p-5">
                <p className="text-xs font-semibold text-[#2F9E44]">Demo Agent Note</p>
                <p className="mt-1 text-xl font-bold text-[#1F2933]">{replyText}</p>
              </div>

              {errorMsg && (
                <div className="rounded-[20px] border border-[#D9480F]/30 bg-white px-4 py-3 text-sm font-semibold text-[#D9480F] shadow-xs">
                  {errorMsg}
                </div>
              )}

              <div className="card-soft p-5">
                <h2 className="text-lg font-bold text-[#1F2933]">One-Tap Demo Sentences</h2>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {DEMO_SENTENCES.map((demo) => (
                    <button
                      key={demo.text}
                      type="button"
                      disabled={isProcessing}
                      onClick={() => sendDemoPayload({ transcript: demo.text })}
                      className="min-h-[56px] rounded-[20px] bg-[#FFF8EF] px-4 py-2.5 text-left hover:bg-[#D9480F]/10 disabled:opacity-50 transition-colors"
                    >
                      <div className="text-xs font-semibold text-[#D9480F]">{demo.label}</div>
                      <div className="text-sm font-bold text-[#1F2933] truncate">{demo.text}</div>
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!typedText.trim()) return;
                    const val = typedText.trim();
                    setTypedText('');
                    sendDemoPayload({ transcript: val });
                  }}
                  className="mt-4 flex gap-2"
                >
                  <input
                    type="text"
                    value={typedText}
                    onChange={(e) => setTypedText(e.target.value)}
                    placeholder="Or type (e.g. Maida is over)"
                    className="min-h-[56px] flex-1 rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-base text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isProcessing || !typedText.trim()}
                    aria-label="Send demo command"
                    className="min-h-[56px] min-w-[56px] inline-flex items-center justify-center rounded-[20px] bg-[#D9480F] px-4 text-white hover:bg-[#B83B0A] disabled:opacity-50"
                  >
                    <Send className="h-5 w-5" strokeWidth={1.75} />
                  </button>
                </form>
              </div>
            </section>

            <section className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F2933]">
                    Demo Shop Stock Notes
                  </h1>
                  <p className="text-sm font-medium text-[#6B7280]">
                    {demoItems.length} items · Speaks directly to Gemini models
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSummaryShown(true);
                    setShowSummary(true);
                  }}
                  className="min-h-[56px] inline-flex items-center gap-2 rounded-[20px] bg-[#2F9E44] px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-[#278539]"
                >
                  <ClipboardList className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Preview WhatsApp Order</span>
                </button>
              </div>

              {demoItems.map((item) => (
                <div
                  key={item.id}
                  className="card-soft flex items-center justify-between gap-4 px-5 py-4 min-h-[76px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="text-xl font-bold text-[#1F2933]">{item.name}</h2>
                      <span className="text-sm font-bold text-[#D9480F] tabular-nums">
                        {item.asked_count}× asked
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
                </div>
              ))}
            </section>
          </div>
        </main>
      )}

      {/* Simple Bottom Navigation Bar on Mobile (390x844px) */}
      <nav
        aria-label="Demo navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 border-t border-[#1F2933]/10 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto grid h-full max-w-md grid-cols-3 items-center px-2">
          <button
            type="button"
            onClick={() => setShowSummary(false)}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              !showSummary ? 'text-[#D9480F]' : 'text-[#6B7280]'
            }`}
          >
            <Play className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Demo</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSummaryShown(true);
              setShowSummary(true);
            }}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              showSummary ? 'text-[#D9480F]' : 'text-[#6B7280]'
            }`}
          >
            <ClipboardList className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Summary</span>
          </button>
          <button
            type="button"
            onClick={onBackToLogin}
            className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold text-[#6B7280]"
          >
            <LogIn className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Shop Login</span>
          </button>
        </div>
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
