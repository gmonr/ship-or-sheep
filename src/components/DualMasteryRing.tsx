"use client";

import React from "react";

interface DualMasteryRingProps {
  /** 0–100 Ear Ring progress (outer teal ring) */
  earPct: number;
  /** 0–100 Voice Ring progress (inner terracotta ring) */
  voicePct: number;
  size?: number;
  centerLabel?: React.ReactNode;
}

export function DualMasteryRing({
  earPct,
  voicePct,
  size = 56,
  centerLabel,
}: DualMasteryRingProps) {
  const strokeWidth = size >= 64 ? 5.5 : 4.5;
  const center = size / 2;
  const outerR = center - strokeWidth / 2 - 2;
  const innerR = outerR - strokeWidth - 3;

  const outerCirc = 2 * Math.PI * outerR;
  const innerCirc = 2 * Math.PI * innerR;

  const earClamped = Math.max(0, Math.min(100, earPct));
  const voiceClamped = Math.max(0, Math.min(100, voicePct));

  const earOffset = outerCirc * (1 - earClamped / 100);
  const voiceOffset = innerCirc * (1 - voiceClamped / 100);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`Ear mastery ${earClamped}%, Voice mastery ${voiceClamped}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        {/* Outer Ear Track */}
        <circle
          cx={center}
          cy={center}
          r={outerR}
          fill="none"
          stroke="#E6DEC9"
          strokeWidth={strokeWidth}
        />
        {/* Outer Ear Progress (Ocean Teal) */}
        <circle
          cx={center}
          cy={center}
          r={outerR}
          fill="none"
          stroke="#0F5C6E"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={outerCirc}
          strokeDashoffset={earOffset}
          className="transition-all duration-500 ease-out"
        />

        {/* Inner Voice Track */}
        <circle
          cx={center}
          cy={center}
          r={innerR}
          fill="none"
          stroke="#EFE3D8"
          strokeWidth={strokeWidth}
        />
        {/* Inner Voice Progress (Terracotta Coral) */}
        <circle
          cx={center}
          cy={center}
          r={innerR}
          fill="none"
          stroke="#D95D39"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={innerCirc}
          strokeDashoffset={voiceOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      {centerLabel && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {centerLabel}
        </div>
      )}
    </div>
  );
}
