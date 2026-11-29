import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { SmoothDrawer } from './kokonut/index.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <motion.button
        type="button"
        onClick={install}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 500, damping: 30 }
        }
        className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-[#D9480F]/25 bg-white px-3.5 py-2 text-sm font-semibold text-[#D9480F] shadow-xs hover:bg-[#FFF8EF] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Install App</span>
      </motion.button>
    );
  }

  if (isIOS) {
    return (
      <>
        <motion.button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 500, damping: 30 }
          }
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-[#1F2933]/15 bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2933] shadow-xs hover:bg-[#FFF8EF] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Install</span>
        </motion.button>

        <SmoothDrawer
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          placement="responsive"
          surfaceClassName="bg-white border border-[#1F2933]/[0.08]"
          maxWidthClassName="max-w-sm"
          backdropClassName="bg-[#1F2933]/50 backdrop-blur-xs"
          ariaLabelledBy="ios-install-title"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] border border-[#D9480F]/15 bg-[#D9480F]/12 text-[#D9480F]">
              <Smartphone className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#D9480F]">
                iPhone &amp; iPad
              </p>
              <h2 id="ios-install-title" className="text-xl font-bold tracking-[-0.02em] text-[#1F2933]">
                Install Maal Mangao
              </h2>
            </div>
          </div>

          <ol className="mt-4 space-y-2.5">
            <li className="surface-inset flex items-center gap-3 rounded-[20px] p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D9480F] text-xs font-bold text-white tabular-nums">
                1
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#1F2933]/10 bg-white text-[#D9480F] shadow-xs">
                <Share className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1F2933]">
                  Tap the <strong className="font-bold">Share</strong> icon in Safari
                </p>
                <p className="text-xs text-[#6B7280]">
                  Located in the Safari browser toolbar
                </p>
              </div>
            </li>

            <li className="surface-inset flex items-center gap-3 rounded-[20px] p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2F9E44] text-xs font-bold text-white tabular-nums">
                2
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-[#1F2933]/10 bg-white text-[#2F9E44] shadow-xs">
                <PlusSquare className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1F2933]">
                  Tap <strong className="font-bold">Add to Home Screen</strong>
                </p>
                <p className="text-xs text-[#6B7280]">
                  Keep Maal Mangao one tap away on your phone
                </p>
              </div>
            </li>
          </ol>

          <motion.button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 500, damping: 30 }
            }
            className="mt-5 w-full min-h-[54px] rounded-[20px] bg-[#D9480F] text-base font-semibold text-white shadow-sm hover:bg-[#B83B0A] transition-colors"
          >
            Close
          </motion.button>
        </SmoothDrawer>
      </>
    );
  }

  return null;
};
