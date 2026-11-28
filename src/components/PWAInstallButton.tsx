import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-[20px] border border-[#D9480F]/30 bg-white px-3.5 py-2 text-sm font-semibold text-[#D9480F] shadow-sm hover:bg-[#FFF8EF] active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-[20px] border border-[#1F2933]/15 bg-white px-3 py-2 text-sm font-semibold text-[#1F2933] shadow-sm hover:bg-[#FFF8EF] whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2933]/50 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-[26px] bg-white p-6 shadow-2xl">
              <h2 id="ios-install-title" className="text-xl font-bold text-[#1F2933]">
                Install Maal Mangao
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#6B7280]">
                1. Tap the <strong className="text-[#1F2933]">Share</strong> icon in Safari.<br />
                2. Tap <strong className="text-[#1F2933]">Add to Home Screen</strong> to keep Maal Mangao on your phone.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[56px] rounded-[20px] bg-[#D9480F] text-base font-semibold text-white hover:bg-[#B83B0A]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
