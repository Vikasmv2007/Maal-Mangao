import type { DayHistoryEntry, ShopSettings, StockItem, StockList, StockReason } from '../shared/types.ts';

const KEYS = {
  ITEMS: 'maal_mangao_items_v1',
  LISTS: 'maal_mangao_lists_v1',
  ACTIVE_LIST_ID: 'maal_mangao_active_list_v1',
  SETTINGS: 'maal_mangao_settings_v1',
  HISTORY: 'maal_mangao_history_v1',
  DEMO: 'maal_mangao_demo_v1',
};

export const DEFAULT_SETTINGS: ShopSettings = {
  ownerPhone: '',
  supplierName: '',
  supplierPhone: '',
  defaultLanguage: 'auto',
};

function makeStarterItem(
  id: string,
  name: string,
  quantity: number | undefined,
  unit: string,
  reason: StockReason,
  askedCount: number
): StockItem {
  return {
    id,
    name,
    quantity,
    unit,
    reason,
    asked_count: askedCount,
    updatedAt: new Date().toISOString(),
  };
}

export const DEMO_SAMPLE_ITEMS: StockItem[] = [
  makeStarterItem('demo-1', 'Parle-G', 2, 'peti', 'customer_asked', 4),
  makeStarterItem('demo-2', 'Atta', 2, 'bori', 'out_of_stock', 3),
  makeStarterItem('demo-3', 'Sugar', 25, 'kg', 'running_low', 3),
  makeStarterItem('demo-4', 'Maggi', 24, 'packet', 'customer_asked', 2),
  makeStarterItem('demo-5', 'Oil', 15, 'litre', 'out_of_stock', 2),
  makeStarterItem('demo-6', 'Rice', 1, 'bori', 'running_low', 2),
  makeStarterItem('demo-7', 'Toor Dal', 10, 'kg', 'out_of_stock', 1),
  makeStarterItem('demo-8', 'Salt', 10, 'packet', 'running_low', 1),
  makeStarterItem('demo-9', 'Surf Excel', 12, 'packet', 'customer_asked', 1),
  makeStarterItem('demo-10', 'Tea Powder', 6, 'packet', 'out_of_stock', 1),
];

export function createStarterLists(legacyItems: StockItem[] = []): StockList[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'list-today',
      name: "Today's Out-of-Stock",
      items: legacyItems,
      createdAt: now,
    },
    {
      id: 'list-grains',
      name: 'Grains, Atta & Maida',
      items: [
        makeStarterItem('gr-1', 'Atta', 2, 'bori', 'out_of_stock', 2),
        makeStarterItem('gr-2', 'Maida', 10, 'kg', 'out_of_stock', 1),
        makeStarterItem('gr-3', 'Rice', 1, 'bori', 'running_low', 2),
        makeStarterItem('gr-4', 'Suji', 5, 'kg', 'running_low', 1),
        makeStarterItem('gr-5', 'Besan', 5, 'kg', 'out_of_stock', 1),
        makeStarterItem('gr-6', 'Toor Dal', 10, 'kg', 'out_of_stock', 1),
      ],
      createdAt: now,
    },
    {
      id: 'list-dairy',
      name: 'Dairy, Bread & Drinks',
      items: [
        makeStarterItem('da-1', 'Milk', 12, 'litre', 'running_low', 3),
        makeStarterItem('da-2', 'Curd', 10, 'packet', 'out_of_stock', 2),
        makeStarterItem('da-3', 'Bread', 8, 'packet', 'customer_asked', 2),
        makeStarterItem('da-4', 'Butter', 6, 'packet', 'running_low', 1),
        makeStarterItem('da-5', 'Tea Powder', 6, 'packet', 'out_of_stock', 1),
        makeStarterItem('da-6', 'Boost', 4, 'packet', 'customer_asked', 1),
      ],
      createdAt: now,
    },
    {
      id: 'list-snacks',
      name: 'Snacks & Biscuits',
      items: [
        makeStarterItem('sn-1', 'Parle-G', 2, 'peti', 'customer_asked', 4),
        makeStarterItem('sn-2', 'Maggi', 24, 'packet', 'customer_asked', 3),
        makeStarterItem('sn-3', 'Good Day', 12, 'packet', 'running_low', 2),
        makeStarterItem('sn-4', 'Lays', 20, 'packet', 'out_of_stock', 2),
        makeStarterItem('sn-5', 'Oreo', 10, 'packet', 'customer_asked', 1),
      ],
      createdAt: now,
    },
    {
      id: 'list-spices',
      name: 'Oils, Sugar & Masala',
      items: [
        makeStarterItem('sp-1', 'Sunflower Oil', 15, 'litre', 'out_of_stock', 2),
        makeStarterItem('sp-2', 'Sugar', 25, 'kg', 'running_low', 3),
        makeStarterItem('sp-3', 'Salt', 10, 'packet', 'running_low', 1),
        makeStarterItem('sp-4', 'Turmeric Powder', 10, 'packet', 'out_of_stock', 1),
        makeStarterItem('sp-5', 'Chilli Powder', 10, 'packet', 'running_low', 1),
      ],
      createdAt: now,
    },
    {
      id: 'list-cleaning',
      name: 'Cleaning & Pooja',
      items: [
        makeStarterItem('cl-1', 'Surf Excel', 12, 'packet', 'customer_asked', 2),
        makeStarterItem('cl-2', 'Vim Bar', 12, 'packet', 'out_of_stock', 1),
        makeStarterItem('cl-3', 'Dettol', 6, 'packet', 'running_low', 1),
        makeStarterItem('cl-4', 'Colgate', 12, 'packet', 'out_of_stock', 1),
        makeStarterItem('cl-5', 'Agarbatti', 12, 'packet', 'running_low', 1),
      ],
      createdAt: now,
    },
    {
      id: 'list-wholesale',
      name: 'Wholesale Weekly Order',
      items: [],
      createdAt: now,
    },
  ];
}

export function loadItems(): StockItem[] {
  try {
    const raw = localStorage.getItem(KEYS.ITEMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveItems(items: StockItem[]): void {
  try {
    localStorage.setItem(KEYS.ITEMS, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}

export function loadLists(): StockList[] {
  try {
    const raw = localStorage.getItem(KEYS.LISTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to starter lists
  }
  const legacyItems = loadItems();
  const starter = createStarterLists(legacyItems);
  saveLists(starter);
  return starter;
}

export function saveLists(lists: StockList[]): void {
  try {
    localStorage.setItem(KEYS.LISTS, JSON.stringify(lists));
  } catch {
    // Ignore quota errors
  }
}

export function loadActiveListId(lists: StockList[]): string {
  try {
    const saved = localStorage.getItem(KEYS.ACTIVE_LIST_ID);
    if (saved && lists.some((l) => l.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore
  }
  return lists[0]?.id || 'list-today';
}

export function saveActiveListId(listId: string): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_LIST_ID, listId);
  } catch {
    // Ignore
  }
}

export function loadSettings(): ShopSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const merged: ShopSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    if (merged.supplierName === 'Ramesh Wholesaler' && !merged.supplierPhone) {
      merged.supplierName = '';
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ShopSettings): void {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadHistory(): DayHistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendHistorySnapshot(items: StockItem[], listName?: string): DayHistoryEntry[] {
  if (items.length === 0) return loadHistory();
  const today = new Date().toISOString().slice(0, 10);
  const history = loadHistory().filter((h) => !(h.date === today && h.listName === listName));
  const next: DayHistoryEntry[] = [
    { date: today, listName, items, sentAt: new Date().toISOString() },
    ...history,
  ].slice(0, 20);
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function loadDemoFlag(): boolean {
  try {
    return localStorage.getItem(KEYS.DEMO) === 'true';
  } catch {
    return false;
  }
}

export function saveDemoFlag(enabled: boolean): void {
  try {
    localStorage.setItem(KEYS.DEMO, enabled ? 'true' : 'false');
  } catch {
    // Ignore
  }
}
