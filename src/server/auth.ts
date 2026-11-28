import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

export type AuthRole = 'owner' | 'demo';

export interface AuthSession {
  role: AuthRole;
  userId?: string;
  shopName: string;
  phone: string;
  exp: number;
}

const TOKEN_SECRET: Buffer = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

interface ShopUserRecord {
  key: string;
  shopName: string;
  phone: string;
  salt: string;
  hashHex: string;
  createdAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const USERS_FILE = path.resolve(DATA_DIR, 'users.json');

const usersByKey = new Map<string, ShopUserRecord>();
let legacyClaimedKey: string | null = null;

// In-memory rate limiter for auth endpoints (25 attempts per 60s per IP)
const AUTH_WINDOW_MS = 60_000;
const AUTH_MAX_ATTEMPTS = 25;
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function isTestRuntime(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
}

function loadPersistedUsers(): void {
  if (isTestRuntime()) return;
  if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) return;
  try {
    if (!fs.existsSync(USERS_FILE)) return;
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    usersByKey.clear();
    for (const item of parsed) {
      if (
        item &&
        typeof item.key === 'string' &&
        typeof item.shopName === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.hashHex === 'string'
      ) {
        usersByKey.set(item.key, {
          key: item.key,
          shopName: item.shopName,
          phone: typeof item.phone === 'string' ? item.phone : '',
          salt: item.salt,
          hashHex: item.hashHex,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        });
      }
    }
  } catch {
    // Ignore malformed file on boot
  }
}

function savePersistedUsers(): void {
  if (isTestRuntime()) return;
  if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const payload = JSON.stringify(Array.from(usersByKey.values()), null, 2);
    fs.writeFileSync(USERS_FILE, payload, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Ignore read-only container filesystem errors safely
  }
}

loadPersistedUsers();

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeAccountKey(rawIdentifier: string): {
  key: string;
  phone: string;
  valid: boolean;
} {
  const trimmed = rawIdentifier.trim();
  if (!trimmed) {
    return { key: '', phone: '', valid: false };
  }

  // If mostly digits (phone number), normalize to last 10 digits or full digit string
  const stripped = trimmed.replace(/[\s\-()]/g, '');
  if (/^\+?\d+$/.test(stripped)) {
    const digits = stripped.replace(/[^\d]/g, '');
    if (digits.length < 6 || digits.length > 15) {
      return { key: '', phone: '', valid: false };
    }
    const normalizedPhone =
      digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    return { key: normalizedPhone, phone: normalizedPhone, valid: true };
  }

  // Otherwise accept alphanumeric/email/username handle
  const cleanHandle = trimmed.toLowerCase();
  if (cleanHandle.length < 3 || cleanHandle.length > 60 || !/^[a-z0-9._@+-]+$/.test(cleanHandle)) {
    return { key: '', phone: '', valid: false };
  }
  return { key: cleanHandle, phone: '', valid: true };
}

export function checkAuthRateLimit(clientIp: string): boolean {
  const now = Date.now();
  const key = clientIp || 'unknown';
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function getAuthStatus(): {
  initialized: boolean;
  usesEnvPasscode: boolean;
  userCount: number;
} {
  const envPass = process.env.SHOP_PASSCODE?.trim();
  if (envPass) {
    return {
      initialized: true,
      usesEnvPasscode: true,
      userCount: usersByKey.size,
    };
  }
  return {
    initialized: usersByKey.size > 0,
    usesEnvPasscode: false,
    userCount: usersByKey.size,
  };
}

export function registerShopUser(
  shopName: string,
  identifier: string,
  passcode: string
): { ok: true; session: AuthSession } | { ok: false; error: string; status: number } {
  const cleanShop = shopName.trim().slice(0, 60);
  if (cleanShop.length < 2) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter your shop name (at least 2 characters).',
    };
  }

  const normalized = normalizeAccountKey(identifier);
  if (!normalized.valid) {
    return {
      ok: false,
      status: 400,
      error: 'Enter a valid phone number (6–15 digits) or username (3+ letters/numbers).',
    };
  }

  const cleanPass = passcode.trim();
  if (cleanPass.length < 4 || cleanPass.length > 64) {
    return {
      ok: false,
      status: 400,
      error: 'Passcode must be between 4 and 64 characters.',
    };
  }

  if (usersByKey.has(normalized.key)) {
    return {
      ok: false,
      status: 409,
      error: 'An account with this phone number or username already exists. Please sign in.',
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasscode(cleanPass, salt);
  const record: ShopUserRecord = {
    key: normalized.key,
    shopName: cleanShop,
    phone: normalized.phone,
    salt,
    hashHex,
    createdAt: new Date().toISOString(),
  };

  usersByKey.set(normalized.key, record);
  if (usersByKey.size === 1) {
    legacyClaimedKey = normalized.key;
  }
  savePersistedUsers();

  return {
    ok: true,
    session: {
      role: 'owner',
      userId: record.key,
      shopName: record.shopName,
      phone: record.phone,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    },
  };
}

export function claimShopPasscode(
  shopName: string,
  phone: string,
  passcode: string
): { ok: true; session: AuthSession } | { ok: false; error: string; status: number } {
  const envPass = process.env.SHOP_PASSCODE?.trim();
  if (envPass || usersByKey.size > 0) {
    return {
      ok: false,
      status: 403,
      error: 'First shop setup is already done. Use Sign Up to create a new account or Sign In.',
    };
  }

  const fallbackId = phone.trim() ? phone : `shop-${Date.now()}`;
  const cleanShop = shopName.trim() || 'My Kirana Shop';
  return registerShopUser(cleanShop, fallbackId, passcode);
}

export function verifyOwnerLogin(
  passcode: string,
  identifier?: string
): { ok: true; session: AuthSession } | { ok: false; error: string; status: number } {
  const cleanPass = passcode.trim();
  if (!cleanPass) {
    return { ok: false, status: 400, error: 'Please enter your passcode.' };
  }

  const rawId = (identifier || '').trim();

  // Check registered user account when identifier is provided
  if (rawId) {
    const normalized = normalizeAccountKey(rawId);
    const user = normalized.valid ? usersByKey.get(normalized.key) : undefined;
    if (user) {
      const candidateHex = hashPasscode(cleanPass, user.salt);
      const hashMatch = crypto.timingSafeEqual(
        Buffer.from(candidateHex, 'hex'),
        Buffer.from(user.hashHex, 'hex')
      );
      if (hashMatch) {
        return {
          ok: true,
          session: {
            role: 'owner',
            userId: user.key,
            shopName: user.shopName,
            phone: user.phone,
            exp: Date.now() + 1000 * 60 * 60 * 12,
          },
        };
      }
      return {
        ok: false,
        status: 401,
        error: 'Incorrect phone/username or passcode.',
      };
    }
  }

  // Fallback to configured SHOP_PASSCODE secret if present
  const envPass = process.env.SHOP_PASSCODE?.trim();
  if (envPass && timingSafeEqualStr(cleanPass, envPass)) {
    const cleanPhone = rawId.replace(/[^\d+]/g, '').slice(0, 16);
    return {
      ok: true,
      session: {
        role: 'owner',
        userId: 'env-owner',
        shopName: 'My Kirana Shop',
        phone: cleanPhone,
        exp: Date.now() + 1000 * 60 * 60 * 12,
      },
    };
  }

  // Backward-compatible single-shop passcode login when identifier is omitted
  if (!rawId) {
    if (usersByKey.size === 0) {
      return {
        ok: false,
        status: 400,
        error: 'No account found yet. Switch to Sign Up to create your shop account.',
      };
    }
    if (usersByKey.size > 1) {
      return {
        ok: false,
        status: 400,
        error: 'Please enter your phone number or username along with your passcode.',
      };
    }
    const singleUser =
      (legacyClaimedKey ? usersByKey.get(legacyClaimedKey) : undefined) ??
      Array.from(usersByKey.values())[0];
    if (singleUser) {
      const candidateHex = hashPasscode(cleanPass, singleUser.salt);
      const hashMatch = crypto.timingSafeEqual(
        Buffer.from(candidateHex, 'hex'),
        Buffer.from(singleUser.hashHex, 'hex')
      );
      if (hashMatch) {
        return {
          ok: true,
          session: {
            role: 'owner',
            userId: singleUser.key,
            shopName: singleUser.shopName,
            phone: singleUser.phone,
            exp: Date.now() + 1000 * 60 * 60 * 12,
          },
        };
      }
    }
  }

  return {
    ok: false,
    status: 401,
    error: 'Incorrect phone/username or passcode.',
  };
}

export function createDemoSession(): AuthSession {
  return {
    role: 'demo',
    shopName: 'Demo Kirana Store',
    phone: '',
    exp: Date.now() + 1000 * 60 * 60 * 4,
  };
}

export function signSessionToken(session: AuthSession): string {
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): AuthSession | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(payload)
    .digest('base64url');

  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AuthSession;
    if (!parsed || (parsed.role !== 'owner' && parsed.role !== 'demo')) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      list: [],
      reply_text: 'Phir se login karo.',
      language: 'hi-IN',
      error: 'Authentication required. Please sign in or use the Demo page.',
    });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({
      list: [],
      reply_text: 'Phir se login karo.',
      language: 'hi-IN',
      error: 'Session expired. Please sign in again.',
    });
    return;
  }
  (req as Request & { authSession?: AuthSession }).authSession = session;
  next();
}

export function resetAuthForTests(): void {
  usersByKey.clear();
  legacyClaimedKey = null;
  authAttempts.clear();
}
