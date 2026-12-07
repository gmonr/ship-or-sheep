"use client";

import React, { useEffect, useState } from "react";
import { X, Flame, Cpu, CheckCircle2, RotateCcw, Globe } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { ProviderStatus } from "@/lib/ai/types";
import { CueLanguage } from "@/lib/storage/types";

export function SettingsDrawer() {
  const {
    state,
    activePlayer,
    settingsOpen,
    setSettingsOpen,
    updatePlayerProfile,
    setCueLanguage,
    toggleSpicyPack,
    resetActivePlayerProgress,
  } = useApp();

  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!settingsOpen) return;
    fetch("/api/providers")
      .then((r) => r.json())
      .then((data: ProviderStatus) => setProviders(data))
      .catch(() => undefined);
  }, [settingsOpen]);

  if (!settingsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/40 backdrop-blur-[2px] sm:items-center"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-[#FAF6F0] p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5DAC9]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Coach Settings
            </h2>
            <p className="text-xs text-[#57534E]">
              Ajustes · Perfiles · Proveedores IA
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2EADF] text-[#1C1917] hover:bg-[#E5DAC9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Two-player profile editor */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
              Two-Player Profiles (Duo & Sound Map)
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {(["p1", "p2"] as const).map((pid) => {
                const p = state.players[pid];
                return (
                  <div key={pid} className="surface-card rounded-2xl p-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#57534E]">
                      <span className="text-base">{p.avatarEmoji}</span>
                      <span>Player {pid === "p1" ? "1" : "2"}</span>
                    </div>
                    <input
                      type="text"
                      value={p.name}
                      maxLength={18}
                      onChange={(e) =>
                        updatePlayerProfile(pid, { name: e.target.value })
                      }
                      aria-label={`Player ${pid === "p1" ? "1" : "2"} name`}
                      className="mt-2 w-full rounded-xl border border-[#E5DAC9] bg-[#FAF6F0] px-2.5 py-1.5 text-sm font-medium text-[#1C1917] focus:border-[#0F5C6E] focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Coaching Cue Language */}
          <section>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#78716C]">
              <Globe className="h-3.5 w-3.5" />
              <span>Coaching Cue Language</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: "both", label: "EN + ES", sub: "Bilingual" },
                  { id: "en", label: "English", sub: "Cues in EN" },
                  { id: "es", label: "Español", sub: "Guías en ES" },
                ] as Array<{ id: CueLanguage; label: string; sub: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCueLanguage(opt.id)}
                  className={`rounded-2xl border p-2.5 text-left transition-all ${
                    state.cueLanguage === opt.id
                      ? "border-[#0F5C6E] bg-[#E6F2F4] text-[#0F5C6E]"
                      : "border-[#E5DAC9] bg-[#FFFDF9] text-[#1C1917]"
                  }`}
                >
                  <div className="text-sm font-semibold">{opt.label}</div>
                  <div className="text-[11px] opacity-80">{opt.sub}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Spicy Bonus Pack Toggle */}
          <section className="surface-card rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FCF1DF] text-[#B77014]">
                  <Flame className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Spicy Pack: &ldquo;Don&apos;t Say This at Work&rdquo;
                  </div>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Opt-in chapter covering high-stakes vowel traps (beach, sheet, focus, peace, fork).
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.spicyPackEnabled}
                onClick={toggleSpicyPack}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  state.spicyPackEnabled ? "bg-[#D95D39]" : "bg-[#D4C4AE]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    state.spicyPackEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Pluggable AI Backend Status */}
          <section className="surface-card rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#78716C]">
              <Cpu className="h-3.5 w-3.5" />
              <span>Pluggable AI Backend</span>
            </div>

            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#F5EFE6] px-3 py-2">
                <div>
                  <div className="font-semibold text-[#1C1917]">Pronunciation Scoring</div>
                  <div className="text-[#57534E]">
                    {providers?.azureConfigured
                      ? "Azure Speech Pronunciation Assessment"
                      : "Local Acoustic Engine (zero-key fallback)"}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F4EE] px-2 py-0.5 font-semibold text-[#2E7D5B]">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F5EFE6] px-3 py-2">
                <div>
                  <div className="font-semibold text-[#1C1917]">Bilingual Coach</div>
                  <div className="text-[#57534E]">
                    {providers?.geminiConfigured
                      ? `Gemini Flash (${providers.geminiModel})`
                      : "Local Bilingual Phonetics Coach"}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F4EE] px-2 py-0.5 font-semibold text-[#2E7D5B]">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-[11px] leading-relaxed text-[#78716C]">
              Add <code className="font-ipa text-[#1C1917]">AZURE_SPEECH_KEY</code> or{" "}
              <code className="font-ipa text-[#1C1917]">GEMINI_API_KEY</code> in{" "}
              <code className="font-ipa text-[#1C1917]">.env.local</code> anytime to upgrade seamlessly.
            </p>
          </section>

          {/* Reset progress */}
          <section className="flex items-center justify-between pt-1">
            <div className="text-xs text-[#78716C]">
              Active profile: <strong className="text-[#1C1917]">{activePlayer.name}</strong>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B64424] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset progress
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetActivePlayerProgress();
                    setConfirmReset(false);
                  }}
                  className="rounded-lg bg-[#D95D39] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-xs text-[#57534E]"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
