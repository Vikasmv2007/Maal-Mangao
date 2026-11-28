import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runAgentTurn } from './src/server/agent.ts';
import { extractSupplierFromAudio } from './src/server/geminiClient.ts';
import {
  checkAuthRateLimit,
  claimShopPasscode,
  createDemoSession,
  getAuthStatus,
  registerShopUser,
  requireAuth,
  signSessionToken,
  verifyOwnerLogin,
} from './src/server/auth.ts';
import type { AgentRequest } from './src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json(getAuthStatus());
  });

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as {
      shopName?: unknown;
      identifier?: unknown;
      phone?: unknown;
      passcode?: unknown;
      confirmPasscode?: unknown;
    };
    const shopName = typeof body.shopName === 'string' ? body.shopName : '';
    const identifier =
      typeof body.identifier === 'string'
        ? body.identifier
        : typeof body.phone === 'string'
          ? body.phone
          : '';
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const confirmPasscode =
      typeof body.confirmPasscode === 'string' ? body.confirmPasscode : undefined;

    if (confirmPasscode !== undefined && confirmPasscode.trim() !== passcode.trim()) {
      res.status(400).json({ error: 'Passcodes do not match. Please re-enter.' });
      return;
    }

    const result = registerShopUser(shopName, identifier, passcode);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signSessionToken(result.session);
    res.status(201).json({
      token,
      session: {
        role: result.session.role,
        shopName: result.session.shopName,
        phone: result.session.phone,
      },
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as {
      shopName?: unknown;
      phone?: unknown;
      passcode?: unknown;
    };
    const shopName = typeof body.shopName === 'string' ? body.shopName : '';
    const phone = typeof body.phone === 'string' ? body.phone : '';
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';

    const result = claimShopPasscode(shopName, phone, passcode);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signSessionToken(result.session);
    res.json({
      token,
      session: {
        role: result.session.role,
        shopName: result.session.shopName,
        phone: result.session.phone,
      },
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as {
      passcode?: unknown;
      identifier?: unknown;
      phone?: unknown;
    };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const identifier =
      typeof body.identifier === 'string'
        ? body.identifier
        : typeof body.phone === 'string'
          ? body.phone
          : '';

    const result = verifyOwnerLogin(passcode, identifier);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signSessionToken(result.session);
    res.json({
      token,
      session: {
        role: result.session.role,
        shopName: result.session.shopName,
        phone: result.session.phone,
      },
    });
  });

  app.post('/api/auth/demo', (_req: Request, res: Response) => {
    const session = createDemoSession();
    const token = signSessionToken(session);
    res.json({
      token,
      session: {
        role: session.role,
        shopName: session.shopName,
        phone: session.phone,
      },
    });
  });

  app.post('/api/agent', requireAuth, async (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<AgentRequest> | undefined;
      const hasTranscript = body && typeof body.transcript === 'string';
      const hasAudio =
        body &&
        typeof body.audioBase64 === 'string' &&
        body.audioBase64.trim().length > 0;

      if (!body || (!hasTranscript && !hasAudio)) {
        res.status(400).json({
          list: Array.isArray(body?.items) ? body.items : [],
          reply_text: 'Phir se bolo.',
          language: 'hi-IN',
          error: 'Invalid request payload: transcript or audioBase64 is required.',
        });
        return;
      }

      if (hasAudio && body.audioBase64!.length > 8 * 1024 * 1024) {
        res.status(413).json({
          list: Array.isArray(body.items) ? body.items : [],
          reply_text: 'Please keep voice clip short.',
          language: 'en-IN',
          error: 'Voice clip is too large.',
        });
        return;
      }

      const safeMime =
        typeof body.audioMimeType === 'string' && /^audio\/[a-z0-9.+-]+$/i.test(body.audioMimeType.split(';')[0].trim())
          ? body.audioMimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';

      const agentReq: AgentRequest = {
        transcript: hasTranscript ? body.transcript : undefined,
        audioBase64: hasAudio ? body.audioBase64 : undefined,
        audioMimeType: hasAudio ? safeMime : undefined,
        items: Array.isArray(body.items) ? body.items : [],
        language: body.language ?? 'auto',
        settings: body.settings ?? {
          ownerPhone: '',
          supplierName: '',
          supplierPhone: '',
          defaultLanguage: 'auto',
        },
        summaryShown: Boolean(body.summaryShown),
        pendingClarification: body.pendingClarification ?? null,
        pendingClearConfirmation: Boolean(body.pendingClearConfirmation),
      };

      const result = await runAgentTurn(agentReq);
      res.status(result.error ? 502 : 200).json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Server error';
      res.status(500).json({
        list: [],
        reply_text: 'Phir se bolo.',
        language: 'hi-IN',
        error: msg,
      });
    }
  });

  app.post('/api/transcribe-supplier', requireAuth, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        audioBase64?: unknown;
        audioMimeType?: unknown;
        language?: unknown;
      };
      if (typeof body.audioBase64 !== 'string' || body.audioBase64.trim().length === 0) {
        res.status(400).json({ error: 'Voice clip is required.' });
        return;
      }
      if (body.audioBase64.length > 8 * 1024 * 1024) {
        res.status(413).json({ error: 'Voice clip is too large.' });
        return;
      }
      const safeMime =
        typeof body.audioMimeType === 'string' &&
        /^audio\/[a-z0-9.+-]+$/i.test(body.audioMimeType.split(';')[0].trim())
          ? body.audioMimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';
      const languageHint = typeof body.language === 'string' ? body.language : 'auto';

      const parsed = await extractSupplierFromAudio(body.audioBase64.trim(), safeMime, languageHint);
      res.json(parsed);
    } catch {
      res.status(502).json({ error: 'Could not transcribe supplier voice. Please type instead.' });
    }
  });

  if (!isProd) {
    // Serve a WebSocket-free /@vite/client shim when HMR/WS are disabled so the browser
    // never attempts failing WebSocket connections through the Cloud Run proxy.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(
        [
          'const sheetsMap = new Map();',
          'const linkSheetsMap = new Map();',
          'if (typeof document !== "undefined") {',
          '  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {',
          '    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);',
          '  });',
          '  document.querySelectorAll("link[rel=\\"stylesheet\\"][data-vite-dev-id]").forEach((el) => {',
          '    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);',
          '  });',
          '}',
          'let lastInsertedStyle;',
          'export function updateStyle(id, content) {',
          '  if (linkSheetsMap.has(id)) return;',
          '  let style = sheetsMap.get(id);',
          '  if (!style) {',
          '    style = document.createElement("style");',
          '    style.setAttribute("type", "text/css");',
          '    style.setAttribute("data-vite-dev-id", id);',
          '    style.textContent = content;',
          '    if (!lastInsertedStyle) {',
          '      document.head.appendChild(style);',
          '      setTimeout(() => { lastInsertedStyle = undefined; }, 0);',
          '    } else {',
          '      lastInsertedStyle.insertAdjacentElement("afterend", style);',
          '    }',
          '    lastInsertedStyle = style;',
          '  } else if (style.textContent !== content) {',
          '    style.textContent = content;',
          '  }',
          '  sheetsMap.set(id, style);',
          '}',
          'export function removeStyle(id) {',
          '  if (linkSheetsMap.has(id)) {',
          '    document.querySelectorAll(`link[rel="stylesheet"][data-vite-dev-id="${CSS.escape(id)}"]`).forEach((el) => el.remove());',
          '    linkSheetsMap.delete(id);',
          '  }',
          '  const style = sheetsMap.get(id);',
          '  if (style) {',
          '    document.head.removeChild(style);',
          '    sheetsMap.delete(id);',
          '  }',
          '}',
          'export function createHotContext() {',
          '  return {',
          '    data: {},',
          '    accept() {},',
          '    acceptExports() {},',
          '    dispose() {},',
          '    prune() {},',
          '    invalidate() {},',
          '    on() {},',
          '    off() {},',
          '    send() {},',
          '  };',
          '}',
          'export function injectQuery(url, queryToInject) {',
          '  if (url[0] !== "." && url[0] !== "/") return url;',
          '  const pathname = url.replace(/[?#].*$/, "");',
          '  const { search, hash } = new URL(url, "http://vite.dev");',
          '  return `${pathname}?${queryToInject}${search ? "&" + search.slice(1) : ""}${hash || ""}`;',
          '}',
          'export class ErrorOverlay extends HTMLElement {}',
          'if (typeof customElements !== "undefined" && !customElements.get("vite-error-overlay")) {',
          '  customElements.define("vite-error-overlay", ErrorOverlay);',
          '}',
        ].join('\n')
      );
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maal Mangao server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Maal Mangao server:', err);
  process.exit(1);
});
