"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  AudioWaveform,
  Users,
  Compass,
  Settings,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SettingsDrawer } from "./SettingsDrawer";

const NAV_ITEMS = [
  { href: "/", label: "Learn", labelEs: "Capítulos", icon: BookOpen },
  { href: "/tuner", label: "Tuner", labelEs: "Vocales", icon: AudioWaveform },
  { href: "/duo", label: "Duo", labelEs: "En Pareja", icon: Users },
  { href: "/map", label: "Map", labelEs: "Mapa", icon: Compass },
];

function BottomNavInner() {
  const pathname = usePathname();
  const { state } = useApp();

  return (
    <ul className="grid grid-cols-4 gap-1">
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/" || pathname.startsWith("/chapter")
            : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`flex flex-col items-center justify-center rounded-2xl py-1.5 transition-all active:scale-95 ${
                isActive
                  ? "bg-[#E6F2F4] text-[#0F5C6E]"
                  : "text-[#78716C] hover:text-[#1C1917]"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.85} />
              <span className="mt-0.5 text-[11px] font-semibold">
                {state.cueLanguage === "es" ? item.labelEs : item.label}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function BottomNavFallback() {
  return (
    <ul className="grid grid-cols-4 gap-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className="flex flex-col items-center justify-center rounded-2xl py-1.5 text-[#78716C]"
            >
              <Icon className="h-5 w-5" strokeWidth={1.85} />
              <span className="mt-0.5 text-[11px] font-semibold">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    activePlayer,
    setActivePlayer,
    setCueLanguage,
    setSettingsOpen,
  } = useApp();

  const cycleLanguage = () => {
    const next =
      state.cueLanguage === "both"
        ? "es"
        : state.cueLanguage === "es"
          ? "en"
          : "both";
    setCueLanguage(next);
  };

  const langBadge =
    state.cueLanguage === "both"
      ? "EN/ES"
      : state.cueLanguage === "es"
        ? "ES"
        : "EN";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-transparent">
      {/* Sticky Minimal Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5DAC9]/80 bg-[#FAF6F0]/92 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 group">
            <Image
              src="/brand-mark.png"
              alt="Ship or Sheep emblem"
              width={36}
              height={36}
              priority
              className="h-9 w-9 shrink-0 rounded-xl border border-[#E5DAC9] object-cover shadow-xs transition-transform group-active:scale-95"
            />
            <div className="min-w-0 leading-tight">
              <div className="font-display truncate text-[17px] font-semibold text-[#1C1917]">
                Ship or Sheep
              </div>
              <div className="truncate text-[11px] font-medium text-[#78716C]">
                ¿Oveja o Barco?
              </div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* 1-Tap EN / ES / EN+ES Language Switcher */}
            <button
              type="button"
              onClick={cycleLanguage}
              title={
                state.cueLanguage === "es"
                  ? "Cambiar idioma (EN/ES)"
                  : "Switch language (EN/ES)"
              }
              aria-label="Switch UI and cue language"
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded-full border border-[#E5DAC9] bg-[#FFFDF9] px-2 text-[11px] font-bold text-[#0F5C6E] shadow-xs transition active:scale-95 hover:border-[#0F5C6E]/45 hover:bg-[#E6F2F4]"
            >
              {langBadge}
            </button>

            {/* Instant Two-Player Profile Toggle */}
            <button
              type="button"
              onClick={() =>
                setActivePlayer(state.activePlayerId === "p1" ? "p2" : "p1")
              }
              title={
                state.cueLanguage === "es"
                  ? "Cambiar perfil de jugador"
                  : "Switch active player profile"
              }
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#E5DAC9] bg-[#FFFDF9] px-2.5 text-xs font-semibold text-[#1C1917] shadow-xs transition active:scale-95 hover:border-[#0F5C6E]/45 hover:bg-[#FAF6F0]"
            >
              <span className="text-sm leading-none">{activePlayer.avatarEmoji}</span>
              <span className="max-w-[66px] truncate">{activePlayer.name}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activePlayer.accentColor === "teal"
                    ? "bg-[#0F5C6E]"
                    : "bg-[#D95D39]"
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={
                state.cueLanguage === "es" ? "Abrir ajustes" : "Open settings"
              }
              title={state.cueLanguage === "es" ? "Ajustes" : "Settings"}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E5DAC9] bg-[#FFFDF9] text-[#57534E] shadow-xs transition active:scale-95 hover:border-[#0F5C6E]/45 hover:bg-[#FAF6F0] hover:text-[#1C1917]"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

      {/* Fixed Mobile-First Bottom Tab Navigation */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-[#E5DAC9] bg-[#FFFDF9]/95 px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        <Suspense fallback={<BottomNavFallback />}>
          <BottomNavInner />
        </Suspense>
      </nav>

      <SettingsDrawer />
    </div>
  );
}
