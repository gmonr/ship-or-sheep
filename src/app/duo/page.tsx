"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Users,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Mic,
  Square,
  Play,
  Volume2,
  CheckCircle2,
  XCircle,
  Sparkles,
  RotateCcw,
  Wand2,
  Flame,
} from "lucide-react";
import { CHAPTERS, Chapter, MinimalPair, getChapterBySlug } from "@/data/curriculum";
import { useApp } from "@/context/AppContext";
import {
  RecordedClip,
  VoiceRecorder,
  createSimulatedClip,
} from "@/lib/audio/recorder";
import { speakAmericanEnglish } from "@/lib/audio/speech-engine";
import { playFeedbackTone } from "@/lib/audio/vowel-synth";

interface DuoRound {
  chapter: Chapter;
  pair: MinimalPair;
  secretSide: "A" | "B";
}

type DuoPhase =
  | "setup"
  | "speaker-shield"
  | "speaker-record"
  | "listener-shield"
  | "listener-guess"
  | "reveal"
  | "summary";

function DuoModeContent() {
  const searchParams = useSearchParams();
  const { state, recordDuoSession } = useApp();

  const initialSlug = searchParams.get("chapter") || "all";

  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug);
  const [roundCount, setRoundCount] = useState<number>(5);
  const [includeSpicy, setIncludeSpicy] = useState<boolean>(state.spicyPackEnabled);
  const [speakerId, setSpeakerId] = useState<"p1" | "p2">(state.activePlayerId);
  const listenerId: "p1" | "p2" = speakerId === "p1" ? "p2" : "p1";

  const speaker = state.players[speakerId];
  const listener = state.players[listenerId];

  const [phase, setPhase] = useState<DuoPhase>("setup");
  const [rounds, setRounds] = useState<DuoRound[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [recordedClip, setRecordedClip] = useState<RecordedClip | null>(null);
  const [listenerChoice, setListenerChoice] = useState<"A" | "B" | null>(null);
  const [results, setResults] = useState<
    Array<{ round: DuoRound; guessedSide: "A" | "B"; understood: boolean }>
  >([]);
  const [playingClip, setPlayingClip] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      if (recordedClip?.url) URL.revokeObjectURL(recordedClip.url);
    };
  }, [recordedClip?.url]);

  const availableChapters = useMemo(() => {
    return CHAPTERS.filter((c) => !c.isSpicy || includeSpicy);
  }, [includeSpicy]);

  const startGame = () => {
    const poolChapters =
      selectedSlug === "all"
        ? availableChapters
        : [getChapterBySlug(selectedSlug) ?? CHAPTERS[0]];

    const allPairs: Array<{ chapter: Chapter; pair: MinimalPair }> = [];
    for (const ch of poolChapters) {
      for (const pair of ch.minimalPairs) {
        allPairs.push({ chapter: ch, pair });
      }
    }

    // Fisher-Yates shuffle
    for (let i = allPairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allPairs[i], allPairs[j]] = [allPairs[j], allPairs[i]];
    }

    const picked: DuoRound[] = [];
    for (let i = 0; i < roundCount; i++) {
      const item = allPairs[i % allPairs.length];
      picked.push({
        chapter: item.chapter,
        pair: item.pair,
        secretSide: Math.random() > 0.5 ? "A" : "B",
      });
    }

    setRounds(picked);
    setRoundIndex(0);
    setResults([]);
    setListenerChoice(null);
    setRecordedClip(null);
    setMicError(null);
    setPhase("speaker-shield");
  };

  const currentRound = rounds[roundIndex];
  const secretWord = currentRound
    ? currentRound.secretSide === "A"
      ? currentRound.pair.wordA
      : currentRound.pair.wordB
    : "";
  const secretSentence = currentRound
    ? currentRound.secretSide === "A"
      ? currentRound.pair.sentenceA
      : currentRound.pair.sentenceB
    : "";
  const secretSound = currentRound
    ? currentRound.secretSide === "A"
      ? currentRound.chapter.soundA
      : currentRound.chapter.soundB
    : null;

  const toggleRecord = async () => {
    setMicError(null);
    if (isRecording) {
      setIsRecording(false);
      if (!recorderRef.current) return;
      const clip = await recorderRef.current.stop();
      setRecordedClip(clip);
      return;
    }

    if (recordedClip?.url) URL.revokeObjectURL(recordedClip.url);
    setRecordedClip(null);

    try {
      const rec = new VoiceRecorder();
      recorderRef.current = rec;
      await rec.start();
      setIsRecording(true);
    } catch {
      setMicError(
        "Microphone unavailable — use Demo Record below to test the pass-the-phone flow."
      );
    }
  };

  const useDemoRecord = () => {
    if (!currentRound) return;
    if (recordedClip?.url) URL.revokeObjectURL(recordedClip.url);
    const clip = createSimulatedClip({
      vowelId: secretSound?.vowelId,
      targetDurationMs: 1400,
      quality: "close",
    });
    setRecordedClip(clip);
  };

  const playRecorded = () => {
    if (!recordedClip) return;
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(recordedClip.url);
    audioRef.current = audio;
    setPlayingClip(true);
    audio.onended = () => setPlayingClip(false);
    audio.onerror = () => setPlayingClip(false);
    audio.play().catch(() => setPlayingClip(false));
  };

  const handleListenerPick = (choice: "A" | "B") => {
    if (!currentRound || listenerChoice !== null) return;
    const understood = choice === currentRound.secretSide;
    setListenerChoice(choice);
    setResults((prev) => [
      ...prev,
      { round: currentRound, guessedSide: choice, understood },
    ]);
    playFeedbackTone(understood ? "correct" : "wrong");
    setPhase("reveal");
  };

  const nextRoundOrFinish = () => {
    if (roundIndex + 1 >= rounds.length) {
      const wins = results.filter((r) => r.understood).length;
      recordDuoSession(speakerId, wins, rounds.length);
      setPhase("summary");
    } else {
      if (recordedClip?.url) URL.revokeObjectURL(recordedClip.url);
      setRecordedClip(null);
      setListenerChoice(null);
      setRoundIndex((i) => i + 1);
      setPhase("speaker-shield");
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1C1917]">
          Can They Tell?
        </h1>
        <p className="text-xs text-[#57534E]">
          Couples &amp; Friends pass-the-phone mode · ¿Se entiende la diferencia?
        </p>
      </div>

      {/* PHASE 1: SETUP */}
      {phase === "setup" && (
        <div className="surface-card space-y-5 rounded-3xl p-5">
          {/* Speaker vs Listener Role Cards */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
              Roles
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 rounded-2xl border border-[#0F5C6E]/30 bg-[#E6F2F4] p-3 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#0F5C6E]">
                  Speaker (Secret)
                </div>
                <div className="mt-1 text-xl">{speaker.avatarEmoji}</div>
                <div className="text-sm font-semibold text-[#1C1917]">
                  {speaker.name}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSpeakerId(speakerId === "p1" ? "p2" : "p1")}
                aria-label="Swap speaker and listener"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5DAC9] bg-[#FFFDF9] text-[#1C1917] shadow-xs transition active:scale-90"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>

              <div className="flex-1 rounded-2xl border border-[#D95D39]/30 bg-[#FBECE7] p-3 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#B64424]">
                  Listener (Guesses)
                </div>
                <div className="mt-1 text-xl">{listener.avatarEmoji}</div>
                <div className="text-sm font-semibold text-[#1C1917]">
                  {listener.name}
                </div>
              </div>
            </div>
          </div>

          {/* Chapter Picker */}
          <div>
            <label
              htmlFor="duo-chapter-select"
              className="text-xs font-bold uppercase tracking-wider text-[#78716C]"
            >
              Sound Deck
            </label>
            <select
              id="duo-chapter-select"
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E5DAC9] bg-[#FAF6F0] px-3.5 py-2.5 text-sm font-semibold text-[#1C1917] focus:border-[#0F5C6E] focus:outline-none"
            >
              <option value="all">Mix All Chapters (Surprise Deck)</option>
              {availableChapters.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.isSpicy ? "🔥 " : `Ch. ${c.number}: `}
                  {c.title} ({c.soundA.ipa} vs {c.soundB.ipa})
                </option>
              ))}
            </select>
          </div>

          {/* Rounds & Spicy Toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {[5, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRoundCount(n)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    roundCount === n
                      ? "bg-[#1C1917] text-white"
                      : "bg-[#F2EADF] text-[#57534E]"
                  }`}
                >
                  {n} Rounds
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIncludeSpicy((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                includeSpicy
                  ? "border-[#D95D39]/40 bg-[#FCF1DF] text-[#B77014]"
                  : "border-[#E5DAC9] bg-[#FAF6F0] text-[#78716C]"
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Spicy Pack {includeSpicy ? "ON" : "OFF"}
            </button>
          </div>

          {/* How it works mini-guide */}
          <ol className="space-y-1.5 rounded-2xl bg-[#F5EFE6] p-3.5 text-xs text-[#57534E]">
            <li>
              <strong className="text-[#1C1917]">1.</strong> {speaker.name} secretly gets one word of a minimal pair inside a sentence and records it.
            </li>
            <li>
              <strong className="text-[#1C1917]">2.</strong> Pass the phone to {listener.name} — they listen and tap which word they heard.
            </li>
            <li>
              <strong className="text-[#1C1917]">3.</strong> Reveal if it landed clearly, plus instant bilingual coaching if it drifted!
            </li>
          </ol>

          <button
            type="button"
            onClick={startGame}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5C6E] px-4 py-3.5 text-sm font-semibold text-white shadow-xs transition active:scale-[0.98] hover:bg-[#0B4755]"
          >
            <Users className="h-4 w-4" />
            Start {roundCount}-Round Session
          </button>
        </div>
      )}

      {/* PHASE 2: PRIVACY SHIELD FOR SPEAKER */}
      {phase === "speaker-shield" && currentRound && (
        <div className="surface-card animate-fade-up rounded-3xl p-6 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
            Round {roundIndex + 1} of {rounds.length}
          </div>
          <div className="mx-auto mt-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E6F2F4] text-3xl">
            {speaker.avatarEmoji}
          </div>
          <h2 className="font-display mt-3 text-2xl font-semibold text-[#1C1917]">
            Hand phone to {speaker.name}
          </h2>
          <p className="mt-1.5 text-xs text-[#57534E]">
            Make sure {listener.name} isn&apos;t peeking at the screen!
          </p>

          <button
            type="button"
            onClick={() => setPhase("speaker-record")}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F5C6E] px-4 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            <Eye className="h-4 w-4" />
            I&apos;m {speaker.name} — Reveal Secret Sentence
          </button>
        </div>
      )}

      {/* PHASE 3: SPEAKER SECRET WORD & RECORD */}
      {phase === "speaker-record" && currentRound && (
        <div className="surface-card animate-fade-up space-y-4 rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#0F5C6E]">
              {speaker.avatarEmoji} {speaker.name}&apos;s Secret Word
            </span>
            <span className="font-ipa rounded-md bg-[#F2EADF] px-2 py-0.5 text-[#57534E]">
              {currentRound.chapter.title}
            </span>
          </div>

          <div className="rounded-2xl bg-[#FAF6F0] p-4 text-center border border-[#E5DAC9]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
              Say this sentence naturally
            </div>
            <div className="font-display mt-2 text-2xl font-semibold leading-snug text-[#1C1917]">
              {secretSentence}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#E6F2F4] px-3 py-1 text-xs font-semibold text-[#0F5C6E]">
              Secret target: <strong>{secretWord}</strong>{" "}
              <span className="font-ipa">
                ({currentRound.secretSide === "A" ? currentRound.pair.ipaA : currentRound.pair.ipaB})
              </span>
            </div>
          </div>

          {secretSound && (
            <p className="rounded-xl bg-[#F5EFE6] px-3 py-2 text-xs text-[#57534E]">
              <strong className="text-[#1C1917]">Quick cue:</strong>{" "}
              {state.cueLanguage === "es" ? secretSound.cueEs : secretSound.cueEn}
            </p>
          )}

          {/* Record button */}
          <div className="flex flex-col items-center pt-1">
            <div className="relative flex items-center justify-center">
              {isRecording && (
                <span className="animate-record-ring pointer-events-none absolute h-20 w-20 rounded-full bg-[#D95D39]/35" />
              )}
              <button
                type="button"
                onClick={toggleRecord}
                className={`relative z-10 flex h-16 w-16 items-center justify-center rounded-full shadow-md transition active:scale-95 ${
                  isRecording
                    ? "bg-[#D95D39] text-white"
                    : "bg-[#1C1917] text-white"
                }`}
                aria-label={isRecording ? "Stop recording" : "Start recording"}
              >
                {isRecording ? (
                  <Square className="h-5 w-5 fill-current" />
                ) : (
                  <Mic className="h-6 w-6" />
                )}
              </button>
            </div>
            <span className="mt-2 text-xs font-medium text-[#57534E]">
              {isRecording
                ? "Recording… tap to finish"
                : recordedClip
                  ? `Recorded (${(recordedClip.durationMs / 1000).toFixed(1)}s) — re-record or hide & pass`
                  : "Tap to record your sentence"}
            </span>

            {!isRecording && !recordedClip && (
              <button
                type="button"
                onClick={useDemoRecord}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#78716C] hover:text-[#0F5C6E]"
              >
                <Wand2 className="h-3 w-3" />
                No mic? Create Demo Recording
              </button>
            )}
          </div>

          {micError && (
            <p className="rounded-xl bg-[#FBECE7] px-3 py-2 text-center text-xs text-[#B64424]">
              {micError}
            </p>
          )}

          {recordedClip && !isRecording && (
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={playRecorded}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#E5DAC9] bg-[#FFFDF9] px-4 py-3 text-xs font-semibold text-[#1C1917]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Preview
              </button>
              <button
                type="button"
                onClick={() => setPhase("listener-shield")}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#D95D39] px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
              >
                <EyeOff className="h-4 w-4" />
                Hide Word &amp; Pass to {listener.name}
              </button>
            </div>
          )}
        </div>
      )}

      {/* PHASE 4: PRIVACY SHIELD FOR LISTENER */}
      {phase === "listener-shield" && currentRound && (
        <div className="surface-card animate-fade-up rounded-3xl p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FBECE7] text-3xl">
            {listener.avatarEmoji}
          </div>
          <h2 className="font-display mt-3 text-2xl font-semibold text-[#1C1917]">
            Pass phone to {listener.name}
          </h2>
          <p className="mt-1.5 text-xs text-[#57534E]">
            The secret word is hidden. Listen to {speaker.name}&apos;s recording and tap which word you heard!
          </p>
          <button
            type="button"
            onClick={() => setPhase("listener-guess")}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D95D39] px-4 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            I&apos;m {listener.name} — Let&apos;s Listen
          </button>
        </div>
      )}

      {/* PHASE 5: LISTENER PLAYS & GUESSES */}
      {phase === "listener-guess" && currentRound && (
        <div className="surface-card animate-fade-up space-y-5 rounded-3xl p-5 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[#B64424]">
            {listener.avatarEmoji} {listener.name}&apos;s Turn · Round {roundIndex + 1}/{rounds.length}
          </div>

          <button
            type="button"
            onClick={playRecorded}
            className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#D95D39] text-white shadow-md transition active:scale-95 ${
              playingClip ? "ring-4 ring-[#D95D39]/25" : ""
            }`}
            aria-label={`Play ${speaker.name}'s recording`}
          >
            <Play className="ml-0.5 h-8 w-8 fill-current" />
          </button>
          <p className="text-xs text-[#57534E]">
            Tap to play {speaker.name}&apos;s voice (replay as many times as you like)
          </p>

          <div>
            <div className="text-xs font-semibold text-[#1C1917]">
              Which word did you hear?
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(["A", "B"] as const).map((side) => {
                const word =
                  side === "A" ? currentRound.pair.wordA : currentRound.pair.wordB;
                const ipa =
                  side === "A" ? currentRound.pair.ipaA : currentRound.pair.ipaB;
                return (
                  <button
                    key={side}
                    type="button"
                    onClick={() => handleListenerPick(side)}
                    className="rounded-2xl border-2 border-[#E5DAC9] bg-[#FAF6F0] px-3 py-4 transition active:scale-[0.98] hover:border-[#0F5C6E]"
                  >
                    <div className="font-display text-2xl font-semibold text-[#1C1917]">
                      {word}
                    </div>
                    <div className="font-ipa mt-1 text-xs text-[#78716C]">{ipa}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 6: REVEAL */}
      {phase === "reveal" && currentRound && listenerChoice && (
        <div className="surface-card animate-fade-up space-y-4 rounded-3xl p-5 text-center">
          {listenerChoice === currentRound.secretSide ? (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F4EE] text-[#2E7D5B]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#1E593F]">
                They could tell!
              </h2>
              <p className="text-sm text-[#57534E]">
                {speaker.name} said <strong className="text-[#1C1917]">&ldquo;{secretWord}&rdquo;</strong> and{" "}
                {listener.name} heard it loud and clear.
              </p>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FBECE7] text-[#D95D39]">
                <XCircle className="h-8 w-8" />
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#B64424]">
                Plot twist!
              </h2>
              <p className="text-sm text-[#57534E]">
                {speaker.name} meant <strong className="text-[#1C1917]">&ldquo;{secretWord}&rdquo;</strong>, but{" "}
                {listener.name} heard{" "}
                <strong className="text-[#B64424]">
                  &ldquo;
                  {listenerChoice === "A"
                    ? currentRound.pair.wordA
                    : currentRound.pair.wordB}
                  &rdquo;
                </strong>
                .
              </p>
            </>
          )}

          {/* Compare Speaker vs Native */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={playRecorded}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E5DAC9] bg-[#FAF6F0] px-3 py-2.5 text-xs font-semibold text-[#1C1917]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {speaker.name}&apos;s Take
            </button>
            <button
              type="button"
              onClick={() =>
                speakAmericanEnglish(secretSentence, {
                  fallbackVowelId: secretSound?.vowelId,
                })
              }
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#E6F2F4] px-3 py-2.5 text-xs font-semibold text-[#0F5C6E]"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Native Model
            </button>
          </div>

          {secretSound && (
            <div className="rounded-2xl bg-[#F5EFE6] p-3 text-left text-xs leading-relaxed">
              <div className="font-semibold text-[#1C1917]">
                Articulation tip for {secretSound.ipa}
              </div>
              <p className="mt-1 text-[#1C1917]">{secretSound.cueEn}</p>
              <p className="mt-0.5 text-[#57534E]">{secretSound.cueEs}</p>
            </div>
          )}

          <button
            type="button"
            onClick={nextRoundOrFinish}
            className="w-full rounded-2xl bg-[#1C1917] px-4 py-3.5 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            {roundIndex + 1 >= rounds.length ? "See Session Score" : "Next Round →"}
          </button>
        </div>
      )}

      {/* PHASE 7: SUMMARY */}
      {phase === "summary" && (
        <div className="surface-card animate-fade-up space-y-4 rounded-3xl p-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F2F4] text-[#0F5C6E]">
            <Sparkles className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              {results.filter((r) => r.understood).length} / {results.length} Understood!
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              {speaker.name} spoke · {listener.name} guessed
            </p>
          </div>

          <div className="space-y-1.5 text-left">
            {results.map((r, idx) => {
              const targetWord =
                r.round.secretSide === "A" ? r.round.pair.wordA : r.round.pair.wordB;
              const guessedWord =
                r.guessedSide === "A" ? r.round.pair.wordA : r.round.pair.wordB;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl bg-[#F5EFE6] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#1C1917]">{targetWord}</span>{" "}
                    <span className="text-[#78716C]">
                      ({r.round.chapter.title})
                    </span>
                  </div>
                  {r.understood ? (
                    <span className="font-semibold text-[#2E7D5B]">Clear ✓</span>
                  ) : (
                    <Link
                      href={`/chapter/${r.round.chapter.slug}`}
                      className="font-semibold text-[#B64424] underline"
                    >
                      Heard &ldquo;{guessedWord}&rdquo; · Drill →
                    </Link>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSpeakerId(listenerId);
                setPhase("setup");
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#0F5C6E] px-4 py-3 text-xs font-semibold text-white"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Swap Roles
            </button>
            <button
              type="button"
              onClick={() => setPhase("setup")}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#E5DAC9] bg-[#FFFDF9] px-4 py-3 text-xs font-semibold text-[#1C1917]"
            >
              <RotateCcw className="h-4 w-4" />
              New Deck
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DuoPage() {
  return (
    <Suspense
      fallback={
        <div className="surface-card rounded-3xl p-6 text-center text-sm text-[#57534E]">
          Loading Can They Tell? Mode…
        </div>
      }
    >
      <DuoModeContent />
    </Suspense>
  );
}
