"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ear,
  Mic,
  AudioWaveform,
  AlertCircle,
  CheckCircle2,
  Users,
} from "lucide-react";
import { Chapter } from "@/data/curriculum";
import { useApp } from "@/context/AppContext";
import { DualMasteryRing } from "@/components/DualMasteryRing";
import { EarTrainingDrill } from "@/components/EarTrainingDrill";
import { VoiceCoachDrill } from "@/components/VoiceCoachDrill";
import { MouthCueCard } from "@/components/MouthCueCard";

export function ChapterStudio({ chapter }: { chapter: Chapter }) {
  const { state, getChapterMastery, setCueLanguage, setLastChapterSlug } = useApp();
  const [activeTab, setActiveTab] = useState<"ear" | "voice">("ear");

  useEffect(() => {
    if (!chapter.isSpicy) {
      setLastChapterSlug(chapter.slug);
    }
  }, [chapter.isSpicy, chapter.slug, setLastChapterSlug]);

  const mastery = getChapterMastery(chapter.slug);

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb + Quick Actions */}
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Chapters
        </Link>

        <div className="flex items-center gap-1.5">
          {chapter.soundA.vowelId && (
            <Link
              href={`/tuner?focus=${chapter.soundA.vowelId}&compare=${chapter.soundB.vowelId ?? ""}`}
              className="inline-flex items-center gap-1 rounded-full bg-[#E6F2F4] px-2.5 py-1 text-[11px] font-semibold text-[#0F5C6E]"
            >
              <AudioWaveform className="h-3.5 w-3.5" />
              Open in Tuner
            </Link>
          )}
          <Link
            href={`/duo?chapter=${chapter.slug}`}
            className="inline-flex items-center gap-1 rounded-full bg-[#FBECE7] px-2.5 py-1 text-[11px] font-semibold text-[#B64424]"
          >
            <Users className="h-3.5 w-3.5" />
            Duo
          </Link>
        </div>
      </div>

      {/* Chapter Header Card */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#78716C]">
              <span>
                {chapter.isSpicy ? "Bonus Pack" : `Chapter ${chapter.number}`}
              </span>
              <span>·</span>
              <span className="font-ipa text-[#0F5C6E]">
                {chapter.soundA.ipa} vs {chapter.soundB.ipa}
              </span>
            </div>
            <h1 className="font-display mt-0.5 text-2xl font-semibold text-[#1C1917]">
              {chapter.title}
            </h1>
            <p className="text-xs font-medium text-[#57534E]">
              {chapter.subtitleEs} ·{" "}
              {state.cueLanguage === "es" ? chapter.taglineEs : chapter.taglineEn}
            </p>
          </div>
          <DualMasteryRing
            earPct={mastery.earScore}
            voicePct={mastery.voiceScore}
            size={56}
            centerLabel={
              <span className="font-ipa text-[10px] font-bold text-[#1C1917]">
                {Math.round((mastery.earScore + mastery.voiceScore) / 2)}%
              </span>
            }
          />
        </div>

        {/* Spanish Interference Insight */}
        <div className="mt-3.5 rounded-2xl bg-[#F5EFE6] p-3 text-xs leading-relaxed">
          <div className="flex items-center gap-1.5 font-semibold text-[#1C1917]">
            <AlertCircle className="h-3.5 w-3.5 text-[#D95D39]" />
            <span>
              {state.cueLanguage === "es"
                ? "¿Por qué cuesta en español?"
                : "Why Spanish speakers mix these up"}
            </span>
          </div>
          {(state.cueLanguage === "en" || state.cueLanguage === "both") && (
            <p className="mt-1 text-[#1C1917]">{chapter.spanishTrapEn}</p>
          )}
          {(state.cueLanguage === "es" || state.cueLanguage === "both") && (
            <p className="mt-1 text-[#57534E]">{chapter.spanishTrapEs}</p>
          )}
        </div>
      </section>

      {/* Primary Ear Training vs Voice Drills Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F2EADF] p-1">
        <button
          type="button"
          onClick={() => setActiveTab("ear")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
            activeTab === "ear"
              ? "bg-[#FFFDF9] text-[#0F5C6E] shadow-xs"
              : "text-[#78716C] hover:text-[#1C1917]"
          }`}
        >
          <Ear className="h-4 w-4" />
          <span>Ear Training</span>
          {mastery.earUnlocked && (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#2E7D5B]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("voice")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
            activeTab === "voice"
              ? "bg-[#FFFDF9] text-[#D95D39] shadow-xs"
              : "text-[#78716C] hover:text-[#1C1917]"
          }`}
        >
          <Mic className="h-4 w-4" />
          <span>Voice Drills</span>
          {mastery.voiceUnlocked && (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#2E7D5B]" />
          )}
        </button>
      </div>

      {/* Active Drill Studio */}
      {activeTab === "ear" ? (
        <div className="space-y-4">
          <EarTrainingDrill
            chapter={chapter}
            onUnlockVoice={() => setActiveTab("voice")}
          />

          {/* Side-by-side Sound A & B EN/ES Articulation Reference */}
          <div className="space-y-2.5 pt-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#78716C]">
              Articulation Cues ({state.cueLanguage.toUpperCase()})
            </h2>
            <MouthCueCard
              sound={chapter.soundA}
              accent="teal"
              cueLanguage={state.cueLanguage}
              onChangeLanguage={setCueLanguage}
              compact
            />
            <MouthCueCard
              sound={chapter.soundB}
              accent="coral"
              cueLanguage={state.cueLanguage}
              compact
            />
          </div>
        </div>
      ) : (
        <VoiceCoachDrill chapter={chapter} />
      )}
    </div>
  );
}
