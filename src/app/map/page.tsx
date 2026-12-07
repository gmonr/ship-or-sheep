"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Mic,
  Square,
  Play,
  Volume2,
  Clock,
  TrendingUp,
  Wand2,
  ChevronRight,
  Flame,
} from "lucide-react";
import {
  DIAGNOSTIC_BENCHMARK_ES,
  DIAGNOSTIC_BENCHMARK_TEXT,
  getSpicyChapter,
  getStandardChapters,
} from "@/data/curriculum";
import { useApp } from "@/context/AppContext";
import { pickText } from "@/lib/i18n";
import { DualMasteryRing } from "@/components/DualMasteryRing";
import {
  VoiceRecorder,
  createSimulatedClip,
} from "@/lib/audio/recorder";
import { loadAudioBlob, makeAudioKey, saveAudioBlob } from "@/lib/storage/audio-db";
import { speakAmericanEnglish } from "@/lib/audio/speech-engine";
import { AssessmentResult } from "@/lib/ai/types";
import { LocalAcousticAdapter } from "@/lib/ai/local-acoustic-adapter";
import { AcousticMetrics } from "@/lib/audio/formant-tracker";

export default function SoundMapPage() {
  const {
    state,
    activePlayer,
    setActivePlayer,
    getChapterMastery,
    saveTimeCapsuleEntry,
  } = useApp();

  const lang = state.cueLanguage;
  const t = (en: string, es: string) => pickText(lang, en, es);

  const standardChapters = getStandardChapters();
  const chapters = state.spicyPackEnabled
    ? [...standardChapters, getSpicyChapter()]
    : standardChapters;

  const [recordingSlot, setRecordingSlot] = useState<"day1" | "today" | null>(null);
  const [savingSlot, setSavingSlot] = useState<"day1" | "today" | null>(null);
  const [playingSlot, setPlayingSlot] = useState<"day1" | "today" | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      audioRef.current?.pause();
    };
  }, []);

  const day1 = activePlayer.timeCapsule.day1;
  const today = activePlayer.timeCapsule.today;
  const scoreDelta =
    day1 && today ? today.closenessScore - day1.closenessScore : null;

  const persistCapsuleClip = async (
    slot: "day1" | "today",
    clip: {
      blob: Blob;
      durationMs: number;
      waveform: number[];
      metrics: AcousticMetrics;
    }
  ) => {
    setSavingSlot(slot);
    try {
      let closenessScore = 76;
      try {
        const res = await fetch("/api/assess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            referenceText: DIAGNOSTIC_BENCHMARK_TEXT,
            chapterSlug: "ship-or-sheep",
            targetSide: "A",
            metrics: clip.metrics,
            calibration: activePlayer.calibration,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { assessment?: AssessmentResult };
          if (data.assessment?.closenessScore) {
            closenessScore = data.assessment.closenessScore;
          }
        } else {
          throw new Error("Server assessment non-OK");
        }
      } catch {
        const local = new LocalAcousticAdapter();
        const res = await local.assess({
          referenceText: DIAGNOSTIC_BENCHMARK_TEXT,
          chapterSlug: "ship-or-sheep",
          targetIpa: "/ɪ/",
          contrastIpa: "/iː/",
          targetVowelId: slot === "day1" ? "ih" : "iy",
          acousticProfile: "lax-short",
          metrics: clip.metrics,
          calibration: activePlayer.calibration,
        });
        closenessScore = res.closenessScore;
      }

      const audioKey = makeAudioKey(activePlayer.id, slot);
      await saveAudioBlob(audioKey, clip.blob);

      saveTimeCapsuleEntry(slot, {
        id: audioKey,
        slot,
        phraseText: DIAGNOSTIC_BENCHMARK_TEXT,
        recordedAt: new Date().toISOString(),
        closenessScore,
        durationMs: clip.durationMs,
        waveform: clip.waveform,
        audioKey,
      });
    } catch {
      setMicError(
        t(
          "Could not save Time Capsule recording.",
          "No se pudo guardar la grabación de la Cápsula."
        )
      );
    } finally {
      setSavingSlot(null);
    }
  };

  const handleToggleRecord = async (slot: "day1" | "today") => {
    setMicError(null);
    if (recordingSlot === slot) {
      setRecordingSlot(null);
      if (!recorderRef.current) return;
      const clip = await recorderRef.current.stop();
      await persistCapsuleClip(slot, clip);
      return;
    }

    try {
      const rec = new VoiceRecorder();
      recorderRef.current = rec;
      await rec.start();
      setRecordingSlot(slot);
    } catch {
      setMicError(
        t(
          "Live microphone is blocked inside embedded previews (requires HTTPS or running directly in your browser). Use Demo Capture below to preview Day-1 vs. Today!",
          "El micrófono está bloqueado en vistas previas embebidas (requiere HTTPS o abrir en tu navegador). ¡Usa Captura Demo abajo para probar Día 1 vs. Hoy!"
        )
      );
    }
  };

  const handleDemoCapture = async (slot: "day1" | "today") => {
    setMicError(null);
    const clip = createSimulatedClip({
      vowelId: slot === "day1" ? "ih" : "iy",
      targetDurationMs: 2200,
      quality: slot === "day1" ? "drift" : "close",
    });
    await persistCapsuleClip(slot, clip);
  };

  const handlePlaySlot = async (slot: "day1" | "today") => {
    const entry = slot === "day1" ? day1 : today;
    if (!entry) return;
    const blob = await loadAudioBlob(entry.audioKey);
    if (!blob) {
      speakAmericanEnglish(entry.phraseText);
      return;
    }
    const url = URL.createObjectURL(blob);
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingSlot(slot);
    audio.onended = () => {
      setPlayingSlot(null);
      URL.revokeObjectURL(url);
    };
    audio.onerror = () => {
      setPlayingSlot(null);
      URL.revokeObjectURL(url);
    };
    audio.play().catch(() => setPlayingSlot(null));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
          {t("Sound Map & Time Capsule", "Mapa Sonoro y Cápsula")}
        </h1>
        <p className="text-xs text-[#57534E]">
          {t(
            "Dual Ear + Voice rings per phoneme & Day-1 vs. Today benchmark",
            "Anillos de Oído y Voz por fonema + comparativa Día 1 vs. Hoy"
          )}
        </p>
      </div>

      {/* Two-Player Profile Switcher */}
      <section className="grid grid-cols-2 gap-2.5">
        {(["p1", "p2"] as const).map((pid) => {
          const player = state.players[pid];
          const isActive = state.activePlayerId === pid;
          const unlockedEar = standardChapters.filter(
            (c) => getChapterMastery(c.slug, pid).earUnlocked
          ).length;
          const unlockedVoice = standardChapters.filter(
            (c) => getChapterMastery(c.slug, pid).voiceUnlocked
          ).length;

          return (
            <button
              key={pid}
              type="button"
              onClick={() => setActivePlayer(pid)}
              className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                isActive
                  ? "border-[#0F5C6E] bg-[#FFFDF9] shadow-sm ring-2 ring-[#0F5C6E]/15"
                  : "border-[#E5DAC9] bg-[#FAF6F0]/80 opacity-80 hover:opacity-100"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xl">{player.avatarEmoji}</span>
                {isActive && (
                  <span className="rounded-full bg-[#E6F2F4] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0F5C6E]">
                    {t("Active", "Activo")}
                  </span>
                )}
              </div>
              <div className="font-display mt-1.5 text-base font-semibold text-[#1C1917]">
                {player.name}
              </div>
              <div className="mt-1 flex items-center gap-2.5 text-[11px] text-[#57534E]">
                <span>
                  {t("Ear", "Oído")} {unlockedEar}/8
                </span>
                <span>·</span>
                <span>
                  {t("Voice", "Voz")} {unlockedVoice}/8
                </span>
              </div>
              {player.duoPlayed > 0 && (
                <div className="mt-0.5 text-[10px] font-medium text-[#78716C]">
                  {t("Duo clarity:", "Claridad Pareja:")} {player.duoWins}/{player.duoPlayed}
                </div>
              )}
            </button>
          );
        })}
      </section>

      {/* Sound Map Grid (Dual Concentric Ear + Voice Mastery Rings) */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            {t(`${activePlayer.name}'s Phoneme Sound Map`, `Mapa de Fonemas de ${activePlayer.name}`)}
          </h2>
          <div className="flex items-center gap-3 text-[11px] font-medium text-[#57534E]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#0F5C6E]" /> {t("Ear", "Oído")}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#D95D39]" /> {t("Voice", "Voz")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {chapters.map((chapter) => {
            const m = getChapterMastery(chapter.slug);
            return (
              <Link
                key={chapter.id}
                href={`/chapter/${chapter.slug}`}
                className="surface-card flex flex-col items-center rounded-2xl p-3.5 text-center transition active:scale-[0.98] hover:border-[#D4C4AE]"
              >
                <DualMasteryRing
                  earPct={m.earScore}
                  voicePct={m.voiceScore}
                  size={68}
                  centerLabel={
                    chapter.isSpicy ? (
                      <Flame className="h-4 w-4 text-[#D95D39]" />
                    ) : (
                      <span className="font-ipa text-[10px] font-bold text-[#1C1917]">
                        {chapter.soundA.ipa.replace(/\//g, "")}·
                        {chapter.soundB.ipa.replace(/\//g, "")}
                      </span>
                    )
                  }
                />
                <div className="font-display mt-2.5 text-sm font-semibold text-[#1C1917]">
                  {chapter.title}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#78716C]">
                  <span className="font-medium text-[#0F5C6E]">
                    {t("Ear", "Oído")} {m.earScore}%
                  </span>
                  <span>·</span>
                  <span className="font-medium text-[#B64424]">
                    {t("Voice", "Voz")} {m.voiceScore}%
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Audio Time Capsule: Day-1 vs. Today Benchmark */}
      <section id="time-capsule" className="surface-card rounded-3xl p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F5C6E]">
              <Clock className="h-3.5 w-3.5" />
              <span>{t("Audio Time Capsule", "Cápsula de Voz")}</span>
            </div>
            <h2 className="font-display mt-0.5 text-xl font-semibold text-[#1C1917]">
              {t("Day 1 vs. Today", "Día 1 vs. Hoy")}
            </h2>
          </div>

          {scoreDelta !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                scoreDelta >= 0
                  ? "bg-[#E7F4EE] text-[#226246]"
                  : "bg-[#FBECE7] text-[#B64424]"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              {scoreDelta >= 0 ? `+${scoreDelta}%` : `${scoreDelta}%`}
            </span>
          )}
        </div>

        {/* Benchmark Sentence Box */}
        <div className="mt-3 rounded-2xl bg-[#F5EFE6] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#78716C]">
            <span>{t("Diagnostic Benchmark Sentence", "Frase de Diagnóstico")}</span>
            <button
              type="button"
              onClick={() => speakAmericanEnglish(DIAGNOSTIC_BENCHMARK_TEXT)}
              className="inline-flex cursor-pointer items-center gap-1 text-[#0F5C6E] hover:underline"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {t("Hear Model", "Oír Modelo")}
            </button>
          </div>
          <p className="font-display mt-1.5 text-[15px] font-semibold leading-snug text-[#1C1917]">
            &ldquo;{DIAGNOSTIC_BENCHMARK_TEXT}&rdquo;
          </p>
          <p className="mt-1 text-[11px] text-[#57534E]">
            {DIAGNOSTIC_BENCHMARK_ES}
          </p>
        </div>

        {/* Side-by-side Day 1 & Today Slots */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                slot: "day1" as const,
                title: t("Day-1 Baseline", "Base Día 1"),
                shortBtn: t("Day-1", "Día 1"),
                entry: day1,
                accent: "#0F5C6E",
              },
              {
                slot: "today" as const,
                title: t("Today Check-in", "Control Hoy"),
                shortBtn: t("Today", "Hoy"),
                entry: today,
                accent: "#D95D39",
              },
            ]
          ).map(({ slot, title, shortBtn, entry, accent }) => {
            const isRec = recordingSlot === slot;
            const isSaving = savingSlot === slot;
            const isPlaying = playingSlot === slot;

            return (
              <div
                key={slot}
                className="rounded-2xl border border-[#E5DAC9] bg-[#FAF6F0] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1C1917]">{title}</span>
                  {entry && (
                    <span
                      className="font-ipa text-xs font-bold"
                      style={{ color: accent }}
                    >
                      {entry.closenessScore}%
                    </span>
                  )}
                </div>

                {entry ? (
                  <>
                    <div className="mt-1 text-[10px] text-[#78716C]">
                      {new Date(entry.recordedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {" · "}
                      {(entry.durationMs / 1000).toFixed(1)}s
                    </div>

                    {/* Waveform preview */}
                    <div className="my-2.5 flex h-8 items-center gap-[2px]">
                      {entry.waveform.map((v, idx) => (
                        <span
                          key={idx}
                          className="flex-1 rounded-full transition-colors"
                          style={{
                            height: `${Math.max(16, Math.round(v * 100))}%`,
                            backgroundColor: isPlaying ? accent : "#C7B8A2",
                          }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePlaySlot(slot)}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E5DAC9] bg-[#FFFDF9] py-2 text-xs font-semibold text-[#1C1917] active:scale-95"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {isPlaying ? t("Playing…", "Sonando…") : t("Play", "Oír")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleRecord(slot)}
                        disabled={isSaving}
                        className="cursor-pointer rounded-xl bg-[#F2EADF] px-2.5 py-2 text-[11px] font-semibold text-[#57534E]"
                      >
                        {isRec ? t("Stop", "Parar") : t("Redo", "Rehacer")}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleToggleRecord(slot)}
                      disabled={isSaving}
                      className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-white transition active:scale-95 ${
                        isRec ? "bg-[#D95D39]" : "bg-[#1C1917]"
                      }`}
                    >
                      {isRec ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" />
                          {t("Stop & Save", "Parar y Guardar")}
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5" />
                          {isSaving
                            ? t("Saving…", "Guardando…")
                            : `${t("Record", "Grabar")} ${shortBtn}`}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDemoCapture(slot)}
                      disabled={isSaving}
                      className="flex w-full cursor-pointer items-center justify-center gap-1 text-[11px] font-semibold text-[#78716C] hover:text-[#0F5C6E]"
                    >
                      <Wand2 className="h-3 w-3" />
                      {t("Demo Capture", "Captura Demo")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {micError && (
          <p className="mt-3 rounded-xl bg-[#FBECE7] px-3 py-2 text-xs text-[#B64424]">
            {micError}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-[#E5DAC9] pt-3 text-xs text-[#57534E]">
          <span>
            {t(
              "Clips are stored privately on your device (IndexedDB).",
              "Tus audios se guardan en privado en tu dispositivo (IndexedDB)."
            )}
          </span>
          <Link
            href="/tuner"
            className="inline-flex items-center font-semibold text-[#0F5C6E]"
          >
            {t("Tuner", "Vocales")} <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
