import {
  GoogleGenAI,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';

const DEFAULT_MODEL_CHAIN = [
  'gemini-2.5-flash',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

const TRANSCRIBE_MODEL_CHAIN = [
  'gemini-3.5-transcribe',
  'gemini-4-hydrogen',
  'gemini-2.5-flash',
];

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function getConfiguredModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
}

function getModelFallbackChain(): string[] {
  const primary = getConfiguredModel();
  return Array.from(new Set([primary, ...DEFAULT_MODEL_CHAIN]));
}

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    (err as { status?: number; code?: number })?.status ??
    (err as { code?: number })?.code;
  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /not found|is not supported|unknown model|invalid model|429|503|UNAVAILABLE|INTERNAL|overloaded|RESOURCE_EXHAUSTED|quota/i.test(
      msg
    )
  );
}

export async function generateWithModelFallback(
  params: Omit<GenerateContentParameters, 'model'>
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const ai = getGeminiClient();
  const models = getModelFallbackChain();
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const response = await ai.models.generateContent({
        ...params,
        model,
      });
      return { response, modelUsed: model };
    } catch (err) {
      lastError = err;
      const hasNext = i < models.length - 1;
      if (!hasNext || !isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All Gemini models failed.');
}

export async function transcribeAudioWithGemini(
  audioBase64: string,
  audioMimeType: string,
  languageHint: string
): Promise<string> {
  const ai = getGeminiClient();
  const cleanMime = (audioMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  const audioPart = {
    inlineData: {
      mimeType: cleanMime.startsWith('audio/') ? cleanMime : 'audio/webm',
      data: audioBase64,
    },
  };

  const hintLabel =
    languageHint && languageHint !== 'auto'
      ? `Primary language hint: ${languageHint}.`
      : 'Language may be English, Hindi, Hinglish, Kannada, Kanglish, Marathi, or Tamil.';

  const promptText =
    `Transcribe this Indian kirana shopkeeper speech accurately into a single plain text sentence. ` +
    `${hintLabel} ` +
    `Keep grocery and household item names, including exact brands, varieties, and flavors, verbatim (for example: Bullet Rice, Sona Masoori Rice, Nandi Maida, Aashirvaad Atta, Strawberry Chocolate, maida, atta, rice, sugar, oil, dal, salt, suji, besan, poha, maggi, parle-g, boost, sabudana, etc.). ` +
    `Return ONLY the spoken words with no quotes, markdown, or extra commentary. If the audio is silent or unintelligible, return an empty string.`;

  let lastError: unknown;
  for (let i = 0; i < TRANSCRIBE_MODEL_CHAIN.length; i++) {
    const model = TRANSCRIBE_MODEL_CHAIN[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: {
          parts: [audioPart, { text: promptText }],
        },
      });
      const text = (response.text ?? '').trim().replace(/^["']|["']$/g, '').trim();
      return text;
    } catch (err) {
      lastError = err;
      const hasNext = i < TRANSCRIBE_MODEL_CHAIN.length - 1;
      if (!hasNext || !isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Audio transcription failed.');
}

export async function extractSupplierFromAudio(
  audioBase64: string,
  audioMimeType: string,
  languageHint: string
): Promise<{ supplierName: string; supplierPhone: string; transcript: string }> {
  const transcript = await transcribeAudioWithGemini(audioBase64, audioMimeType, languageHint);
  if (!transcript) {
    return { supplierName: '', supplierPhone: '', transcript: '' };
  }

  // Extract phone digits if spoken (e.g. 98450 12345 or +91 9845012345)
  const digitsJoined = transcript.replace(/[\s\-()]/g, '');
  const phoneMatch = digitsJoined.match(/(?:\+?91)?(\d{10})/) || digitsJoined.match(/(\d{6,15})/);
  const supplierPhone = phoneMatch ? phoneMatch[1] : '';

  // Remove spoken phone digits & filler phrases to leave clean supplier name
  let cleanedName = transcript
    .replace(/(?:\+?91[\s\-]?)?(?:\d[\s\-]*){6,15}/g, ' ')
    .replace(/\b(send to|to|supplier|wholesaler|agency|whatsapp|number|is|naam|ko|bhejo|kalisi|ge)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanedName) {
    cleanedName = cleanedName
      .split(' ')
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
  }

  return {
    supplierName: cleanedName,
    supplierPhone,
    transcript,
  };
}
