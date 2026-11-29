import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface BackgroundPathsProps {
  className?: string;
  opacity?: number;
  pathCount?: number;
  strokeColor?: string;
}

interface CurvePathDef {
  id: number;
  d: string;
  width: number;
  baseOpacity: number;
  duration: number;
  delay: number;
}

function buildPaths(count: number, opacityScale: number): CurvePathDef[] {
  const clamped = Math.max(1, Math.min(10, count));
  const paths: CurvePathDef[] = [];

  for (let i = 0; i < clamped; i++) {
    const offset = i * 26;
    const d = [
      `M -80 ${120 + offset}`,
      `C 140 ${30 + offset * 0.7}, 340 ${240 - offset * 0.45}, 560 ${135 + offset * 0.6}`,
      `S 820 ${40 + offset * 0.4}, 900 ${175 + offset * 0.5}`,
    ].join(' ');

    paths.push({
      id: i,
      d,
      width: 1.1 + (i % 3) * 0.35,
      baseOpacity: Math.min(0.24, Math.max(0.04, (0.065 + i * 0.015) * opacityScale)),
      duration: 14 + i * 2.5,
      delay: i * 0.4,
    });
  }

  return paths;
}

/**
 * Subtle flowing SVG curve backdrop adapted from Kokonut `background-paths`
 * in brand saffron, with static rendering under `prefers-reduced-motion`.
 */
export const BackgroundPaths: React.FC<BackgroundPathsProps> = ({
  className = '',
  opacity = 1,
  pathCount = 5,
  strokeColor = '#D9480F',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const paths = useMemo(() => buildPaths(pathCount, opacity), [opacity, pathCount]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`.trim()}
    >
      <svg
        viewBox="0 0 820 340"
        preserveAspectRatio="none"
        className="h-full w-full"
        fill="none"
      >
        {paths.map((item) =>
          prefersReducedMotion ? (
            <path
              key={item.id}
              d={item.d}
              stroke={strokeColor}
              strokeWidth={item.width}
              strokeOpacity={item.baseOpacity}
              strokeLinecap="round"
            />
          ) : (
            <motion.path
              key={item.id}
              d={item.d}
              stroke={strokeColor}
              strokeWidth={item.width}
              strokeLinecap="round"
              initial={{
                pathLength: 0.45,
                pathOffset: 0,
                strokeOpacity: item.baseOpacity * 0.7,
              }}
              animate={{
                pathLength: [0.45, 0.85, 0.55],
                pathOffset: [0, 0.15, 0],
                strokeOpacity: [
                  item.baseOpacity * 0.7,
                  item.baseOpacity * 1.25,
                  item.baseOpacity * 0.7,
                ],
              }}
              transition={{
                duration: item.duration,
                repeat: Infinity,
                repeatType: 'reverse',
                ease: 'easeInOut',
                delay: item.delay,
              }}
            />
          )
        )}
      </svg>
    </div>
  );
};
