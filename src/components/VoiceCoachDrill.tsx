"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Volume2,
  Turtle,
  Play,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Chapter } from "@/data/curriculum";
import { useApp } from "@/context/AppContext";
import { pickText } from "@/lib/i18n";
import { AssessmentResult, CoachingFeedback } from "@/lib/ai/types";
import { LocalAcousticAdapter, LocalCoachAdapter } from "@/lib/ai/local-acoustic-adapter";
import { speakAmericanEnglish } from "@/lib/audio/speech-engine";
import {
  RecordedClip,
  VoiceRecorder,
  createSimulatedClip,
} from "@/lib/audio/recorder";
import { ClosenessGauge } from "./ClosenessGauge";
import { MouthCueCard } from "./MouthCueCard";

type DrillCategory = "pairs" | "everyday" | "work" | "twisters";

interface VoiceItem {
  id: string;
  headline: string;
  sublabel?: string;
  speakText: string;
  focusWords: string[];
  targetSide: "A" | "B";
  tipEn: string;
  tipEs: string;
}

function getItemsForMode(chapter: Chapter, mode: DrillCategory): VoiceItem[] {
  if (mode === "pairs") {
    return chapter.minimalPairs.flatMap((pair) => [
      {
        id: `${pair.id}-a`,
        headline: pair.wordA,
        sublabel: `${pair.ipaA} · vs. ${pair.wordB} (${pair.ipaB})`,
        speakText: pair.wordA,
        focusWords: [pair.wordA],
        targetSide: "A" as const,
        tipEn: `Contrast clearly with "${pair.wordB}" — ${chapter.soundA.cueEn}`,
        tipEs: `Contrasta con "${pair.wordB}" — ${chapter.soundA.cueEs}`,
      },
      {
        id: `${pair.id}-b`,
        headline: pair.wordB,
        sublabel: `${pair.ipaB} · vs. ${pair.wordA} (${pair.ipaA})`,
        speakText: pair.wordB,
        focusWords: [pair.wordB],
        targetSide: "B" as const,
        tipEn: `Contrast clearly with "${pair.wordA}" — ${chapter.soundB.cueEn}`,
        tipEs: `Contrasta con "${pair.wordA}" — ${chapter.soundB.cueEs}`,
      },
    ]);
  }

  const list =
    mode === "everyday"
      ? chapter.everydaySentences
      : mode === "work"
        ? chapter.workPhrases
        : chapter.tongueTwisters;

  return list.map((item) => ({
    id: item.id,
    headline: item.text,
    speakText: item.text,
    focusWords: item.focusWords,
    targetSide: item.targetSide === "B" ? "B" : "A",
    tipEn: item.tipEn,
    tipEs: item.tipEs,
  }));
}

function highlightFocusWords(text: string, focusWords: string[]) {
  if (focusWords.length === 0) return text;
  const escaped = focusWords
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const regex = new RegExp(`(\\b(?:${escaped})\\b)`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    focusWords.some((w) => w.toLowerCase() === part.toLowerCase()) ? (
      <mark
        key={idx}
        className="rounded-md bg-[#FBECE7] px-1 py-0.5 font-semibold text-[#B64424]"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function VoiceCoachDrill({ chapter }: { chapter: Chapter }) {
  const { state, activePlayer, setCueLanguage, recordVoiceDrill } = useApp();
  const lang = state.cueLanguage;
  const t = (en: string, es: string) => pickText(lang, en, es);

  const [mode, setMode] = useState<DrillCategory>("pairs");
  const [itemIndex, setItemIndex] = useState(0);

  const [isRecording, setIsRecording] = useState(false);
  const [liveLevel, setLiveLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);
  const [coaching, setCoaching] = useState<CoachingFeedback | null>(null);
  const [playingSide, setPlayingSide] = useState<"user" | "native" | null>(null);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const items = getItemsForMode(chapter, mode);
  const current = items[itemIndex % items.length];
  const activeSound = current.targetSide === "A" ? chapter.soundA : chapter.soundB;
  const contrastSound = current.targetSide === "A" ? chapter.soundB : chapter.soundA;

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      if (clip?.url) URL.revokeObjectURL(clip.url);
    };
  }, [clip?.url]);

  const clearTake = () => {
    if (clip?.url) URL.revokeObjectURL(clip.url);
    setClip(null);
    setAssessment(null);
    setCoaching(null);
    setMicError(null);
  };

  const switchMode = (nextMode: DrillCategory) => {
    setMode(nextMode);
    setItemIndex(0);
    clearTake();
  };

  const navigateItem = (delta: number) => {
    setItemIndex((i) => (i + delta + items.length) % items.length);
    clearTake();
  };

  const evaluateClip = async (recorded: RecordedClip) => {
    setEvaluating(true);
    try {
      const res = await fetch("/api/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referenceText: current.speakText,
          chapterSlug: chapter.slug,
          targetSide: current.targetSide,
          targetIpa: activeSound.ipa,
          contrastIpa: contrastSound.ipa,
          targetVowelId: activeSound.vowelId,
          acousticProfile: activeSound.acousticProfile,
          metrics: recorded.metrics,
          calibration: activePlayer.calibration,
        }),
      });
      if (!res.ok) throw new Error("Assessment failed");
      const data = (await res.json()) as {
        assessment: AssessmentResult;
        coaching: CoachingFeedback;
      };
      setAssessment(data.assessment);
      setCoaching(data.coaching);
      recordVoiceDrill(chapter.slug, data.assessment.closenessScore);
    } catch {
      // Seamless offline / resilient local acoustic fallback
      const localAcoustic = new LocalAcousticAdapter();
      const localCoach = new LocalCoachAdapter();
      const localAssessment = await localAcoustic.assess({
        referenceText: current.speakText,
        chapterSlug: chapter.slug,
        targetIpa: activeSound.ipa,
        contrastIpa: contrastSound.ipa,
        targetVowelId: activeSound.vowelId,
        acousticProfile: activeSound.acousticProfile,
        metrics: recorded.metrics,
        calibration: activePlayer.calibration,
      });
      const localCoaching = await localCoach.generateCoaching({
        referenceText: current.speakText,
        targetIpa: activeSound.ipa,
        contrastIpa: contrastSound.ipa,
        chapterTitle: chapter.title,
        spanishTrapEn: chapter.spanishTrapEn,
        spanishTrapEs: chapter.spanishTrapEs,
        cueEn: activeSound.cueEn,
        cueEs: activeSound.cueEs,
        assessment: localAssessment,
        metrics: recorded.metrics,
      });
      setAssessment(localAssessment);
      setCoaching(localCoaching);
      recordVoiceDrill(chapter.slug, localAssessment.closenessScore);
    } finally {
      setEvaluating(false);
    }
  };

  const handleToggleRecord = async () => {
    setMicError(null);
    if (isRecording) {
      setIsRecording(false);
      setLiveLevel(0);
      if (!recorderRef.current) return;
      const recorded = await recorderRef.current.stop();
      setClip(recorded);
      await evaluateClip(recorded);
      return;
    }

    clearTake();
    try {
      const rec = new VoiceRecorder();
      recorderRef.current = rec;
      await rec.start((level) => setLiveLevel(level));
      setIsRecording(true);
    } catch {
      setMicError(
        t(
          "Live microphone is blocked inside embedded previews (requires HTTPS or running directly in your browser). Use Demo Take below to test scoring & A/B playback!",
          "El micrófono está bloqueado en vistas previas embebidas (requiere HTTPS o abrir la app directo en tu navegador). ¡Usa Toma Demo abajo para probar la evaluación y A/B!"
        )
      );
    }
  };

  const handleDemoTake = async () => {
    clearTake();
    const simulated = createSimulatedClip({
      vowelId: activeSound.vowelId,
      targetDurationMs: mode === "pairs" ? 780 : 1850,
      quality: "auto",
    });
    setClip(simulated);
    await evaluateClip(simulated);
  };

  const playUserVoice = () => {
    if (!clip) return;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(clip.url);
    audioRef.current = audio;
    setPlayingSide("user");
    audio.onended = () => setPlayingSide(null);
    audio.onerror = () => setPlayingSide(null);
    audio.play().catch(() => setPlayingSide(null));
  };

  const playNative = (slow = false) => {
    speakAmericanEnglish(current.speakText, {
      slow,
      hvptSeed: itemIndex,
      fallbackVowelId: activeSound.vowelId,
      onStart: () => setPlayingSide("native"),
      onEnd: () => setPlayingSide(null),
    });
  };

  const MODE_TABS: Array<{ id: DrillCategory; label: string; labelEs: string }> = [
    { id: "pairs", label: "Pairs", labelEs: "Pares" },
    { id: "everyday", label: "Everyday", labelEs: "Cotidiano" },
    { id: "work", label: "Work", labelEs: "Trabajo" },
    { id: "twisters", label: "Twisters", labelEs: "Trabalenguas" },
  ];

  return (
    <div className="space-y-4">
      {/* 4 Drill Category Pills */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#F2EADF] p-1">
        {MODE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchMode(tab.id)}
            className={`cursor-pointer rounded-xl py-2 text-xs font-semibold transition-all ${
              mode === tab.id
                ? "bg-[#FFFDF9] text-[#1C1917] shadow-xs"
                : "text-[#78716C] hover:text-[#1C1917]"
            }`}
          >
            {lang === "es" ? tab.labelEs : tab.label}
          </button>
        ))}
      </div>

      {/* Main Prompt Card */}
      <div className="surface-card rounded-3xl p-5">
        <div className="flex items-center justify-between text-xs text-[#78716C]">
          <span className="font-ipa rounded-md bg-[#F2EADF] px-2 py-0.5 font-semibold text-[#1C1917]">
            {t("Target", "Objetivo")} {activeSound.ipa}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigateItem(-1)}
              aria-label={t("Previous prompt", "Anterior")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[#F2EADF]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[44px] text-center font-medium">
              {(itemIndex % items.length) + 1}/{items.length}
            </span>
            <button
              type="button"
              onClick={() => navigateItem(1)}
              aria-label={t("Next prompt", "Siguiente")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[#F2EADF]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Prompt Text */}
        <div className="mt-4 text-center">
          <div
            className={`font-display font-semibold text-[#1C1917] ${
              mode === "pairs" ? "text-4xl" : "text-xl leading-relaxed"
            }`}
          >
            {mode === "pairs"
              ? current.headline
              : highlightFocusWords(current.headline, current.focusWords)}
          </div>
          {current.sublabel && (
            <div className="font-ipa mt-1.5 text-xs text-[#78716C]">
              {current.sublabel}
            </div>
          )}
        </div>

        {/* Native Reference Controls */}
        <div className="mt-4 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => playNative(false)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              playingSide === "native"
                ? "bg-[#0F5C6E] text-white"
                : "bg-[#E6F2F4] text-[#0F5C6E]"
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            {t("Native Reference", "Modelo Nativo")}
          </button>
          <button
            type="button"
            onClick={() => playNative(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5DAC9] bg-[#FAF6F0] px-3 py-2 text-xs font-semibold text-[#57534E] active:scale-95"
          >
            <Turtle className="h-3.5 w-3.5 text-[#0F5C6E]" />
            {t("Slow", "Lento")}
          </button>
        </div>

        {/* Record / Stop Mic Button */}
        <div className="mt-6 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <span className="animate-record-ring pointer-events-none absolute h-20 w-20 rounded-full bg-[#D95D39]/35" />
            )}
            <button
              type="button"
              onClick={handleToggleRecord}
              disabled={evaluating}
              aria-label={
                isRecording
                  ? t("Stop recording", "Detener grabación")
                  : t("Record your voice", "Grabar tu voz")
              }
              className={`relative z-10 flex h-18 w-18 cursor-pointer items-center justify-center rounded-full shadow-md transition-all active:scale-95 ${
                isRecording
                  ? "bg-[#D95D39] text-white"
                  : "bg-[#1C1917] text-[#FAF6F0] hover:bg-[#2E2A27]"
              }`}
            >
              {isRecording ? (
                <Square className="h-6 w-6 fill-current" />
              ) : (
                <Mic className="h-7 w-7" />
              )}
            </button>
          </div>

          <div className="mt-2.5 text-xs font-medium text-[#57534E]">
            {isRecording
              ? t("Listening… tap to stop & score", "Escuchando… toca para evaluar")
              : evaluating
                ? t("Analyzing acoustics…", "Analizando acústica…")
                : t("Tap to record your voice", "Toca para grabar tu voz")}
          </div>

          {/* Live mic level bars */}
          {isRecording && (
            <div className="mt-3 flex h-7 items-center gap-1">
              {Array.from({ length: 14 }).map((_, i) => {
                const factor = Math.sin(((i + 1) / 15) * Math.PI);
                const h = Math.max(
                  18,
                  Math.min(100, Math.round(liveLevel * factor * 120 + 18))
                );
                return (
                  <span
                    key={i}
                    className="w-1.5 rounded-full bg-[#D95D39] transition-all duration-75"
                    style={{ height: `${h}%` }}
                  />
                );
              })}
            </div>
          )}

          {!isRecording && !clip && (
            <button
              type="button"
              onClick={handleDemoTake}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F2EADF] px-3 py-1.5 text-[11px] font-semibold text-[#57534E] hover:text-[#0F5C6E]"
            >
              <Wand2 className="h-3 w-3" />
              {t("No mic? Try Demo Take", "¿Sin micrófono? Probar Toma Demo")}
            </button>
          )}

          {micError && (
            <p className="mt-2.5 rounded-xl bg-[#FBECE7] px-3 py-2 text-center text-xs text-[#B64424]">
              {micError}
            </p>
          )}
        </div>
      </div>

      {/* Assessment Result: Closeness Gauge + Your Voice vs Native A/B + Coaching */}
      {assessment && coaching && clip && (
        <div className="surface-card animate-fade-up space-y-4 rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
              {t("Closeness Gauge", "Medidor de Cercanía")}
            </span>
            <span className="rounded-full bg-[#F2EADF] px-2.5 py-0.5 text-[10px] font-semibold text-[#57534E]">
              {assessment.provider === "azure-speech"
                ? "Azure Speech"
                : t("Local Acoustic", "Acústico Local")}
              {" · "}
              {coaching.provider === "gemini-flash"
                ? "Gemini Flash"
                : t("Local Coach", "Coach Local")}
            </span>
          </div>

          <ClosenessGauge assessment={assessment} cueLanguage={lang} />

          {/* Instant Your Voice vs. Native A/B Playback */}
          <div className="rounded-2xl bg-[#F5EFE6] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#57534E]">
              <span>{t("Instant A / B Comparison", "Comparación A / B al instante")}</span>
              <span className="font-ipa">
                {(clip.durationMs / 1000).toFixed(1)}s
                {clip.simulated ? " · demo" : ""}
              </span>
            </div>

            {/* Recorded Waveform */}
            <div className="my-2.5 flex h-9 items-center gap-[3px]">
              {clip.waveform.map((v, idx) => (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-colors ${
                    playingSide === "user" ? "bg-[#D95D39]" : "bg-[#C7B8A2]"
                  }`}
                  style={{ height: `${Math.max(14, Math.round(v * 100))}%` }}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={playUserVoice}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition active:scale-95 ${
                  playingSide === "user"
                    ? "bg-[#D95D39] text-white"
                    : "border border-[#E5DAC9] bg-[#FFFDF9] text-[#1C1917]"
                }`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {t("A · Your Voice", "A · Tu Voz")}
              </button>
              <button
                type="button"
                onClick={() => playNative(false)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition active:scale-95 ${
                  playingSide === "native"
                    ? "bg-[#0F5C6E] text-white"
                    : "border border-[#E5DAC9] bg-[#FFFDF9] text-[#0F5C6E]"
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t("B · Native", "B · Nativo")}
              </button>
            </div>
          </div>

          {/* Bilingual Coaching Feedback */}
          <div className="rounded-2xl border border-[#E5DAC9] bg-[#FAF6F0] p-3.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1C1917]">
              <Sparkles className="h-4 w-4 text-[#D95D39]" />
              <span>{lang === "es" ? coaching.headlineEs : coaching.headlineEn}</span>
            </div>
            <div className="mt-1.5 space-y-1.5 text-xs leading-relaxed">
              {(lang === "en" || lang === "both") && (
                <p className="text-[#1C1917]">{coaching.tipEn}</p>
              )}
              {(lang === "es" || lang === "both") && (
                <p className="text-[#57534E]">{coaching.tipEs}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toggleable EN / ES Tongue & Jaw Cue Card */}
      <MouthCueCard
        sound={activeSound}
        accent={current.targetSide === "A" ? "teal" : "coral"}
        cueLanguage={lang}
        onChangeLanguage={setCueLanguage}
      />
    </div>
  );
}
