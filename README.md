# Maal Mangao

**Voice-first stock-notes PWA for Indian kirana (neighbourhood grocery) shops.**

Busy shopkeepers at the counter can speak naturally in **Kannada, Hindi, Hinglish, Kanglish, Marathi, Tamil, or English** to log finished or customer-requested items in two seconds. Maal Mangao keeps multi-category stock lists, tracks customer demand frequency (`asked_count`), preserves exact product brands and varieties (such as **Bullet Rice**, **Sona Masoori Rice**, **Nandi Maida**, **Aashirvaad Atta**, and **Strawberry Chocolate**), and generates a one-tap **WhatsApp restock order** sorted by highest demand.

---

## Real Counter Story

1. **Counter Rush (Morning/Afternoon):** A customer asks for *Bullet Rice* or *Nandi Maida*, which is out of stock. While packing a bag and handling cash, the owner taps the mic and says `"Bullet rice is over"` or `"Customer ne Parle-G maanga, nahi hai"`.
2. **Demand Tracking:** Each repeated mention increments `asked_count` instead of creating duplicates, while distinct brands/varieties stay separate on the list.
3. **Evening Restock & WhatsApp Order:** At closing time, the owner opens **Evening Summary** (items automatically ranked highest `asked_count` first), speaks or types the wholesaler's name/number inline, previews the formatted message, and taps **Send on WhatsApp**.

---

## Key Features

- **Multilingual Voice-First Input (`MediaRecorder` + Gemini Audio):** Records voice clips directly in the browser and transcribes/parses regional scripts and code-mixed speech (`kn-IN`, `hi-IN`, `en-IN`, `mr-IN`, `ta-IN`, or `auto`), with typed fallback.
- **Brand & Variety Preservation:** Keeps exact brands, grades, and flavors (`Bullet Rice`, `Basmati Rice`, `Double Horse Maida`, `Strawberry Chocolate`) intact without collapsing them into generic staples (`Rice`, `Maida`, `Dairy Milk`).
- **Gemini Function-Calling Agent:** Strictly executes structured tool calls (`add_items`, `remove_item`, `set_quantity`, `clear_list`, `get_summary`, `prepare_whatsapp_order`, `ask_clarification`, `reply`) with confirmation gates before clearing lists or preparing WhatsApp orders.
- **Multiple Stock Lists & Quick Kirana Catalog:** Pre-seeded starter lists (*Today's Out-of-Stock*, *Grains, Atta & Maida*, *Dairy, Bread & Drinks*, *Snacks & Biscuits*, *Oils, Sugar & Masala*, *Cleaning & Pooja*), custom `+ New List`, and a tap-to-add 130+ item kirana catalog.
- **Interactive Supplier Input & WhatsApp Preview:** Prompts the shopkeeper to type or speak the supplier name/number right inside the Evening Summary before generating the `wa.me` deep link.
- **Secure Multi-User Auth + Standalone Demo Mode:** Supports **Sign Up** and **Sign In** backed by `scrypt` salted password hashing, HMAC-SHA256 Bearer tokens, and IP rate-limiting, plus an instant **Demo** sandbox.
- **Mobile-First Offline-Ready PWA:** Designed for 390×844px Android screens (`#FFF8EF` warm cream, `#D9480F` saffron accents, `#2F9E44` WhatsApp green, `>=56px` touch targets, `Inter` + `Noto Sans Kannada`), installable with offline `localStorage` persistence.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Mobile-First React PWA (Vite + Tailwind CSS v4)"]
        UI["Shop Views\n(LoginView · Stock Lists · SummaryView · SettingsView · DemoView)"]
        REC["Audio Capture\n(src/voice/audioRecorder.ts - MediaRecorder)"]
        STORE["Offline State\n(src/storage/shopStorage.ts - localStorage)"]
        UI --> REC
        UI <--> STORE
    end

    subgraph Server["Express Backend (server.ts · Port 3000)"]
        AUTH["Auth & Rate Limit\n(src/server/auth.ts · scrypt + HMAC-SHA256)"]
        API_AGENT["POST /api/agent"]
        API_SUP["POST /api/transcribe-supplier"]
        API_AUTH["POST /api/auth/signup | login | demo"]

        subgraph AgentEngine["Agent Orchestrator (src/server/agent.ts)"]
            STT["Gemini Audio Transcriber\n(gemini-3.5-transcribe -> fallback chain)"]
            CATALOG["Catalog & Brand Guard\n(src/shared/kiranaCatalog.ts)"]
            TOOLS["Gemini Function-Calling Loop\n(8 Typed Tools + Confirmation Gates)"]
            STT --> CATALOG --> TOOLS
        end

        AUTH --> API_AGENT
        AUTH --> API_SUP
        API_AUTH --> AUTH
        API_AGENT --> AgentEngine
        API_SUP --> STT
    end

    subgraph External["External Services"]
        GEMINI["Google Gemini API\n(@google/genai v1beta · Server-Side Key Only)"]
        WA["WhatsApp Deep Link\n(wa.me/?text=...)"]
    end

    REC -- "Base64 Audio / Transcript + Bearer Token" --> API_AGENT
    REC -- "Supplier Voice Clip" --> API_SUP
    AgentEngine <-- "Function Calling / Audio" --> GEMINI
    UI -- "One-Tap Launch (User Confirmed)" --> WA
```

### Request & Tool Execution Flow

1. **Authentication Gate:** Users sign up or sign in (`POST /api/auth/signup`, `POST /api/auth/login`), receiving an HMAC-SHA256 Bearer token stored client-side. Passcodes are hashed with Node `crypto.scryptSync` + per-user random salt inside `.data/users.json`.
2. **Voice / Text Capture:** `MicrophoneRecorder` captures compressed browser audio (`audio/webm` / `audio/mp4`) and sends base64 audio (or typed fallback text) with the active stock list and language hint to `POST /api/agent`.
3. **Transcription with Multimodal Fallback:** `transcribeAudioWithGemini()` transcribes audio via `gemini-3.5-transcribe` (falling back through `gemini-4-hydrogen` / `gemini-2.5-flash`). If transcription is unavailable, raw audio is passed directly to the multimodal Gemini tool-calling model.
4. **Fuzzy Hinting & Brand Guard:** `findFuzzyMatches()` avoids stripping modifiers on brand/variety phrases (e.g., `"bullet rice"` matches `Bullet Rice` instead of generic `Rice`). `resolveSpecificItemName()` provides a deterministic safeguard so specific varieties spoken in the transcript are never collapsed into bare staples.
5. **Tool Execution & Safety Gates:**
   - `add_items` / `remove_item` / `set_quantity` mutate only the turn state and return updated items.
   - `clear_list(confirmed)` requires a two-turn spoken confirmation.
   - `prepare_whatsapp_order` is blocked until `get_summary` has been displayed and the shopkeeper explicitly confirms sending.
6. **Client Persistence & WhatsApp Dispatch:** The updated list syncs to `localStorage`. On the **Summary** screen, the owner enters or speaks a supplier name/phone and taps **Send on WhatsApp** to open `https://wa.me/...` (no automated message is ever sent without user tap).

---

## Project Structure

```text
maal-mangao/
├── index.html                        # PWA meta tags, Inter & Noto Sans Kannada fonts
├── metadata.json                     # App metadata & microphone capability declaration
├── package.json                      # Scripts (dev, build, start, lint, test) & dependencies
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite 8 + Tailwind v4 + VitePWA manifest & workbox config
├── server.ts                         # Express API server + Vite dev shim / prod static serving
├── .env.example                      # Environment variable template (GEMINI_API_KEY, GEMINI_MODEL)
├── public/                           # PWA icons (SVG, PNG, maskable & Apple touch icons)
├── src/
│   ├── main.tsx                      # React root & PWA service worker registration
│   ├── index.css                     # Tailwind CSS v4 theme tokens & warm cream palette
│   ├── App.tsx                       # Main mobile-first shell, voice controls, multi-list UI
│   ├── assets/images/                # Kirana shop illustration assets
│   ├── components/
│   │   ├── ClarificationModal.tsx    # 2-option tap modal for ambiguous speech
│   │   ├── DemoView.tsx              # Interactive walkthrough & preset voice test phrases
│   │   ├── LoginView.tsx             # Sign In / Sign Up tabs & Demo mode launcher
│   │   ├── PWAInstallButton.tsx      # Android/Chrome install prompt action
│   │   ├── SettingsView.tsx          # Owner/supplier defaults & language preference
│   │   └── SummaryView.tsx           # Demand-sorted evening summary & supplier WhatsApp preview
│   ├── hooks/
│   │   ├── useOnlineStatus.ts        # Network connectivity listener for offline fallback banner
│   │   └── usePWAInstall.ts          # beforeinstallprompt PWA lifecycle hook
│   ├── server/
│   │   ├── agent.ts                  # Gemini system prompt, 8 function tools & execution engine
│   │   ├── auth.ts                   # Multi-user scrypt auth, HMAC tokens & IP rate limiter
│   │   └── geminiClient.ts           # @google/genai client, model fallback & audio transcription
│   ├── shared/
│   │   ├── kiranaCatalog.ts          # 135+ kirana catalog items, fuzzy matcher & brand resolver
│   │   └── types.ts                  # Shared TypeScript contracts (StockItem, AgentRequest/Response)
│   ├── storage/
│   │   └── shopStorage.ts            # Multi-list & 14-day history persistence in localStorage
│   └── voice/
│       ├── audioRecorder.ts          # Browser MediaRecorder wrapper returning base64 audio
│       ├── speechProvider.ts         # Pluggable STT provider interface
│       ├── sarvamStub.ts             # Reference stub for Sarvam AI STT integration
│       └── tts.ts                    # Subtle audio confirmation chime (no intrusive TTS)
└── tests/
    └── agent.test.ts                 # Unit & acceptance tests (catalog, agent tools, auth)
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion |
| **PWA & Offline** | `vite-plugin-pwa`, Workbox runtime caching, `localStorage` |
| **Backend** | Node.js, Express 4, `tsx` |
| **AI & Voice** | `@google/genai` (`v1beta`), `gemini-2.5-flash` / `gemini-4-hydrogen`, `gemini-3.5-transcribe`, Browser `MediaRecorder` |
| **Security** | Node `crypto.scryptSync` password hashing, HMAC-SHA256 Bearer tokens, server-side `GEMINI_API_KEY`, IP rate limiting |
| **Testing** | Vitest (`tests/agent.test.ts`), TypeScript (`tsc --noEmit`) |

---

## API Endpoints

| Method & Route | Auth | Purpose |
| --- | --- | --- |
| `GET /api/auth/status` | Public | Returns auth initialization state and registered shop user count |
| `POST /api/auth/signup` | Public (rate-limited) | Registers a new shopkeeper account with shop name, phone/ID, and passcode |
| `POST /api/auth/login` | Public (rate-limited) | Verifies shopkeeper credentials and issues a signed Bearer token |
| `POST /api/auth/demo` | Public | Issues a demo-scoped Bearer token for testing the app |
| `POST /api/agent` | Bearer token | Processes voice audio or text transcript via Gemini tool calling and returns updated list |
| `POST /api/transcribe-supplier` | Bearer token | Extracts supplier name and 10-digit phone number from a spoken voice clip |

---

## Setup & Running Locally

### 1. Prerequisites
- **Node.js** 20+ and **npm**
- A **Google Gemini API key**

### 2. Install & Configure
```bash
git clone https://github.com/Vikasmv2007/maal-mangao.git
cd maal-mangao
npm install
cp .env.example .env
```
Add your API key to `.env` (never commit `.env`):
```env
GEMINI_API_KEY="your_gemini_api_key"
# Optional override (defaults to gemini-2.5-flash with automatic fallback)
GEMINI_MODEL="gemini-2.5-flash"
```

### 3. Run in Development
Starts both the Express API and Vite frontend on port `3000`:
```bash
npm run dev
```
Open `http://localhost:3000` in Chrome (desktop or Android mobile viewport `390×844`).

### 4. Production Build & Start
```bash
npm run build
npm start
```

### 5. Lint & Automated Tests
```bash
npm run lint
npm test
```
