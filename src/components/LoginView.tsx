import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Play, ShieldCheck, Store, UserPlus } from 'lucide-react';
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

  return (
    <div className="min-h-screen bg-[#FFF8EF] text-[#1F2933] flex flex-col">
      <header className="h-14 border-b border-[#1F2933]/10 bg-[#FFF8EF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="text-xl font-bold tracking-tight text-[#1F2933] whitespace-nowrap shrink-0">
            Maal Mangao
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleOpenDemo}
              disabled={demoLoading}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-[20px] bg-white px-4 py-2 text-sm font-semibold text-[#D9480F] shadow-xs hover:bg-stone-50 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Demo Page</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 lg:py-12 flex items-center">
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Shop Sign In & Sign Up */}
          <section className="lg:col-span-6 card-soft p-6 sm:p-8 flex flex-col justify-between">
            <div>
              {/* Sign In / Sign Up Tab Switcher */}
              <div
                className="grid grid-cols-2 gap-2 rounded-[22px] bg-[#FFF8EF] p-1.5"
                role="tablist"
                aria-label="Account mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isSignUp}
                  onClick={() => handleSelectTab('signin')}
                  className={`min-h-[52px] inline-flex items-center justify-center gap-2 rounded-[18px] px-4 text-base font-bold transition-all ${
                    !isSignUp
                      ? 'bg-[#D9480F] text-white shadow-sm'
                      : 'text-[#6B7280] hover:text-[#1F2933]'
                  }`}
                >
                  <KeyRound className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSignUp}
                  onClick={() => handleSelectTab('signup')}
                  className={`min-h-[52px] inline-flex items-center justify-center gap-2 rounded-[18px] px-4 text-base font-bold transition-all ${
                    isSignUp
                      ? 'bg-[#D9480F] text-white shadow-sm'
                      : 'text-[#6B7280] hover:text-[#1F2933]'
                  }`}
                >
                  <UserPlus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Sign Up</span>
                </button>
              </div>

              <div className="mt-5 flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-[#D9480F]/12 text-[#D9480F]">
                  {isSignUp ? (
                    <Store className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#D9480F]">
                    {isSignUp ? 'New Shop Registration' : 'Returning Shopkeeper'}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2933] text-balance">
                    {isSignUp ? 'Create your shop account' : 'Sign in to your counter'}
                  </h1>
                </div>
              </div>

              <p className="mt-3 text-base text-[#6B7280] leading-relaxed">
                {isSignUp
                  ? 'Register your kirana shop with a phone number or username and passcode to manage your stock lists.'
                  : 'Enter your phone number or username and passcode to open your stock notes and WhatsApp order.'}
              </p>

              <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
                {isSignUp && (
                  <div>
                    <label htmlFor="login-shop-name" className="block text-base font-semibold text-[#1F2933]">
                      Shop Name
                    </label>
                    <input
                      id="login-shop-name"
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. Sri Lakshmi Kirana"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="mt-1.5 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="login-identifier" className="block text-base font-semibold text-[#1F2933]">
                    Phone Number or Username
                    {!isSignUp && authStatus?.usesEnvPasscode ? (
                      <span className="font-normal text-[#6B7280]"> (optional for shop key)</span>
                    ) : null}
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required={isSignUp}
                    autoComplete="username"
                    placeholder="e.g. 9845012345 or ramesh"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="mt-1.5 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="login-passcode" className="block text-base font-semibold text-[#1F2933]">
                    {isSignUp ? 'Create Passcode (4+ characters)' : 'Passcode'}
                  </label>
                  <input
                    id="login-passcode"
                    type="password"
                    required
                    minLength={4}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    placeholder="Enter passcode"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="mt-1.5 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                  />
                </div>

                {isSignUp && (
                  <div>
                    <label htmlFor="login-confirm-passcode" className="block text-base font-semibold text-[#1F2933]">
                      Confirm Passcode
                    </label>
                    <input
                      id="login-confirm-passcode"
                      type="password"
                      required
                      minLength={4}
                      autoComplete="new-password"
                      placeholder="Re-enter passcode"
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      className="mt-1.5 min-h-[56px] w-full rounded-[20px] border border-stone-200 bg-[#FFF8EF] px-4 text-lg text-[#1F2933] focus:border-[#D9480F] focus:outline-none"
                    />
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-[20px] border border-[#D9480F]/30 bg-red-50 px-4 py-3 text-sm font-semibold text-[#D9480F]">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || authStatus === null}
                  className="mt-2 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-[22px] bg-[#D9480F] px-6 py-4 text-lg font-bold text-white shadow-md hover:bg-[#B83B0A] active:scale-[0.98] disabled:opacity-50 transition-transform"
                >
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : isSignUp
                        ? 'Create Account & Open Shop'
                        : 'Sign In to Shop'}
                  </span>
                  <ArrowRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </button>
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

            <div className="mt-6 flex items-center gap-2.5 pt-4 border-t border-stone-100 text-sm font-medium text-[#6B7280]">
              <ShieldCheck className="h-4 w-4 text-[#2F9E44] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Passcode hashed and verified on server. Notes stay on your device.</span>
            </div>
          </section>

          {/* Right Column: Kirana Illustration + Dedicated Demo Page Launcher */}
          <section className="lg:col-span-6 card-soft p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="overflow-hidden rounded-[22px] bg-[#FFF8EF]">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/kirana_shop_hero_1795850587490.jpg"
                    alt="Warm Indian kirana shop counter with groceries and notebook"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-52 sm:h-60 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-52 sm:h-60 w-full flex-col items-center justify-center bg-gradient-to-br from-[#FFF8EF] to-[#D9480F]/10 p-6 text-center">
                    <Store className="h-12 w-12 text-[#D9480F]" strokeWidth={1.75} aria-hidden="true" />
                    <p className="mt-2 text-lg font-bold text-[#1F2933]">Maal Mangao Kirana Assistant</p>
                  </div>
                )}
              </div>

              <p className="mt-5 text-sm font-semibold text-[#2F9E44]">No login needed to test</p>
              <h2 className="mt-1 text-2xl font-bold text-[#1F2933] text-balance">
                Try the interactive Demo Page
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[#6B7280]">
                Speak or tap Hindi, Kannada, and English phrases with 10 preloaded kirana items and a live WhatsApp order preview.
              </p>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleOpenDemo}
                disabled={demoLoading}
                className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-[22px] bg-[#1F2933] px-6 py-4 text-lg font-bold text-white shadow-md hover:bg-[#1F2933]/90 active:scale-[0.98] disabled:opacity-60 transition-transform"
              >
                <Play className="h-5 w-5 text-[#D9480F]" strokeWidth={2} aria-hidden="true" />
                <span>{demoLoading ? 'Opening Demo...' : 'Open Demo Page'}</span>
              </button>
              <p className="mt-2.5 text-center text-sm font-medium text-[#6B7280]">
                Demo data stays separate from your shop list.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
