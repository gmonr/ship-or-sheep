"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { DEFAULT_CALIBRATION, SpeakerCalibration } from "@/data/vowels";
import {
  AppState,
  ChapterMastery,
  CueLanguage,
  PlayerProfile,
  TimeCapsuleEntry,
} from "@/lib/storage/types";

const STORAGE_KEY = "ship-or-sheep-state-v1";

function createEmptyMastery(): ChapterMastery {
  return {
    earScore: 0,
    earAttempts: 0,
    earUnlocked: false,
    voiceScore: 0,
    voiceAttempts: 0,
    voiceUnlocked: false,
  };
}

function createInitialState(): AppState {
  return {
    activePlayerId: "p1",
    players: {
      p1: {
        id: "p1",
        name: "Sofía",
        avatarEmoji: "⛵",
        accentColor: "teal",
        calibration: { ...DEFAULT_CALIBRATION },
        mastery: {},
        duoWins: 0,
        duoPlayed: 0,
        streakDays: 1,
        timeCapsule: {},
      },
      p2: {
        id: "p2",
        name: "Mateo",
        avatarEmoji: "🐑",
        accentColor: "coral",
        calibration: { ...DEFAULT_CALIBRATION },
        mastery: {},
        duoWins: 0,
        duoPlayed: 0,
        streakDays: 1,
        timeCapsule: {},
      },
    },
    cueLanguage: "both",
    spicyPackEnabled: false,
    lastChapterSlug: "ship-or-sheep",
  };
}

interface AppContextValue {
  state: AppState;
  activePlayer: PlayerProfile;
  otherPlayer: PlayerProfile;
  hydrated: boolean;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  setActivePlayer: (id: "p1" | "p2") => void;
  updatePlayerProfile: (
    id: "p1" | "p2",
    patch: Partial<Pick<PlayerProfile, "name" | "avatarEmoji">>
  ) => void;
  setCueLanguage: (lang: CueLanguage) => void;
  toggleSpicyPack: () => void;
  setSpicyPackEnabled: (enabled: boolean) => void;
  setLastChapterSlug: (slug: string) => void;
  setPlayerCalibration: (cal: SpeakerCalibration) => void;
  getChapterMastery: (chapterSlug: string, playerId?: "p1" | "p2") => ChapterMastery;
  recordEarDrill: (chapterSlug: string, scorePct: number) => void;
  recordVoiceDrill: (chapterSlug: string, closenessScore: number) => void;
  recordDuoSession: (playerId: "p1" | "p2", understoodCount: number, totalRounds: number) => void;
  saveTimeCapsuleEntry: (slot: "day1" | "today", entry: TimeCapsuleEntry) => void;
  resetActivePlayerProgress: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AppState>;
          const base = createInitialState();
          setState({
            ...base,
            ...parsed,
            players: {
              p1: {
                ...base.players.p1,
                ...(parsed.players?.p1 ?? {}),
                calibration: {
                  ...base.players.p1.calibration,
                  ...(parsed.players?.p1?.calibration ?? {}),
                },
                timeCapsule: {
                  ...(parsed.players?.p1?.timeCapsule ?? {}),
                },
              },
              p2: {
                ...base.players.p2,
                ...(parsed.players?.p2 ?? {}),
                calibration: {
                  ...base.players.p2.calibration,
                  ...(parsed.players?.p2?.calibration ?? {}),
                },
                timeCapsule: {
                  ...(parsed.players?.p2?.timeCapsule ?? {}),
                },
              },
            },
          });
        }
      } catch {
        // Ignore corrupt localStorage
      } finally {
        if (!cancelled) setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota issues
    }
  }, [state, hydrated]);

  const activePlayer = state.players[state.activePlayerId];
  const otherPlayer = state.players[state.activePlayerId === "p1" ? "p2" : "p1"];

  const setActivePlayer = useCallback((id: "p1" | "p2") => {
    setState((prev) => ({ ...prev, activePlayerId: id }));
  }, []);

  const updatePlayerProfile = useCallback(
    (id: "p1" | "p2", patch: Partial<Pick<PlayerProfile, "name" | "avatarEmoji">>) => {
      setState((prev) => ({
        ...prev,
        players: {
          ...prev.players,
          [id]: {
            ...prev.players[id],
            ...patch,
          },
        },
      }));
    },
    []
  );

  const setCueLanguage = useCallback((lang: CueLanguage) => {
    setState((prev) => ({ ...prev, cueLanguage: lang }));
  }, []);

  const toggleSpicyPack = useCallback(() => {
    setState((prev) => ({ ...prev, spicyPackEnabled: !prev.spicyPackEnabled }));
  }, []);

  const setSpicyPackEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, spicyPackEnabled: enabled }));
  }, []);

  const setLastChapterSlug = useCallback((slug: string) => {
    setState((prev) => ({ ...prev, lastChapterSlug: slug }));
  }, []);

  const setPlayerCalibration = useCallback((cal: SpeakerCalibration) => {
    setState((prev) => {
      const pid = prev.activePlayerId;
      return {
        ...prev,
        players: {
          ...prev.players,
          [pid]: {
            ...prev.players[pid],
            calibration: cal,
          },
        },
      };
    });
  }, []);

  const getChapterMastery = useCallback(
    (chapterSlug: string, playerId?: "p1" | "p2"): ChapterMastery => {
      const pid = playerId ?? state.activePlayerId;
      return state.players[pid].mastery[chapterSlug] ?? createEmptyMastery();
    },
    [state]
  );

  const recordEarDrill = useCallback((chapterSlug: string, scorePct: number) => {
    setState((prev) => {
      const pid = prev.activePlayerId;
      const player = prev.players[pid];
      const existing = player.mastery[chapterSlug] ?? createEmptyMastery();
      const bestScore = Math.max(existing.earScore, Math.round(scorePct));
      return {
        ...prev,
        lastChapterSlug: chapterSlug,
        players: {
          ...prev.players,
          [pid]: {
            ...player,
            mastery: {
              ...player.mastery,
              [chapterSlug]: {
                ...existing,
                earScore: bestScore,
                earAttempts: existing.earAttempts + 1,
                earUnlocked: existing.earUnlocked || bestScore >= 75,
                lastPracticedAt: new Date().toISOString(),
              },
            },
          },
        },
      };
    });
  }, []);

  const recordVoiceDrill = useCallback((chapterSlug: string, closenessScore: number) => {
    setState((prev) => {
      const pid = prev.activePlayerId;
      const player = prev.players[pid];
      const existing = player.mastery[chapterSlug] ?? createEmptyMastery();
      const rounded = Math.round(closenessScore);
      const nextScore =
        existing.voiceAttempts === 0
          ? rounded
          : Math.max(existing.voiceScore, Math.round(existing.voiceScore * 0.4 + rounded * 0.6));
      return {
        ...prev,
        lastChapterSlug: chapterSlug,
        players: {
          ...prev.players,
          [pid]: {
            ...player,
            mastery: {
              ...player.mastery,
              [chapterSlug]: {
                ...existing,
                voiceScore: Math.min(100, nextScore),
                voiceAttempts: existing.voiceAttempts + 1,
                voiceUnlocked: existing.voiceUnlocked || nextScore >= 78,
                lastPracticedAt: new Date().toISOString(),
              },
            },
          },
        },
      };
    });
  }, []);

  const recordDuoSession = useCallback(
    (playerId: "p1" | "p2", understoodCount: number, totalRounds: number) => {
      setState((prev) => {
        const player = prev.players[playerId];
        return {
          ...prev,
          players: {
            ...prev.players,
            [playerId]: {
              ...player,
              duoWins: player.duoWins + understoodCount,
              duoPlayed: player.duoPlayed + totalRounds,
            },
          },
        };
      });
    },
    []
  );

  const saveTimeCapsuleEntry = useCallback((slot: "day1" | "today", entry: TimeCapsuleEntry) => {
    setState((prev) => {
      const pid = prev.activePlayerId;
      const player = prev.players[pid];
      return {
        ...prev,
        players: {
          ...prev.players,
          [pid]: {
            ...player,
            timeCapsule: {
              ...player.timeCapsule,
              [slot]: entry,
            },
          },
        },
      };
    });
  }, []);

  const resetActivePlayerProgress = useCallback(() => {
    setState((prev) => {
      const pid = prev.activePlayerId;
      const player = prev.players[pid];
      return {
        ...prev,
        players: {
          ...prev.players,
          [pid]: {
            ...player,
            mastery: {},
            duoWins: 0,
            duoPlayed: 0,
            timeCapsule: {},
          },
        },
      };
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        state,
        activePlayer,
        otherPlayer,
        hydrated,
        settingsOpen,
        setSettingsOpen,
        setActivePlayer,
        updatePlayerProfile,
        setCueLanguage,
        toggleSpicyPack,
        setSpicyPackEnabled,
        setLastChapterSlug,
        setPlayerCalibration,
        getChapterMastery,
        recordEarDrill,
        recordVoiceDrill,
        recordDuoSession,
        saveTimeCapsuleEntry,
        resetActivePlayerProgress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
