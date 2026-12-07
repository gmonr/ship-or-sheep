"use client";

import React from "react";
import Link from "next/link";
import {
  AudioWaveform,
  ChevronRight,
  Flame,
  Users,
  Sparkles,
  Check,
} from "lucide-react";
import {
  getSpicyChapter,
  getStandardChapters,
} from "@/data/curriculum";
import { useApp } from "@/context/AppContext";
import { pickText } from "@/lib/i18n";
import { DualMasteryRing } from "@/components/DualMasteryRing";

export default function HomePage() {
  const {
    state,
    activePlayer,
    getChapterMastery,
    toggleSpicyPack,
  } = useApp();

  const lang = state.cueLanguage;
  const t = (en: string, es: string) => pickText(lang, en, es);

  const standardChapters = getStandardChapters();
  const spicyChapter = getSpicyChapter();

  const earUnlockedCount = standardChapters.filter(
    (c) => getChapterMastery(c.slug).earUnlocked
  ).length;
  const voiceUnlockedCount = standardChapters.filter(
    (c) => getChapterMastery(c.slug).voiceUnlocked
  ).length;

  const continueChapter =
    standardChapters.find((c) => c.slug === state.lastChapterSlug) ??
    standardChapters[0];

  return (
    <div className="space-y-6">
      {/* Editorial Hero Card */}
      <section className="surface-card rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-[26px] font-semibold leading-tight text-[#1C1917]">
              {t(
                "Train your ear, tune your vowels.",
                "Afina tu oído, domina tus vocales."
              )}
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#57534E]">
              {t(
                "General American English for Spanish speakers — master the 5→14 vowel splits & key consonant pairs.",
                "Inglés estadounidense claro para hispanohablantes — domina el salto de 5 a 14 vocales y 4 consonantes clave."
              )}
            </p>
          </div>
          <DualMasteryRing
            earPct={Math.round((earUnlockedCount / standardChapters.length) * 100)}
            voicePct={Math.round((voiceUnlockedCount / standardChapters.length) * 100)}
            size={62}
            centerLabel={
              <span className="font-ipa text-[11px] font-bold text-[#1C1917]">
                {earUnlockedCount + voiceUnlockedCount}/16
              </span>
            }
          />
        </div>

        {/* Ring Legend */}
        <div className="mt-3.5 flex items-center gap-4 text-[11px] font-medium text-[#57534E]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#0F5C6E]" />
            {t("Ear Rings:", "Anillos Oído:")}{" "}
            <strong className="text-[#1C1917]">{earUnlockedCount}/8</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#D95D39]" />
            {t("Voice Rings:", "Anillos Voz:")}{" "}
            <strong className="text-[#1C1917]">{voiceUnlockedCount}/8</strong>
          </span>
        </div>

        {/* Primary Continue CTA */}
        <Link
          href={`/chapter/${continueChapter.slug}`}
          className="mt-4 flex items-center justify-between rounded-2xl bg-[#0F5C6E] px-4 py-3.5 text-white shadow-xs transition active:scale-[0.98] hover:bg-[#0B4755]"
        >
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
              {t("Continue", "Continuar")} · {t("Ch.", "Cap.")} {continueChapter.number}
            </div>
            <div className="font-display text-lg font-semibold leading-snug">
              {continueChapter.title}{" "}
              <span className="font-ipa text-sm font-normal text-white/85">
                {continueChapter.soundA.ipa} vs {continueChapter.soundB.ipa}
              </span>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </Link>
      </section>

      {/* Quick Feature Entry Row: Live Vowel Tuner + Duo Partner Mode */}
      <section className="grid grid-cols-2 gap-3">
        <Link
          href="/tuner"
          className="surface-card group flex flex-col justify-between rounded-2xl p-3.5 transition active:scale-[0.98] hover:border-[#0F5C6E]/45"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F2F4] text-[#0F5C6E]">
            <AudioWaveform className="h-5 w-5" />
          </div>
          <div className="mt-3">
            <div className="text-sm font-semibold text-[#1C1917]">
              {t("Live Vowel Tuner", "Afinador de Vocales")}
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-[#57534E]">
              {t(
                "F1/F2 biofeedback & Spanish i/a/u calibration",
                "Biofeedback F1/F2 y calibración i/a/u"
              )}
            </p>
          </div>
        </Link>

        <Link
          href="/duo"
          className="surface-card group flex flex-col justify-between rounded-2xl p-3.5 transition active:scale-[0.98] hover:border-[#D95D39]/45"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBECE7] text-[#D95D39]">
            <Users className="h-5 w-5" />
          </div>
          <div className="mt-3">
            <div className="text-sm font-semibold text-[#1C1917]">
              {t("Can They Tell?", "¿Se Entiende?")}
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-[#57534E]">
              {t(
                "Play pass-the-phone minimal pairs with a partner",
                "Juega pares mínimos pasando el teléfono"
              )}
            </p>
          </div>
        </Link>
      </section>

      {/* Curriculum Chapters 1–8 */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            {t("Core Curriculum", "Plan de 8 Capítulos")}
          </h2>
          <span className="text-xs font-medium text-[#78716C]">
            {t(`${activePlayer.name}'s progress`, `Progreso de ${activePlayer.name}`)}
          </span>
        </div>

        <div className="space-y-2.5">
          {standardChapters.map((chapter) => {
            const mastery = getChapterMastery(chapter.slug);
            return (
              <Link
                key={chapter.id}
                href={`/chapter/${chapter.slug}`}
                className="surface-card group flex items-center gap-3.5 rounded-2xl p-3.5 transition active:scale-[0.99] hover:border-[#D4C4AE]"
              >
                <DualMasteryRing
                  earPct={mastery.earScore}
                  voicePct={mastery.voiceScore}
                  size={52}
                  centerLabel={
                    <span className="font-ipa text-xs font-bold text-[#1C1917]">
                      {chapter.number}
                    </span>
                  }
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display truncate text-[16px] font-semibold text-[#1C1917]">
                      {chapter.title}
                    </span>
                    <span className="font-ipa shrink-0 rounded-md bg-[#F2EADF] px-1.5 py-0.5 text-[11px] font-semibold text-[#0F5C6E]">
                      {chapter.soundA.ipa} · {chapter.soundB.ipa}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#57534E]">
                    <span>{chapter.subtitleEs}</span>
                    <span>·</span>
                    <span className="text-[#78716C]">
                      {chapter.category === "vowel"
                        ? t("Vowel split", "Vocales")
                        : t("Consonant", "Consonantes")}
                    </span>
                  </div>
                </div>

                <ChevronRight className="h-4 w-4 shrink-0 text-[#A89882] transition-transform group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Bonus Toggleable Pack: Spicy / Don't Say This at Work */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCF1DF] text-[#B77014]">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  {t("Spicy Bonus Pack", "Pack Picante Extra")}
                </h2>
                <span className="rounded-full bg-[#FCF1DF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#B77014]">
                  {t("Opt-in", "Opcional")}
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#57534E]">
                {t(
                  '"Don\'t Say This at Work" — rescue beach, sheet, focus, peace & fork before your next meeting.',
                  '"¡No digas esto en la oficina!" — domina beach, sheet, focus, peace y fork antes de tu próxima junta.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={state.spicyPackEnabled}
            aria-label={t(
              "Toggle Spicy Don't Say This at Work Pack",
              "Activar Pack Picante"
            )}
            onClick={toggleSpicyPack}
            className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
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

        {state.spicyPackEnabled && (
          <Link
            href={`/chapter/${spicyChapter.slug}`}
            className="animate-fade-up mt-3.5 flex items-center justify-between rounded-2xl border border-[#E7C89E] bg-[#FCF6EA] px-3.5 py-3 transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-3">
              <DualMasteryRing
                earPct={getChapterMastery(spicyChapter.slug).earScore}
                voicePct={getChapterMastery(spicyChapter.slug).voiceScore}
                size={44}
                centerLabel={<Flame className="h-4 w-4 text-[#D95D39]" />}
              />
              <div>
                <div className="font-display text-sm font-semibold text-[#1C1917]">
                  {spicyChapter.title}
                </div>
                <div className="text-[11px] text-[#78716C]">
                  {spicyChapter.subtitleEs}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B77014]">
              {t("Practice", "Practicar")} <ChevronRight className="h-4 w-4" />
            </span>
          </Link>
        )}
      </section>

      {/* Time Capsule Day-1 Reminder Banner */}
      {!activePlayer.timeCapsule.day1 ? (
        <Link
          href="/map#time-capsule"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4C4AE] bg-[#F2EADF] px-4 py-3.5 transition active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 shrink-0 text-[#0F5C6E]" />
            <div>
              <div className="text-sm font-semibold text-[#1C1917]">
                {t(
                  "Record your Day-1 Audio Time Capsule",
                  "Graba tu Cápsula de Voz del Día 1"
                )}
              </div>
              <div className="text-xs text-[#57534E]">
                {t(
                  "Capture your baseline today so you can hear your progress later.",
                  "Guarda tu punto de partida hoy para escuchar tu avance después."
                )}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" />
        </Link>
      ) : (
        <Link
          href="/map#time-capsule"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#C7DFD3] bg-[#E7F4EE] px-4 py-3"
        >
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#226246]">
            <Check className="h-4 w-4 shrink-0" />
            <span>
              {t(
                `Day-1 Time Capsule saved (${activePlayer.timeCapsule.day1.closenessScore}%) — compare vs. Today in Map`,
                `Cápsula Día 1 guardada (${activePlayer.timeCapsule.day1.closenessScore}%) — compara con Hoy en Mapa`
              )}
            </span>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#226246]" />
        </Link>
      )}
    </div>
  );
}
