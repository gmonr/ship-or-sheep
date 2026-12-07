"use client";

import React, { useEffect, useState } from "react";
import { X, Flame, Cpu, CheckCircle2, RotateCcw, Globe, Volume2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { ProviderStatus } from "@/lib/ai/types";
import { CueLanguage } from "@/lib/storage/types";
import { pickText } from "@/lib/i18n";
import { playFeedbackTone } from "@/lib/audio/vowel-synth";
import { speakAmericanEnglish } from "@/lib/audio/speech-engine";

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

  const lang = state.cueLanguage;
  const t = (en: string, es: string) => pickText(lang, en, es);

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
        <div className="flex items-center justify-between border-b border-[#E5DAC9] pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              {t("Coach Settings", "Ajustes del Coach")}
            </h2>
            <p className="text-xs text-[#57534E]">
              {t(
                "Profiles · Language · Audio · AI Providers",
                "Perfiles · Idioma · Audio · Proveedores IA"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label={t("Close settings", "Cerrar ajustes")}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#F2EADF] text-[#1C1917] hover:bg-[#E5DAC9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Two-player profile editor */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
              {t(
                "Two-Player Profiles (Duo & Sound Map)",
                "Perfiles de 2 Jugadores (En Pareja y Mapa)"
              )}
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {(["p1", "p2"] as const).map((pid) => {
                const p = state.players[pid];
                return (
                  <div key={pid} className="surface-card rounded-2xl p-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#57534E]">
                      <span className="text-base">{p.avatarEmoji}</span>
                      <span>
                        {t("Player", "Jugador")} {pid === "p1" ? "1" : "2"}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={p.name}
                      maxLength={18}
                      onChange={(e) =>
                        updatePlayerProfile(pid, { name: e.target.value })
                      }
                      aria-label={`${t("Player", "Jugador")} ${pid === "p1" ? "1" : "2"}`}
                      className="mt-2 w-full rounded-xl border border-[#E5DAC9] bg-[#FAF6F0] px-2.5 py-1.5 text-sm font-medium text-[#1C1917] focus:border-[#0F5C6E] focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Language & Cues */}
          <section>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#78716C]">
              <Globe className="h-3.5 w-3.5" />
              <span>{t("Interface & Coaching Language", "Idioma de interfaz y guías")}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: "es", label: "Español", sub: "Interfaz y guías" },
                  { id: "both", label: "EN + ES", sub: "Bilingüe" },
                  { id: "en", label: "English", sub: "UI & cues in EN" },
                ] as Array<{ id: CueLanguage; label: string; sub: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCueLanguage(opt.id)}
                  className={`cursor-pointer rounded-2xl border p-2.5 text-left transition-all ${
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

          {/* Quick Audio Test */}
          <section className="surface-card flex items-center justify-between gap-3 rounded-2xl p-3.5">
            <div>
              <div className="text-sm font-semibold text-[#1C1917]">
                {t("Audio Output Check", "Prueba de sonido")}
              </div>
              <p className="text-xs text-[#57534E]">
                {t(
                  "Play a chime & English sample to confirm sound works.",
                  "Reproduce un tono y ejemplo en inglés para verificar audio."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playFeedbackTone("correct");
                window.setTimeout(() => {
                  speakAmericanEnglish("Ship, sheep!", { fallbackVowelId: "iy" });
                }, 260);
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F5C6E] px-3 py-2 text-xs font-semibold text-white active:scale-95"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {t("Test", "Probar")}
            </button>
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
                    {t(
                      'Spicy Pack: "Don\'t Say This at Work"',
                      'Pack Picante: "¡No digas esto en la oficina!"'
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    {t(
                      "Opt-in chapter covering high-stakes vowel traps (beach, sheet, focus, peace, fork).",
                      "Capítulo opcional para rescatar palabras críticas (beach, sheet, focus, peace, fork)."
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.spicyPackEnabled}
                onClick={toggleSpicyPack}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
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
              <span>{t("Pluggable AI Backend", "Motor IA Intercambiable")}</span>
            </div>

            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#F5EFE6] px-3 py-2">
                <div>
                  <div className="font-semibold text-[#1C1917]">
                    {t("Pronunciation Scoring", "Evaluación fonética")}
                  </div>
                  <div className="text-[#57534E]">
                    {providers?.azureConfigured
                      ? "Azure Speech Pronunciation Assessment"
                      : t(
                          "Local Acoustic Engine (zero-key fallback)",
                          "Motor Acústico Local (sin llaves API)"
                        )}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F4EE] px-2 py-0.5 font-semibold text-[#2E7D5B]">
                  <CheckCircle2 className="h-3 w-3" /> {t("Active", "Activo")}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F5EFE6] px-3 py-2">
                <div>
                  <div className="font-semibold text-[#1C1917]">
                    {t("Bilingual Coach", "Coach Bilingüe")}
                  </div>
                  <div className="text-[#57534E]">
                    {providers?.geminiConfigured
                      ? `Gemini Flash (${providers.geminiModel})`
                      : t("Local Bilingual Phonetics Coach", "Coach Fonético Bilingüe Local")}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F4EE] px-2 py-0.5 font-semibold text-[#2E7D5B]">
                  <CheckCircle2 className="h-3 w-3" /> {t("Active", "Activo")}
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-[11px] leading-relaxed text-[#78716C]">
              {t(
                "Add AZURE_SPEECH_KEY or GEMINI_API_KEY in .env.local anytime to upgrade seamlessly.",
                "Agrega AZURE_SPEECH_KEY o GEMINI_API_KEY en .env.local cuando quieras conectar IA en la nube."
              )}
            </p>
          </section>

          {/* Reset progress */}
          <section className="flex items-center justify-between pt-1">
            <div className="text-xs text-[#78716C]">
              {t("Active profile:", "Perfil activo:")}{" "}
              <strong className="text-[#1C1917]">{activePlayer.name}</strong>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#B64424] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("Reset progress", "Reiniciar progreso")}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetActivePlayerProgress();
                    setConfirmReset(false);
                  }}
                  className="cursor-pointer rounded-lg bg-[#D95D39] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  {t("Confirm reset", "Confirmar")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cursor-pointer text-xs text-[#57534E]"
                >
                  {t("Cancel", "Cancelar")}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
