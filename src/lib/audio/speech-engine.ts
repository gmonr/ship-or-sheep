import { getVowelTarget } from "@/data/vowels";
import { playSynthesizedVowel } from "./vowel-synth";

export interface SpeakOptions {
  /** Slow down to 0.72x for articulatory listening */
  slow?: boolean;
  /** Cycle talker voice / pitch variation for High Variability Phonetic Training (HVPT) */
  hvptSeed?: number;
  /** Optional vowel ID fallback if browser TTS has zero English voices */
  fallbackVowelId?: string;
  onStart?: () => void;
  onEnd?: () => void;
}

const HVPT_PROFILES = [
  { label: "Speaker A · Warm Alto", labelEs: "Voz A · Contralto", pitch: 1.06, rateOffset: 0.0, f0: 196 },
  { label: "Speaker B · Baritone", labelEs: "Voz B · Barítono", pitch: 0.86, rateOffset: -0.04, f0: 122 },
  { label: "Speaker C · Crisp Soprano", labelEs: "Voz C · Soprano", pitch: 1.15, rateOffset: 0.03, f0: 224 },
  { label: "Speaker D · Calm Tenor", labelEs: "Voz D · Tenor", pitch: 0.94, rateOffset: -0.02, f0: 148 },
];

export function getHvptSpeakerLabel(seed: number, locale: "en" | "es" = "en"): string {
  const p = HVPT_PROFILES[Math.abs(seed) % HVPT_PROFILES.length];
  return locale === "es" ? p.labelEs : p.label;
}

let cachedVoices: SpeechSynthesisVoice[] = [];

function getAmericanVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    const all = window.speechSynthesis.getVoices();
    if (all.length > 0) cachedVoices = all;
    const pool = cachedVoices.length > 0 ? cachedVoices : all;
    const enUs = pool.filter((v) => v.lang.toLowerCase().startsWith("en-us"));
    if (enUs.length > 0) return enUs;
    return pool.filter((v) => v.lang.toLowerCase().startsWith("en"));
  } catch {
    return [];
  }
}

// Pre-warm voices list in Chromium where getVoices() populates asynchronously
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
      cachedVoices = window.speechSynthesis.getVoices();
    });
  } catch {
    // ignore
  }
}

/**
 * Speak a General American English word or sentence using Web Speech API
 * with HVPT multi-voice variation. If no TTS voices are installed or speech
 * does not start within 350ms, automatically plays the Web Audio 3-formant
 * synthesizer so the user ALWAYS hears clear audio.
 */
export function speakAmericanEnglish(text: string, opts: SpeakOptions = {}): void {
  const { slow = false, hvptSeed = 0, fallbackVowelId, onStart, onEnd } = opts;
  const profile = HVPT_PROFILES[Math.abs(hvptSeed) % HVPT_PROFILES.length];

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    fallbackSpeak(fallbackVowelId, slow, profile.f0, onStart, onEnd);
    return;
  }

  try {
    const voices = getAmericanVoices();
    // If browser has zero TTS voices (e.g. headless/Linux webview), play formant synth immediately
    if (voices.length === 0) {
      fallbackSpeak(fallbackVowelId, slow, profile.f0, onStart, onEnd);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.voice = voices[Math.abs(hvptSeed) % voices.length];

    const baseRate = slow ? 0.72 : 0.96;
    utterance.rate = Math.max(0.55, Math.min(1.25, baseRate + (slow ? 0 : profile.rateOffset)));
    utterance.pitch = profile.pitch;

    let started = false;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onEnd?.();
    };

    utterance.onstart = () => {
      started = true;
      onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = () => {
      if (!started) {
        fallbackSpeak(fallbackVowelId, slow, profile.f0, undefined, finish);
      } else {
        finish();
      }
    };

    onStart?.();
    window.speechSynthesis.speak(utterance);

    // If TTS silently failed to start inside an iframe/webview within 450ms, fall back to Web Audio synth
    window.setTimeout(() => {
      if (!started && !finished) {
        fallbackSpeak(fallbackVowelId, slow, profile.f0, undefined, finish);
      }
    }, 450);

    // Safety timeout in case onend never fires
    window.setTimeout(finish, Math.max(1800, text.length * (slow ? 120 : 85)));
  } catch {
    fallbackSpeak(fallbackVowelId, slow, profile.f0, onStart, onEnd);
  }
}

function fallbackSpeak(
  vowelId: string | undefined,
  slow: boolean,
  pitchHz: number,
  onStart?: () => void,
  onEnd?: () => void
) {
  onStart?.();
  const target = vowelId ? getVowelTarget(vowelId) : undefined;
  if (target) {
    playSynthesizedVowel(
      target.defaultF1,
      target.defaultF2,
      target.defaultF3,
      slow ? 720 : Math.max(340, target.typicalDurationMs * 2.1),
      pitchHz
    );
  } else {
    playSynthesizedVowel(450, 1750, 2550, slow ? 560 : 380, pitchHz);
  }
  window.setTimeout(() => onEnd?.(), slow ? 760 : 460);
}
