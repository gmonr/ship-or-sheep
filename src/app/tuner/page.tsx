"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  SlidersHorizontal,
  Volume2,
  CheckCircle2,
  Sparkles,
  Play,
} from "lucide-react";
import {
  ENGLISH_VOWEL_TARGETS,
  SpeakerCalibration,
  VOICE_PRESETS,
  VowelTarget,
  denormalizeFormants,
  evaluateVowelHit,
  getVowelTarget,
} from "@/data/vowels";
import { useApp } from "@/context/AppContext";
import { pickText } from "@/lib/i18n";
import {
  FormantFrame,
  LiveFormantTracker,
} from "@/lib/audio/formant-tracker";
import { playFeedbackTone, playSynthesizedVowel } from "@/lib/audio/vowel-synth";
import { speakAmericanEnglish } from "@/lib/audio/speech-engine";
import { VowelSpaceChart } from "@/components/VowelSpaceChart";

const SPLIT_PRESETS = [
  { id: "all", label: "All 14", labelEs: "Las 14", focus: "ih", compare: "iy", showAll: true },
  { id: "ch1", label: "/ɪ/ · /iː/", labelEs: "/ɪ/ · /iː/", focus: "ih", compare: "iy", showAll: false },
  { id: "ch2", label: "/ʊ/ · /uː/", labelEs: "/ʊ/ · /uː/", focus: "uh", compare: "uw", showAll: false },
  { id: "ch3", label: "/æ/ · /ɛ/", labelEs: "/æ/ · /ɛ/", focus: "ae", compare: "eh", showAll: false },
  { id: "ch4", label: "/ʌ/ · /ɑː/", labelEs: "/ʌ/ · /ɑː/", focus: "ah", compare: "aa", showAll: false },
];

type CalStep = "idle" | "i" | "a" | "u" | "done";

export default function TunerPage() {
  const { state, activePlayer, setPlayerCalibration } = useApp();
  const lang = state.cueLanguage;
  const t = (en: string, es: string) => pickText(lang, en, es);

  const [selectedId, setSelectedId] = useState("ih");
  const [compareId, setCompareId] = useState<string | undefined>("iy");
  const [showAll14, setShowAll14] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled || typeof window === "undefined") return;
      try {
        const params = new URLSearchParams(window.location.search);
        const focus = params.get("focus");
        const compare = params.get("compare");
        if (focus && getVowelTarget(focus)) setSelectedId(focus);
        if (compare && getVowelTarget(compare)) setCompareId(compare);
      } catch {
        // ignore
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [tracking, setTracking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveFrame, setLiveFrame] = useState<FormantFrame | null>(null);
  const [trail, setTrail] = useState<Array<{ nx: number; ny: number }>>([]);
  const [holdMs, setHoldMs] = useState(0);

  // Spanish i/a/u voice calibration state
  const [calOpen, setCalOpen] = useState(false);
  const [calStep, setCalStep] = useState<CalStep>("idle");
  const [calProgress, setCalProgress] = useState(0);
  const calSamplesRef = useRef<Array<{ f1: number; f2: number }>>([]);
  const calDraftRef = useRef<SpeakerCalibration>({ ...activePlayer.calibration });

  const trackerRef = useRef<LiveFormantTracker | null>(null);
  const calRef = useRef<SpeakerCalibration>(activePlayer.calibration);
  const simRafRef = useRef<number | null>(null);
  const lastHitChimeRef = useRef<number>(0);

  useEffect(() => {
    calRef.current = activePlayer.calibration;
  }, [activePlayer.calibration]);

  const targetVowel = getVowelTarget(selectedId) ?? ENGLISH_VOWEL_TARGETS[1];
  const compareVowel = compareId ? getVowelTarget(compareId) : undefined;

  const stopAll = useCallback(() => {
    trackerRef.current?.stop();
    trackerRef.current = null;
    if (simRafRef.current !== null) {
      cancelAnimationFrame(simRafRef.current);
      simRafRef.current = null;
    }
    setTracking(false);
    setSimulating(false);
    setCalStep("idle");
  }, []);

  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  const handleIncomingFrame = useCallback(
    (frame: FormantFrame) => {
      setLiveFrame(frame);
      if (frame.voiced) {
        setTrail((prev) => [...prev.slice(-10), { nx: frame.nx, ny: frame.ny }]);

        const target = getVowelTarget(selectedId) ?? ENGLISH_VOWEL_TARGETS[1];
        const hit = evaluateVowelHit(frame.nx, frame.ny, target);
        if (hit.inZone) {
          setHoldMs((h) => {
            const next = Math.min(1200, h + 45);
            if (next >= 850 && performance.now() - lastHitChimeRef.current > 2400) {
              lastHitChimeRef.current = performance.now();
              playFeedbackTone("target");
            }
            return next;
          });
        } else {
          setHoldMs((h) => Math.max(0, h - 60));
        }

        // Collect calibration samples when calibrating Spanish i / a / u
        if (calStep === "i" || calStep === "a" || calStep === "u") {
          calSamplesRef.current.push({ f1: frame.f1, f2: frame.f2 });
          const pct = Math.min(100, Math.round((calSamplesRef.current.length / 26) * 100));
          setCalProgress(pct);

          if (calSamplesRef.current.length >= 26) {
            const f1s = calSamplesRef.current.map((s) => s.f1).sort((a, b) => a - b);
            const f2s = calSamplesRef.current.map((s) => s.f2).sort((a, b) => a - b);
            const medF1 = f1s[Math.floor(f1s.length / 2)];
            const medF2 = f2s[Math.floor(f2s.length / 2)];

            calDraftRef.current = {
              ...calDraftRef.current,
              [calStep]: { f1: medF1, f2: medF2 },
              mode: "calibrated",
              calibratedAt: new Date().toISOString(),
            };
            calSamplesRef.current = [];
            setCalProgress(0);
            playFeedbackTone("correct");

            if (calStep === "i") setCalStep("a");
            else if (calStep === "a") setCalStep("u");
            else {
              setPlayerCalibration({ ...calDraftRef.current });
              setCalStep("done");
            }
          }
        }
      }
    },
    [selectedId, calStep, setPlayerCalibration]
  );

  const frameHandlerRef = useRef(handleIncomingFrame);
  useEffect(() => {
    frameHandlerRef.current = handleIncomingFrame;
  }, [handleIncomingFrame]);

  const startLiveMic = async () => {
    setMicError(null);
    stopAll();
    try {
      const tracker = new LiveFormantTracker();
      trackerRef.current = tracker;
      await tracker.start(
        (frame) => frameHandlerRef.current(frame),
        () => calRef.current
      );
      setTracking(true);
    } catch {
      setMicError(
        t(
          "Live microphone is blocked inside embedded previews (requires HTTPS or running directly in your own browser). Tap Demo to preview live F1/F2 vowel tracking!",
          "El micrófono está bloqueado en vistas previas embebidas (requiere HTTPS o abrir la app en tu navegador). ¡Toca Demo para ver el rastreo F1/F2 en vivo!"
        )
      );
    }
  };

  const startSimulation = () => {
    setMicError(null);
    stopAll();
    setSimulating(true);
    const startTime = performance.now();
    const target = getVowelTarget(selectedId) ?? ENGLISH_VOWEL_TARGETS[1];
    const spanishStart =
      target.spanishAnchor === "i"
        ? { nx: 1.0, ny: 0.0 }
        : target.spanishAnchor === "u"
          ? { nx: 0.0, ny: 0.06 }
          : target.spanishAnchor === "e"
            ? { nx: 0.82, ny: 0.36 }
            : { nx: 0.36, ny: 1.0 };

    // Also play the target vowel tone so the user hears the destination
    const targetDestHz = denormalizeFormants(target.nx, target.ny, calRef.current);
    playSynthesizedVowel(targetDestHz.f1, targetDestHz.f2, target.defaultF3, 520);

    const loop = () => {
      const elapsed = (performance.now() - startTime) / 1000;
      const prog = Math.min(1, elapsed / 2.2);
      const ease = 1 - Math.pow(1 - prog, 3);
      const wobbleX = Math.sin(elapsed * 5.1) * 0.035;
      const wobbleY = Math.cos(elapsed * 4.3) * 0.035;
      const nx = spanishStart.nx + (target.nx - spanishStart.nx) * ease + wobbleX;
      const ny = spanishStart.ny + (target.ny - spanishStart.ny) * ease + wobbleY;
      const hz = denormalizeFormants(nx, ny, calRef.current);

      frameHandlerRef.current({
        f1: hz.f1,
        f2: hz.f2,
        nx,
        ny,
        rms: 0.22,
        voiced: true,
        spectralCentroidHz: hz.f2,
        timestamp: performance.now(),
      });

      if (elapsed < 4.5) {
        simRafRef.current = requestAnimationFrame(loop);
      } else {
        setSimulating(false);
      }
    };
    simRafRef.current = requestAnimationFrame(loop);
  };

  const beginCalibration = async () => {
    calDraftRef.current = { ...activePlayer.calibration };
    calSamplesRef.current = [];
    setCalProgress(0);
    setCalOpen(true);
    if (!tracking) {
      await startLiveMic();
    }
    setCalStep("i");
  };

  const handleSelectVowel = (v: VowelTarget) => {
    setSelectedId(v.id);
    setHoldMs(0);
    const hz = denormalizeFormants(v.nx, v.ny, activePlayer.calibration);
    playSynthesizedVowel(hz.f1, hz.f2, v.defaultF3, 520);
  };

  const hitEval =
    liveFrame && liveFrame.voiced
      ? evaluateVowelHit(liveFrame.nx, liveFrame.ny, targetVowel)
      : null;

  const targetHz = denormalizeFormants(
    targetVowel.nx,
    targetVowel.ny,
    activePlayer.calibration
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
            {t("Live Vowel Tuner", "Afinador de Vocales")}
          </h1>
          <p className="text-xs text-[#57534E]">
            {t(
              "5 Spanish vowels → 14 General American F1/F2 target zones",
              "5 vocales del español → 14 zonas F1/F2 del inglés estadounidense"
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCalOpen((o) => !o)}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
            activePlayer.calibration.mode === "calibrated"
              ? "border-[#2E7D5B]/40 bg-[#E7F4EE] text-[#226246]"
              : "border-[#E5DAC9] bg-[#FFFDF9] text-[#1C1917]"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {activePlayer.calibration.mode === "calibrated"
            ? t("Calibrated", "Calibrado")
            : t("Calibrate i/a/u", "Calibrar i/a/u")}
        </button>
      </div>

      {/* Collapsible Spanish i / a / u Voice Calibration Card */}
      {calOpen && (
        <section className="surface-card animate-fade-up rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1C1917]">
                {t(
                  "Spanish i · a · u Voice Calibration",
                  "Calibración de voz con i · a · u"
                )}
              </h2>
              <p className="text-xs text-[#57534E]">
                {t(
                  `Maps all 14 English target ellipses to ${activePlayer.name}'s vocal tract.`,
                  `Adapta las 14 zonas vocálicas del inglés al rango de voz de ${activePlayer.name}.`
                )}
              </p>
            </div>
          </div>

          {calStep === "idle" || calStep === "done" ? (
            <div className="mt-3 space-y-3">
              {calStep === "done" && (
                <div className="flex items-center gap-2 rounded-2xl bg-[#E7F4EE] px-3 py-2 text-xs font-semibold text-[#226246]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {t("Personal triangle calibrated!", "¡Triángulo vocal calibrado!")} (i:{" "}
                  {activePlayer.calibration.i.f1}/{activePlayer.calibration.i.f2} Hz · a:{" "}
                  {activePlayer.calibration.a.f1}/{activePlayer.calibration.a.f2} Hz · u:{" "}
                  {activePlayer.calibration.u.f1}/{activePlayer.calibration.u.f2} Hz)
                </div>
              )}

              <button
                type="button"
                onClick={beginCalibration}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0F5C6E] px-4 py-2.5 text-xs font-semibold text-white transition active:scale-[0.98]"
              >
                <Mic className="h-4 w-4" />
                {t(
                  "Start 3-Step Spanish i / a / u Mic Calibration",
                  "Iniciar calibración de 3 pasos (i / a / u)"
                )}
              </button>

              <div>
                <div className="text-[11px] font-semibold text-[#78716C]">
                  {t(
                    "Or pick a quick voice range preset:",
                    "O elige un perfil rápido de voz:"
                  )}
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(["low", "mid", "high"] as const).map((k) => {
                    const preset = VOICE_PRESETS[k];
                    const active =
                      activePlayer.calibration.mode === preset.calibration.mode;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setPlayerCalibration({ ...preset.calibration });
                          playFeedbackTone("tick");
                        }}
                        className={`cursor-pointer rounded-xl border px-2 py-2 text-center text-[11px] font-semibold transition ${
                          active
                            ? "border-[#0F5C6E] bg-[#E6F2F4] text-[#0F5C6E]"
                            : "border-[#E5DAC9] bg-[#FAF6F0] text-[#57534E]"
                        }`}
                      >
                        {lang === "es"
                          ? preset.labelEs
                          : preset.labelEn.split(" (")[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl bg-[#FAF6F0] p-4 text-center">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0F5C6E]">
                {t("Step", "Paso")}{" "}
                {calStep === "i" ? "1/3" : calStep === "a" ? "2/3" : "3/3"}
              </div>
              <div className="font-display mt-1 text-3xl font-semibold text-[#1C1917]">
                {t("Hold Spanish", "Mantén")}{" "}
                &ldquo;
                {calStep === "i"
                  ? "iiii (sí)"
                  : calStep === "a"
                    ? "aaaa (casa)"
                    : "uuuu (luz)"}
                &rdquo;
              </div>
              <p className="mt-1 text-xs text-[#57534E]">
                {t(
                  "Sustain a clear, steady vowel for ~1.5 seconds…",
                  "Sostén una vocal clara y estable por ~1.5 segundos…"
                )}
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E5DAC9]">
                <div
                  className="h-full rounded-full bg-[#0F5C6E] transition-all duration-100"
                  style={{ width: `${calProgress}%` }}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Split Filter Chips */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {SPLIT_PRESETS.map((preset) => {
          const isCurrent =
            preset.showAll === showAll14 &&
            (preset.showAll ||
              (selectedId === preset.focus && compareId === preset.compare) ||
              (selectedId === preset.compare && compareId === preset.focus));
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setShowAll14(preset.showAll);
                setSelectedId(preset.focus);
                setCompareId(preset.compare);
                setHoldMs(0);
              }}
              className={`font-ipa shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? "border-[#0F5C6E] bg-[#0F5C6E] text-white"
                  : "border-[#E5DAC9] bg-[#FFFDF9] text-[#57534E]"
              }`}
            >
              {lang === "es" ? preset.labelEs : preset.label}
            </button>
          );
        })}
      </div>

      {/* Main 2D F1×F2 Biofeedback Canvas Card */}
      <section className="surface-card rounded-3xl p-4">
        <VowelSpaceChart
          selectedId={selectedId}
          compareId={compareId}
          onSelectVowel={handleSelectVowel}
          livePoint={
            liveFrame
              ? { nx: liveFrame.nx, ny: liveFrame.ny, voiced: liveFrame.voiced }
              : null
          }
          trail={trail}
          inZone={Boolean(hitEval?.inZone)}
          showAll14={showAll14}
        />

        {/* Live Telemetry & Directional Coaching Strip */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[#F5EFE6] px-2 py-2">
            <div className="text-[10px] font-semibold uppercase text-[#78716C]">
              {t("Live F1 (Jaw)", "F1 (Mandíbula)")}
            </div>
            <div className="font-ipa text-sm font-bold text-[#1C1917]">
              {liveFrame?.voiced ? `${liveFrame.f1} Hz` : "—"}
            </div>
          </div>
          <div className="rounded-xl bg-[#F5EFE6] px-2 py-2">
            <div className="text-[10px] font-semibold uppercase text-[#78716C]">
              {t("Live F2 (Tongue)", "F2 (Lengua)")}
            </div>
            <div className="font-ipa text-sm font-bold text-[#1C1917]">
              {liveFrame?.voiced ? `${liveFrame.f2} Hz` : "—"}
            </div>
          </div>
          <div
            className={`rounded-xl px-2 py-2 ${
              hitEval?.inZone
                ? "bg-[#E7F4EE] text-[#226246]"
                : "bg-[#F5EFE6] text-[#1C1917]"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase opacity-75">
              {t("Zone Match", "Precisión")}
            </div>
            <div className="font-ipa text-sm font-bold">
              {hitEval ? `${hitEval.closeness}%` : t("Ready", "Listo")}
            </div>
          </div>
        </div>

        {/* Live Directional Hint + Hold Meter */}
        <div
          className={`mt-3 rounded-2xl px-3.5 py-2.5 text-xs font-medium transition-colors ${
            hitEval?.inZone
              ? "bg-[#E7F4EE] text-[#1E593F]"
              : "border border-[#E5DAC9] bg-[#FAF6F0] text-[#57534E]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span>
              {hitEval
                ? lang === "es"
                  ? hitEval.hintEs
                  : hitEval.hintEn
                : `${t("Target", "Objetivo")} ${targetVowel.ipa} (${targetVowel.example}) · ~${targetHz.f1} / ${targetHz.f2} Hz`}
            </span>
            {holdMs >= 850 && <Sparkles className="h-4 w-4 shrink-0 text-[#2E7D5B]" />}
          </div>
          {holdMs > 0 && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE9E2]">
              <div
                className="h-full rounded-full bg-[#2E7D5B] transition-all duration-100"
                style={{ width: `${Math.min(100, (holdMs / 900) * 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* Primary Mic + Demo Sweep Controls */}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={tracking ? stopAll : startLiveMic}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] ${
              tracking
                ? "bg-[#D95D39] text-white"
                : "bg-[#1C1917] text-[#FAF6F0]"
            }`}
          >
            {tracking ? (
              <>
                <Square className="h-4 w-4 fill-current" />
                {t("Stop Mic", "Detener Mic")}
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                {t("Start Live Mic", "Activar Mic en Vivo")}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={simulating ? stopAll : startSimulation}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#E5DAC9] bg-[#FFFDF9] px-3.5 py-3 text-xs font-semibold text-[#0F5C6E] transition active:scale-[0.98]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {simulating ? t("Stop", "Parar") : "Demo"}
          </button>
        </div>

        {micError && (
          <p className="mt-2.5 rounded-xl bg-[#FBECE7] px-3 py-2 text-xs text-[#B64424]">
            {micError}
          </p>
        )}
      </section>

      {/* Active Target Vowel Card + Quick Compare */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-ipa rounded-lg bg-[#E6F2F4] px-2 py-0.5 text-base font-bold text-[#0F5C6E]">
                {targetVowel.ipa}
              </span>
              <span className="font-display text-lg font-semibold text-[#1C1917]">
                {targetVowel.example}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#78716C]">
              {t("Splits from Spanish", "Parte de la vocal española")}{" "}
              <span className="font-ipa">/{targetVowel.spanishAnchor}/</span> ·{" "}
              {targetVowel.name}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                playSynthesizedVowel(
                  targetHz.f1,
                  targetHz.f2,
                  targetVowel.defaultF3,
                  560
                )
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#E6F2F4] px-2.5 py-1.5 text-xs font-semibold text-[#0F5C6E] active:scale-95"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {t("Tone", "Tono")}
            </button>
            <button
              type="button"
              onClick={() =>
                speakAmericanEnglish(targetVowel.example, {
                  fallbackVowelId: targetVowel.id,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#E5DAC9] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] active:scale-95"
            >
              {t("Word", "Palabra")}
            </button>
          </div>
        </div>

        <div className="mt-2.5 space-y-1 text-xs leading-relaxed">
          {(lang === "en" || lang === "both") && (
            <p className="text-[#1C1917]">{targetVowel.cueEn}</p>
          )}
          {(lang === "es" || lang === "both") && (
            <p className="text-[#57534E]">{targetVowel.cueEs}</p>
          )}
        </div>

        {compareVowel && (
          <div className="mt-3 flex items-center justify-between border-t border-[#E5DAC9] pt-2.5 text-xs">
            <span className="text-[#78716C]">
              {t("Contrast partner:", "Par de contraste:")}{" "}
              <strong className="font-ipa text-[#B64424]">{compareVowel.ipa}</strong> (
              {compareVowel.example})
            </span>
            <button
              type="button"
              onClick={() => {
                setCompareId(targetVowel.id);
                handleSelectVowel(compareVowel);
              }}
              className="cursor-pointer font-semibold text-[#0F5C6E] hover:underline"
            >
              {t("Swap target →", "Cambiar objetivo →")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
