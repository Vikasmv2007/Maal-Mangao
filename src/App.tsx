import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardList,
  Edit3,
  FolderPlus,
  Keyboard,
  Layers,
  LogOut,
  Mic,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { ClarificationModal } from './components/ClarificationModal.tsx';
import { DemoView } from './components/DemoView.tsx';
import {
  LoginView,
  type AuthStatusInfo,
  type AuthSuccessPayload,
} from './components/LoginView.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { SummaryView } from './components/SummaryView.tsx';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import {
  KIRANA_CATALOG,
  KIRANA_CATEGORIES,
  normalizeItemName,
} from './shared/kiranaCatalog.ts';
import type {
  AgentRequest,
  AgentResponse,
  ClarificationRequest,
  DayHistoryEntry,
  LanguageCode,
  ShopSettings,
  StockItem,
  StockList,
} from './shared/types.ts';
import {
  DEMO_SAMPLE_ITEMS,
  appendHistorySnapshot,
  loadActiveListId,
  loadDemoFlag,
  loadHistory,
  loadLists,
  loadSettings,
  saveActiveListId,
  saveDemoFlag,
  saveLists,
  saveSettings,
} from './storage/shopStorage.ts';
import {
  MicrophoneRecorder,
  isAudioRecordingSupported,
} from './voice/audioRecorder.ts';
import { playFeedbackBeep } from './voice/tts.ts';

type ScreenView = 'home' | 'summary' | 'settings';
type AuthMode = 'login' | 'demo' | 'owner';

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ' },
  { code: 'en-IN', label: 'English' },
  { code: 'mr-IN', label: 'मराठी' },
  { code: 'ta-IN', label: 'தமிழ்' },
];

const DEMO_SENTENCES: Array<{ label: string; text: string }> = [
  { label: 'English · Maida over', text: 'Maida is over' },
  { label: 'Hindi · Atta', text: 'Atta khatam ho gaya' },
  { label: 'ಕನ್ನಡ · ಅಕ್ಕಿ', text: 'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ' },
  { label: 'Mixed · Maggi + Oil', text: 'Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು' },
  { label: 'Customer asked · Parle-G', text: 'Customer ne Parle-G maanga, nahi hai' },
  { label: 'Evening Summary', text: 'Aaj kya khatam hua?' },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new MicrophoneRecorder();
  }
  const micSupported = useMemo(() => isAudioRecordingSupported(), []);

  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authToken, setAuthToken] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [screen, setScreen] = useState<ScreenView>('home');

  const [lists, setLists] = useState<StockList[]>(() => loadLists());
  const [activeListId, setActiveListId] = useState<string>(() =>
    loadActiveListId(loadLists())
  );

  const [settings, setSettings] = useState<ShopSettings>(() => loadSettings());
  const [history, setHistory] = useState<DayHistoryEntry[]>(() => loadHistory());
  const [language, setLanguage] = useState<LanguageCode>(
    () => loadSettings().defaultLanguage || 'auto'
  );
  const [demoMode, setDemoMode] = useState<boolean>(() => loadDemoFlag());

  // Multi-list creation & catalog drawer state
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [showCatalogDrawer, setShowCatalogDrawer] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    KIRANA_CATEGORIES[0] || 'Grains & Flours'
  );

  // Voice & Agent state (zero TTS)
  const [isRecording, setIsRecording] = useState(false);
  const [tapLockedRecording, setTapLockedRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [isEditingHeard, setIsEditingHeard] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [showTypeBox, setShowTypeBox] = useState(!micSupported);
  const [typedInput, setTypedInput] = useState('');

  const [replyText, setReplyText] = useState('');
  const [clarification, setClarification] = useState<ClarificationRequest | null>(null);
  const [summaryShown, setSummaryShown] = useState(false);
  const [pendingClearConfirm, setPendingClearConfirm] = useState(false);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [whatsappMessage, setWhatsappMessage] = useState<string | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);

  // Offline / Manual quick-add state
  const [offlineItemName, setOfflineItemName] = useState('');
  const [offlineItemQty, setOfflineItemQty] = useState('');
  const [offlineItemUnit, setOfflineItemUnit] = useState('packet');

  const pressStartRef = useRef<number>(0);

  const activeList = useMemo(
    () => lists.find((l) => l.id === activeListId) ?? lists[0],
    [lists, activeListId]
  );
  const items = activeList?.items ?? [];

  const updateActiveListItems = useCallback(
    (updater: StockItem[] | ((prev: StockItem[]) => StockItem[])) => {
      setLists((prevLists) => {
        const targetId =
          prevLists.some((l) => l.id === activeListId)
            ? activeListId
            : prevLists[0]?.id;
        return prevLists.map((list) => {
          if (list.id !== targetId) return list;
          const nextItems =
            typeof updater === 'function' ? updater(list.items) : updater;
          return { ...list, items: nextItems };
        });
      });
    },
    [activeListId]
  );

  useEffect(() => {
    saveLists(lists);
  }, [lists]);

  useEffect(() => {
    saveActiveListId(activeListId);
  }, [activeListId]);

  useEffect(() => {
    saveDemoFlag(demoMode);
  }, [demoMode]);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatusInfo) => setAuthStatus(data))
      .catch(() => setAuthStatus({ initialized: false, usesEnvPasscode: false }));
  }, []);

  useEffect(() => {
    return () => {
      recorderRef.current?.abort();
    };
  }, []);

  const sendToAgent = useCallback(
    async (input: { transcript?: string; audioBase64?: string; audioMimeType?: string }) => {
      const cleanTranscript = input.transcript?.trim() || '';
      const hasAudio = Boolean(input.audioBase64?.trim());
      if (!cleanTranscript && !hasAudio) {
        setNoticeError('Speak or type an item name (e.g. "Maida is over").');
        return;
      }

      if (!navigator.onLine) {
        setNoticeError(
          'You are offline. Voice agent needs internet — you can still add items manually below.'
        );
        return;
      }

      if (cleanTranscript) {
        setHeardText(cleanTranscript);
        setEditDraft(cleanTranscript);
      }
      setNoticeError(null);
      setIsProcessing(true);

      const payload: AgentRequest = {
        transcript: cleanTranscript || undefined,
        audioBase64: input.audioBase64,
        audioMimeType: input.audioMimeType,
        items,
        language,
        settings,
        summaryShown,
        pendingClarification: clarification,
        pendingClearConfirmation: pendingClearConfirm,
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
        if (res.status === 401) {
          setAuthToken('');
          setAuthMode('login');
          setNoticeError('Session expired. Please sign in again.');
          return;
        }
        const data = (await res.json()) as AgentResponse;

        if (data.heard_transcript) {
          setHeardText(data.heard_transcript);
          setEditDraft(data.heard_transcript);
        }

        if (Array.isArray(data.list)) {
          updateActiveListItems(data.list);
        }
        if (typeof data.summary_shown === 'boolean') {
          setSummaryShown(data.summary_shown);
        }
        setPendingClearConfirm(Boolean(data.pending_clear_confirmation));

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
          setScreen('summary');
        } else if (data.summary_shown && !summaryShown) {
          setScreen('summary');
        }

        if (data.error) {
          setNoticeError(data.error);
        }
      } catch {
        setNoticeError('Could not reach the voice agent. Check your connection.');
      } finally {
        setIsProcessing(false);
      }
    },
    [
      authToken,
      clarification,
      items,
      language,
      pendingClearConfirm,
      settings,
      summaryShown,
      updateActiveListItems,
    ]
  );

  const stopAndSendRecording = useCallback(async () => {
    setIsRecording(false);
    setTapLockedRecording(false);
    playFeedbackBeep('stop');
    try {
      const recorded = await recorderRef.current!.stop();
      await sendToAgent({
        audioBase64: recorded.audioBase64,
        audioMimeType: recorded.audioMimeType,
      });
    } catch (err) {
      setNoticeError(
        err instanceof Error
          ? err.message
          : 'Could not hear clearly. Tap mic and speak again or type below.'
      );
    }
  }, [sendToAgent]);

  const handleMicPointerDown = async () => {
    if (isProcessing) return;
    if (!micSupported) {
      setShowTypeBox(true);
      setNoticeError('Microphone recording is not supported in this browser. Use the type box below.');
      return;
    }

    if (isRecording) {
      await stopAndSendRecording();
      return;
    }

    setIsEditingHeard(false);
    setNoticeError(null);
    setHeardText('');
    pressStartRef.current = Date.now();

    try {
      await recorderRef.current!.start();
      setIsRecording(true);
      setTapLockedRecording(false);
      playFeedbackBeep('start');
    } catch {
      setIsRecording(false);
      setShowTypeBox(true);
      setNoticeError('Microphone permission blocked. Allow mic access or type below.');
    }
  };

  const handleMicPointerUp = async () => {
    if (!isRecording || tapLockedRecording) return;
    const heldMs = Date.now() - pressStartRef.current;
    if (heldMs >= 450) {
      await stopAndSendRecording();
    } else {
      // Quick tap keeps recording open until user taps the mic button again to send
      setTapLockedRecording(true);
    }
  };

  const handleCancelRecording = () => {
    recorderRef.current?.abort();
    setIsRecording(false);
    setTapLockedRecording(false);
  };

  const handleSwitchList = (listId: string) => {
    setActiveListId(listId);
    setSummaryShown(false);
    setPendingClearConfirm(false);
    setWhatsappUrl(null);
    setWhatsappMessage(null);
    setClarification(null);
    setNoticeError(null);
  };

  const handleCreateNewList = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newListName.trim();
    if (!clean) return;
    const newList: StockList = {
      id: `list-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      items: [],
      createdAt: new Date().toISOString(),
    };
    setLists((prev) => [newList, ...prev]);
    setActiveListId(newList.id);
    setNewListName('');
    setIsCreatingList(false);
    setSummaryShown(false);
  };

  const handleDeleteActiveList = () => {
    if (lists.length <= 1 || !activeList) return;
    const remaining = lists.filter((l) => l.id !== activeList.id);
    setLists(remaining);
    setActiveListId(remaining[0].id);
    setSummaryShown(false);
  };

  const handleQuickCatalogAdd = (itemName: string, defaultUnit: string) => {
    const now = new Date().toISOString();
    updateActiveListItems((prev) => {
      const idx = prev.findIndex(
        (it) => it.name.toLowerCase() === itemName.toLowerCase()
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          asked_count: updated[idx].asked_count + 1,
          updatedAt: now,
        };
        return updated;
      }
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: itemName,
          unit: defaultUnit,
          reason: 'out_of_stock',
          asked_count: 1,
          updatedAt: now,
        },
        ...prev,
      ];
    });
    setReplyText(`Added ${itemName} to ${activeList?.name || 'list'}.`);
  };

  const handleToggleDemo = () => {
    const next = !demoMode;
    setDemoMode(next);
    if (next) {
      updateActiveListItems(DEMO_SAMPLE_ITEMS.map((it) => ({ ...it })));
      setNoticeError(null);
      setReplyText('Demo ready. Tap any sentence or speak.');
    }
  };

  const handleDemoSentence = (text: string) => {
    setHeardText(text);
    setEditDraft(text);
    setIsEditingHeard(false);
    sendToAgent({ transcript: text });
  };

  const handleEditOpen = () => {
    setEditDraft(heardText);
    setIsEditingHeard(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    setIsEditingHeard(false);
    setHeardText(trimmed);
    sendToAgent({ transcript: trimmed });
  };

  const handlePhirSeBolo = () => {
    setHeardText('');
    setIsEditingHeard(false);
    setReplyText('Tap or hold the mic and speak again.');
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = typedInput.trim();
    if (!val) return;
    setHeardText(val);
    setTypedInput('');
    sendToAgent({ transcript: val });
  };

  const handleManualOfflineAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = offlineItemName.trim();
    if (!raw) return;
    const name = normalizeItemName(raw);
    const qtyNum = Number(offlineItemQty);
    const qty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : undefined;
    const now = new Date().toISOString();

    updateActiveListItems((prev) => {
      const idx = prev.findIndex((it) => it.name.toLowerCase() === name.toLowerCase());
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          asked_count: updated[idx].asked_count + 1,
          quantity: qty ?? updated[idx].quantity,
          unit: offlineItemUnit || updated[idx].unit,
          updatedAt: now,
        };
        return updated;
      }
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name,
          quantity: qty,
          unit: offlineItemUnit,
          reason: 'out_of_stock',
          asked_count: 1,
          updatedAt: now,
        },
        ...prev,
      ];
    });
    setOfflineItemName('');
    setOfflineItemQty('');
  };

  const adjustItemQuantity = (id: string, delta: number) => {
    updateActiveListItems((prev) =>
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

  const removeItemById = (id: string) => {
    updateActiveListItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleOpenSummary = () => {
    setSummaryShown(true);
    setWhatsappUrl(null);
    setWhatsappMessage(null);
    setScreen('summary');
  };

  const handleClearTodayList = () => {
    const nextHistory = appendHistorySnapshot(items, activeList?.name);
    setHistory(nextHistory);
    updateActiveListItems([]);
    setSummaryShown(false);
    setWhatsappUrl(null);
    setWhatsappMessage(null);
    setScreen('home');
  };

  const handleSaveSettings = (next: ShopSettings) => {
    setSettings(next);
    saveSettings(next);
    setLanguage(next.defaultLanguage);
  };

  const handleClarificationSelect = (option: string) => {
    setClarification(null);
    const followUp = `${option} is over`;
    setHeardText(followUp);
    sendToAgent({ transcript: followUp });
  };

  const handleAuthenticated = (payload: AuthSuccessPayload) => {
    setAuthToken(payload.token);
    setAuthMode('owner');
    setScreen('home');
    setNoticeError(null);
    if (payload.session.phone && !settings.ownerPhone) {
      const next = { ...settings, ownerPhone: payload.session.phone };
      setSettings(next);
      saveSettings(next);
    }
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data: AuthStatusInfo) => setAuthStatus(data))
      .catch(() => {});
  };

  const handleEnterDemo = (payload: AuthSuccessPayload) => {
    setAuthToken(payload.token);
    setAuthMode('demo');
  };

  const handleSignOut = () => {
    recorderRef.current?.abort();
    setIsRecording(false);
    setTapLockedRecording(false);
    setAuthToken('');
    setAuthMode('login');
    setScreen('home');
  };

  const catalogItemsInCategory = useMemo(
    () => KIRANA_CATALOG.filter((entry) => entry.category === selectedCategory),
    [selectedCategory]
  );

  if (authMode === 'login') {
    return (
      <LoginView
        authStatus={authStatus}
        onAuthenticated={handleAuthenticated}
        onEnterDemo={handleEnterDemo}
      />
    );
  }

  if (authMode === 'demo') {
    return <DemoView authToken={authToken} onBackToLogin={handleSignOut} />;
  }

  return (
    <div className="min-h-screen bg-[#FFF8EF] text-[#1F2933] flex flex-col">
      {/* Compact Top App Bar (<= 56px) */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#1F2933]/10 bg-[#FFF8EF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="text-xl font-bold tracking-tight text-[#1F2933] whitespace-nowrap shrink-0"
          >
            Maal Mangao
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#6B7280]">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className={`whitespace-nowrap shrink-0 hover:text-[#1F2933] ${
                screen === 'home' ? 'text-[#D9480F] underline underline-offset-4' : ''
              }`}
            >
              Counter
            </button>
            <button
              type="button"
              onClick={handleOpenSummary}
              className={`whitespace-nowrap shrink-0 hover:text-[#1F2933] ${
                screen === 'summary' ? 'text-[#D9480F] underline underline-offset-4' : ''
              }`}
            >
              Evening Summary
            </button>
            <button
              type="button"
              onClick={() => setScreen('settings')}
              className={`whitespace-nowrap shrink-0 hover:text-[#1F2933] ${
                screen === 'settings' ? 'text-[#D9480F] underline underline-offset-4' : ''
              }`}
            >
              Settings
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleOpenSummary}
              className="hidden md:inline-flex min-h-[44px] items-center gap-2 rounded-[18px] bg-[#D9480F] px-4 py-2 text-sm font-bold text-white shadow-xs hover:bg-[#B83B0A] whitespace-nowrap shrink-0"
            >
              <ClipboardList className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Summary</span>
              <span className="tabular-nums opacity-90">({items.length})</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[18px] bg-white px-3 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Gentle Offline Notice */}
      {!isOnline && (
        <div className="border-b border-[#D9480F]/20 bg-[#D9480F]/10 px-4 py-2.5 text-center text-sm font-semibold text-[#1F2933]">
          <div className="mx-auto flex max-w-4xl items-center justify-center gap-2">
            <WifiOff className="h-4 w-4 text-[#D9480F] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Offline mode — Voice agent needs internet. You can still view and add notes below.
            </span>
          </div>
        </div>
      )}

      {screen === 'summary' && (
        <SummaryView
          items={items}
          listName={activeList?.name}
          settings={settings}
          authToken={authToken}
          whatsappUrlOverride={whatsappUrl}
          whatsappMessageOverride={whatsappMessage}
          onUpdateSettings={(next) => {
            handleSaveSettings(next);
            setWhatsappUrl(null);
            setWhatsappMessage(null);
          }}
          onBack={() => setScreen('home')}
          onOpenSettings={() => setScreen('settings')}
          onClearList={handleClearTodayList}
          onMarkSent={() => setHistory(appendHistorySnapshot(items, activeList?.name))}
        />
      )}

      {screen === 'settings' && (
        <SettingsView
          settings={settings}
          history={history}
          onSave={handleSaveSettings}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'home' && (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-28 sm:px-6 lg:py-8 md:pb-10">
          {/* Workspace Toolbar: Language Selector + Type + Demo Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Voice language">
              {LANGUAGES.map((lang) => {
                const active = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    className={`min-h-[48px] rounded-[18px] px-3.5 py-2 text-base font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D9480F] text-white shadow-sm'
                        : 'bg-white text-[#1F2933] shadow-xs hover:bg-stone-50'
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTypeBox((v) => !v)}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-[18px] bg-white px-4 py-2 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
              >
                <Keyboard className="h-4 w-4 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                <span>{showTypeBox ? 'Hide Type' : 'Type'}</span>
              </button>
              <button
                type="button"
                aria-pressed={demoMode}
                onClick={handleToggleDemo}
                className={`min-h-[48px] rounded-[18px] px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  demoMode
                    ? 'bg-[#2F9E44] text-white shadow-sm'
                    : 'bg-white text-[#1F2933] shadow-xs hover:bg-stone-50'
                }`}
              >
                {demoMode ? 'Demo: ON' : 'Demo'}
              </button>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* LEFT: Voice Console (Gemini Audio Capture, Zero TTS) */}
            <section className="lg:col-span-5 space-y-5">
              {/* Large Orange Microphone with Soft Glowing Rings */}
              <div className="card-soft p-6 text-center">
                <p className="text-sm font-semibold text-[#6B7280]">
                  {isRecording
                    ? tapLockedRecording
                      ? 'Listening... Tap mic again to add item'
                      : 'Sun rahe hain... Release or tap to send'
                    : isProcessing
                      ? 'Gemini samajh raha hai...'
                      : 'Tap or Hold & Speak any item'}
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
                        disabled={isProcessing}
                        aria-label={isRecording ? 'Stop and send voice' : 'Tap or hold and speak'}
                        className={`relative flex h-36 w-36 select-none flex-col items-center justify-center rounded-full text-white shadow-[0_14px_30px_-6px_rgba(217,72,15,0.55)] transition-transform active:scale-95 touch-none disabled:opacity-70 ${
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
                        <span className="mt-2 text-base font-bold leading-tight">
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
                    <span>Cancel recording</span>
                  </button>
                )}

                <p className="mt-4 text-sm font-medium text-[#6B7280]">
                  Say anything: &ldquo;Maida is over&rdquo;, &ldquo;Parle-G khatam&rdquo;, or &ldquo;ಅಕ್ಕಿ ಖಾಲಿ&rdquo;
                </p>

                {!micSupported && (
                  <div className="mt-4 rounded-[18px] bg-[#FFF8EF] p-3.5 text-left text-sm font-semibold text-[#1F2933]">
                    Microphone recording is not supported in this browser. Use the typed box below — it talks to the exact same Gemini agent.
                  </div>
                )}
              </div>

              {/* Heard Transcript Preview + Edit / Retry */}
              {(heardText || isEditingHeard) && (
                <div className="card-soft p-5">
                  <p className="text-xs font-semibold text-[#6B7280]">What was heard</p>
                  {isEditingHeard ? (
                    <form onSubmit={handleEditSubmit} className="mt-2 space-y-3">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="min-h-[56px] w-full rounded-[20px] border border-[#D9480F] bg-[#FFF8EF] px-4 text-xl font-bold text-[#1F2933] focus:outline-none"
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="min-h-[56px] flex-1 inline-flex items-center justify-center gap-2 rounded-[20px] bg-[#D9480F] px-4 text-base font-bold text-white hover:bg-[#B83B0A]"
                        >
                          <Check className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                          <span>Send</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingHeard(false)}
                          className="min-h-[56px] rounded-[20px] bg-[#FFF8EF] px-4 text-base font-semibold text-[#6B7280]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className="mt-1.5 text-2xl font-bold leading-snug text-[#1F2933]">
                        &ldquo;{heardText}&rdquo;
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={handleEditOpen}
                          className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-[20px] bg-[#FFF8EF] px-4 text-base font-semibold text-[#1F2933] hover:bg-stone-100"
                        >
                          <Edit3 className="h-5 w-5 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePhirSeBolo}
                          className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-[20px] bg-[#FFF8EF] px-4 text-base font-semibold text-[#1F2933] hover:bg-stone-100"
                        >
                          <RotateCcw className="h-5 w-5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                          <span>Phir se bolo</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Agent Note Card (Text-only, zero TTS) */}
              {replyText && (
                <div className="card-soft p-5">
                  <p className="text-xs font-semibold text-[#2F9E44]">Maal Mangao</p>
                  <p className="mt-1 text-2xl font-bold leading-snug text-[#1F2933]">
                    {replyText}
                  </p>
                </div>
              )}

              {/* Notice / Error */}
              {noticeError && (
                <div className="rounded-[20px] border border-[#D9480F]/30 bg-white px-4 py-3 text-sm font-semibold text-[#D9480F] shadow-xs">
                  {noticeError}
                </div>
              )}

              {/* Typed Fallback Input */}
              {showTypeBox && (
                <form onSubmit={handleTypedSubmit} className="card-soft p-4">
                  <label htmlFor="typed-fallback" className="block text-sm font-semibold text-[#6B7280]">
                    Type any item in Hindi, Kannada, or English
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="typed-fallback"
                      type="text"
                      value={typedInput}
                      onChange={(e) => setTypedInput(e.target.value)}
                      placeholder="e.g. Maida is over / Maggi khatam hai"
                      className="min-h-[56px] flex-1 rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-base text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isProcessing || !typedInput.trim()}
                      aria-label="Send typed message"
                      className="min-h-[56px] min-w-[56px] inline-flex items-center justify-center rounded-[20px] bg-[#D9480F] px-5 text-base font-bold text-white hover:bg-[#B83B0A] disabled:opacity-50"
                    >
                      <Send className="h-5 w-5" strokeWidth={1.75} />
                    </button>
                  </div>
                </form>
              )}

              {/* Demo Mode Quick Tests */}
              {demoMode && (
                <div className="card-soft p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold text-[#1F2933]">Demo Quick Tests</h2>
                    <span className="text-xs font-semibold text-[#2F9E44]">Runs real agent</span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {DEMO_SENTENCES.map((demo) => (
                      <button
                        key={demo.text}
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleDemoSentence(demo.text)}
                        className="min-h-[56px] rounded-[20px] bg-[#FFF8EF] px-4 py-2.5 text-left hover:bg-[#D9480F]/10 disabled:opacity-50 transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#D9480F]">{demo.label}</div>
                        <div className="text-sm font-bold text-[#1F2933] truncate">{demo.text}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* RIGHT: Plenty of Stock Lists + Quick Kirana Catalog + Items */}
            <section className="lg:col-span-7 space-y-4">
              {/* Multiple Lists Switcher */}
              <div className="card-soft p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-sm font-bold text-[#1F2933]">
                      Your Stock Lists ({lists.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCatalogDrawer((v) => !v)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[16px] bg-[#FFF8EF] px-3.5 py-1.5 text-sm font-semibold text-[#1F2933] hover:bg-stone-100"
                    >
                      <span>{showCatalogDrawer ? 'Hide Kirana Items' : 'Browse Kirana Items'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCreatingList((v) => !v)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[16px] bg-[#D9480F]/10 px-3.5 py-1.5 text-sm font-bold text-[#D9480F] hover:bg-[#D9480F]/15"
                    >
                      <FolderPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>New List</span>
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {lists.map((list) => {
                    const isActive = list.id === activeList?.id;
                    return (
                      <button
                        key={list.id}
                        type="button"
                        onClick={() => handleSwitchList(list.id)}
                        className={`min-h-[48px] inline-flex items-center gap-2 rounded-[18px] px-4 py-2 text-sm font-semibold transition-colors ${
                          isActive
                            ? 'bg-[#D9480F] text-white shadow-sm'
                            : 'bg-[#FFF8EF] text-[#1F2933] hover:bg-stone-100'
                        }`}
                      >
                        <span>{list.name}</span>
                        <span
                          className={`tabular-nums text-xs font-bold ${
                            isActive ? 'text-white/90' : 'text-[#6B7280]'
                          }`}
                        >
                          ({list.items.length})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isCreatingList && (
                  <form onSubmit={handleCreateNewList} className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      placeholder="List name (e.g. Bakery Order, Weekly Dal)"
                      className="min-h-[52px] flex-1 rounded-[18px] border border-stone-200 bg-[#FFF8EF] px-4 text-base text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={!newListName.trim()}
                      className="min-h-[52px] rounded-[18px] bg-[#D9480F] px-5 text-sm font-bold text-white hover:bg-[#B83B0A] disabled:opacity-50"
                    >
                      Create List
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingList(false);
                        setNewListName('');
                      }}
                      className="min-h-[52px] rounded-[18px] bg-[#FFF8EF] px-4 text-sm font-semibold text-[#6B7280]"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>

              {/* Quick Kirana Catalog Picker (135+ items across categories) */}
              {showCatalogDrawer && (
                <div className="card-soft p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#1F2933]">
                      Tap any item to add to &ldquo;{activeList?.name}&rdquo;
                    </h2>
                    <span className="text-xs font-medium text-[#6B7280]">
                      {KIRANA_CATALOG.length} staples
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {KIRANA_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[42px] rounded-[14px] px-3 py-1.5 text-xs font-bold transition-colors ${
                          selectedCategory === cat
                            ? 'bg-[#1F2933] text-white'
                            : 'bg-[#FFF8EF] text-[#6B7280] hover:text-[#1F2933]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {catalogItemsInCategory.map((entry) => (
                      <button
                        key={entry.name}
                        type="button"
                        onClick={() => handleQuickCatalogAdd(entry.name, entry.defaultUnit)}
                        className="min-h-[52px] flex items-center justify-between gap-2 rounded-[16px] bg-[#FFF8EF] px-3.5 py-2 text-left text-sm font-semibold text-[#1F2933] hover:bg-[#D9480F]/10"
                      >
                        <span className="truncate">{entry.name}</span>
                        <Plus className="h-4 w-4 text-[#D9480F] shrink-0" strokeWidth={2} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Active List Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#1F2933]">
                    {activeList?.name || "Today's Out-of-Stock List"}
                  </h1>
                  <p className="text-sm font-medium text-[#6B7280]">
                    {items.length} {items.length === 1 ? 'item' : 'items'} noted · Voice adds to this list
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {lists.length > 1 && activeList?.id !== 'list-today' && (
                    <button
                      type="button"
                      onClick={handleDeleteActiveList}
                      className="min-h-[56px] inline-flex items-center gap-1.5 rounded-[20px] bg-white px-4 py-3 text-sm font-semibold text-[#D9480F] shadow-xs hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Delete List</span>
                    </button>
                  )}
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={handleOpenSummary}
                      className="min-h-[56px] inline-flex items-center gap-2 rounded-[20px] bg-[#2F9E44] px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-[#278539]"
                    >
                      <Send className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Evening Summary</span>
                    </button>
                  )}
                </div>
              </div>

              {items.length === 0 ? (
                <div className="card-soft p-8 text-center">
                  <p className="text-xl font-bold text-[#1F2933]">
                    No items in &ldquo;{activeList?.name}&rdquo; yet
                  </p>
                  <p className="mt-2 text-base text-[#6B7280]">
                    Tap or hold the orange mic and say what finished — e.g. &ldquo;Maida is over&rdquo;, &ldquo;Parle-G khatam&rdquo;, or &ldquo;ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="card-soft flex flex-wrap items-center justify-between gap-4 px-5 py-4 min-h-[76px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <h2 className="text-xl font-bold text-[#1F2933]">{item.name}</h2>
                          <span className="text-sm font-bold text-[#D9480F] tabular-nums">
                            {item.asked_count}× asked
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-[#6B7280]">
                          {item.quantity
                            ? `${item.quantity} ${item.unit || ''}`.trim()
                            : item.unit || 'Qty not set'}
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

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustItemQuantity(item.id, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-[18px] bg-[#FFF8EF] text-[#1F2933] hover:bg-stone-200"
                        >
                          <Minus className="h-5 w-5" strokeWidth={1.75} />
                        </button>
                        <span className="min-w-[44px] text-center text-lg font-bold text-[#1F2933] tabular-nums">
                          {item.quantity ?? 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustItemQuantity(item.id, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-[18px] bg-[#FFF8EF] text-[#1F2933] hover:bg-stone-200"
                        >
                          <Plus className="h-5 w-5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItemById(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-[18px] bg-red-50 text-[#D9480F] hover:bg-red-100"
                        >
                          <Trash2 className="h-5 w-5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Offline / Manual Add Note Bar */}
              <form onSubmit={handleManualOfflineAdd} className="card-soft p-4">
                <p className="text-sm font-semibold text-[#6B7280]">Quick manual note (works offline)</p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    placeholder="Item (e.g. Maida, Atta, Maggi)"
                    value={offlineItemName}
                    onChange={(e) => setOfflineItemName(e.target.value)}
                    className="min-h-[56px] sm:col-span-6 rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-base text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Qty"
                    value={offlineItemQty}
                    onChange={(e) => setOfflineItemQty(e.target.value)}
                    className="min-h-[56px] sm:col-span-2 rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-3 text-base text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />
                  <select
                    aria-label="Unit"
                    value={offlineItemUnit}
                    onChange={(e) => setOfflineItemUnit(e.target.value)}
                    className="min-h-[56px] sm:col-span-2 rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-2 text-base text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  >
                    <option value="packet">packet</option>
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                    <option value="bori">bori</option>
                    <option value="peti">peti</option>
                    <option value="dozen">dozen</option>
                  </select>
                  <button
                    type="submit"
                    disabled={!offlineItemName.trim()}
                    className="min-h-[56px] sm:col-span-2 rounded-[20px] bg-[#D9480F] px-4 text-base font-bold text-white hover:bg-[#B83B0A] disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              </form>
            </section>
          </div>
        </main>
      )}

      {/* Simple Bottom Navigation Bar on Mobile (390x844px) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 border-t border-[#1F2933]/10 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto grid h-full max-w-md grid-cols-3 items-center px-2">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              screen === 'home' ? 'text-[#D9480F]' : 'text-[#6B7280]'
            }`}
          >
            <Mic className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Counter</span>
          </button>
          <button
            type="button"
            onClick={handleOpenSummary}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              screen === 'summary' ? 'text-[#D9480F]' : 'text-[#6B7280]'
            }`}
          >
            <ClipboardList className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Summary ({items.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setScreen('settings')}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              screen === 'settings' ? 'text-[#D9480F]' : 'text-[#6B7280]'
            }`}
          >
            <Settings className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </nav>

      {/* Clarification Modal */}
      {clarification && (
        <ClarificationModal
          clarification={clarification}
          isBusy={isProcessing}
          onSelectOption={handleClarificationSelect}
          onDismiss={() => setClarification(null)}
        />
      )}
    </div>
  );
}
