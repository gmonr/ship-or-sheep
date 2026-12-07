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
  { label: "Speaker A · Warm Alto", pitch: 1.06, rateOffset: 0.0 },
  { label: "Speaker B · Baritone", pitch: 0.86, rateOffset: -0.04 },
  { label: "Speaker C · Crisp Soprano", pitch: 1.15, rateOffset: 0.03 },
  { label: "Speaker D · Calm Tenor", pitch: 0.94, rateOffset: -0.02 },
];

export function getHvptSpeakerLabel(seed: number): string {
  return HVPT_PROFILES[Math.abs(seed) % HVPT_PROFILES.length].label;
}

function getAmericanVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const all = window.speechSynthesis.getVoices();
  const enUs = all.filter((v) => v.lang.toLowerCase().startsWith("en-us"));
  if (enUs.length > 0) return enUs;
  return all.filter((v) => v.lang.toLowerCase().startsWith("en"));
}

/**
 * Speak a General American English word or sentence using Web Speech API
 * with HVPT multi-voice variation, falling back cleanly to synthesized vowel tone
 * when speech synthesis voices are unavailable.
 */
export function speakAmericanEnglish(text: string, opts: SpeakOptions = {}): void {
  const { slow = false, hvptSeed = 0, fallbackVowelId, onStart, onEnd } = opts;

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    fallbackSpeak(fallbackVowelId, slow, onStart, onEnd);
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";

    const voices = getAmericanVoices();
    const profile = HVPT_PROFILES[Math.abs(hvptSeed) % HVPT_PROFILES.length];

    if (voices.length > 0) {
      utterance.voice = voices[Math.abs(hvptSeed) % voices.length];
    }

    const baseRate = slow ? 0.72 : 0.96;
    utterance.rate = Math.max(0.55, Math.min(1.25, baseRate + (slow ? 0 : profile.rateOffset)));
    utterance.pitch = profile.pitch;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onEnd?.();
    };

    utterance.onstart = () => onStart?.();
    utterance.onend = finish;
    utterance.onerror = () => {
      fallbackSpeak(fallbackVowelId, slow, undefined, finish);
    };

    onStart?.();
    window.speechSynthesis.speak(utterance);

    // Safety timeout in case a headless browser never fires onend
    window.setTimeout(finish, Math.max(1600, text.length * (slow ? 120 : 85)));
  } catch {
    fallbackSpeak(fallbackVowelId, slow, onStart, onEnd);
  }
}

function fallbackSpeak(
  vowelId: string | undefined,
  slow: boolean,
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
      slow ? 680 : Math.max(280, target.typicalDurationMs * 1.8)
    );
  } else {
    playSynthesizedVowel(450, 1750, 2550, slow ? 500 : 320);
  }
  window.setTimeout(() => onEnd?.(), slow ? 700 : 420);
}
