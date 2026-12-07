"use client";

import React from "react";
import { PhonemeSpec } from "@/data/curriculum";
import { CueLanguage } from "@/lib/storage/types";

interface MouthCueCardProps {
  sound: PhonemeSpec;
  accent: "teal" | "coral";
  cueLanguage: CueLanguage;
  onChangeLanguage?: (lang: CueLanguage) => void;
  compact?: boolean;
}

function MouthPostureIcon({
  lipShape,
  jawOpen,
  color,
}: {
  lipShape: PhonemeSpec["lipShape"];
  jawOpen: PhonemeSpec["jawOpen"];
  color: string;
}) {
  const rx = lipShape === "rounded" ? 11 : lipShape === "spread" ? 20 : 16;
  const ry = jawOpen === "wide" ? 13 : jawOpen === "medium" ? 8.5 : 5;

  return (
    <svg width="52" height="36" viewBox="0 0 52 36" className="shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="50" height="34" rx="10" fill="#FAF6F0" stroke="#E5DAC9" />
      {lipShape === "teeth-on-lip" ? (
        <>
          {/* Upper teeth resting on lower lip for /v/ */}
          <rect x="16" y="10" width="20" height="6" rx="2" fill="#FFFDF9" stroke={color} strokeWidth="1.6" />
          <path
            d="M12 18 Q26 26 40 18"
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M21 25 L26 29 L31 25" fill="none" stroke="#D95D39" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : lipShape === "tongue-between-teeth" ? (
        <>
          {/* Tongue tip gently peeking between teeth for /θ/ */}
          <path d="M13 13 H39" stroke="#1C1917" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="26" cy="18.5" rx="9" ry="4.2" fill="#D95D39" fillOpacity="0.85" />
          <path d="M15 23.5 H37" stroke="#1C1917" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse
            cx="26"
            cy="18"
            rx={rx}
            ry={ry}
            fill={color}
            fillOpacity="0.14"
            stroke={color}
            strokeWidth="2"
          />
          {jawOpen === "wide" && (
            <path d="M16 24 Q26 20 36 24" fill="none" stroke="#D95D39" strokeWidth="1.8" strokeLinecap="round" />
          )}
        </>
      )}
    </svg>
  );
}

export function MouthCueCard({
  sound,
  accent,
  cueLanguage,
  onChangeLanguage,
  compact = false,
}: MouthCueCardProps) {
  const color = accent === "teal" ? "#0F5C6E" : "#D95D39";
  const softBg = accent === "teal" ? "bg-[#E6F2F4] text-[#0F5C6E]" : "bg-[#FBECE7] text-[#B64424]";

  return (
    <div className="surface-card rounded-2xl p-3.5">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <MouthPostureIcon
            lipShape={sound.lipShape}
            jawOpen={sound.jawOpen}
            color={color}
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`font-ipa rounded-md px-1.5 py-0.5 text-sm font-semibold ${softBg}`}>
                {sound.ipa}
              </span>
              <span className="text-sm font-semibold text-[#1C1917]">
                {sound.exampleWord}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#57534E]">
              <span>{sound.label}</span>
              <span>·</span>
              <span>
                {sound.voicing === "voiced"
                  ? cueLanguage === "es"
                    ? "Con vibración"
                    : "Voice ON"
                  : cueLanguage === "es"
                    ? "Solo aire"
                    : "Air only"}
              </span>
            </div>
          </div>
        </div>

        {onChangeLanguage && (
          <div
            className="inline-flex rounded-lg bg-[#F2EADF] p-0.5 text-[11px] font-semibold"
            role="group"
            aria-label="Cue language"
          >
            {(["en", "es", "both"] as CueLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeLanguage(lang)}
                className={`rounded-md px-1.5 py-0.5 uppercase transition-colors ${
                  cueLanguage === lang
                    ? "bg-[#FFFDF9] text-[#1C1917] shadow-xs"
                    : "text-[#78716C] hover:text-[#1C1917]"
                }`}
              >
                {lang === "both" ? "EN/ES" : lang}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`${compact ? "mt-2" : "mt-3"} space-y-1.5 text-[13px] leading-snug`}>
        {(cueLanguage === "en" || cueLanguage === "both") && (
          <p className="text-[#1C1917]">
            {cueLanguage === "both" && (
              <span className="mr-1.5 rounded bg-[#E6F2F4] px-1 py-0.5 text-[10px] font-bold uppercase text-[#0F5C6E]">
                EN
              </span>
            )}
            {sound.cueEn}
          </p>
        )}
        {(cueLanguage === "es" || cueLanguage === "both") && (
          <p className="text-[#57534E]">
            {cueLanguage === "both" && (
              <span className="mr-1.5 rounded bg-[#FBECE7] px-1 py-0.5 text-[10px] font-bold uppercase text-[#B64424]">
                ES
              </span>
            )}
            {sound.cueEs}
          </p>
        )}
      </div>
    </div>
  );
}
