import { CueLanguage } from "@/lib/storage/types";

export type UiLocale = "en" | "es";

export function getUiLocale(cueLanguage: CueLanguage): UiLocale {
  return cueLanguage === "es" ? "es" : "en";
}

export function pickText(cueLanguage: CueLanguage, en: string, es: string): string {
  return cueLanguage === "es" ? es : en;
}
