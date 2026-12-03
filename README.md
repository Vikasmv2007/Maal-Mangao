<div align="center">

# Maal Mangao

**Voice-first stock-notes & WhatsApp restocking assistant for Indian kirana stores.**

Speak naturally at the counter in **Kannada, Hindi, Hinglish, Kanglish, Marathi, Tamil, or English** to log out-of-stock or customer-requested items in seconds — preserving exact brands & varieties and generating a demand-ranked WhatsApp wholesaler order at closing time.

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=1F2933)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini API](https://img.shields.io/badge/Google_Gemini-%40google%2Fgenai-D9480F?logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_Ready-2F9E44)](https://vite-plugin-pwa.netlify.app/)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-brightgreen.svg)](#-contributing)

[Features](#-key-features) • [How It Works](#-real-counter-workflow) • [Architecture](#-system-architecture) • [Quick Start](#-getting-started) • [API Reference](#-api-reference) • [Extending](#-extending-maal-mangao) • [Contributing](#-contributing)

</div>

---

## Why Maal Mangao?

Indian neighbourhood kirana stores stock hundreds of SKUs across distinct local brands, pack sizes, and flavours. During peak counter rush, shopkeepers rarely have time to type stock shortages into spreadsheets or remember how many customers asked for the same item before evening wholesaler dispatch.

**Maal Mangao** turns a quick spoken counter note into a structured, demand-ranked restock challan:

- **Zero typing required at the counter:** Tap-or-hold the mic and speak naturally, even with mid-sentence code-mixing (`"Maggi ಮತ್ತೆ ಎಣ್ಣೆ ಖಾಲಿ ಆಯ್ತು"`, `"Customer ne Parle-G maanga, nahi hai"`, `"Bullet rice is over"`).
- **Exact brand & variety fidelity:** Keeps `"Bullet Rice"`, `"Sona Masoori Rice"`, `"Nandi Maida"`, and `"Strawberry Chocolate"` separate instead of collapsing them into generic staples.
- **Demand-weighted restock priority:** Repeated mentions increment `asked_count` automatically so high-demand items rise to the top of the **Evening Summary**.
- **Human-in-the-loop WhatsApp dispatch:** Generates a clean, numbered order message and `wa.me` deep link only after the summary is reviewed and the shopkeeper confirms.

---

## Real Counter Workflow

1. **Counter Rush (Morning / Afternoon)**  
   A customer asks for *Bullet Rice* or *Nandi Maida*, which is out of stock. While packing groceries and handling cash, the shopkeeper taps or holds the mic and says `"Bullet rice is over"` or `"Customer sakkare kelidru, stock illa"`.
2. **Automatic Demand Tracking**  
   Every repeat mention of an item already on the active list increments `asked_count` instead of creating duplicate entries, while distinct brands and varieties stay separate.
3. **Evening Challan & One-Tap WhatsApp Order**  
   At closing time, the shopkeeper opens **Evening Summary** (ranked highest `asked_count` first), speaks or types the wholesaler's name and WhatsApp number inline, inspects the outgoing message preview, and slides to open **WhatsApp**.

---

## Key Features

### Multilingual Voice & Agent Engine
- **Browser Audio Capture (`MediaRecorder`):** Records compressed audio (`audio/webm` / `audio/mp4`) with live audio-level waveform feedback (`ReactiveVoiceBar`, `AiVoiceConsole`) and typed/slash-command fallback (`/summary`, `/catalog`, `/clear`).
- **Regional Transcription + Multimodal Fallback:** Transcribes `kn-IN`, `hi-IN`, `en-IN`, `mr-IN`, `ta-IN`, and `auto` code-mixed speech via Gemini (`gemini-3.5-transcribe` with automatic model fallback), passing raw audio directly to the multimodal tool-calling model if transcription returns empty.
- **Deterministic Brand & Fuzzy Matching Guard:** `findFuzzyMatches()` and `resolveSpecificItemName()` in `src/shared/kiranaCatalog.ts` match 135+ kirana items across English, Hindi, Kannada, and regional aliases while protecting spoken brand/variety modifiers.
- **8-Tool Structured Function Calling:** Executes `add_items`, `remove_item`, `set_quantity`, `clear_list`, `get_summary`, `prepare_whatsapp_order`, `ask_clarification`, and `reply` with server-enforced confirmation gates before clearing lists or preparing WhatsApp links.

### Shopkeeper Workspace & Mobile-First PWA
- **Multi-List Management & 135+ Item Catalog:** Pre-seeded starter lists (*Today's Out-of-Stock*, *Grains, Atta & Maida*, *Dairy, Bread & Drinks*, *Snacks & Biscuits*, *Oils, Sugar & Masala*, *Cleaning & Pooja*), custom `+ New List` creation, and a category-grouped quick-add catalog drawer.
- **Interactive Evening Summary & Supplier Voice Input:** Speak or type supplier details directly in `SummaryView` (`POST /api/transcribe-supplier`), view demand-ranked receipt lines, copy text, or slide to launch `https://wa.me/...`.
- **Command Search (`ActionSearchBar`) & Order History:** Quick keyboard/tap search across catalog items and slash commands, plus a 14-day order history timeline in `SettingsView`.
- **Offline-Ready Installable PWA:** Warm cream (`#FFF8EF`), saffron (`#D9480F`), and WhatsApp green (`#2F9E44`) palette with `>=48–56px` touch targets, `Inter` + `Noto Sans Kannada` / `Devanagari` / `Tamil` typography, Workbox asset caching, and `localStorage` persistence.

### Security & Sandbox Mode
- **Multi-User Shop Authentication:** Shopkeepers can **Sign Up** or **Sign In** via phone number or username. Passcodes are hashed with Node `crypto.scryptSync` and per-user random salts (persisted to `.data/users.json`), backed by HMAC-SHA256 Bearer tokens and IP rate limiting (`25 attempts / 60s`).
- **Standalone Demo Sandbox:** Launches an isolated session (`POST /api/auth/demo`) preloaded with 10 sample items and one-tap multilingual test sentences without touching local shop lists.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Mobile-First React 19 PWA (Vite 8 + Tailwind CSS v4)"]
        UI["Views & Motion UI\n(LoginView · Counter · SummaryView · SettingsView · DemoView)"]
        REC["Audio Capture\n(src/voice/audioRecorder.ts · MediaRecorder)"]
        STORE["Offline Persistence\n(src/storage/shopStorage.ts · localStorage)"]
        UI --> REC
        UI <--> STORE
    end

    subgraph Server["Express Backend (server.ts · Port 3000)"]
        AUTH["Auth & Rate Limiter\n(src/server/auth.ts · scrypt + HMAC-SHA256)"]
        API_AUTH["POST /api/auth/signup | login | setup | demo"]
        API_AGENT["POST /api/agent"]
        API_SUP["POST /api/transcribe-supplier"]

        subgraph AgentEngine["Agent Orchestrator (src/server/agent.ts)"]
            STT["Gemini Audio Transcriber\n(transcribeAudioWithGemini + fallback chain)"]
            CATALOG["Catalog & Brand Guard\n(src/shared/kiranaCatalog.ts)"]
            TOOLS["Gemini Function-Calling Loop\n(8 Typed Tools + Safety Gates)"]
            STT --> CATALOG --> TOOLS
        end

        API_AUTH --> AUTH
        AUTH --> API_AGENT
        AUTH --> API_SUP
        API_AGENT --> AgentEngine
        API_SUP --> STT
    end

    subgraph External["External Services"]
        GEMINI["Google Gemini API\n(@google/genai v1beta · Server-Side Key Only)"]
        WA["WhatsApp Deep Link\n(https://wa.me/?text=...)"]
    end

    REC -- "Base64 Audio / Transcript + Bearer Token" --> API_AGENT
    REC -- "Supplier Voice Clip + Bearer Token" --> API_SUP
    AgentEngine <-- "Function Calling / Audio" --> GEMINI
    UI -- "User-Confirmed Launch" --> WA
```

### Turn Execution Lifecycle

1. **Auth Session:** Clients authenticate via `Sign Up`, `Sign In`, or `Demo` and attach `Authorization: Bearer <token>` to `/api/agent` and `/api/transcribe-supplier`.
2. **Capture & Upload:** `MicrophoneRecorder` captures browser audio (`audio/webm` / `audio/mp4`, max 8 MB payload) or typed text and sends it with the active stock list and language preference (`auto`, `hi-IN`, `kn-IN`, `en-IN`, `mr-IN`, `ta-IN`).
3. **Transcription & Multimodal Fallback:** `transcribeAudioWithGemini()` converts audio to text. If transcription fails or returns empty, the audio inline part is passed directly to the Gemini tool-calling loop.
4. **Tool Loop & Safety Guards:** Up to 6 function-calling turns execute against the turn state. `clear_list(confirmed: true)` requires prior confirmation state, and `prepare_whatsapp_order()` is blocked until `get_summary()` has been shown.
5. **Client Sync & Dispatch:** Updated items persist in `localStorage`. In `SummaryView`, the owner reviews the sorted challan and confirms before opening `wa.me`.

---

## Project Structure

```text
Maal-Mangao/
├── index.html                        # PWA metadata, viewport config, Inter & Indic Google Fonts
├── metadata.json                     # App manifest & microphone/server-side Gemini capabilities
├── package.json                      # Scripts (dev, start, build, preview, lint, test) & dependencies
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite 8, Tailwind v4, VitePWA Workbox & asset copy plugin
├── server.ts                         # Express API server + Vite dev middleware / prod static serving
├── .env.example                      # Environment template (GEMINI_API_KEY, GEMINI_MODEL, etc.)
├── public/                           # PWA icons (icon.svg, apple-touch-icon, 192/512/maskable PNGs)
├── src/
│   ├── main.tsx                      # React entry & PWA service worker registration
│   ├── index.css                     # Tailwind CSS v4 theme tokens, print & reduced-motion styles
│   ├── App.tsx                       # Authenticated counter shell, voice studio, multi-list workspace
│   ├── assets/images/                # Kirana storefront illustration assets
│   ├── components/
│   │   ├── ClarificationModal.tsx    # 2-option tap modal when spoken item is ambiguous
│   │   ├── DemoView.tsx              # Interactive sandbox with preset multilingual test phrases
│   │   ├── LoginView.tsx             # Sign In / Sign Up / First-Time Setup & Demo launcher
│   │   ├── PWAInstallButton.tsx      # Install-to-homescreen trigger
│   │   ├── SettingsView.tsx          # Owner/supplier defaults, language & 14-day order timeline
│   │   ├── SummaryView.tsx           # Demand-sorted challan, inline supplier voice/input & WhatsApp preview
│   │   └── kokonut/                  # Custom motion-driven UI primitives (AiVoiceConsole, ActivityRings,
│   │                                 # ActionSearchBar, HoldButton, SlideToConfirm, SmoothDrawer, etc.)
│   ├── hooks/
│   │   ├── useOnlineStatus.ts        # Online/offline network state hook
│   │   └── usePWAInstall.ts          # beforeinstallprompt lifecycle hook
│   ├── server/
│   │   ├── agent.ts                  # System instruction, 8 Gemini tools & turn execution engine
│   │   ├── auth.ts                   # Multi-user scrypt hashing, HMAC-SHA256 tokens & rate limiter
│   │   └── geminiClient.ts           # @google/genai client, model fallback & supplier voice parser
│   ├── shared/
│   │   ├── kiranaCatalog.ts          # 135+ kirana catalog items, fuzzy matcher & brand guard
│   │   └── types.ts                  # Shared TypeScript interfaces (StockItem, AgentRequest/Response)
│   ├── storage/
│   │   └── shopStorage.ts            # Starter lists, multi-list & 14-day history localStorage store
│   └── voice/
│       ├── audioRecorder.ts          # Browser MediaRecorder wrapper with live volume/FFT frames
│       ├── speechProvider.ts         # Pluggable STT provider interface
│       ├── sarvamStub.ts             # Reference stub for Sarvam AI STT integration
│       └── tts.ts                    # Subtle Web Audio start/stop feedback chimes
└── tests/
    └── agent.test.ts                 # Unit & integration tests (catalog, tools, auth, live smoke test)
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion (`motion/react`), Lucide React |
| **PWA & Offline** | `vite-plugin-pwa`, Workbox runtime caching, browser `localStorage` |
| **Backend** | Node.js 22+, Express 4, `tsx`, `dotenv` |
| **AI & Audio** | `@google/genai` (`v1beta`), `gemini-2.5-flash` / `gemini-4-hydrogen` / `gemini-3.1-flash-lite`, `gemini-3.5-transcribe`, Browser `MediaRecorder` |
| **Security** | `crypto.scryptSync` per-user salted hashing, HMAC-SHA256 Bearer tokens, IP rate limiting, server-only API keys |
| **Testing & QA** | Vitest 5, TypeScript (`tsc --noEmit`) |

---

## Getting Started

### Prerequisites

- **Node.js** `22+` (or `20+`) and **npm**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone & Install

```bash
git clone https://github.com/Vikasmv2007/Maal-Mangao.git
cd Maal-Mangao
npm install
```

### 2. Configure Environment Variables

Copy the template and add your server-side secrets (never commit `.env`):

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | **Yes** | — | Server-side Google Gemini API key used by `src/server/geminiClient.ts`. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Primary Gemini model (automatically falls back across `gemini-2.5-flash`, `gemini-4-hydrogen`, `gemini-3.1-flash-lite`). |
| `SHOP_PASSCODE` | No | — | Optional shared fallback passcode for single-shop owner sign-in. |
| `SESSION_SECRET` | No | Random 32 bytes | Secret used to sign HMAC-SHA256 session tokens (recommended in production so sessions survive restarts). |
| `PORT` | No | `3000` | Port for the Express + Vite server. |

### 3. Run Locally

```bash
npm run dev
```

This starts the unified Express API and Vite SPA server at **`http://localhost:3000`**.  
For the best mobile counter experience, test in Chrome DevTools at **`390×844`** or install it as a PWA.

### 4. Production Build & Start

```bash
npm run build
npm start
```

`npm run build` outputs the bundled PWA to `dist/` and copies `src/assets/` for static resolution; `npm start` launches `server.ts` with `NODE_ENV=production`.

---

## API Reference

All endpoints are served from `server.ts`. Protected endpoints require `Authorization: Bearer <token>`.

| Method & Endpoint | Auth | Rate Limited | Description |
| --- | --- | --- | --- |
| `GET /api/auth/status` | Public | No | Returns whether accounts are initialized (`initialized`, `usesEnvPasscode`, `userCount`). |
| `POST /api/auth/signup` | Public | Yes (`25/min/IP`) | Registers a new shop account (`shopName`, `identifier`/`phone`, `passcode`, optional `confirmPasscode`). |
| `POST /api/auth/setup` | Public | Yes (`25/min/IP`) | Claims initial single-shop setup when no accounts or `SHOP_PASSCODE` exist yet. |
| `POST /api/auth/login` | Public | Yes (`25/min/IP`) | Verifies owner passcode (and optional `identifier`/`phone`) and returns a signed Bearer token. |
| `POST /api/auth/demo` | Public | No | Issues a 4-hour `demo`-scoped Bearer token for the interactive sandbox. |
| `POST /api/agent` | Bearer | — | Accepts `{ transcript?, audioBase64?, audioMimeType?, items, language, settings, summaryShown, ... }` and returns updated `list`, `reply_text`, `heard_transcript`, `clarification`, or `whatsapp_url`. |
| `POST /api/transcribe-supplier` | Bearer | — | Extracts `{ supplierName, supplierPhone, transcript }` from a spoken supplier voice clip. |

---

## Testing & Verification

```bash
# Type-check the entire project (client, server, shared, tests)
npm run lint

# Run unit & acceptance tests (catalog normalization, brand guard, tool execution, auth)
npm test
```

To also run the optional live Gemini API smoke test inside `tests/agent.test.ts`:

```bash
GEMINI_API_KEY="your_key" npm test
```

---

## Extending Maal Mangao

- **Adding Catalog Items & Regional Aliases:** Update `KIRANA_CATALOG` in `src/shared/kiranaCatalog.ts` with the canonical `name`, multilingual `aliases` (Kannada/Hindi/Devanagari/transliterations), `defaultUnit`, and `category`.
- **Plugging in a Custom Speech-to-Text Provider:** Implement the `SpeechToTextProvider` interface in `src/voice/speechProvider.ts` (see `src/voice/sarvamStub.ts` for an example Sarvam AI `saarika:v2` adapter structure) and pass your transcriber into `runAgentTurn(req, { transcribeAudio })`.
- **Adding Agent Tools:** Declare new `FunctionDeclaration` schemas in `AGENT_TOOLS` and handle execution inside `executeToolCall()` in `src/server/agent.ts`.

---

## Contributing

Contributions, bug reports, regional language alias improvements, and catalog additions are very welcome!

1. **Fork** the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. **Keep changes focused** and follow existing TypeScript & Tailwind CSS v4 conventions.
3. **Verify locally** before opening a Pull Request:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
4. **Open a Pull Request** describing the counter scenario, bug fix, or catalog/language improvement and include screenshots or test coverage where applicable.

---

<div align="center">

Built for neighbourhood kirana shopkeepers who keep every street stocked.

</div>
