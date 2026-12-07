"use client";

import React, { useMemo, useState } from "react";
import {
  Volume2,
  Turtle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Chapter, MinimalPair } from "@/data/curriculum";
import { useApp } from "@/context/AppContext";
import { getUiLocale, pickText } from "@/lib/i18n";
import {
  getHvptSpeakerLabel,
  speakAmericanEnglish,
} from "@/lib/audio/speech-engine";
import { playFeedbackTone } from "@/lib/audio/vowel-synth";

interface EarTrial {
  id: string;
  pair: MinimalPair;
  targetSide: "A" | "B";
  hvptSeed: number;
}

function buildTrials(chapter: Chapter, roundCount = 8): EarTrial[] {
  const trials: EarTrial[] = [];
  for (let i = 0; i < roundCount; i++) {
    const pair = chapter.minimalPairs[i % chapter.minimalPairs.length];
    const targetSide: "A" | "B" =
      (i + (pair.id.charCodeAt(pair.id.length - 1) % 2)) % 2 === 0 ? "A" : "B";
    trials.push({
      id: `${chapter.id}-ear-${i}`,
      pair,
      targetSide,
      hvptSeed: i,
    });
  }
  return trials;
}

interface EarTrainingDrillProps {
  chapter: Chapter;
  onUnlockVoice?: () => void;
}

export function EarTrainingDrill({ chapter, onUnlockVoice }: EarTrainingDrillProps) {
  const { state, recordEarDrill, getChapterMastery } = useApp();
  const lang = state.cueLanguage;
  const locale = getUiLocale(lang);
  const t = (en: string, es: string) => pickText(lang, en, es);

  const [sessionSeed, setSessionSeed] = useState(0);
  const trials = useMemo(
    () =>
      buildTrials(chapter, 8).map((tr, idx) => ({
        ...tr,
        hvptSeed: idx + sessionSeed * 3,
        targetSide: ((idx + sessionSeed) % 2 === 0 ? "A" : "B") as "A" | "B",
      })),
    [chapter, sessionSeed]
  );

  const [index, setIndex] = useState(0);
  const [selectedSide, setSelectedSide] = useState<"A" | "B" | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [finished, setFinished] = useState(false);

  const mastery = getChapterMastery(chapter.slug);
  const trial = trials[index];
  const targetWord = trial.targetSide === "A" ? trial.pair.wordA : trial.pair.wordB;
  const targetVowelId =
    trial.targetSide === "A" ? chapter.soundA.vowelId : chapter.soundB.vowelId;

  const playTarget = (slow = false) => {
    speakAmericanEnglish(targetWord, {
      slow,
      hvptSeed: trial.hvptSeed,
      fallbackVowelId: targetVowelId,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const handleGuess = (choice: "A" | "B") => {
    if (selectedSide !== null) return;
    setSelectedSide(choice);
    const isCorrect = choice === trial.targetSide;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      playFeedbackTone("correct");
    } else {
      playFeedbackTone("wrong");
    }
  };

  const handleNext = () => {
    if (index + 1 >= trials.length) {
      const scorePct = Math.round((correctCount / trials.length) * 100);
      recordEarDrill(chapter.slug, scorePct);
      setFinished(true);
    } else {
      const nextIdx = index + 1;
      setIndex(nextIdx);
      setSelectedSide(null);
      const nextTrial = trials[nextIdx];
      const nextWord =
        nextTrial.targetSide === "A" ? nextTrial.pair.wordA : nextTrial.pair.wordB;
      speakAmericanEnglish(nextWord, {
        hvptSeed: nextTrial.hvptSeed,
        fallbackVowelId:
          nextTrial.targetSide === "A"
            ? chapter.soundA.vowelId
            : chapter.soundB.vowelId,
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    }
  };

  const restart = () => {
    setSessionSeed((s) => s + 1);
    setIndex(0);
    setSelectedSide(null);
    setCorrectCount(0);
    setFinished(false);
  };

  if (finished) {
    const scorePct = Math.round((correctCount / trials.length) * 100);
    const unlocked = scorePct >= 75 || mastery.earUnlocked;

    return (
      <div className="surface-card animate-fade-up rounded-3xl p-5 text-center">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            unlocked
              ? "bg-[#E6F2F4] text-[#0F5C6E]"
              : "bg-[#FCF1DF] text-[#B77014]"
          }`}
        >
          <Sparkles className="h-7 w-7" />
        </div>

        <h3 className="font-display mt-3 text-2xl font-semibold text-[#1C1917]">
          {unlocked
            ? t("Ear Ring Unlocked!", "¡Anillo Auditivo desbloqueado!")
            : t("Solid Warm-Up!", "¡Buen calentamiento!")}
        </h3>
        <p className="mt-1 text-sm text-[#57534E]">
          {t("You identified", "Identificaste")}{" "}
          <strong className="text-[#1C1917]">
            {correctCount} / {trials.length}
          </strong>{" "}
          ({scorePct}%) {t("across multiple American talkers.", "con distintas voces estadounidenses.")}
        </p>

        <div className="mt-4 rounded-2xl bg-[#F5EFE6] p-3.5 text-xs text-[#57534E]">
          {unlocked
            ? t(
                "Your ear can clearly distinguish this contrast. Ready to train your mouth in Voice Drills?",
                "Tu oído ya distingue bien este contraste. ¿Listo para practicar tu voz?"
              )
            : t(
                "Score 75%+ (6/8) to unlock your Ear Ring — each round uses a different HVPT talker voice.",
                "Consigue 75%+ (6/8) para desbloquear tu Anillo Auditivo con voces HVPT variadas."
              )}
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={restart}
            className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#E5DAC9] bg-[#FFFDF9] px-4 py-3 text-sm font-semibold text-[#1C1917] transition active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            {t("Drill Again", "Repetir")}
          </button>
          {onUnlockVoice && (
            <button
              type="button"
              onClick={onUnlockVoice}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0F5C6E] px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-[#0B4755]"
            >
              {t("Start Voice Drills", "Ir a Práctica de Voz")}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Progress bar & HVPT voice indicator */}
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#57534E]">
          {t(`Round ${index + 1} of ${trials.length}`, `Ronda ${index + 1} de ${trials.length}`)}
        </span>
        <span className="rounded-full bg-[#E6F2F4] px-2.5 py-0.5 font-medium text-[#0F5C6E]">
          HVPT · {getHvptSpeakerLabel(trial.hvptSeed, locale)}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DAC9]">
        <div
          className="h-full rounded-full bg-[#0F5C6E] transition-all duration-300"
          style={{ width: `${((index + (selectedSide ? 1 : 0)) / trials.length) * 100}%` }}
        />
      </div>

      {/* Listening stage */}
      <div className="surface-card rounded-3xl p-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
          {t("Listen & tap the word you hear", "Escucha y toca la palabra que oíste")}
        </p>

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => playTarget(false)}
            className={`relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-full bg-[#0F5C6E] text-white shadow-md transition active:scale-95 hover:bg-[#0B4755] ${
              speaking ? "ring-4 ring-[#0F5C6E]/25" : ""
            }`}
            aria-label={t("Play target word", "Reproducir palabra")}
          >
            <Volume2 className="h-8 w-8" />
          </button>

          <button
            type="button"
            onClick={() => playTarget(true)}
            className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E5DAC9] bg-[#FAF6F0] px-3.5 py-2.5 text-xs font-semibold text-[#57534E] transition active:scale-95 hover:text-[#1C1917]"
          >
            <Turtle className="h-4 w-4 text-[#0F5C6E]" />
            {t("0.72× Slow", "0.72× Lento")}
          </button>
        </div>

        <p className="mt-3 text-xs text-[#78716C]">{trial.pair.glossEs}</p>

        {/* Minimal Pair Choice Cards */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          {(["A", "B"] as const).map((side) => {
            const word = side === "A" ? trial.pair.wordA : trial.pair.wordB;
            const ipa = side === "A" ? trial.pair.ipaA : trial.pair.ipaB;
            const isTarget = trial.targetSide === side;
            const isPicked = selectedSide === side;

            let cardStyle =
              "border-[#E5DAC9] bg-[#FAF6F0] hover:border-[#0F5C6E] text-[#1C1917] cursor-pointer";
            if (selectedSide !== null) {
              if (isTarget) {
                cardStyle = "border-[#2E7D5B] bg-[#E7F4EE] text-[#1E593F]";
              } else if (isPicked) {
                cardStyle = "border-[#D95D39] bg-[#FBECE7] text-[#A83C1D]";
              } else {
                cardStyle = "border-[#E5DAC9] bg-[#FAF6F0]/60 text-[#78716C] opacity-70";
              }
            }

            return (
              <button
                key={side}
                type="button"
                disabled={selectedSide !== null}
                onClick={() => handleGuess(side)}
                className={`rounded-2xl border-2 px-3 py-4 text-center transition-all active:scale-[0.98] ${cardStyle}`}
              >
                <div className="font-display text-2xl font-semibold">{word}</div>
                <div className="font-ipa mt-1 text-xs opacity-80">{ipa}</div>
              </button>
            );
          })}
        </div>

        {/* Post-answer feedback + A vs B comparison */}
        {selectedSide !== null && (
          <div className="animate-fade-up mt-4 space-y-3 border-t border-[#E5DAC9] pt-4 text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {selectedSide === trial.targetSide ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-[#2E7D5B]" />
                    <span className="text-[#226246]">
                      {t(`Exact! That was "${targetWord}"`, `¡Exacto! Era "${targetWord}"`)}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-[#D95D39]" />
                    <span className="text-[#B64424]">
                      {t("That was", "Era")} &ldquo;{targetWord}&rdquo; (
                      {trial.targetSide === "A" ? trial.pair.ipaA : trial.pair.ipaB})
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Instant A vs B ear contrast replay */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakAmericanEnglish(trial.pair.wordA, {
                    hvptSeed: trial.hvptSeed,
                    fallbackVowelId: chapter.soundA.vowelId,
                  })
                }
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#E6F2F4] px-3 py-2 text-xs font-semibold text-[#0F5C6E] active:scale-95"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t("Hear", "Oír")} {trial.pair.wordA}
              </button>
              <button
                type="button"
                onClick={() =>
                  speakAmericanEnglish(trial.pair.wordB, {
                    hvptSeed: trial.hvptSeed,
                    fallbackVowelId: chapter.soundB.vowelId,
                  })
                }
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FBECE7] px-3 py-2 text-xs font-semibold text-[#B64424] active:scale-95"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t("Hear", "Oír")} {trial.pair.wordB}
              </button>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1C1917] px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
            >
              {index + 1 >= trials.length
                ? t("Finish Ear Drill", "Finalizar práctica")
                : t("Next Pair", "Siguiente par")}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
