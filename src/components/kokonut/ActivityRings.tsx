import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface ActivityRingDatum {
  id: string;
  label: string;
  value: number;
  max: number;
  displayValue?: React.ReactNode;
  sublabel?: string;
  color?: 'saffron' | 'green' | 'ink';
}

export interface ActivityRingsProps {
  rings: ReadonlyArray<ActivityRingDatum>;
  size?: number;
  strokeWidth?: number;
  gap?: number;
  showLegend?: boolean;
  centerLabel?: React.ReactNode;
  activeRingId?: string | null;
  onActiveRingChange?: (id: string | null) => void;
  className?: string;
}

const COLOR_MAP: Record<'saffron' | 'green' | 'ink', string> = {
  saffron: '#D9480F',
  green: '#2F9E44',
  ink: '#1F2933',
};

const DOT_CLASS_MAP: Record<'saffron' | 'green' | 'ink', string> = {
  saffron: 'bg-[#D9480F]',
  green: 'bg-[#2F9E44]',
  ink: 'bg-[#1F2933]',
};

const DEFAULT_RING_COLORS: ReadonlyArray<'saffron' | 'green' | 'ink'> = [
  'saffron',
  'green',
  'ink',
];

/**
 * Concentric SVG activity rings adapted from Kokonut `apple-activity-card`
 * with interactive hover/focus dim and `tabular-nums` counters.
 */
export const ActivityRings: React.FC<ActivityRingsProps> = ({
  rings,
  size = 76,
  strokeWidth = 6,
  gap = 3,
  showLegend = true,
  centerLabel,
  activeRingId,
  onActiveRingChange,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [internalActiveId, setInternalActiveId] = useState<string | null>(null);

  const isControlled = activeRingId !== undefined;
  const effectiveActiveId = isControlled ? activeRingId : internalActiveId;

  const setActiveId = (id: string | null) => {
    if (!isControlled) {
      setInternalActiveId(id);
    }
    onActiveRingChange?.(id);
  };

  const center = size / 2;

  return (
    <div className={`flex items-center gap-3.5 ${className}`.trim()}>
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label="Stock readiness and demand rings"
        >
          {rings.map((ring, idx) => {
            const radius = center - strokeWidth / 2 - idx * (strokeWidth + gap);
            if (radius <= 3) return null;

            const circumference = 2 * Math.PI * radius;
            const ratio =
              ring.max > 0 ? Math.max(0, Math.min(1, ring.value / ring.max)) : 0;
            const dashOffset = circumference * (1 - ratio);
            const colorKey =
              ring.color ?? DEFAULT_RING_COLORS[idx % DEFAULT_RING_COLORS.length];
            const stroke = COLOR_MAP[colorKey];
            const isDimmed =
              effectiveActiveId !== null && effectiveActiveId !== ring.id;

            return (
              <g
                key={ring.id}
                onMouseEnter={() => setActiveId(ring.id)}
                onMouseLeave={() => setActiveId(null)}
                style={{
                  opacity: isDimmed ? 0.35 : 1,
                  transition: prefersReducedMotion ? 'none' : 'opacity 160ms ease',
                }}
              >
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke="rgba(31, 41, 51, 0.08)"
                  strokeWidth={strokeWidth}
                />
                <motion.circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={
                    prefersReducedMotion
                      ? { strokeDashoffset: dashOffset }
                      : { strokeDashoffset: circumference }
                  }
                  animate={{ strokeDashoffset: dashOffset }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          duration: 0.72,
                          delay: idx * 0.08,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                />
              </g>
            );
          })}
        </svg>

        {centerLabel !== undefined && centerLabel !== null && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-bold text-[#1F2933] tabular-nums">
            {centerLabel}
          </div>
        )}
      </div>

      {showLegend && rings.length > 0 && (
        <div className="min-w-0 flex-1 space-y-1">
          {rings.map((ring, idx) => {
            const colorKey =
              ring.color ?? DEFAULT_RING_COLORS[idx % DEFAULT_RING_COLORS.length];
            const isDimmed =
              effectiveActiveId !== null && effectiveActiveId !== ring.id;
            const isActive = effectiveActiveId === ring.id;

            return (
              <button
                key={ring.id}
                type="button"
                onMouseEnter={() => setActiveId(ring.id)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(ring.id)}
                onBlur={() => setActiveId(null)}
                onClick={() => setActiveId(isActive ? null : ring.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-[10px] px-1.5 py-0.5 text-left transition-opacity focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D9480F] ${
                  isDimmed ? 'opacity-35' : 'opacity-100'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASS_MAP[colorKey]}`}
                  />
                  <span className="truncate text-xs font-semibold text-[#1F2933]">
                    {ring.label}
                  </span>
                  {ring.sublabel && (
                    <span className="hidden truncate text-[11px] font-medium text-[#6B7280] sm:inline">
                      {ring.sublabel}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs font-bold text-[#1F2933] tabular-nums">
                  {ring.displayValue ?? `${ring.value}/${ring.max}`}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
