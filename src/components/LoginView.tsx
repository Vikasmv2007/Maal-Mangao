import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  MessageCircle,
  Mic,
  PackageCheck,
  Phone,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BackgroundPaths,
  CardFlip,
  DynamicText,
  KiranaCategoryIcon,
  MarkerText,
  ParticleButton,
  SmoothTabs,
  TypingText,
} from './kokonut/index.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export interface AuthStatusInfo {
  initialized: boolean;
  usesEnvPasscode: boolean;
  userCount?: number;
}

export interface AuthSuccessPayload {
  token: string;
  session: {
    role: 'owner' | 'demo';
    shopName: string;
    phone: string;
  };
}

interface LoginViewProps {
  authStatus: AuthStatusInfo | null;
  onAuthenticated: (payload: AuthSuccessPayload) => void;
  onEnterDemo: (payload: AuthSuccessPayload) => void;
}

type AuthTab = 'signin' | 'signup';

const VOICE_DEMO_PHRASES = [
  '"Atta aur Tel khatam ho gaya"',
  '"ಅಕ್ಕಿ ಖಾಲಿ ಆಗಿದೆ"',
  '"Maida 5 kg chahiye"',
] as const;

export const LoginView: React.FC<LoginViewProps> = ({
  authStatus,
  onAuthenticated,
  onEnterDemo,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('signin');
  const [userPickedTab, setUserPickedTab] = useState(false);

  const [shopName, setShopName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (!userPickedTab && authStatus) {
      setActiveTab(authStatus.initialized ? 'signin' : 'signup');
    }
  }, [authStatus, userPickedTab]);

  const handleSelectTab = (tab: AuthTab) => {
    setUserPickedTab(true);
    setActiveTab(tab);
    setErrorMsg(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (activeTab === 'signup') {
      if (passcode.trim() !== confirmPasscode.trim()) {
        setErrorMsg('Passcodes do not match. Please re-enter.');
        return;
      }
    }

    setSubmitting(true);

    try {
      const endpoint = activeTab === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const payload =
        activeTab === 'signup'
          ? { shopName, identifier, passcode, confirmPasscode }
          : { identifier, passcode };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            (activeTab === 'signup'
              ? 'Could not create account. Please check your details.'
              : 'Could not sign in. Please check your details.')
        );
        return;
      }
      onAuthenticated(data as AuthSuccessPayload);
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDemo = async () => {
    setErrorMsg(null);
    setDemoLoading(true);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setErrorMsg('Could not open demo page. Please try again.');
        return;
      }
      onEnterDemo(data as AuthSuccessPayload);
    } catch {
      setErrorMsg('Network error while starting demo.');
    } finally {
      setDemoLoading(false);
    }
  };

  const isSignUp = activeTab === 'signup';
  const passcodesMatch =
    confirmPasscode.trim().length > 0 && passcode.trim() === confirmPasscode.trim();
  const prefersReducedMotion = useReducedMotion();
  const collapseTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="relative min-h-screen bg-kokonut-cream text-[#1F2933] flex flex-col overflow-x-clip">
      <header className="sticky top-2.5 z-30 w-full px-3 sm:px-6 pt-2.5">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 rounded-full border border-[#1F2933]/[0.09] bg-[#FFF8EF]/85 px-3 sm:px-4 backdrop-blur-xl shadow-[0_8px_24px_-10px_rgba(31,41,51,0.12),inset_0_1px_0_rgba(255,255,255,0.85)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D9480F]/15 bg-[#D9480F]/12 text-[#D9480F]">
              <Store className="h-4.5 w-4.5" strokeWidth={1.85} aria-hidden="true" />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#D9480F] text-white ring-2 ring-[#FFF8EF]">
                <Mic className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#1F2933] whitespace-nowrap">
                Maal Mangao
              </span>
              <span className="hidden sm:inline-block text-xs font-semibold text-[#6B7280] whitespace-nowrap">
                Kirana Voice Counter
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <motion.button
              type="button"
              onClick={handleOpenDemo}
              disabled={demoLoading}
              whileTap={prefersReducedMotion || demoLoading ? undefined : { scale: 0.97 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 500, damping: 30 }
              }
              className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-[#1F2933]/[0.08] bg-white px-3.5 sm:px-4 py-2 text-sm font-semibold text-[#D9480F] shadow-xs hover:bg-stone-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{demoLoading ? 'Opening...' : 'Demo Page'}</span>
            </motion.button>
          </div>
        </div>
      </header>

      <div className="relative flex-1 flex items-center">
        <BackgroundPaths opacity={0.85} pathCount={5} strokeColor="#D9480F" />

        <main className="relative z-10 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
          <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Left Column: Shop Sign In & Sign Up */}
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
              }
              className="lg:col-span-6 card-soft p-5 sm:p-8 flex flex-col justify-between"
            >
              <div>
                {/* Sign In / Sign Up Tab Switcher */}
                <SmoothTabs<AuthTab>
                  items={[
                    {
                      id: 'signin',
                      label: 'Sign In',
                      icon: <KeyRound className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                    },
                    {
                      id: 'signup',
                      label: 'Sign Up',
                      icon: <UserPlus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
                    },
                  ]}
                  value={activeTab}
                  onChange={handleSelectTab}
                  variant="cream-white"
                  size="lg"
                  layoutMode="grid"
                  columns={2}
                  layoutId="login-auth-mode-tabs"
                  ariaLabel="Account mode"
                  className="w-full rounded-[22px] border border-[#1F2933]/[0.07]"
                  tabClassName="rounded-[18px]"
                  indicatorClassName="rounded-[18px]"
                />

                <div className="mt-5 flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] border border-[#D9480F]/15 bg-[#D9480F]/12 text-[#D9480F]">
                    {isSignUp ? (
                      <Store className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <KeyRound className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#D9480F]">
                      <DynamicText
                        as="span"
                        text={isSignUp ? 'New Shop Registration' : 'Returning Shopkeeper'}
                        direction="up"
                      />
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1F2933] text-balance">
                      {isSignUp ? 'Create your shop account' : 'Sign in to your counter'}
                    </h1>
                  </div>
                </div>

                <p className="mt-3 text-sm sm:text-base text-[#6B7280] leading-relaxed">
                  {isSignUp
                    ? 'Register your kirana shop with a phone number or username and passcode to manage your stock lists.'
                    : 'Enter your phone number or username and passcode to open your stock notes and WhatsApp order.'}
                </p>

                <form onSubmit={handleAuthSubmit} className="mt-5">
                  <AnimatePresence initial={false}>
                    {isSignUp && (
                      <motion.div
                        key="shop-name-field"
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={
                          prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }
                        }
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={collapseTransition}
                        className="overflow-hidden px-1 -mx-1"
                      >
                        <div className="pb-4">
                          <label
                            htmlFor="login-shop-name"
                            className="block text-sm sm:text-base font-semibold text-[#1F2933]"
                          >
                            Shop Name
                          </label>
                          <div className="relative mt-1.5">
                            <Store
                              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7280]"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <input
                              id="login-shop-name"
                              type="text"
                              required
                              minLength={2}
                              placeholder="e.g. Sri Lakshmi Kirana"
                              value={shopName}
                              onChange={(e) => setShopName(e.target.value)}
                              className="input-kirana min-h-[54px] w-full rounded-[20px] pl-11 pr-4 text-base sm:text-lg"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-sm sm:text-base font-semibold text-[#1F2933]"
                    >
                      Phone Number or Username
                      {!isSignUp && authStatus?.usesEnvPasscode ? (
                        <span className="font-normal text-[#6B7280]"> (optional for shop key)</span>
                      ) : null}
                    </label>
                    <div className="relative mt-1.5">
                      <Phone
                        className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7280]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <input
                        id="login-identifier"
                        type="text"
                        required={isSignUp}
                        autoComplete="username"
                        placeholder="e.g. 9845012345 or ramesh"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="input-kirana min-h-[54px] w-full rounded-[20px] pl-11 pr-4 text-base sm:text-lg"
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <label
                      htmlFor="login-passcode"
                      className="block text-sm sm:text-base font-semibold text-[#1F2933]"
                    >
                      {isSignUp ? 'Create Passcode (4+ characters)' : 'Passcode'}
                    </label>
                    <div className="relative mt-1.5">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7280]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <input
                        id="login-passcode"
                        type={showPasscode ? 'text' : 'password'}
                        required
                        minLength={4}
                        autoComplete={isSignUp ? 'new-password' : 'current-password'}
                        placeholder="Enter passcode"
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        className="input-kirana min-h-[54px] w-full rounded-[20px] pl-11 pr-13 text-base sm:text-lg"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((prev) => !prev)}
                        aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                        aria-pressed={showPasscode}
                        className="absolute right-1.5 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-[14px] text-[#6B7280] hover:bg-[#FFF8EF] hover:text-[#1F2933] transition-colors"
                      >
                        {showPasscode ? (
                          <EyeOff className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                        ) : (
                          <Eye className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isSignUp && (
                      <motion.div
                        key="confirm-passcode-field"
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={
                          prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }
                        }
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={collapseTransition}
                        className="overflow-hidden px-1 -mx-1"
                      >
                        <div className="pt-4">
                          <label
                            htmlFor="login-confirm-passcode"
                            className="block text-sm sm:text-base font-semibold text-[#1F2933]"
                          >
                            Confirm Passcode
                          </label>
                          <div className="relative mt-1.5">
                            <ShieldCheck
                              className={`pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 transition-colors ${
                                passcodesMatch ? 'text-[#2F9E44]' : 'text-[#6B7280]'
                              }`}
                              strokeWidth={1.85}
                              aria-hidden="true"
                            />
                            <input
                              id="login-confirm-passcode"
                              type={showPasscode ? 'text' : 'password'}
                              required
                              minLength={4}
                              autoComplete="new-password"
                              placeholder="Re-enter passcode"
                              value={confirmPasscode}
                              onChange={(e) => setConfirmPasscode(e.target.value)}
                              className="input-kirana min-h-[54px] w-full rounded-[20px] pl-11 pr-24 text-base sm:text-lg"
                            />
                            <AnimatePresence>
                              {passcodesMatch && (
                                <motion.span
                                  key="passcode-match-badge"
                                  initial={
                                    prefersReducedMotion
                                      ? { opacity: 0 }
                                      : { opacity: 0, scale: 0.85 }
                                  }
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={
                                    prefersReducedMotion
                                      ? { opacity: 0 }
                                      : { opacity: 0, scale: 0.85 }
                                  }
                                  transition={
                                    prefersReducedMotion
                                      ? { duration: 0 }
                                      : { type: 'spring', stiffness: 460, damping: 26 }
                                  }
                                  aria-label="Passcodes match"
                                  className="pointer-events-none absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full border border-[#2F9E44]/25 bg-[#2F9E44]/12 px-2.5 py-1 text-xs font-bold text-[#278539]"
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                                  <span>Match</span>
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {errorMsg && (
                      <motion.div
                        key="auth-error-alert"
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={
                          prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }
                        }
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={collapseTransition}
                        className="overflow-hidden"
                      >
                        <div className="pt-4">
                          <div
                            role="alert"
                            className="rounded-[20px] border border-[#D9480F]/30 bg-red-50 px-4 py-3 text-sm font-semibold text-[#D9480F]"
                          >
                            {errorMsg}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="pt-5">
                    <ParticleButton
                      type="submit"
                      variant="saffron"
                      loading={submitting}
                      disabled={authStatus === null}
                      className="min-h-[58px] w-full rounded-[22px] px-6 py-3.5 text-lg shadow-md"
                    >
                      <span className="inline-flex items-center justify-center gap-2">
                        <span>
                          {submitting
                            ? 'Please wait...'
                            : isSignUp
                              ? 'Create Account & Open Shop'
                              : 'Sign In to Shop'}
                        </span>
                        <ArrowRight className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      </span>
                    </ParticleButton>
                  </div>
                </form>

                <p className="mt-4 text-center text-sm font-medium text-[#6B7280]">
                  {isSignUp ? 'Already registered?' : 'New to Maal Mangao?'}{' '}
                  <button
                    type="button"
                    onClick={() => handleSelectTab(isSignUp ? 'signin' : 'signup')}
                    className="font-bold text-[#D9480F] hover:underline"
                  >
                    {isSignUp ? 'Sign In here' : 'Create a new account'}
                  </button>
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-stone-100">
                <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                  <span className="surface-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#1F2933]">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[#2F9E44] shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Hashed Auth</span>
                  </span>
                  <span className="surface-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#1F2933]">
                    <Lock
                      className="h-3.5 w-3.5 text-[#2F9E44] shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Local Notes</span>
                  </span>
                  <span className="surface-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#1F2933]">
                    <Sparkles
                      className="h-3.5 w-3.5 text-[#D9480F] shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Zero Setup</span>
                  </span>
                </div>
              </div>
            </motion.section>

            {/* Right Column: Bento Product Showcase + Dedicated Demo Page Launcher */}
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.32, delay: 0.07, ease: [0.22, 1, 0.36, 1] }
              }
              className="lg:col-span-6 card-soft p-5 sm:p-7 flex flex-col justify-between gap-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                {/* Hero Image Bento Tile */}
                <div className="sm:col-span-2 surface-inset rounded-[22px] p-3 flex flex-col justify-between">
                  <div className="relative overflow-hidden rounded-[18px] bg-[#FFF8EF]">
                    {!imgFailed ? (
                      <img
                        src="/src/assets/images/kirana_shop_hero_1795850587490.jpg"
                        alt="Warm Indian kirana shop counter with groceries and notebook"
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="h-44 sm:h-48 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-44 sm:h-48 w-full flex-col items-center justify-center bg-gradient-to-br from-[#FFF8EF] to-[#D9480F]/10 p-6 text-center">
                        <Store className="h-12 w-12 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
                        <p className="mt-2 text-lg font-bold text-[#1F2933]">
                          Maal Mangao Kirana Assistant
                        </p>
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#1F2933]/45 to-transparent"
                    />
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:right-auto inline-flex items-center gap-2 rounded-full border border-white/60 bg-[#FFF8EF]/90 px-3 py-1.5 backdrop-blur-md shadow-xs">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[#2F9E44]"
                        aria-hidden="true"
                      />
                      <DynamicText
                        as="span"
                        texts={[
                          'No login needed to test',
                          'Hindi · Kannada · English',
                          'Live WhatsApp order preview',
                        ]}
                        intervalMs={3200}
                        direction="up"
                        className="text-xs font-bold text-[#1F2933]"
                      />
                    </div>
                  </div>

                  <div className="px-1.5 pt-3 pb-0.5">
                    <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#1F2933] text-balance">
                      <MarkerText variant="highlight">Try the interactive Demo Page</MarkerText>
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#6B7280]">
                      Speak or tap Hindi, Kannada, and English phrases with 10 preloaded kirana items and a live WhatsApp order preview.
                    </p>
                  </div>
                </div>

                {/* Interactive Voice-to-Stock CardFlip Tile */}
                <CardFlip
                  className="h-full"
                  faceClassName="h-full"
                  frontLabel="Voice sample preview, tap to flip to parsed stock pills"
                  backLabel="Parsed stock pills and WhatsApp ready preview, tap to flip back"
                  front={
                    <div className="surface-inset h-full min-h-[214px] rounded-[20px] p-4 flex flex-col justify-between transition-colors hover:border-[#D9480F]/30">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D9480F]/12 px-2.5 py-1 text-[11px] font-bold text-[#D9480F]">
                          <Mic className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                          <span>Voice Input</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B7280]">
                          <RefreshCw className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                          <span>Tap to flip</span>
                        </span>
                      </div>

                      <div className="my-3 min-h-[64px] flex items-center">
                        <TypingText
                          as="p"
                          texts={VOICE_DEMO_PHRASES}
                          typingSpeedMs={42}
                          deletingSpeedMs={24}
                          pauseAfterTypeMs={1600}
                          className="text-base font-bold leading-snug text-[#1F2933]"
                        />
                      </div>

                      <p className="text-xs font-medium text-[#6B7280]">
                        Auto-detects spoken stock items
                      </p>
                    </div>
                  }
                  back={
                    <div className="h-full min-h-[214px] rounded-[20px] border border-[#2F9E44]/25 bg-[#FFF8EF] p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2F9E44]/12 px-2.5 py-1 text-[11px] font-bold text-[#278539]">
                          <CheckCircle2 className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                          <span>Parsed Stock</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B7280]">
                          <RefreshCw className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                          <span>Flip back</span>
                        </span>
                      </div>

                      <div className="my-2.5 space-y-2">
                        <div className="flex items-center gap-2 rounded-[12px] border border-[#1F2933]/[0.08] bg-white px-2.5 py-1.5 shadow-xs">
                          <KiranaCategoryIcon itemName="Atta" size="sm" />
                          <span className="truncate text-xs font-bold text-[#1F2933] tabular-nums">
                            Atta · 10 kg · 2×
                          </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-[12px] border border-[#1F2933]/[0.08] bg-white px-2.5 py-1.5 shadow-xs">
                          <KiranaCategoryIcon itemName="Oil" size="sm" />
                          <span className="truncate text-xs font-bold text-[#1F2933] tabular-nums">
                            Oil · 5 L · 1×
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2F9E44] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                          <MessageCircle className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                          <span>WhatsApp Ready</span>
                        </span>
                      </div>
                    </div>
                  }
                />

                {/* Capability Bento Tile */}
                <div className="surface-inset h-full min-h-[214px] rounded-[20px] p-4 flex flex-col justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Kirana Counter Kit
                  </p>

                  <div className="my-2 space-y-2">
                    <div className="flex items-center gap-2.5 rounded-[12px] border border-[#1F2933]/[0.08] bg-white px-2.5 py-1.5 shadow-xs">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-[#D9480F]/12 text-[#D9480F]">
                        <Globe className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1F2933] leading-tight">
                          6 Languages
                        </p>
                        <p className="text-[11px] text-[#6B7280] leading-tight">
                          HI · KN · EN · MR · TA
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-[12px] border border-[#1F2933]/[0.08] bg-white px-2.5 py-1.5 shadow-xs">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-[#1F2933]/8 text-[#1F2933]">
                        <PackageCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1F2933] leading-tight tabular-nums">
                          155+ Items
                        </p>
                        <p className="text-[11px] text-[#6B7280] leading-tight">
                          Smart kirana catalog
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-[12px] border border-[#1F2933]/[0.08] bg-white px-2.5 py-1.5 shadow-xs">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-[#2F9E44]/12 text-[#2F9E44]">
                        <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1F2933] leading-tight">
                          1-Tap WhatsApp
                        </p>
                        <p className="text-[11px] text-[#6B7280] leading-tight">
                          Formatted supplier list
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-1">
                <motion.button
                  type="button"
                  onClick={handleOpenDemo}
                  disabled={demoLoading}
                  whileTap={prefersReducedMotion || demoLoading ? undefined : { scale: 0.98 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 500, damping: 30 }
                  }
                  className="flex min-h-[58px] w-full items-center justify-center gap-3 rounded-[22px] bg-[#1F2933] px-6 py-3.5 text-lg font-bold text-white shadow-md hover:bg-[#1F2933]/90 disabled:opacity-60 transition-colors"
                >
                  <Play className="h-5 w-5 text-[#D9480F]" strokeWidth={2} aria-hidden="true" />
                  <span>{demoLoading ? 'Opening Demo...' : 'Open Demo Page'}</span>
                </motion.button>
                <p className="mt-2 text-center text-xs sm:text-sm font-medium text-[#6B7280]">
                  Demo data stays separate from your shop list.
                </p>
              </div>
            </motion.section>
          </div>
        </main>
      </div>
    </div>
  );
};
