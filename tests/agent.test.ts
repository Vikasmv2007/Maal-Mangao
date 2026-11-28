import { describe, expect, it } from 'vitest';
import type { Content, FunctionCall, GenerateContentResponse } from '@google/genai';
import { runAgentTurn, type ModelCaller } from '../src/server/agent.ts';
import { findFuzzyMatches, normalizeItemName } from '../src/shared/kiranaCatalog.ts';
import type { AgentRequest, ShopSettings, StockItem } from '../src/shared/types.ts';

const baseSettings: ShopSettings = {
  ownerPhone: '9845011111',
  supplierName: 'Ramesh Wholesaler',
  supplierPhone: '9845099999',
  defaultLanguage: 'auto',
};

function makeRequest(overrides: Partial<AgentRequest>): AgentRequest {
  return {
    transcript: '',
    items: [],
    language: 'auto',
    settings: baseSettings,
    summaryShown: false,
    pendingClarification: null,
    pendingClearConfirmation: false,
    ...overrides,
  };
}

function mockToolResponse(calls: FunctionCall[]): GenerateContentResponse {
  return {
    candidates: [
      {
        content: {
          role: 'model',
          parts: calls.map((fc) => ({ functionCall: fc })),
        },
      },
    ],
    functionCalls: calls,
  } as unknown as GenerateContentResponse;
}

describe('Kirana fuzzy match and normalization', () => {
  it('normalizes Hindi, Kannada script, Kanglish, and STT mis-hearings', () => {
    expect(normalizeItemName('aata')).toBe('Atta');
    expect(normalizeItemName('ಗೋಧಿ ಹಿಟ್ಟು')).toBe('Atta');
    expect(normalizeItemName('ಅಕ್ಕಿ')).toBe('Rice');
    expect(normalizeItemName('sakkare')).toBe('Sugar');
    expect(normalizeItemName('ಸಕ್ಕರೆ')).toBe('Sugar');
    expect(normalizeItemName('tel')).toBe('Oil');
    expect(normalizeItemName('ಎಣ್ಣೆ')).toBe('Oil');
    expect(normalizeItemName('bele')).toBe('Dal');
    expect(normalizeItemName('namak')).toBe('Salt');

    const mageMatches = findFuzzyMatches('mage khatam hai');
    expect(mageMatches[0]?.canonicalName).toBe('Maggi');

    const chiniMatches = findFuzzyMatches('chini nahi hai');
    expect(chiniMatches[0]?.canonicalName).toBe('Sugar');
  });

  it('preserves exact flavored/multi-word items like Strawberry Chocolate instead of Dairy Milk', async () => {
    expect(normalizeItemName('strawberry chocolate')).toBe('Strawberry Chocolate');
    expect(normalizeItemName('chocolate')).toBe('Chocolate');
    expect(normalizeItemName('dairy milk')).toBe('Dairy Milk');
    expect(normalizeItemName('banana chips')).toBe('Banana Chips');
    expect(normalizeItemName('ginger garlic paste')).toBe('Ginger Garlic Paste');

    const { DEFAULT_SETTINGS } = await import('../src/storage/shopStorage.ts');
    expect(DEFAULT_SETTINGS.supplierName).toBe('');
    expect(DEFAULT_SETTINGS.supplierPhone).toBe('');
  });

  it('preserves specific rice, maida, and atta brands/varieties like Bullet Rice and Nandi Maida', async () => {
    const { resolveSpecificItemName } = await import('../src/shared/kiranaCatalog.ts');

    expect(normalizeItemName('bullet rice')).toBe('Bullet Rice');
    expect(normalizeItemName('bullet akki')).toBe('Bullet Rice');
    expect(normalizeItemName('sona masoori rice')).toBe('Sona Masoori Rice');
    expect(normalizeItemName('nandi maida')).toBe('Nandi Maida');
    expect(normalizeItemName('aashirvaad atta')).toBe('Aashirvaad Atta');

    // Fuzzy hints should NOT suggest generic "Rice" or "Maida" when a brand/variety is specified
    const bulletHints = findFuzzyMatches('bullet rice is over');
    expect(bulletHints.some((h) => h.canonicalName === 'Bullet Rice')).toBe(true);
    expect(bulletHints.some((h) => h.canonicalName === 'Rice')).toBe(false);

    const nandiHints = findFuzzyMatches('2 kg nandi maida khatam');
    expect(nandiHints.some((h) => h.canonicalName === 'Maida')).toBe(false);

    // Safety resolver recovers specific name if model returned bare generic staple
    expect(resolveSpecificItemName('Rice', 'bullet rice is over')).toBe('Bullet Rice');
    expect(resolveSpecificItemName('Rice', 'sona masoori akki khali')).toBe('Sona Masoori Rice');
    expect(resolveSpecificItemName('Maida', 'nandi maida khatam ho gaya')).toBe('Nandi Maida');
    expect(resolveSpecificItemName('Atta', 'aashirvaad atta is over')).toBe('Aashirvaad Atta');
    expect(resolveSpecificItemName('Rice', 'rice khatam ho gaya')).toBe('Rice');

    // Full agent turn keeps Bullet Rice as its own item even if generic Rice is already in the list
    const existing: StockItem[] = [
      { id: '1', name: 'Rice', asked_count: 1, reason: 'out_of_stock', updatedAt: '2026-11-28T10:00:00Z' },
    ];
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        { id: 'c1', name: 'add_items', args: { items: [{ name: 'Rice', reason: 'out_of_stock' }] } },
        { id: 'c2', name: 'reply', args: { text: 'Added Bullet Rice.', language: 'en-IN' } },
      ]);
    const res = await runAgentTurn(
      makeRequest({ transcript: 'bullet rice is over', language: 'en-IN', items: existing }),
      { callModel }
    );
    expect(res.list.map((i) => i.name)).toContain('Bullet Rice');
    expect(res.list.find((i) => i.name === 'Rice')?.asked_count).toBe(1);
    expect(res.list.find((i) => i.name === 'Bullet Rice')?.asked_count).toBe(1);
  });
});

describe('Maal Mangao Agent Acceptance Tests (1-10)', () => {
  it('1. "Atta khatam ho gaya" adds Atta and replies in Hindi', async () => {
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: { items: [{ name: 'aata', reason: 'out_of_stock' }] },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'Theek hai, Atta likh liya.', language: 'hi-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'Atta khatam ho gaya', language: 'hi-IN' }),
      { callModel }
    );

    expect(res.list).toHaveLength(1);
    expect(res.list[0].name).toBe('Atta');
    expect(res.list[0].asked_count).toBe(1);
    expect(res.language).toBe('hi-IN');
    expect(res.reply_text).toBe('Theek hai, Atta likh liya.');
  });

  it('2. "Maggi aur tel bhi khatam hai" adds two items', async () => {
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: {
            items: [
              { name: 'Maggi', reason: 'out_of_stock' },
              { name: 'tel', reason: 'out_of_stock' },
            ],
          },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'Maggi aur Oil likh liya.', language: 'hi-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'Maggi aur tel bhi khatam hai' }),
      { callModel }
    );

    const names = res.list.map((i) => i.name);
    expect(names).toContain('Maggi');
    expect(names).toContain('Oil');
    expect(res.list).toHaveLength(2);
  });

  it('3. "Customer ne Parle-G maanga, nahi hai" twice gives asked_count 2', async () => {
    const callerForParle: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: { items: [{ name: 'Parle-G', reason: 'customer_asked' }] },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'Parle-G likh liya.', language: 'hi-IN' },
        },
      ]);

    const turn1 = await runAgentTurn(
      makeRequest({ transcript: 'Customer ne Parle-G maanga, nahi hai' }),
      { callModel: callerForParle }
    );
    expect(turn1.list).toHaveLength(1);
    expect(turn1.list[0].asked_count).toBe(1);

    const turn2 = await runAgentTurn(
      makeRequest({
        transcript: 'Customer ne Parle-G maanga, nahi hai',
        items: turn1.list,
      }),
      { callModel: callerForParle }
    );
    expect(turn2.list).toHaveLength(1);
    expect(turn2.list[0].name).toBe('Parle-G');
    expect(turn2.list[0].asked_count).toBe(2);
  });

  it('4. "Aaj kya khatam hua?" returns the list, most-asked first', async () => {
    const existing: StockItem[] = [
      { id: '1', name: 'Salt', asked_count: 1, reason: 'out_of_stock', updatedAt: '2026-11-27T10:00:00Z' },
      { id: '2', name: 'Parle-G', asked_count: 4, reason: 'customer_asked', updatedAt: '2026-11-27T11:00:00Z' },
      { id: '3', name: 'Atta', asked_count: 2, reason: 'out_of_stock', updatedAt: '2026-11-27T12:00:00Z' },
    ];

    const callModel: ModelCaller = async () =>
      mockToolResponse([
        { id: 'c1', name: 'get_summary', args: {} },
        {
          id: 'c2',
          name: 'reply',
          args: { text: '3 items hain. Parle-G sabse zyada. WhatsApp pe bhej doon?', language: 'hi-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'Aaj kya khatam hua?', items: existing }),
      { callModel }
    );

    expect(res.summary_shown).toBe(true);
    expect(res.list.map((i) => i.name)).toEqual(['Parle-G', 'Atta', 'Salt']);
    expect(res.list[0].asked_count).toBe(4);
  });

  it('5. "Bhej do" returns a WhatsApp URL only after the summary was shown', async () => {
    const existing: StockItem[] = [
      { id: '1', name: 'Atta', quantity: 2, unit: 'bori', asked_count: 3, reason: 'out_of_stock', updatedAt: '2026-11-27T10:00:00Z' },
    ];

    // Turn A: summaryShown is FALSE -> model tries prepare_whatsapp_order, server blocks it, turn 2 calls get_summary
    let stepWithoutSummary = 0;
    const callBeforeSummary: ModelCaller = async (_contents: Content[]) => {
      stepWithoutSummary++;
      if (stepWithoutSummary === 1) {
        return mockToolResponse([
          { id: 'c1', name: 'prepare_whatsapp_order', args: { supplier_id: 'default' } },
        ]);
      }
      return mockToolResponse([
        { id: 'c2', name: 'get_summary', args: {} },
        { id: 'c3', name: 'reply', args: { text: 'Pehle list dekho. WhatsApp pe bhej doon?', language: 'hi-IN' } },
      ]);
    };

    const blockedRes = await runAgentTurn(
      makeRequest({ transcript: 'Bhej do', items: existing, summaryShown: false }),
      { callModel: callBeforeSummary }
    );
    expect(blockedRes.whatsapp_url).toBeUndefined();
    expect(blockedRes.summary_shown).toBe(true);

    // Turn B: summaryShown is TRUE -> returns WhatsApp URL
    const callAfterSummary: ModelCaller = async () =>
      mockToolResponse([
        { id: 'c1', name: 'prepare_whatsapp_order', args: { supplier_id: 'default' } },
        { id: 'c2', name: 'reply', args: { text: 'WhatsApp order ready hai, Send dabao.', language: 'hi-IN' } },
      ]);

    const allowedRes = await runAgentTurn(
      makeRequest({ transcript: 'Bhej do', items: existing, summaryShown: true }),
      { callModel: callAfterSummary }
    );
    expect(allowedRes.whatsapp_url).toContain('https://wa.me/919845099999?text=');
    expect(allowedRes.whatsapp_url).toContain('Atta');
  });

  it('6. "ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ" adds Rice and replies in Kannada', async () => {
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: { items: [{ name: 'ಅಕ್ಕಿ', reason: 'out_of_stock' }] },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'ಸರಿ, ಅಕ್ಕಿ ಬರೆದುಕೊಂಡೆ.', language: 'kn-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ', language: 'kn-IN' }),
      { callModel }
    );

    expect(res.list).toHaveLength(1);
    expect(res.list[0].name).toBe('Rice');
    expect(res.language).toBe('kn-IN');
    expect(res.reply_text).toBe('ಸರಿ, ಅಕ್ಕಿ ಬರೆದುಕೊಂಡೆ.');
  });

  it('7. "Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು" adds two items', async () => {
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: {
            items: [
              { name: 'Maggi', reason: 'out_of_stock' },
              { name: 'ಎಣ್ಣೆ', reason: 'out_of_stock' },
            ],
          },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'ಸರಿ, Maggi ಮತ್ತು Oil ಬರೆದುಕೊಂಡೆ.', language: 'kn-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು' }),
      { callModel }
    );

    expect(res.list.map((i) => i.name).sort()).toEqual(['Maggi', 'Oil']);
  });

  it('8. "Parle-G hata do" removes it', async () => {
    const existing: StockItem[] = [
      { id: '1', name: 'Parle-G', asked_count: 2, reason: 'customer_asked', updatedAt: '2026-11-27T10:00:00Z' },
      { id: '2', name: 'Atta', asked_count: 1, reason: 'out_of_stock', updatedAt: '2026-11-27T10:05:00Z' },
    ];

    const callModel: ModelCaller = async () =>
      mockToolResponse([
        { id: 'c1', name: 'remove_item', args: { name: 'Parle-G' } },
        { id: 'c2', name: 'reply', args: { text: 'Theek hai, Parle-G hata diya.', language: 'hi-IN' } },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'Parle-G hata do', items: existing }),
      { callModel }
    );

    expect(res.list).toHaveLength(1);
    expect(res.list[0].name).toBe('Atta');
  });

  it('9. "woh wala khatam" returns a clarification, not a guess', async () => {
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'ask_clarification',
          args: { question: 'Kaunsa item khatam hua?', options: ['Atta', 'Rice'] },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'Kaunsa item? Atta ya Rice?', language: 'hi-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'woh wala khatam' }),
      { callModel }
    );

    expect(res.list).toHaveLength(0);
    expect(res.clarification).toEqual({
      question: 'Kaunsa item khatam hua?',
      options: ['Atta', 'Rice'],
    });
  });

  it('10. "sab clear karo" asks for confirmation first, then clears on confirmation', async () => {
    const existing: StockItem[] = [
      { id: '1', name: 'Atta', asked_count: 1, reason: 'out_of_stock', updatedAt: '2026-11-27T10:00:00Z' },
    ];

    const callAskConfirm: ModelCaller = async () =>
      mockToolResponse([
        { id: 'c1', name: 'clear_list', args: { confirmed: false } },
        { id: 'c2', name: 'reply', args: { text: 'Sab items hata doon? Haan bolo.', language: 'hi-IN' } },
      ]);

    const turn1 = await runAgentTurn(
      makeRequest({ transcript: 'sab clear karo', items: existing }),
      { callModel: callAskConfirm }
    );
    expect(turn1.list).toHaveLength(1);
    expect(turn1.pending_clear_confirmation).toBe(true);
    expect(turn1.cleared).toBe(false);

    const callConfirmed: ModelCaller = async () =>
      mockToolResponse([
        { id: 'c1', name: 'clear_list', args: { confirmed: true } },
        { id: 'c2', name: 'reply', args: { text: 'Theek hai, list clear kar di.', language: 'hi-IN' } },
      ]);

    const turn2 = await runAgentTurn(
      makeRequest({
        transcript: 'Haan, clear karo',
        items: turn1.list,
        pendingClearConfirmation: turn1.pending_clear_confirmation,
      }),
      { callModel: callConfirmed }
    );
    expect(turn2.list).toHaveLength(0);
    expect(turn2.cleared).toBe(true);
  });

  it('falls back safely when API throws an error', async () => {
    const failingCaller: ModelCaller = async () => {
      throw new Error('Upstream network timeout');
    };

    const existing: StockItem[] = [
      { id: '1', name: 'Sugar', asked_count: 2, reason: 'out_of_stock', updatedAt: '2026-11-27T10:00:00Z' },
    ];

    const res = await runAgentTurn(
      makeRequest({ transcript: 'Atta khatam ho gaya', items: existing }),
      { callModel: failingCaller }
    );

    expect(res.list).toEqual(existing);
    expect(res.reply_text).toBe('Phir se bolo.');
    expect(res.error).toBe('Voice agent had a temporary error. Please try again.');
  });

  it('11. "maida is over" and arbitrary unlisted items are caught and added cleanly', async () => {
    expect(normalizeItemName('maida')).toBe('Maida');
    expect(normalizeItemName('kesar pista kulfi')).toBe('Kesar Pista Kulfi');

    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: {
            items: [
              { name: 'maida', reason: 'out_of_stock' },
              { name: 'kesar pista kulfi', reason: 'out_of_stock' },
            ],
          },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'Added Maida and Kesar Pista Kulfi.', language: 'en-IN' },
        },
      ]);

    const res = await runAgentTurn(
      makeRequest({ transcript: 'maida is over and kesar pista kulfi is over', language: 'en-IN' }),
      { callModel }
    );

    expect(res.list.map((i) => i.name)).toContain('Maida');
    expect(res.list.map((i) => i.name)).toContain('Kesar Pista Kulfi');
    expect(res.language).toBe('en-IN');
  });

  it('12. audioBase64 input transcribes via Gemini and adds spoken item, with multimodal fallback', async () => {
    const callModel: ModelCaller = async () =>
      mockToolResponse([
        {
          id: 'c1',
          name: 'add_items',
          args: { items: [{ name: 'Maida', reason: 'out_of_stock' }] },
        },
        {
          id: 'c2',
          name: 'reply',
          args: { text: 'Added Maida.', language: 'en-IN' },
        },
      ]);

    // Path A: transcription succeeds -> heard_transcript populated
    const resTranscribed = await runAgentTurn(
      makeRequest({ audioBase64: 'AAAA', audioMimeType: 'audio/webm', language: 'en-IN' }),
      {
        transcribeAudio: async () => 'maida is over',
        callModel,
      }
    );
    expect(resTranscribed.heard_transcript).toBe('maida is over');
    expect(resTranscribed.list.some((i) => i.name === 'Maida')).toBe(true);

    // Path B: transcription throws -> multimodal audioPart passed directly to callModel
    let sawAudioPart = false;
    const multimodalCaller: ModelCaller = async (contents) => {
      const parts = contents[0]?.parts ?? [];
      sawAudioPart = parts.some((p) => 'inlineData' in p && p.inlineData?.data === 'BBBB');
      return mockToolResponse([
        { id: 'c1', name: 'add_items', args: { items: [{ name: 'Maida', reason: 'out_of_stock' }] } },
        { id: 'c2', name: 'reply', args: { text: 'Added Maida.', language: 'en-IN' } },
      ]);
    };

    const resFallback = await runAgentTurn(
      makeRequest({ audioBase64: 'BBBB', audioMimeType: 'audio/mp4', language: 'en-IN' }),
      {
        transcribeAudio: async () => {
          throw new Error('Transcribe busy');
        },
        callModel: multimodalCaller,
      }
    );
    expect(sawAudioPart).toBe(true);
    expect(resFallback.list.some((i) => i.name === 'Maida')).toBe(true);
  });

  it('provides multiple pre-seeded kirana stock lists', async () => {
    const { createStarterLists } = await import('../src/storage/shopStorage.ts');
    const lists = createStarterLists();
    expect(lists.length).toBeGreaterThanOrEqual(6);
    expect(lists[0].name).toBe("Today's Out-of-Stock");
    expect(lists.some((l) => l.items.some((i) => i.name === 'Maida'))).toBe(true);
  });
});

describe('Shop Login, Sign Up, and Demo Page Auth', () => {
  it('supports multi-user Sign Up, duplicate prevention, owner Sign In, and demo tokens', async () => {
    const {
      claimShopPasscode,
      createDemoSession,
      getAuthStatus,
      registerShopUser,
      resetAuthForTests,
      signSessionToken,
      verifyOwnerLogin,
      verifySessionToken,
    } = await import('../src/server/auth.ts');

    resetAuthForTests();
    expect(getAuthStatus().initialized).toBe(false);

    const claim = claimShopPasscode('Lakshmi Kirana', '9845012345', '4321');
    expect(claim.ok).toBe(true);
    expect(getAuthStatus().initialized).toBe(true);

    // Legacy one-time setup locks after first user, while Sign Up allows new users!
    const secondClaim = claimShopPasscode('Other Shop', '9845000000', '9999');
    expect(secondClaim.ok).toBe(false);

    // New user signs up with their own phone and passcode
    const signup2 = registerShopUser('Ganesh Provision Store', '9845099887', 'pass9876');
    expect(signup2.ok).toBe(true);
    expect(getAuthStatus().userCount).toBe(2);

    // Duplicate phone/username signup is rejected with 409
    const dupSignup = registerShopUser('Fake Store', '9845099887', 'other123');
    expect(dupSignup.ok).toBe(false);
    if (!dupSignup.ok) {
      expect(dupSignup.status).toBe(409);
    }

    // Wrong passcode rejected
    const badLogin = verifyOwnerLogin('0000', '9845099887');
    expect(badLogin.ok).toBe(false);

    // Correct credentials succeed for both registered users and issue verifiable Bearer token
    const goodLogin1 = verifyOwnerLogin('4321', '9845012345');
    expect(goodLogin1.ok).toBe(true);
    const goodLogin2 = verifyOwnerLogin('pass9876', '9845099887');
    expect(goodLogin2.ok).toBe(true);
    if (goodLogin2.ok) {
      const token = signSessionToken(goodLogin2.session);
      const parsed = verifySessionToken(token);
      expect(parsed?.role).toBe('owner');
      expect(parsed?.shopName).toBe('Ganesh Provision Store');
    }

    // Demo session issues demo-scoped token
    const demoToken = signSessionToken(createDemoSession());
    const parsedDemo = verifySessionToken(demoToken);
    expect(parsedDemo?.role).toBe('demo');
  });
});

// Optional live Gemini smoke test when GEMINI_API_KEY is available in the environment
describe.skipIf(!process.env.GEMINI_API_KEY)('Live Gemini Agent Smoke Test', () => {
  it('calls real Gemini API for "Atta khatam ho gaya"', async () => {
    const res = await runAgentTurn(makeRequest({ transcript: 'Atta khatam ho gaya', language: 'hi-IN' }));
    expect(res.error).toBeUndefined();
    expect(res.list.some((i) => i.name === 'Atta')).toBe(true);
    expect(res.reply_text.split(/\s+/).length).toBeLessThanOrEqual(12);
  }, 20000);
});
