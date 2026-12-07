import { SpeakerCalibration } from "@/data/vowels";

export type CueLanguage = "both" | "en" | "es";

export interface ChapterMastery {
  /** 0–100 Ear Ring progress (unlocked at >= 80 via HVPT listening drills) */
  earScore: number;
  earAttempts: number;
  earUnlocked: boolean;
  /** 0–100 Voice Ring progress (best/rolling Voice Coach closeness score) */
  voiceScore: number;
  voiceAttempts: number;
  voiceUnlocked: boolean;
  lastPracticedAt?: string;
}

export interface TimeCapsuleEntry {
  id: string;
  slot: "day1" | "today";
  phraseText: string;
  recordedAt: string;
  closenessScore: number;
  durationMs: number;
  waveform: number[];
  audioKey: string;
}

export interface PlayerProfile {
  id: "p1" | "p2";
  name: string;
  avatarEmoji: string;
  accentColor: "teal" | "coral";
  calibration: SpeakerCalibration;
  mastery: Record<string, ChapterMastery>;
  duoWins: number;
  duoPlayed: number;
  streakDays: number;
  timeCapsule: {
    day1?: TimeCapsuleEntry;
    today?: TimeCapsuleEntry;
  };
}

export interface AppState {
  activePlayerId: "p1" | "p2";
  players: Record<"p1" | "p2", PlayerProfile>;
  cueLanguage: CueLanguage;
  spicyPackEnabled: boolean;
  lastChapterSlug: string;
}
