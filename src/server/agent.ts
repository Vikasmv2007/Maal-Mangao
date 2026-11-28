import {
  Type,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type GenerateContentResponse,
  type Part,
} from '@google/genai';
import {
  findFuzzyMatches,
  isVagueTranscript,
  normalizeItemName,
  resolveSpecificItemName,
} from '../shared/kiranaCatalog.ts';
import type {
  AgentRequest,
  AgentResponse,
  ClarificationRequest,
  FuzzyMatchHint,
  LanguageCode,
  ShopSettings,
  StockItem,
  StockReason,
} from '../shared/types.ts';
import {
  generateWithModelFallback,
  transcribeAudioWithGemini,
} from './geminiClient.ts';

export const SYSTEM_INSTRUCTION = `You are "Maal Mangao", a calm, brief voice assistant for an Indian kirana (small grocery) shopkeeper.

CORE RULES:
1. Always respond by calling the provided functions, NOT free text. Always finish every turn with exactly one reply() call.
2. OPEN-ENDED ITEM RECOGNITION (CRITICAL): You MUST catch and add ANY spoken grocery, kirana, dairy, bakery, spice, snack, beverage, household, or shop item the shopkeeper says — even if that item is NOT in current_list, NOT in fuzzy_item_hints, and NOT in the examples below (for example: Maida, Strawberry Chocolate, Sabudana, Besan, Poha, Ragi, Boost, Horlicks, Paneer, Bread, Agarbatti, Eno, or ANY custom/local item name). NEVER ignore, drop, or refuse an item just because it is unlisted!
3. PRESERVE EXACT BRANDS, VARIETIES, FLAVORS & TYPES (CRITICAL):
   - Kirana shops stock many distinct brands and varieties of Rice, Maida, Atta, Oil, Dal, Biscuits, Chocolates, etc.
   - Whenever the shopkeeper mentions a brand, variety, grade, or flavor (for example: "Bullet Rice", "Sona Masoori Rice", "Basmati Rice", "Kolam Rice", "Nandi Maida", "Fortune Maida", "Aashirvaad Atta", "Chakki Atta", "Gold Winner Oil", "Strawberry Chocolate"), you MUST add that EXACT specific name (e.g. "Bullet Rice", NOT "Rice"; "Nandi Maida", NOT "Maida"; "Aashirvaad Atta", NOT "Atta"; "Strawberry Chocolate", NOT "Dairy Milk").
   - NEVER drop or strip a brand/variety modifier to turn a specific item into a generic staple!
   - If a brand/variety is paired with a regional staple word, keep the brand/variety and standardise only the staple noun (e.g. "Bullet akki" -> "Bullet Rice", "Sona Masoori akki" -> "Sona Masoori Rice", "Nandi maida hittu" -> "Nandi Maida").
4. Understand Kannada script (ಕನ್ನಡ), Kannada written in English letters (Kanglish), Hindi (हिन्दी / Hinglish), Marathi, Tamil, English, and mid-sentence code-mixing. Keep well-known English/Indian product & ingredient names clean and readable.
5. Normalise ONLY standalone, unbranded staple names when NO brand or variety was spoken:
   - standalone aata / atta / ಗೋಧಿ ಹಿಟ್ಟು / godhi hittu = "Atta"
   - standalone maida / ಮೈದಾ / मैदा = "Maida"
   - standalone akki / chawal / ಅಕ್ಕಿ = "Rice"
   - standalone chini / cheeni / sakkare / ಸಕ್ಕರೆ = "Sugar"
   - standalone enne / tel / ಎಣ್ಣೆ = "Oil"
   - standalone bele / dal / daal / ಬೇಳೆ = "Dal"
   - standalone uppu / namak / ಉಪ್ಪು = "Salt"
6. Understand units: kilo, kg, packet, bori, dozen, peti, litre, ಕೆಜಿ, ಪ್ಯಾಕೆಟ್, ಚೀಲ. Normalise Kannada/Hindi units when helpful (ಕೆಜಿ -> kg, ಪ್ಯಾಕೆಟ್ -> packet, ಚೀಲ -> bori, kilo -> kg).
7. Phrases meaning an item is finished / needs restocking: "<item> is over", "<item> over", "<item> finished", "<item> empty", "<item> out of stock", "no <item>", "<item> khatam", "<item> khali", "<item> nahi hai", "<item> illa", "<item> mugitu", "<item> kam hai". Immediately call add_items() for every mentioned item!
8. Several items in one sentence means several entries in add_items().
9. If an item already exists in current_list, add_items() automatically increments its asked_count instead of duplicating it. Use reason "customer_asked" when a customer asked for it, "running_low" when low/kam hai, or "out_of_stock" when finished/over/khatam/khali.
10. ONLY call ask_clarification() when the sentence truly has NO item name (e.g., "woh wala khatam", "adu khali", "something finished"). NEVER ask for clarification when the owner clearly named an item like "bullet rice is over", "maida is over", "sabudana over", or "boost finished".
11. NEVER call clear_list(confirmed: true) unless the owner has ALREADY been asked to confirm and clearly confirmed in this turn (e.g. "haan", "yes", "kar do", "ಹೌದು"). On a first request like "sab clear karo", call clear_list(confirmed: false) and ask for confirmation in reply().
12. NEVER call prepare_whatsapp_order() unless BOTH:
   (a) the summary has already been shown (summaryShown is true), AND
   (b) the owner clearly said yes ("haan", "bhej do", "send karo", "ಹೌದು", "ಕಳಿಸು").
   If the owner says "bhej do" before the summary has been shown, call get_summary() first and ask "WhatsApp pe bhej doon?" in reply().
13. Keep reply() text calm, natural, and strictly under 12 words, in the owner's language (match Kannada if input is Kannada/Kanglish or language is kn-IN; Hindi/Hinglish if input is Hindi or hi-IN; English if input is English or en-IN).

FEW-SHOT EXAMPLES:
Example 1 (Specific brand/variety of rice or maida):
Owner: "Bullet rice is over"
-> add_items([{ name: "Bullet Rice", reason: "out_of_stock" }])
-> reply({ text: "Added Bullet Rice to your list.", language: "en-IN" })

Example 2 (Hindi single item):
Owner: "Atta khatam ho gaya"
-> add_items([{ name: "Atta", reason: "out_of_stock" }])
-> reply({ text: "Theek hai, Atta likh liya.", language: "hi-IN" })

Example 3 (English / unlisted or new item):
Owner: "Maida is over"
-> add_items([{ name: "Maida", reason: "out_of_stock" }])
-> reply({ text: "Added Maida to your list.", language: "en-IN" })

Example 4 (Kannada script):
Owner: "ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ"
-> add_items([{ name: "Rice", reason: "out_of_stock" }])
-> reply({ text: "ಸರಿ, ಅಕ್ಕಿ ಬರೆದುಕೊಂಡೆ.", language: "kn-IN" })

Example 5 (Kanglish):
Owner: "Customer sakkare kelidru, stock illa"
-> add_items([{ name: "Sugar", reason: "customer_asked" }])
-> reply({ text: "ಸರಿ, ಸಕ್ಕರೆ ಪಟ್ಟಿಗೆ ಸೇರಿಸಿದೆ.", language: "kn-IN" })

Example 6 (Multi-item mixed):
Owner: "Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು"
-> add_items([{ name: "Maggi", reason: "out_of_stock" }, { name: "Oil", reason: "out_of_stock" }])
-> reply({ text: "ಸರಿ, Maggi ಮತ್ತು ಎಣ್ಣೆ ಬರೆದುಕೊಂಡೆ.", language: "kn-IN" })

Example 7 (Removal):
Owner: "Parle-G hata do"
-> remove_item({ name: "Parle-G" })
-> reply({ text: "Theek hai, Parle-G hata diya.", language: "hi-IN" })

Example 8 (Unclear item):
Owner: "woh wala khatam"
-> ask_clarification({ question: "Kaunsa item khatam hua?", options: ["Atta", "Rice"] })
-> reply({ text: "Kaunsa item? Atta ya Rice?", language: "hi-IN" })`;

export const AGENT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'add_items',
    description:
      'Add one or more out-of-stock, customer-asked, or running-low items to the active stock list. Works for ANY spoken item name (including items not in the list). Existing items increment asked_count.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          description: 'List of items mentioned by the shopkeeper.',
          items: {
            type: Type.OBJECT,
            properties: {
                name: {
                type: Type.STRING,
                description:
                  'Specific spoken item name preserving any brand, variety, or flavor (e.g. "Bullet Rice", "Sona Masoori Rice", "Nandi Maida", "Aashirvaad Atta", "Strawberry Chocolate"). Only use generic "Rice" or "Maida" when no brand/variety was spoken.',
              },
              quantity: {
                type: Type.NUMBER,
                description: 'Optional numeric quantity requested.',
              },
              unit: {
                type: Type.STRING,
                description: 'Optional unit such as kg, packet, bori, dozen, peti, litre.',
              },
              reason: {
                type: Type.STRING,
                description: 'Must be one of: out_of_stock, customer_asked, running_low.',
              },
            },
            required: ['name', 'reason'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'remove_item',
    description: 'Remove an item from the active stock list.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: 'Item name to remove.',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'set_quantity',
    description: 'Set or update the quantity and unit of an item on the stock list.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Item name.' },
        quantity: { type: Type.NUMBER, description: 'Positive quantity number.' },
        unit: { type: Type.STRING, description: 'Unit such as kg, packet, bori, dozen, peti, litre.' },
      },
      required: ['name', 'quantity', 'unit'],
    },
  },
  {
    name: 'clear_list',
    description: 'Clear the active list. Only pass confirmed=true if the shopkeeper already confirmed after being asked.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        confirmed: {
          type: Type.BOOLEAN,
          description: 'True only when owner explicitly confirmed clearing.',
        },
      },
      required: ['confirmed'],
    },
  },
  {
    name: 'get_summary',
    description: 'Return items sorted by asked_count highest first.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'prepare_whatsapp_order',
    description: 'Prepare the WhatsApp order message and URL for the supplier. Only call after summary was shown and owner confirmed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        supplier_id: {
          type: Type.STRING,
          description: 'Supplier identifier or name (e.g. "default").',
        },
      },
      required: ['supplier_id'],
    },
  },
  {
    name: 'ask_clarification',
    description: 'Ask the shopkeeper a short clarification question with exactly 2 short tap options ONLY when no item name was specified.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        question: {
          type: Type.STRING,
          description: 'Short clarification question.',
        },
        options: {
          type: Type.ARRAY,
          description: 'Exactly 2 short options for the shopkeeper to tap.',
          items: { type: Type.STRING },
        },
      },
      required: ['question', 'options'],
    },
  },
  {
    name: 'reply',
    description: 'Send the final brief reply (under 12 words) in the owner\'s language.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'Brief reply strictly under 12 words.',
        },
        language: {
          type: Type.STRING,
          description: 'BCP-47 language tag: hi-IN, kn-IN, en-IN, mr-IN, or ta-IN.',
        },
      },
      required: ['text', 'language'],
    },
  },
];

const VALID_REASONS = new Set<StockReason>(['out_of_stock', 'customer_asked', 'running_low']);
const ALLOWED_LANGUAGES = new Set(['hi-IN', 'kn-IN', 'en-IN', 'mr-IN', 'ta-IN']);

const UNIT_MAP: Record<string, string> = {
  kilo: 'kg',
  kgs: 'kg',
  kg: 'kg',
  'ಕೆಜಿ': 'kg',
  pkt: 'packet',
  pkts: 'packet',
  packet: 'packet',
  packets: 'packet',
  'ಪ್ಯಾಕೆಟ್': 'packet',
  bori: 'bori',
  sack: 'bori',
  'ಚೀಲ': 'bori',
  cheela: 'bori',
  dozen: 'dozen',
  dozens: 'dozen',
  peti: 'peti',
  box: 'peti',
  litre: 'litre',
  litres: 'litre',
  liter: 'litre',
  liters: 'litre',
  l: 'litre',
};

export function normalizeUnit(unit?: unknown): string | undefined {
  if (typeof unit !== 'string') return undefined;
  const trimmed = unit.trim().toLowerCase();
  if (!trimmed) return undefined;
  return UNIT_MAP[trimmed] || trimmed.slice(0, 20);
}

export function sortItemsByDemand(items: StockItem[]): StockItem[] {
  return [...items].sort((a, b) => {
    if (b.asked_count !== a.asked_count) return b.asked_count - a.asked_count;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function formatWhatsAppOrderMessage(items: StockItem[], settings: ShopSettings): string {
  const sorted = sortItemsByDemand(items);
  const supplierGreeting = settings.supplierName?.trim()
    ? `Namaste ${settings.supplierName.trim()},`
    : 'Namaste,';

  const dateLabel = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  const lines = sorted.map((item, idx) => {
    const qtyPart =
      item.quantity && item.quantity > 0
        ? ` - ${item.quantity}${item.unit ? ' ' + item.unit : ''}`
        : item.unit
          ? ` - 1 ${item.unit}`
          : '';
    const demandPart = item.asked_count > 1 ? ` (asked ${item.asked_count}x)` : '';
    return `${idx + 1}. ${item.name}${qtyPart}${demandPart}`;
  });

  return [
    supplierGreeting,
    `Maal Mangao order (${dateLabel}):`,
    ...lines,
    '',
    'Please confirm delivery. Thank you.',
  ].join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(message);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function getFallbackReply(language: LanguageCode | string): { text: string; language: string } {
  if (language === 'kn-IN') {
    return { text: 'ಕ್ಷಮಿಸಿ, ಮತ್ತೆ ಹೇಳಿ.', language: 'kn-IN' };
  }
  if (language === 'en-IN') {
    return { text: 'Please say that again.', language: 'en-IN' };
  }
  return { text: 'Phir se bolo.', language: language === 'mr-IN' || language === 'ta-IN' ? language : 'hi-IN' };
}

export function detectResponseLanguage(transcript: string, selected: LanguageCode): string {
  if (selected && selected !== 'auto' && ALLOWED_LANGUAGES.has(selected)) {
    return selected;
  }
  if (/[\u0C80-\u0CFF]/.test(transcript)) return 'kn-IN';
  if (/[\u0900-\u097F]/.test(transcript)) return 'hi-IN';
  if (/[\u0B80-\u0BFF]/.test(transcript)) return 'ta-IN';
  if (/\b(khali|aaytu|agide|matte|sakkare|akki|enne|bele|uppu|kelidru|kalisi|mugitu)\b/i.test(transcript)) {
    return 'kn-IN';
  }
  if (/\b(khatam|gaya|gayi|hai|nahi|aur|bhi|maanga|hata|bhej|karo|aaj|kya|hua)\b/i.test(transcript)) {
    return 'hi-IN';
  }
  if (/\b(over|finished|empty|out of stock|add|remove|clear|summary)\b/i.test(transcript)) {
    return 'en-IN';
  }
  return 'hi-IN';
}

function sanitizeItems(rawItems: StockItem[]): StockItem[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .filter((it) => it && typeof it.name === 'string' && it.name.trim().length > 0)
    .map((it) => ({
      id: typeof it.id === 'string' && it.id ? it.id : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: normalizeItemName(it.name),
      quantity: typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity > 0 ? it.quantity : undefined,
      unit: normalizeUnit(it.unit),
      reason: VALID_REASONS.has(it.reason) ? it.reason : 'out_of_stock',
      asked_count: typeof it.asked_count === 'number' && it.asked_count >= 1 ? Math.floor(it.asked_count) : 1,
      updatedAt: typeof it.updatedAt === 'string' && it.updatedAt ? it.updatedAt : new Date().toISOString(),
    }));
}

interface AgentExecutionState {
  transcript: string;
  items: StockItem[];
  settings: ShopSettings;
  summaryShown: boolean;
  pendingClearConfirmation: boolean;
  clarification?: ClarificationRequest;
  whatsappUrl?: string;
  whatsappMessage?: string;
  replyText?: string;
  replyLanguage: string;
  cleared: boolean;
}

function executeToolCall(
  call: FunctionCall,
  state: AgentExecutionState
): Record<string, unknown> {
  const args = (call.args ?? {}) as Record<string, unknown>;

  switch (call.name) {
    case 'add_items': {
      const rawList = Array.isArray(args.items) ? args.items.slice(0, 20) : [];
      if (rawList.length === 0) {
        return { ok: false, error: 'items array must not be empty' };
      }
      const added: string[] = [];
      const incremented: Array<{ name: string; asked_count: number }> = [];

      const returnedNames = rawList
        .map((entry) =>
          entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).name === 'string'
            ? normalizeItemName(String((entry as Record<string, unknown>).name))
            : ''
        )
        .filter(Boolean);

      for (const entry of rawList) {
        if (!entry || typeof entry !== 'object') continue;
        const itemObj = entry as Record<string, unknown>;
        const rawName = typeof itemObj.name === 'string' ? itemObj.name.trim() : '';
        if (!rawName || rawName.length > 80) continue;

        const baseNormalized = normalizeItemName(rawName);
        const name = resolveSpecificItemName(baseNormalized, state.transcript, returnedNames);
        returnedNames.push(name);
        const qty =
          typeof itemObj.quantity === 'number' && Number.isFinite(itemObj.quantity) && itemObj.quantity > 0
            ? Math.min(itemObj.quantity, 10000)
            : undefined;
        const unit = normalizeUnit(itemObj.unit);
        const reason: StockReason =
          typeof itemObj.reason === 'string' && VALID_REASONS.has(itemObj.reason as StockReason)
            ? (itemObj.reason as StockReason)
            : 'out_of_stock';

        const existingIdx = state.items.findIndex(
          (it) => it.name.toLowerCase() === name.toLowerCase()
        );
        const now = new Date().toISOString();

        if (existingIdx >= 0) {
          const existing = state.items[existingIdx];
          const updated: StockItem = {
            ...existing,
            asked_count: existing.asked_count + 1,
            quantity: qty ?? existing.quantity,
            unit: unit ?? existing.unit,
            reason: reason === 'customer_asked' ? 'customer_asked' : existing.reason,
            updatedAt: now,
          };
          state.items[existingIdx] = updated;
          incremented.push({ name: updated.name, asked_count: updated.asked_count });
        } else {
          const created: StockItem = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name,
            quantity: qty,
            unit,
            reason,
            asked_count: 1,
            updatedAt: now,
          };
          state.items.unshift(created);
          added.push(created.name);
        }
      }

      return { ok: true, added, incremented, total_items: state.items.length };
    }

    case 'remove_item': {
      const rawName = typeof args.name === 'string' ? args.name.trim() : '';
      if (!rawName) return { ok: false, error: 'name is required' };
      const normalized = normalizeItemName(rawName);
      const before = state.items.length;
      state.items = state.items.filter(
        (it) =>
          it.name.toLowerCase() !== normalized.toLowerCase() &&
          it.name.toLowerCase() !== rawName.toLowerCase()
      );
      const removed = state.items.length < before;
      return { ok: true, removed, name: normalized, total_items: state.items.length };
    }

    case 'set_quantity': {
      const rawName = typeof args.name === 'string' ? args.name.trim() : '';
      const qty =
        typeof args.quantity === 'number' && Number.isFinite(args.quantity) && args.quantity > 0
          ? Math.min(args.quantity, 10000)
          : null;
      const unit = normalizeUnit(args.unit);
      if (!rawName || qty === null || !unit) {
        return { ok: false, error: 'name, positive quantity, and unit are required' };
      }
      const name = resolveSpecificItemName(normalizeItemName(rawName), state.transcript);
      const idx = state.items.findIndex((it) => it.name.toLowerCase() === name.toLowerCase());
      const now = new Date().toISOString();
      if (idx >= 0) {
        state.items[idx] = { ...state.items[idx], quantity: qty, unit, updatedAt: now };
      } else {
        state.items.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name,
          quantity: qty,
          unit,
          reason: 'out_of_stock',
          asked_count: 1,
          updatedAt: now,
        });
      }
      return { ok: true, name, quantity: qty, unit };
    }

    case 'clear_list': {
      const confirmed = args.confirmed === true;
      if (!confirmed || !state.pendingClearConfirmation) {
        state.pendingClearConfirmation = true;
        return {
          ok: false,
          needs_confirmation: true,
          message: 'Ask the owner to confirm before clearing the list.',
        };
      }
      state.items = [];
      state.pendingClearConfirmation = false;
      state.cleared = true;
      return { ok: true, cleared: true };
    }

    case 'get_summary': {
      const sorted = sortItemsByDemand(state.items);
      state.items = sorted;
      state.summaryShown = true;
      return {
        ok: true,
        count: sorted.length,
        items: sorted.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          asked_count: i.asked_count,
          reason: i.reason,
        })),
      };
    }

    case 'prepare_whatsapp_order': {
      if (!state.summaryShown) {
        return {
          ok: false,
          error: 'SUMMARY_NOT_SHOWN',
          message:
            'Summary has not been shown yet. Call get_summary() first and ask "WhatsApp pe bhej doon?" before preparing the order.',
        };
      }
      if (state.items.length === 0) {
        return {
          ok: false,
          error: 'EMPTY_LIST',
          message: "Today's list is empty. Nothing to send.",
        };
      }
      const msg = formatWhatsAppOrderMessage(state.items, state.settings);
      const url = buildWhatsAppUrl(state.settings.supplierPhone, msg);
      state.whatsappMessage = msg;
      state.whatsappUrl = url;
      return {
        ok: true,
        supplier_id: typeof args.supplier_id === 'string' ? args.supplier_id : 'default',
        message_preview: msg,
        whatsapp_url: url,
      };
    }

    case 'ask_clarification': {
      const question = typeof args.question === 'string' ? args.question.trim() : '';
      const rawOptions = Array.isArray(args.options)
        ? args.options
            .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
            .map((o) => o.trim())
        : [];
      if (!question || rawOptions.length < 2) {
        return { ok: false, error: 'question and at least 2 options are required' };
      }
      state.clarification = {
        question,
        options: rawOptions.slice(0, 2),
      };
      return { ok: true, clarification_set: true };
    }

    case 'reply': {
      const text = typeof args.text === 'string' ? args.text.trim() : '';
      const lang =
        typeof args.language === 'string' && ALLOWED_LANGUAGES.has(args.language)
          ? args.language
          : state.replyLanguage;
      if (text) {
        state.replyText = text;
        state.replyLanguage = lang;
      }
      return { ok: true, spoken: text, language: lang };
    }

    default:
      return { ok: false, error: `Unknown function: ${call.name}` };
  }
}

export type ModelCaller = (contents: Content[]) => Promise<GenerateContentResponse>;
export type AudioTranscriber = (
  audioBase64: string,
  audioMimeType: string,
  languageHint: string
) => Promise<string>;

const defaultModelCaller: ModelCaller = async (contents: Content[]) => {
  const { response } = await generateWithModelFallback({
    contents,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      tools: [{ functionDeclarations: AGENT_TOOLS }],
    },
  });
  return response;
};

function buildTurnPrompt(
  req: AgentRequest,
  transcript: string,
  fuzzyHints: FuzzyMatchHint[]
): string {
  const compactList = req.items.map((i) => ({
    name: i.name,
    quantity: i.quantity ?? null,
    unit: i.unit ?? null,
    reason: i.reason,
    asked_count: i.asked_count,
  }));

  const hintsText =
    fuzzyHints.length > 0
      ? fuzzyHints.map((h) => `"${h.token}" -> ${h.canonicalName} (score ${h.score})`).join('; ')
      : 'none';

  return JSON.stringify({
    transcript,
    selected_language: req.language,
    summary_already_shown: req.summaryShown,
    pending_clear_confirmation: Boolean(req.pendingClearConfirmation),
    pending_clarification: req.pendingClarification ?? null,
    vague_detected: transcript ? isVagueTranscript(transcript) : false,
    fuzzy_item_hints: hintsText,
    current_list: compactList,
  });
}

export async function runAgentTurn(
  req: AgentRequest,
  deps?: { callModel?: ModelCaller; transcribeAudio?: AudioTranscriber }
): Promise<AgentResponse> {
  let transcript = typeof req.transcript === 'string' ? req.transcript.trim() : '';
  const hasAudio =
    typeof req.audioBase64 === 'string' && req.audioBase64.trim().length > 0;
  let audioFallbackPart: Part | null = null;

  if (!transcript && hasAudio) {
    const cleanMime = (req.audioMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const audioBase64 = req.audioBase64!.trim();
    const transcriber = deps?.transcribeAudio ?? transcribeAudioWithGemini;
    try {
      transcript = (await transcriber(audioBase64, cleanMime, req.language || 'auto')).trim();
    } catch {
      // Fallback: let the multimodal Gemini tool-calling model hear the audio directly
      audioFallbackPart = {
        inlineData: {
          mimeType: cleanMime.startsWith('audio/') ? cleanMime : 'audio/webm',
          data: audioBase64,
        },
      };
    }

    if (!transcript && !audioFallbackPart) {
      // Transcription returned empty; still pass the audio directly to multimodal tool model
      audioFallbackPart = {
        inlineData: {
          mimeType: cleanMime.startsWith('audio/') ? cleanMime : 'audio/webm',
          data: audioBase64,
        },
      };
    }
  }

  const detectedLang = detectResponseLanguage(transcript, req.language || 'auto');

  if ((!transcript || transcript.length < 2) && !audioFallbackPart) {
    const emptyMsg =
      detectedLang === 'kn-IN'
        ? 'ಕೇಳಿಸಲಿಲ್ಲ, ಮತ್ತೆ ಹೇಳಿ.'
        : detectedLang === 'en-IN'
          ? 'Could not hear clearly. Please try again.'
          : 'Sunai nahi diya, phir se bolo.';
    return {
      list: sanitizeItems(req.items),
      reply_text: emptyMsg,
      language: detectedLang,
      summary_shown: req.summaryShown,
      pending_clear_confirmation: Boolean(req.pendingClearConfirmation),
    };
  }

  const fuzzyHints = transcript ? findFuzzyMatches(transcript, 6) : [];
  const state: AgentExecutionState = {
    transcript,
    items: sanitizeItems(req.items),
    settings: req.settings || {
      ownerPhone: '',
      supplierName: '',
      supplierPhone: '',
      defaultLanguage: 'auto',
    },
    summaryShown: Boolean(req.summaryShown),
    pendingClearConfirmation: Boolean(req.pendingClearConfirmation),
    replyLanguage: detectedLang,
    cleared: false,
  };

  const callModel = deps?.callModel ?? defaultModelCaller;
  const userParts: Part[] = audioFallbackPart
    ? [
        audioFallbackPart,
        {
          text:
            `Listen to the shopkeeper's voice clip and execute the matching tool calls (such as add_items for ANY spoken item that is over/finished/asked) plus one reply(). Context: ` +
            buildTurnPrompt(req, transcript || '(see attached audio)', fuzzyHints),
        },
      ]
    : [{ text: buildTurnPrompt(req, transcript, fuzzyHints) }];

  const contents: Content[] = [
    {
      role: 'user',
      parts: userParts,
    },
  ];

  try {
    const MAX_TURNS = 6;
    for (let step = 0; step < MAX_TURNS; step++) {
      const response = await callModel(contents);
      const modelContent = response.candidates?.[0]?.content;
      const calls = response.functionCalls ?? [];

      if (modelContent) {
        contents.push(modelContent);
      }

      if (calls.length === 0) {
        if (!state.replyText && response.text?.trim()) {
          state.replyText = response.text.trim().split(/\s+/).slice(0, 12).join(' ');
        }
        break;
      }

      const responseParts = calls.map((fc) => {
        const result = executeToolCall(fc, state);
        return {
          functionResponse: {
            ...(fc.id ? { id: fc.id } : {}),
            name: fc.name ?? 'unknown',
            response: result,
          },
        };
      });

      contents.push({
        role: 'user',
        parts: responseParts,
      });

      if (
        state.replyText &&
        !calls.some((c) => c.name === 'prepare_whatsapp_order' && !state.whatsappUrl)
      ) {
        break;
      }
    }

    if (!state.replyText) {
      const fallback = getFallbackReply(state.replyLanguage);
      state.replyText = fallback.text;
      state.replyLanguage = fallback.language;
    }

    return {
      list: state.items,
      reply_text: state.replyText,
      language: state.replyLanguage,
      ...(transcript ? { heard_transcript: transcript } : {}),
      ...(state.clarification ? { clarification: state.clarification } : {}),
      ...(state.whatsappUrl ? { whatsapp_url: state.whatsappUrl } : {}),
      ...(state.whatsappMessage ? { whatsapp_message: state.whatsappMessage } : {}),
      summary_shown: state.summaryShown,
      pending_clear_confirmation: state.pendingClearConfirmation,
      cleared: state.cleared,
      fuzzy_hints: fuzzyHints,
    };
  } catch (err) {
    const fallback = getFallbackReply(detectedLang);
    const rawMsg = err instanceof Error ? err.message : 'Agent request failed';
    const isRateLimit = /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg);
    const cleanMsg = isRateLimit
      ? 'Too many requests in one minute. Wait a few seconds and try again.'
      : 'Voice agent had a temporary error. Please try again.';
    return {
      list: sanitizeItems(req.items),
      reply_text: fallback.text,
      language: fallback.language,
      ...(transcript ? { heard_transcript: transcript } : {}),
      summary_shown: Boolean(req.summaryShown),
      pending_clear_confirmation: Boolean(req.pendingClearConfirmation),
      fuzzy_hints: fuzzyHints,
      error: cleanMsg,
    };
  }
}
