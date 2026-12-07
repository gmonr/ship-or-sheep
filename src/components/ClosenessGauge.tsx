"use client";

import React from "react";
import { AssessmentResult } from "@/lib/ai/types";
import { CueLanguage } from "@/lib/storage/types";

interface ClosenessGaugeProps {
  assessment: AssessmentResult;
  cueLanguage: CueLanguage;
}

export function ClosenessGauge({ assessment, cueLanguage }: ClosenessGaugeProps) {
  const score = Math.max(0, Math.min(100, assessment.closenessScore));
  const radius = 64;
  const cx = 84;
  const cy = 78;
  const semiCirc = Math.PI * radius;
  const offset = semiCirc * (1 - score / 100);

  const strokeColor =
    assessment.verdict === "nailed"
      ? "#2E7D5B"
      : assessment.verdict === "close"
        ? "#0F5C6E"
        : "#D95D39";

  const badgeBg =
    assessment.verdict === "nailed"
      ? "bg-[#E7F4EE] text-[#226246]"
      : assessment.verdict === "close"
        ? "bg-[#E6F2F4] text-[#0F5C6E]"
        : "bg-[#FBECE7] text-[#B64424]";

  const verdictLabel =
    assessment.verdict === "nailed"
      ? cueLanguage === "es"
        ? "En el blanco"
        : "Target Hit"
      : assessment.verdict === "close"
        ? cueLanguage === "es"
          ? "Muy cerca"
          : "Almost There"
        : cueLanguage === "es"
          ? "Ajusta la boca"
          : "Keep Tuning";

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex flex-col items-center">
        <svg width="168" height="94" viewBox="0 0 168 94" className="overflow-visible">
          {/* Background semi-circle track */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="#E7DEC9"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Progress semi-circle arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={semiCirc}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>

        <div className="absolute bottom-1 flex flex-col items-center">
          <span className="font-display text-3xl font-semibold leading-none text-[#1C1917]">
            {score}
            <span className="text-base font-normal text-[#78716C]">%</span>
          </span>
          <span
            className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${badgeBg}`}
          >
            {verdictLabel}
          </span>
        </div>
      </div>

      {/* Sub-metrics breakdown */}
      <div className="mt-4 grid w-full grid-cols-3 gap-2">
        {assessment.subMetrics.map((m) => (
          <div
            key={m.labelEn}
            className="rounded-xl bg-[#F5EFE6] px-2.5 py-2 text-center"
          >
            <div className="text-[11px] font-medium text-[#57534E] truncate">
              {cueLanguage === "es" ? m.labelEs : m.labelEn}
            </div>
            <div className="mt-0.5 font-ipa text-sm font-semibold text-[#1C1917]">
              {m.score}%
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#E5DAC9]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${m.score}%`, backgroundColor: strokeColor }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
