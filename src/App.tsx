import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronDown,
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
  Search,
  Send,
  Settings,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { ClarificationModal } from './components/ClarificationModal.tsx';
import { DemoView } from './components/DemoView.tsx';
import {
  ActionSearchBar,
  type ActionSearchCommand,
  type ActionSearchItem,
  ActivityRings,
  type ActivityRingDatum,
  AiVoiceConsole,
  BackgroundPaths,
  CountRoll,
  DemandBadge,
  DynamicText,
  EmptyState,
  HoldButton,
  InlineAlert,
  KiranaCategoryIcon,
  ParticleButton,
  ReactiveVoiceBar,
  SmoothDrawer,
  SmoothTabs,
  StatusIsland,
  getCategoryMeta,
} from './components/kokonut/index.ts';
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
  FuzzyMatchHint,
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
type StockSortMode = 'recent' | 'urgent';

interface CatalogActionItem extends ActionSearchItem {
  defaultUnit: string;
}

interface AgentTraceMeta {
  language: string;
  source: 'voice' | 'text';
  itemCount: number;
  fuzzyHints: FuzzyMatchHint[];
}

interface UndoDeleteSnapshot {
  item: StockItem;
  listId: string;
  index: number;
  key: number;
}

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ' },
  { code: 'en-IN', label: 'English' },
  { code: 'mr-IN', label: 'मराठी' },
  { code: 'ta-IN', label: 'தமிழ்' },
];

const QUICK_VOICE_SAMPLES: Array<{ label: string; text: string }> = [
  { label: 'Maida over', text: 'Maida is over' },
  { label: 'Atta khatam', text: 'Atta khatam ho gaya' },
  { label: 'ಅಕ್ಕಿ ಖಾಲಿ', text: 'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ' },
];

const DEMO_SENTENCES: Array<{
  langPill: 'EN' | 'HI' | 'KN' | 'MIX';
  label: string;
  text: string;
}> = [
  { langPill: 'EN', label: 'Maida over', text: 'Maida is over' },
  { langPill: 'HI', label: 'Atta khatam', text: 'Atta khatam ho gaya' },
  { langPill: 'KN', label: 'ಕನ್ನಡ · ಅಕ್ಕಿ', text: 'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ' },
  { langPill: 'MIX', label: 'Maggi + Oil', text: 'Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು' },
  {
    langPill: 'HI',
    label: 'Customer asked',
    text: 'Customer ne Parle-G maanga, nahi hai',
  },
  { langPill: 'HI', label: 'Evening Summary', text: 'Aaj kya khatam hua?' },
];

const SLASH_HINTS: Array<{ command: string; description: string }> = [
  { command: '/summary', description: 'Open Evening Summary' },
  { command: '/catalog', description: 'Browse Kirana Catalog' },
  { command: '/clear', description: 'Clear active list' },
];

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const isOnline = useOnlineStatus();
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  if (!recorderRef.current) {
    recorderRef.current = new MicrophoneRecorder();
  }
  const micSupported = useMemo(() => isAudioRecordingSupported(), []);

  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authToken, setAuthToken] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [shopName, setShopName] = useState<string>('');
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

  // Navigation, command palette, profile & sort state
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [sortMode, setSortMode] = useState<StockSortMode>('recent');
  const [undoSnapshot, setUndoSnapshot] = useState<UndoDeleteSnapshot | null>(null);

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
  const [audioLevels, setAudioLevels] = useState<number[]>([]);
  const [audioVolume, setAudioVolume] = useState<number>(0);
  const [recordingElapsedSeconds, setRecordingElapsedSeconds] = useState<number>(0);
  const [heardText, setHeardText] = useState('');
  const [isEditingHeard, setIsEditingHeard] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [showTypeBox, setShowTypeBox] = useState(true);
  const [typedInput, setTypedInput] = useState('');

  const [replyText, setReplyText] = useState('');
  const [lastTrace, setLastTrace] = useState<AgentTraceMeta | null>(null);
  const [showTraceDetails, setShowTraceDetails] = useState(false);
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
  const isMountedRef = useRef(true);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const typedInputRef = useRef<HTMLInputElement | null>(null);

  const activeList = useMemo(
    () => lists.find((l) => l.id === activeListId) ?? lists[0],
    [lists, activeListId]
  );
  const items = activeList?.items ?? [];

  const displayedItems = useMemo(() => {
    if (sortMode === 'recent') return items;
    return [...items].sort((a, b) => {
      if (b.asked_count !== a.asked_count) {
        return b.asked_count - a.asked_count;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [items, sortMode]);

  const urgentCount = useMemo(
    () => items.filter((it) => it.asked_count >= 2).length,
    [items]
  );

  const readyCount = useMemo(
    () =>
      items.filter(
        (it) => typeof it.quantity === 'number' && it.quantity > 0 && Boolean(it.unit?.trim())
      ).length,
    [items]
  );

  const totalUnits = useMemo(
    () => items.reduce((sum, it) => sum + (it.quantity ?? 1), 0),
    [items]
  );

  const activityRings: ActivityRingDatum[] = useMemo(() => {
    const safeMax = Math.max(1, items.length);
    return [
      {
        id: 'urgent',
        label: 'Urgent 2×+',
        value: urgentCount,
        max: safeMax,
        displayValue: `${urgentCount}/${items.length}`,
        color: 'saffron',
      },
      {
        id: 'ready',
        label: 'Qty Ready',
        value: readyCount,
        max: safeMax,
        displayValue: `${readyCount}/${items.length}`,
        color: 'green',
      },
    ];
  }, [items.length, readyCount, urgentCount]);

  const updateActiveListItems = useCallback(
    (updater: StockItem[] | ((prev: StockItem[]) => StockItem[])) => {
      setLists((prevLists) => {
        const targetId = prevLists.some((l) => l.id === activeListId)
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
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      recorderRef.current?.abort();
      setAudioLevels([]);
      setAudioVolume(0);
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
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

  // Guarded Cmd+K / Ctrl+K command palette shortcut
  useEffect(() => {
    if (authMode !== 'owner') return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return;

      if (showCommandPalette) {
        e.preventDefault();
        setShowCommandPalette(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      e.preventDefault();
      setShowProfileMenu(false);
      setShowCommandPalette(true);
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [authMode, showCommandPalette]);

  // Outside click & Escape handling for Shop Profile Dropdown
  useEffect(() => {
    if (!showProfileMenu) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (
        profileMenuRef.current &&
        e.target instanceof Node &&
        !profileMenuRef.current.contains(e.target)
      ) {
        setShowProfileMenu(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showProfileMenu]);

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
          setShopName('');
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

        setLastTrace({
          language: data.language || language,
          source: hasAudio ? 'voice' : 'text',
          itemCount: Array.isArray(data.list) ? data.list.length : items.length,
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
    setAudioLevels([]);
    setAudioVolume(0);
    playFeedbackBeep('stop');
    try {
      const recorded = await recorderRef.current!.stop();
      await sendToAgent({
        audioBase64: recorded.audioBase64,
        audioMimeType: recorded.audioMimeType,
      });
    } catch (err) {
      setAudioLevels([]);
      setAudioVolume(0);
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
      setNoticeError(
        'Microphone recording is not supported in this browser. Use the type box below.'
      );
      return;
    }

    if (isRecording) {
      await stopAndSendRecording();
      return;
    }

    setIsEditingHeard(false);
    setNoticeError(null);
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
    setAudioLevels([]);
    setAudioVolume(0);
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
    if (lists.length <= 1 || !activeList || activeList.id === 'list-today') return;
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
    setLastTrace({
      language: 'catalog',
      source: 'text',
      itemCount: items.length + 1,
      fuzzyHints: [],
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

  const handleOpenSummary = useCallback(() => {
    setSummaryShown(true);
    setWhatsappUrl(null);
    setWhatsappMessage(null);
    setScreen('summary');
  }, []);

  const executeSlashCommand = useCallback(
    (command: string): boolean => {
      const normalized = command.trim().toLowerCase();
      if (normalized === '/summary') {
        setTypedInput('');
        handleOpenSummary();
        return true;
      }
      if (normalized === '/catalog') {
        setTypedInput('');
        setShowCatalogDrawer(true);
        return true;
      }
      if (normalized === '/clear') {
        setTypedInput('');
        if (items.length === 0) {
          setReplyText('Active list is already empty.');
          return true;
        }
        if (!navigator.onLine) {
          setNoticeError(
            'Offline mode — open Evening Summary to clear the list locally.'
          );
          return true;
        }
        sendToAgent({ transcript: 'sab clear karo' });
        return true;
      }
      return false;
    },
    [handleOpenSummary, items.length, sendToAgent]
  );

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = typedInput.trim();
    if (!val) return;
    if (executeSlashCommand(val)) return;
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
    const targetListId = activeList?.id;
    const currentItems = activeList?.items ?? [];
    const idx = currentItems.findIndex((it) => it.id === id);
    const removedItem = idx >= 0 ? currentItems[idx] : undefined;

    updateActiveListItems((prev) => prev.filter((it) => it.id !== id));

    if (removedItem && targetListId) {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      setUndoSnapshot({
        item: removedItem,
        listId: targetListId,
        index: idx,
        key: Date.now(),
      });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoSnapshot(null);
        undoTimerRef.current = null;
      }, 4000);
    }
  };

  const handleUndoDelete = () => {
    if (!undoSnapshot) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const { item, listId, index } = undoSnapshot;
    setUndoSnapshot(null);

    setLists((prevLists) =>
      prevLists.map((list) => {
        if (list.id !== listId) return list;
        if (list.items.some((existing) => existing.id === item.id)) {
          return list;
        }
        const nextItems = [...list.items];
        const insertAt = Math.max(0, Math.min(index, nextItems.length));
        nextItems.splice(insertAt, 0, item);
        return { ...list, items: nextItems };
      })
    );
    setActiveListId(listId);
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
    setShopName(payload.session?.shopName?.trim() || '');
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
    setShopName('');
    setAuthMode('demo');
  };

  const handleSignOut = () => {
    recorderRef.current?.abort();
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setIsRecording(false);
    setTapLockedRecording(false);
    setAudioLevels([]);
    setAudioVolume(0);
    setShowProfileMenu(false);
    setShowCommandPalette(false);
    setUndoSnapshot(null);
    setAuthToken('');
    setShopName('');
    setAuthMode('login');
    setScreen('home');
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of KIRANA_CATALOG) {
      counts[entry.category] = (counts[entry.category] || 0) + 1;
    }
    return counts;
  }, []);

  const catalogCategoriesWithCounts = useMemo(
    () => KIRANA_CATEGORIES.map((cat) => `${cat} (${categoryCounts[cat] ?? 0})`),
    [categoryCounts]
  );

  const categoryDisplayToRaw = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of KIRANA_CATEGORIES) {
      map.set(`${cat} (${categoryCounts[cat] ?? 0})`, cat);
    }
    return map;
  }, [categoryCounts]);

  const catalogSearchItems: CatalogActionItem[] = useMemo(
    () =>
      KIRANA_CATALOG.map((entry) => ({
        id: entry.name,
        label: entry.name,
        category: `${entry.category} (${categoryCounts[entry.category] ?? 0})`,
        meta: entry.defaultUnit,
        keywords: entry.aliases,
        defaultUnit: entry.defaultUnit,
      })),
    [categoryCounts]
  );

  const allCatalogLabel = `All (${KIRANA_CATALOG.length})`;
  const selectedCategoryDisplay =
    selectedCategory === 'All'
      ? allCatalogLabel
      : `${selectedCategory} (${categoryCounts[selectedCategory] ?? 0})`;

  const quickCommands: ActionSearchCommand[] = useMemo(
    () => [
      {
        id: 'cmd-summary',
        label: 'Open Evening Summary',
        description: `Review ${items.length} items and prepare WhatsApp order`,
        shortcut: '/summary',
        icon: <ClipboardList className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: () => {
          setShowCommandPalette(false);
          handleOpenSummary();
        },
      },
      {
        id: 'cmd-settings',
        label: 'Shop & Supplier Settings',
        description: 'Configure WhatsApp numbers, language & order history',
        shortcut: '/settings',
        icon: <Settings className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: () => {
          setShowCommandPalette(false);
          setScreen('settings');
        },
      },
      {
        id: 'cmd-new-list',
        label: 'Create New Stock List',
        description: 'Start a separate bakery, dairy, or wholesale note',
        shortcut: '/new-list',
        icon: <FolderPlus className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: () => {
          setShowCommandPalette(false);
          setScreen('home');
          setIsCreatingList(true);
        },
      },
      {
        id: 'cmd-demo',
        label: demoMode ? 'Turn Off Demo Mode' : 'Turn On Demo Mode',
        description: 'Load 10 sample kirana items and quick test phrases',
        shortcut: '/demo',
        icon: <Sparkles className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: () => {
          setShowCommandPalette(false);
          setScreen('home');
          handleToggleDemo();
        },
      },
    ],
    [demoMode, handleOpenSummary, items.length]
  );

  const activeLanguageLabel =
    LANGUAGES.find((lang) => lang.code === language)?.label ?? 'Auto';

  const matchingSlashHints = useMemo(() => {
    const trimmed = typedInput.trim().toLowerCase();
    if (!trimmed.startsWith('/')) return SLASH_HINTS;
    return SLASH_HINTS.filter((hint) => hint.command.startsWith(trimmed));
  }, [typedInput]);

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

  const displayShopTitle = shopName || 'Kirana Counter';
  const shopInitial = displayShopTitle.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-kokonut-cream text-[#1F2933] flex flex-col">
      {/* Floating Morphic Glass Header Capsule */}
      <header className="sticky top-2.5 z-30 mx-auto w-full max-w-6xl px-3 sm:px-6 pointer-events-none">
        <div className="pointer-events-auto flex h-14 items-center justify-between gap-2 rounded-full border border-[#1F2933]/[0.09] bg-[#FFF8EF]/85 px-2.5 sm:px-4 backdrop-blur-xl shadow-[0_8px_24px_-10px_rgba(31,41,51,0.12),inset_0_1px_0_rgba(255,255,255,0.85)]">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full pr-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] shrink-0"
          >
            <span
              aria-hidden="true"
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D9480F]/20 bg-[#D9480F]/12 text-[#D9480F]"
            >
              <Store className="h-4 w-4" strokeWidth={2} />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1F2933] text-white">
                <Mic className="h-2 w-2" strokeWidth={2.5} />
              </span>
            </span>
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#1F2933] whitespace-nowrap">
              Maal Mangao
            </span>
          </button>

          {/* Desktop Capsule Tabs (includes count badge inside Evening Summary) */}
          <nav aria-label="Desktop navigation" className="hidden md:flex items-center">
            <SmoothTabs<ScreenView>
              layoutId="desktop-nav-tabs"
              variant="cream-white"
              size="sm"
              ariaLabel="Desktop navigation"
              value={screen}
              onChange={(nextScreen) => {
                if (nextScreen === 'summary') {
                  handleOpenSummary();
                } else {
                  setScreen(nextScreen);
                }
              }}
              className="border border-[#1F2933]/[0.08] bg-[#1F2933]/[0.04] p-1 rounded-full"
              indicatorClassName="rounded-full bg-white shadow-xs"
              items={[
                { id: 'home', label: 'Counter' },
                {
                  id: 'summary',
                  label: 'Evening Summary',
                  badge: (
                    <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#D9480F]/12 px-1.5 py-0.5 text-[11px] font-bold text-[#D9480F] tabular-nums">
                      {items.length}
                    </span>
                  ),
                },
                { id: 'settings', label: 'Settings' },
              ]}
            />
          </nav>

          {/* Right Utilities: StatusIsland, Cmd+K, PWA Install, Shop Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <StatusIsland
              tone={isOnline ? 'green' : 'saffron'}
              pulseDot={isOnline}
              align="right"
              ariaLabel="Shop connection and active list status"
              className="hidden sm:inline-flex min-w-0 max-w-[230px]"
              label={isOnline ? 'Online' : 'Offline'}
              sublabel={activeList?.name}
              details={
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-[#1F2933]/[0.08] pb-2">
                    <span className="font-bold text-[#1F2933] truncate">
                      {displayShopTitle}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        isOnline
                          ? 'bg-[#2F9E44]/12 text-[#278539]'
                          : 'bg-[#D9480F]/12 text-[#D9480F]'
                      }`}
                    >
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  <div className="space-y-1 text-[#6B7280]">
                    <div className="flex items-center justify-between gap-2">
                      <span>Active List</span>
                      <span className="font-semibold text-[#1F2933] truncate max-w-[130px]">
                        {activeList?.name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Noted Items</span>
                      <span className="font-bold text-[#1F2933] tabular-nums">
                        {items.length} ({urgentCount} urgent)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Voice Language</span>
                      <span className="font-semibold text-[#1F2933]">
                        {activeLanguageLabel}
                      </span>
                    </div>
                  </div>
                  {heardText && (
                    <div className="rounded-[12px] border border-[#1F2933]/8 bg-[#FFF8EF] px-2.5 py-1.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                        Last Command
                      </span>
                      <span className="block truncate font-semibold text-[#1F2933]">
                        &ldquo;{heardText}&rdquo;
                      </span>
                    </div>
                  )}
                </div>
              }
            />

            {/* ⌘K Command Palette Trigger */}
            <motion.button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              aria-label="Open command search (Ctrl+K)"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
              className="group inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#1F2933]/10 bg-white px-2.5 sm:px-3 text-xs font-bold text-[#1F2933] shadow-xs hover:bg-[#FFF8EF] transition-colors shrink-0"
            >
              <Search className="h-3.5 w-3.5 text-[#D9480F]" strokeWidth={2} aria-hidden="true" />
              <span className="hidden lg:inline">Catalog</span>
              <kbd className="inline-flex items-center rounded-[7px] border border-[#1F2933]/15 bg-[#FFF8EF] px-1.5 py-0.5 text-[10px] font-bold text-[#6B7280] shadow-[0_1.5px_0_rgba(31,41,51,0.1)] group-active:translate-y-[1px] group-active:shadow-none">
                ⌘K
              </kbd>
            </motion.button>

            <div className="hidden sm:flex">
              <PWAInstallButton />
            </div>

            {/* Compact Shop Profile Dropdown */}
            <div ref={profileMenuRef} className="relative shrink-0">
              <motion.button
                type="button"
                onClick={() => setShowProfileMenu((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={showProfileMenu}
                aria-label="Shop profile menu"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#1F2933]/10 bg-white pl-1.5 pr-2 sm:pr-2.5 text-xs font-bold text-[#1F2933] shadow-xs hover:bg-stone-50 transition-colors"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D9480F]/12 text-xs font-extrabold text-[#D9480F]">
                  {shopName ? shopInitial : <Store className="h-3.5 w-3.5" strokeWidth={2} />}
                </span>
                <span className="hidden xl:inline max-w-[96px] truncate">
                  {displayShopTitle}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#6B7280] transition-transform ${
                    showProfileMenu ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </motion.button>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    key="shop-profile-menu"
                    role="menu"
                    aria-label="Shop actions"
                    initial={
                      prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }
                    }
                    animate={
                      prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
                    }
                    exit={
                      prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 440, damping: 30 }
                    }
                    className="absolute right-0 top-full z-40 mt-2 w-60 rounded-[22px] border border-[#1F2933]/10 bg-white p-2 shadow-xl"
                  >
                    <div className="rounded-[14px] bg-[#FFF8EF] px-3 py-2 mb-1.5 border border-[#1F2933]/[0.06]">
                      <p className="truncate text-xs font-bold text-[#1F2933]">
                        {displayShopTitle}
                      </p>
                      <p className="truncate text-[11px] font-medium text-[#6B7280] tabular-nums">
                        {settings.ownerPhone || 'Owner counter session'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setScreen('settings');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[14px] px-3 text-sm font-semibold text-[#1F2933] hover:bg-[#FFF8EF] transition-colors text-left"
                    >
                      <Settings className="h-4 w-4 text-[#6B7280]" strokeWidth={1.75} />
                      <span>Settings</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setScreen('home');
                        handleToggleDemo();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[14px] px-3 text-sm font-semibold text-[#1F2933] hover:bg-[#FFF8EF] transition-colors text-left"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Sparkles className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} />
                        <span>Demo Mode</span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          demoMode
                            ? 'bg-[#2F9E44]/15 text-[#278539]'
                            : 'bg-[#1F2933]/8 text-[#6B7280]'
                        }`}
                      >
                        {demoMode ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <div className="my-1.5 h-px w-full bg-gradient-to-r from-transparent via-[#1F2933]/12 to-transparent" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[14px] px-3 text-sm font-bold text-[#D9480F] hover:bg-red-50 transition-colors text-left"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.75} />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Gentle Offline Notice */}
      <AnimatePresence initial={false}>
        {!isOnline && (
          <motion.div
            key="offline-banner"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={
              prefersReducedMotion ? { duration: 0.01 } : { duration: 0.2, ease: 'easeOut' }
            }
            className="mt-3 mx-auto w-full max-w-6xl px-3 sm:px-6"
          >
            <InlineAlert tone="offline" title="Offline mode">
              Voice agent needs internet. You can still view and add notes below.
            </InlineAlert>
          </motion.div>
        )}
      </AnimatePresence>

      {screen === 'summary' && (
        <div className="flex-1 pb-28 md:pb-10">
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
        </div>
      )}

      {screen === 'settings' && (
        <div className="flex-1 pb-28 md:pb-10">
          <SettingsView
            settings={settings}
            history={history}
            onSave={handleSaveSettings}
            onBack={() => setScreen('home')}
          />
        </div>
      )}

      {screen === 'home' && (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pt-6 md:pb-10">
          {/* Workspace Toolbar: Language Selector + Type + Demo Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <SmoothTabs<LanguageCode>
              layoutId="home-language-tabs"
              variant="saffron"
              size="md"
              layoutMode="wrap"
              ariaLabel="Voice language"
              value={language}
              onChange={setLanguage}
              className="border border-[#1F2933]/10"
              items={LANGUAGES.map((lang) => ({
                id: lang.code,
                label: lang.label,
              }))}
            />

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                onClick={() => {
                  if (showTypeBox) {
                    setShowTypeBox(false);
                  } else {
                    setShowTypeBox(true);
                    window.setTimeout(() => typedInputRef.current?.focus(), 40);
                  }
                }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 480, damping: 30 }
                }
                className="min-h-[44px] inline-flex items-center gap-2 rounded-[18px] border border-[#1F2933]/10 bg-white px-4 py-2 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
              >
                <Keyboard className="h-4 w-4 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                <span>{showTypeBox ? 'Hide Type' : 'Type'}</span>
              </motion.button>
              <motion.button
                type="button"
                aria-pressed={demoMode}
                onClick={handleToggleDemo}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 480, damping: 30 }
                }
                className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-[18px] px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  demoMode
                    ? 'bg-[#2F9E44] text-white shadow-sm hover:bg-[#278539]'
                    : 'border border-[#1F2933]/10 bg-white text-[#1F2933] shadow-xs hover:bg-stone-50'
                }`}
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{demoMode ? 'Demo: ON' : 'Demo'}</span>
              </motion.button>
            </div>
          </div>

          <div className="mt-1 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* LEFT: Unified Sticky Voice Studio */}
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
                disabled={isProcessing}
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
                  'Gemini samajh raha hai...',
                  'Updating stock list...',
                ]}
                idleLabel="Speak Now"
                recordingLabel="Tap to Send"
                processingLabel="Working..."
                cancelLabel="Cancel recording"
                helperText={
                  <span>
                    Say anything: &ldquo;Maida is over&rdquo;, &ldquo;Parle-G khatam&rdquo;, or &ldquo;ಅಕ್ಕಿ ಖಾಲಿ&rdquo;
                  </span>
                }
                onMicPointerDown={handleMicPointerDown}
                onMicPointerUp={handleMicPointerUp}
                onCancel={handleCancelRecording}
                samplesSlot={
                  !isRecording && !isProcessing ? (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {QUICK_VOICE_SAMPLES.map((sample) => (
                        <button
                          key={sample.text}
                          type="button"
                          onClick={() => sendToAgent({ transcript: sample.text })}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#1F2933]/10 bg-[#FFF8EF] px-3 py-1 text-xs font-semibold text-[#1F2933] hover:border-[#D9480F]/35 hover:bg-[#D9480F]/8 transition-colors"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#D9480F]" aria-hidden="true" />
                          <span>&ldquo;{sample.text}&rdquo;</span>
                        </button>
                      ))}
                    </div>
                  ) : null
                }
                inlineFlowSlot={
                  <div className="space-y-3">
                    {/* Heard Transcript Preview + Edit / Retry */}
                    <AnimatePresence initial={false}>
                      {(heardText || isEditingHeard) && (
                        <motion.div
                          key="heard-transcript-card"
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
                          className="surface-inset rounded-[18px] p-3.5"
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                            What was heard
                          </p>
                          {isEditingHeard ? (
                            <form onSubmit={handleEditSubmit} className="mt-2 space-y-2.5">
                              <input
                                type="text"
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                className="input-kirana min-h-[48px] w-full rounded-[16px] px-3.5 text-base font-bold"
                                autoFocus
                              />
                              <div className="flex gap-2">
                                <motion.button
                                  type="submit"
                                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                                  className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#D9480F] px-4 text-sm font-bold text-white hover:bg-[#B83B0A]"
                                >
                                  <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                                  <span>Send</span>
                                </motion.button>
                                <motion.button
                                  type="button"
                                  onClick={() => setIsEditingHeard(false)}
                                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                                  className="min-h-[44px] rounded-[14px] border border-[#1F2933]/10 bg-white px-4 text-sm font-semibold text-[#6B7280] hover:bg-stone-50"
                                >
                                  Cancel
                                </motion.button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <p className="mt-1 text-lg font-bold leading-snug text-[#1F2933] break-words">
                                &ldquo;{heardText}&rdquo;
                              </p>
                              <div className="mt-3 grid grid-cols-2 gap-2">
                                <motion.button
                                  type="button"
                                  onClick={handleEditOpen}
                                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[14px] border border-[#1F2933]/10 bg-white px-3 text-sm font-semibold text-[#1F2933] hover:bg-stone-50"
                                >
                                  <Edit3 className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
                                  <span>Edit</span>
                                </motion.button>
                                <motion.button
                                  type="button"
                                  onClick={handlePhirSeBolo}
                                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[14px] border border-[#1F2933]/10 bg-white px-3 text-sm font-semibold text-[#1F2933] hover:bg-stone-50"
                                >
                                  <RotateCcw className="h-4 w-4 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                                  <span>Phir se bolo</span>
                                </motion.button>
                              </div>
                            </>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Agent Note + Collapsible Trace Pill */}
                    <AnimatePresence initial={false}>
                      {replyText && (
                        <motion.div
                          key="agent-note-card"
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
                              Maal Mangao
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
                                key="agent-trace-details"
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
                                    List items: <strong className="text-[#1F2933]">{lastTrace.itemCount}</strong>
                                  </span>
                                  {lastTrace.fuzzyHints.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        Catalog hints:{' '}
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
                      {noticeError && (
                        <InlineAlert
                          key="notice-error-banner"
                          tone="danger"
                          onDismiss={() => setNoticeError(null)}
                          dismissLabel="Dismiss error"
                        >
                          {noticeError}
                        </InlineAlert>
                      )}
                    </AnimatePresence>

                    {/* Unified AiPrompt-style Typed Composer */}
                    <AnimatePresence initial={false}>
                      {showTypeBox && (
                        <motion.form
                          key="typed-fallback-form"
                          onSubmit={handleTypedSubmit}
                          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.01 }
                              : { duration: 0.18, ease: 'easeOut' }
                          }
                          className="rounded-[20px] border border-[#1F2933]/12 bg-[#FFF8EF] p-2 transition-shadow focus-within:border-[#D9480F] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#D9480F]/12"
                        >
                          <label
                            htmlFor="typed-fallback"
                            className="sr-only"
                          >
                            Type any item in Hindi, Kannada, or English
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              ref={typedInputRef}
                              id="typed-fallback"
                              type="text"
                              value={typedInput}
                              onChange={(e) => setTypedInput(e.target.value)}
                              placeholder="Type item or /command..."
                              className="input-kirana min-h-[46px] flex-1 rounded-[14px] px-3.5 text-sm sm:text-base font-medium"
                            />
                            <motion.button
                              type="submit"
                              disabled={isProcessing || !typedInput.trim()}
                              aria-label="Send typed message"
                              whileTap={
                                prefersReducedMotion || isProcessing || !typedInput.trim()
                                  ? undefined
                                  : { scale: 0.95 }
                              }
                              className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-[14px] bg-[#D9480F] px-3.5 text-sm font-bold text-white hover:bg-[#B83B0A] disabled:opacity-45 transition-colors shrink-0"
                            >
                              <Send className="h-4 w-4" strokeWidth={2} />
                            </motion.button>
                          </div>

                          {/* Slash Command Hints */}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1">
                            <span className="text-[11px] font-bold text-[#6B7280]">
                              Commands:
                            </span>
                            {matchingSlashHints.map((hint) => (
                              <button
                                key={hint.command}
                                type="button"
                                title={hint.description}
                                onClick={() => executeSlashCommand(hint.command)}
                                className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[#1F2933]/10 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1F2933] hover:border-[#D9480F]/35 hover:text-[#D9480F] transition-colors"
                              >
                                <span className="text-[#D9480F]">{hint.command}</span>
                              </button>
                            ))}
                          </div>
                        </motion.form>
                      )}
                    </AnimatePresence>
                  </div>
                }
              />

              {/* Demo Mode Quick Tests */}
              <AnimatePresence initial={false}>
                {demoMode && (
                  <motion.div
                    key="demo-quick-tests"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                    }
                    className="card-soft p-5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-base font-bold text-[#1F2933]">Demo Quick Tests</h2>
                      <span className="text-xs font-semibold text-[#2F9E44]">
                        Runs real agent
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {DEMO_SENTENCES.map((demo, index) => (
                        <motion.button
                          key={demo.text}
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleDemoSentence(demo.text)}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 0, y: 8 }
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
                              : { duration: 0.2, delay: index * 0.03, ease: 'easeOut' }
                          }
                          className="min-h-[64px] rounded-[18px] border border-[#1F2933]/8 bg-[#FFF8EF] px-3.5 py-2.5 text-left hover:border-[#D9480F]/25 hover:bg-[#D9480F]/8 disabled:opacity-50 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="rounded-full border border-[#D9480F]/20 bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-[#D9480F]">
                                {demo.langPill}
                              </span>
                              <span className="text-[11px] font-semibold text-[#6B7280]">
                                {demo.label}
                              </span>
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-bold leading-snug text-[#1F2933] line-clamp-2 break-words">
                            {demo.text}
                          </div>
                        </motion.button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* RIGHT: Bento KPI Strip + Stock Lists + Quick Catalog + Items */}
            <section className="lg:col-span-7 space-y-4">
              {/* Bento KPI Strip with ActivityRings */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="card-soft p-4 sm:col-span-5 flex items-center">
                  <ActivityRings
                    rings={activityRings}
                    size={72}
                    strokeWidth={6}
                    gap={3}
                    centerLabel={<CountRoll value={items.length} />}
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
                        value={items.length}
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
                        {activeList?.name || 'Counter'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenSummary}
                      className="min-h-[40px] inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[14px] bg-[#2F9E44] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#278539] transition-colors whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>Evening Summary</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Multiple Lists Switcher */}
              <div className="card-soft p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-sm font-bold text-[#1F2933] tabular-nums">
                      Your Stock Lists ({lists.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <motion.button
                      type="button"
                      onClick={() => setShowCatalogDrawer((v) => !v)}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[16px] border border-[#1F2933]/10 bg-[#FFF8EF] px-3.5 py-1.5 text-sm font-semibold text-[#1F2933] hover:bg-stone-100"
                    >
                      <Search className="h-3.5 w-3.5 text-[#D9480F]" strokeWidth={2} aria-hidden="true" />
                      <span>
                        {showCatalogDrawer ? 'Hide Kirana Items' : 'Browse Kirana Items'}
                      </span>
                    </motion.button>
                    <motion.button
                      type="button"
                      onClick={() => setIsCreatingList((v) => !v)}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[16px] bg-[#D9480F]/10 px-3.5 py-1.5 text-sm font-bold text-[#D9480F] hover:bg-[#D9480F]/15"
                    >
                      <FolderPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>New List</span>
                    </motion.button>
                  </div>
                </div>

                <div className="mt-3">
                  <SmoothTabs<string>
                    layoutId="stock-lists-tabs"
                    variant="saffron"
                    size="md"
                    layoutMode="inline"
                    ariaLabel="Your stock lists"
                    value={activeList?.id ?? ''}
                    onChange={handleSwitchList}
                    className="max-w-full overflow-x-auto snap-x snap-mandatory sm:flex-wrap sm:overflow-visible border border-[#1F2933]/8"
                    tabClassName="snap-start"
                    items={lists.map((list) => ({
                      id: list.id,
                      label: list.name,
                      badge: `(${list.items.length})`,
                    }))}
                  />
                </div>

                <AnimatePresence initial={false}>
                  {isCreatingList && (
                    <motion.form
                      key="create-list-form"
                      onSubmit={handleCreateNewList}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.01 }
                          : { duration: 0.18, ease: 'easeOut' }
                      }
                      className="mt-3 flex flex-wrap gap-2"
                    >
                      <input
                        type="text"
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        placeholder="List name (e.g. Bakery Order, Weekly Dal)"
                        className="input-kirana min-h-[48px] flex-1 rounded-[18px] px-4 text-base"
                        autoFocus
                      />
                      <motion.button
                        type="submit"
                        disabled={!newListName.trim()}
                        whileTap={
                          prefersReducedMotion || !newListName.trim()
                            ? undefined
                            : { scale: 0.97 }
                        }
                        className="min-h-[48px] rounded-[18px] bg-[#D9480F] px-5 text-sm font-bold text-white hover:bg-[#B83B0A] disabled:opacity-50"
                      >
                        Create List
                      </motion.button>
                      <motion.button
                        type="button"
                        onClick={() => {
                          setIsCreatingList(false);
                          setNewListName('');
                        }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                        className="min-h-[48px] rounded-[18px] border border-[#1F2933]/10 bg-[#FFF8EF] px-4 text-sm font-semibold text-[#6B7280] hover:bg-stone-100"
                      >
                        Cancel
                      </motion.button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>

              {/* Inline Kirana Catalog Drawer (synced with Cmd+K Command Modal) */}
              <AnimatePresence initial={false}>
                {showCatalogDrawer && (
                  <motion.div
                    key="kirana-catalog-drawer"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 10, scale: 0.99 }
                    }
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 1, y: 0, scale: 1 }
                    }
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: -8, scale: 0.99 }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                    }
                  >
                    <ActionSearchBar<CatalogActionItem>
                      items={catalogSearchItems}
                      categories={catalogCategoriesWithCounts}
                      selectedCategory={selectedCategoryDisplay}
                      onCategoryChange={(catDisplay) => {
                        if (catDisplay === allCatalogLabel) {
                          setSelectedCategory('All');
                        } else {
                          setSelectedCategory(
                            categoryDisplayToRaw.get(catDisplay) ?? KIRANA_CATEGORIES[0]
                          );
                        }
                      }}
                      onSelectItem={(entry) =>
                        handleQuickCatalogAdd(entry.label, entry.defaultUnit)
                      }
                      includeAllCategory
                      allCategoryLabel={allCatalogLabel}
                      searchScope="all"
                      placeholder="Search kirana items (e.g. Atta, Maggi, Oil)..."
                      title={
                        <>
                          Tap any item to add to &ldquo;{activeList?.name}&rdquo;
                        </>
                      }
                      countLabel={`${KIRANA_CATALOG.length} staples`}
                      layoutId="kirana-catalog-categories"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Active List Header + Sort Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#1F2933]">
                    {activeList?.name || "Today's Out-of-Stock List"}
                  </h1>
                  <p className="text-sm font-medium text-[#6B7280] tabular-nums">
                    {items.length} {items.length === 1 ? 'item' : 'items'} noted · Voice adds to this list
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <SmoothTabs<StockSortMode>
                    layoutId="app-stock-sort"
                    variant="cream-white"
                    size="sm"
                    ariaLabel="Sort stock items"
                    value={sortMode}
                    onChange={setSortMode}
                    className="border border-[#1F2933]/10 bg-white/80"
                    items={[
                      { id: 'recent', label: 'Recent' },
                      { id: 'urgent', label: 'Most Urgent' },
                    ]}
                  />

                  {lists.length > 1 && activeList?.id !== 'list-today' && (
                    <HoldButton
                      variant="danger"
                      onConfirm={handleDeleteActiveList}
                      icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
                      holdingLabel="Hold to delete..."
                      completedLabel="Deleted"
                      tapHintLabel="Hold to delete list"
                      confirmTapLabel="Press again to delete"
                      ariaLabel={`Hold to delete ${activeList?.name || 'list'}`}
                      className="min-h-[44px] px-3.5 py-2"
                    >
                      Delete List
                    </HoldButton>
                  )}

                  {items.length > 0 && (
                    <motion.button
                      type="button"
                      onClick={handleOpenSummary}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 480, damping: 30 }
                      }
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-[18px] bg-[#2F9E44] px-4 py-2.5 text-sm sm:text-base font-bold text-white shadow-sm hover:bg-[#278539]"
                    >
                      <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Evening Summary</span>
                    </motion.button>
                  )}
                </div>
              </div>

              {items.length === 0 ? (
                <EmptyState
                  eyebrow="Nothing here yet"
                  title={`No items in “${activeList?.name}” yet`}
                  description="Tap or hold the orange mic and say what finished — e.g. “Maida is over”, “Parle-G khatam”, or “ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ”."
                  actions={[
                    {
                      label: 'Browse Kirana Items',
                      onClick: () => setShowCatalogDrawer(true),
                      icon: <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />,
                    },
                    ...(!demoMode
                      ? [
                          {
                            label: 'Load Demo Items',
                            onClick: handleToggleDemo,
                            variant: 'secondary' as const,
                            icon: (
                              <Sparkles
                                className="h-4 w-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            ),
                          },
                        ]
                      : []),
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
                                onClick={() => adjustItemQuantity(item.id, -1)}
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
                                onClick={() => adjustItemQuantity(item.id, 1)}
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
                              onClick={() => removeItemById(item.id)}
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

              {/* Quick Offline / Manual Add Note Bar */}
              <form onSubmit={handleManualOfflineAdd} className="card-soft p-4">
                <p className="text-sm font-semibold text-[#6B7280]">
                  Quick manual note (works offline)
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    placeholder="Item (e.g. Maida, Atta, Maggi)"
                    value={offlineItemName}
                    onChange={(e) => setOfflineItemName(e.target.value)}
                    className="input-kirana min-h-[52px] sm:col-span-6 rounded-[18px] px-4 text-base"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Qty"
                    value={offlineItemQty}
                    onChange={(e) => setOfflineItemQty(e.target.value)}
                    className="input-kirana min-h-[52px] sm:col-span-2 rounded-[18px] px-3 text-base tabular-nums"
                  />
                  <select
                    aria-label="Unit"
                    value={offlineItemUnit}
                    onChange={(e) => setOfflineItemUnit(e.target.value)}
                    className="input-kirana min-h-[52px] sm:col-span-2 rounded-[18px] px-2 text-base"
                  >
                    <option value="packet">packet</option>
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                    <option value="bori">bori</option>
                    <option value="peti">peti</option>
                    <option value="dozen">dozen</option>
                  </select>
                  <ParticleButton
                    type="submit"
                    variant="saffron"
                    burstOnClick
                    disabled={!offlineItemName.trim()}
                    className="min-h-[52px] sm:col-span-2 px-4 text-base"
                  >
                    Add
                  </ParticleButton>
                </div>
              </form>
            </section>
          </div>
        </main>
      )}

      {/* Floating 4-Second Undo Toast */}
      <AnimatePresence>
        {undoSnapshot && (
          <motion.div
            key={undoSnapshot.key}
            role="status"
            aria-live="polite"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 420, damping: 30 }
            }
            className="fixed bottom-24 md:bottom-6 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"
          >
            <div className="relative overflow-hidden rounded-full border border-white/10 bg-[#1F2933] px-4 py-2 text-white shadow-xl flex items-center justify-between gap-3">
              <span className="truncate text-sm font-semibold">
                Removed {undoSnapshot.item.name}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleUndoDelete}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#D9480F] px-3.5 py-1 text-xs font-bold text-white hover:bg-[#B83B0A] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (undoTimerRef.current !== null) {
                      window.clearTimeout(undoTimerRef.current);
                      undoTimerRef.current = null;
                    }
                    setUndoSnapshot(null);
                  }}
                  aria-label="Dismiss undo notice"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
              <motion.span
                key={`undo-bar-${undoSnapshot.key}`}
                aria-hidden="true"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={
                  prefersReducedMotion ? { duration: 0.01 } : { duration: 4, ease: 'linear' }
                }
                className="pointer-events-none absolute bottom-0 left-0 right-0 h-[3px] origin-left bg-[#D9480F]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile-only Floating Compact Reactive Voicebar */}
      <AnimatePresence>
        {(isRecording || isProcessing) && (
          <motion.div
            key="mobile-floating-voicebar"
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
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-30 mx-auto max-w-md rounded-[26px] border border-[#1F2933]/[0.1] bg-white/92 px-2 py-1 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] shadow-[0_14px_34px_-10px_rgba(31,41,51,0.18),inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <SmoothTabs<ScreenView>
          layoutId="mobile-bottom-nav"
          variant="bottom-nav"
          layoutMode="grid"
          columns={3}
          ariaLabel="Primary navigation"
          value={screen}
          onChange={(nextScreen) => {
            if (nextScreen === 'summary') {
              handleOpenSummary();
            } else {
              setScreen(nextScreen);
            }
          }}
          className="mx-auto h-full max-w-md items-center"
          tabClassName="h-full"
          items={[
            {
              id: 'home',
              label: 'Counter',
              icon: <Mic className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
            },
            {
              id: 'summary',
              label: `Summary (${items.length})`,
              icon: <ClipboardList className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
            },
            {
              id: 'settings',
              label: 'Settings',
              icon: <Settings className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />,
            },
          ]}
        />
      </nav>

      {/* ⌘K Command Palette & Kirana Catalog Modal */}
      <SmoothDrawer
        open={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        placement="center"
        maxWidthClassName="max-w-xl"
        surfaceClassName="bg-[#FFF8EF] border border-[#1F2933]/10"
        showMobileHandle={false}
        ariaLabel="Quick commands and kirana catalog"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[12px] bg-[#D9480F]/12 text-[#D9480F]">
              <Search className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#1F2933]">
                Quick Commands &amp; Kirana Catalog
              </h2>
              <p className="text-xs font-medium text-[#6B7280]">
                Adds directly to &ldquo;{activeList?.name}&rdquo;
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCommandPalette(false)}
            aria-label="Close command search"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-[#1F2933]/10 bg-white text-[#6B7280] hover:text-[#1F2933] transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto pr-0.5">
          <ActionSearchBar<CatalogActionItem>
            items={catalogSearchItems}
            categories={catalogCategoriesWithCounts}
            selectedCategory={selectedCategoryDisplay}
            onCategoryChange={(catDisplay) => {
              if (catDisplay === allCatalogLabel) {
                setSelectedCategory('All');
              } else {
                setSelectedCategory(
                  categoryDisplayToRaw.get(catDisplay) ?? KIRANA_CATEGORIES[0]
                );
              }
            }}
            onSelectItem={(entry) =>
              handleQuickCatalogAdd(entry.label, entry.defaultUnit)
            }
            includeAllCategory
            allCategoryLabel={allCatalogLabel}
            searchScope="all"
            autoFocusSearch
            quickCommands={quickCommands}
            quickCommandsTitle="Quick Commands"
            placeholder="Type command (/summary) or kirana item (Atta, Maggi)..."
            countLabel={`${KIRANA_CATALOG.length} staples`}
            layoutId="cmdk-catalog-categories"
          />
        </div>
      </SmoothDrawer>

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
