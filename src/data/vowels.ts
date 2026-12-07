export interface VowelTarget {
  id: string;
  ipa: string;
  name: string;
  example: string;
  /** Which of the 5 Spanish vowels typically pulls learners off target */
  spanishAnchor: "i" | "e" | "a" | "o" | "u";
  /** Linked chapter slug for quick navigation */
  chapterSlug?: string;
  /** Normalized frontness: 1.0 = Spanish /i/ (front), 0.0 = Spanish /u/ (back) */
  nx: number;
  /** Normalized openness (F1): 0.0 = Spanish /i,u/ (high), 1.0 = Spanish /a/ (low) */
  ny: number;
  /** Target zone tolerance radii in normalized space */
  rx: number;
  ry: number;
  /** Canonical General American formants (Hz) for formant synthesis & default calibration */
  defaultF1: number;
  defaultF2: number;
  defaultF3: number;
  /** Relative typical duration (ms) for tense vs lax contrast */
  typicalDurationMs: number;
  cueEn: string;
  cueEs: string;
}

export interface SpanishAnchor {
  id: "i" | "e" | "a" | "o" | "u";
  ipa: string;
  exampleEs: string;
  nx: number;
  ny: number;
  defaultF1: number;
  defaultF2: number;
  defaultF3: number;
}

export interface SpeakerCalibration {
  /** Measured or preset F1/F2 for Spanish /i/, /a/, /u/ */
  i: { f1: number; f2: number };
  a: { f1: number; f2: number };
  u: { f1: number; f2: number };
  calibratedAt?: string;
  mode: "default" | "calibrated" | "preset-low" | "preset-high";
}

export const DEFAULT_CALIBRATION: SpeakerCalibration = {
  i: { f1: 310, f2: 2320 },
  a: { f1: 770, f2: 1380 },
  u: { f1: 340, f2: 860 },
  mode: "default",
};

export const VOICE_PRESETS: Record<
  "low" | "mid" | "high",
  { labelEn: string; labelEs: string; calibration: SpeakerCalibration }
> = {
  low: {
    labelEn: "Lower voice (baritone / tenor)",
    labelEs: "Voz grave",
    calibration: {
      i: { f1: 270, f2: 2150 },
      a: { f1: 710, f2: 1240 },
      u: { f1: 300, f2: 780 },
      mode: "preset-low",
    },
  },
  mid: {
    labelEn: "Mid voice (balanced default)",
    labelEs: "Voz media",
    calibration: { ...DEFAULT_CALIBRATION, mode: "default" },
  },
  high: {
    labelEn: "Higher voice (alto / soprano)",
    labelEs: "Voz aguda",
    calibration: {
      i: { f1: 350, f2: 2620 },
      a: { f1: 860, f2: 1520 },
      u: { f1: 390, f2: 960 },
      mode: "preset-high",
    },
  },
};

export const SPANISH_ANCHORS: SpanishAnchor[] = [
  {
    id: "i",
    ipa: "/i/",
    exampleEs: "sí",
    nx: 1.0,
    ny: 0.0,
    defaultF1: 310,
    defaultF2: 2320,
    defaultF3: 3000,
  },
  {
    id: "e",
    ipa: "/e/",
    exampleEs: "mesa",
    nx: 0.82,
    ny: 0.36,
    defaultF1: 475,
    defaultF2: 2040,
    defaultF3: 2650,
  },
  {
    id: "a",
    ipa: "/a/",
    exampleEs: "casa",
    nx: 0.36,
    ny: 1.0,
    defaultF1: 770,
    defaultF2: 1380,
    defaultF3: 2500,
  },
  {
    id: "o",
    ipa: "/o/",
    exampleEs: "sol",
    nx: 0.14,
    ny: 0.44,
    defaultF1: 510,
    defaultF2: 1050,
    defaultF3: 2450,
  },
  {
    id: "u",
    ipa: "/u/",
    exampleEs: "luz",
    nx: 0.0,
    ny: 0.06,
    defaultF1: 340,
    defaultF2: 860,
    defaultF3: 2350,
  },
];

/**
 * 14 General American English vowel target zones mapped onto the speaker-normalized
 * Spanish i–a–u acoustic space (5 Spanish vowels -> 14 GA English vowel targets).
 */
export const ENGLISH_VOWEL_TARGETS: VowelTarget[] = [
  {
    id: "iy",
    ipa: "/iː/",
    name: "FLEECE (sheep)",
    example: "sheep",
    spanishAnchor: "i",
    chapterSlug: "ship-or-sheep",
    nx: 1.02,
    ny: -0.02,
    rx: 0.13,
    ry: 0.14,
    defaultF1: 295,
    defaultF2: 2380,
    defaultF3: 3050,
    typicalDurationMs: 210,
    cueEn: "High, tight smile. Tongue tip near lower teeth; hold slightly longer than Spanish 'i'.",
    cueEs: "Sonrisa tensa y alta. Lengua arriba y adelante; alárgala un poquito más que la 'i' en español.",
  },
  {
    id: "ih",
    ipa: "/ɪ/",
    name: "KIT (ship)",
    example: "ship",
    spanishAnchor: "i",
    chapterSlug: "ship-or-sheep",
    nx: 0.78,
    ny: 0.24,
    rx: 0.14,
    ry: 0.14,
    defaultF1: 420,
    defaultF2: 1990,
    defaultF3: 2620,
    typicalDurationMs: 110,
    cueEn: "Relax your lips completely! Drop your jaw a tiny bit toward 'e' and keep it quick.",
    cueEs: "¡Relaja los labios por completo! Baja un poco la mandíbula hacia la 'e' y hazla cortita.",
  },
  {
    id: "ey",
    ipa: "/eɪ/",
    name: "FACE (late)",
    example: "late",
    spanishAnchor: "e",
    nx: 0.88,
    ny: 0.34,
    rx: 0.13,
    ry: 0.14,
    defaultF1: 465,
    defaultF2: 2140,
    defaultF3: 2700,
    typicalDurationMs: 210,
    cueEn: "Start like Spanish 'e' and glide up smoothly toward 'i' before closing.",
    cueEs: "Empieza como una 'e' española y desliza suavemente hacia 'i' al final.",
  },
  {
    id: "eh",
    ipa: "/ɛ/",
    name: "DRESS (bet)",
    example: "bet",
    spanishAnchor: "e",
    chapterSlug: "bat-or-bet",
    nx: 0.68,
    ny: 0.54,
    rx: 0.14,
    ry: 0.14,
    defaultF1: 560,
    defaultF2: 1840,
    defaultF3: 2560,
    typicalDurationMs: 130,
    cueEn: "Relaxed mid-front 'e', slightly more open than Spanish 'mesa'. No glide.",
    cueEs: "Una 'e' relajada, apenas más abierta que en 'mesa' y sin deslizar.",
  },
  {
    id: "ae",
    ipa: "/æ/",
    name: "TRAP (bat)",
    example: "bat",
    spanishAnchor: "a",
    chapterSlug: "bat-or-bet",
    nx: 0.62,
    ny: 0.88,
    rx: 0.15,
    ry: 0.16,
    defaultF1: 715,
    defaultF2: 1750,
    defaultF3: 2500,
    typicalDurationMs: 195,
    cueEn: "Open your jaw wide like 'a' while spreading lips slightly like 'e'. Tongue flat and forward.",
    cueEs: "Abre la boca como para 'a' pero estira los labios como para 'e'. Lengua baja y adelante.",
  },
  {
    id: "ah",
    ipa: "/ʌ/",
    name: "STRUT (luck)",
    example: "luck",
    spanishAnchor: "a",
    chapterSlug: "luck-or-lock",
    nx: 0.34,
    ny: 0.68,
    rx: 0.14,
    ry: 0.14,
    defaultF1: 625,
    defaultF2: 1350,
    defaultF3: 2450,
    typicalDurationMs: 120,
    cueEn: "Ultra-relaxed neutral mouth—like a quick 'uh'. Smaller jaw drop than Spanish 'a'.",
    cueEs: "Boca completamente neutra y relajada, como un 'uh' corto. Menos abierta que la 'a' española.",
  },
  {
    id: "ax",
    ipa: "/ə/",
    name: "SCHWA (about)",
    example: "about",
    spanishAnchor: "a",
    nx: 0.42,
    ny: 0.48,
    rx: 0.14,
    ry: 0.13,
    defaultF1: 530,
    defaultF2: 1470,
    defaultF3: 2480,
    typicalDurationMs: 75,
    cueEn: "The laziest vowel in English: completely unstressed center-of-mouth breath.",
    cueEs: "La vocal más relajada del inglés: sin esfuerzo, súper breve, en el centro exacto de la boca.",
  },
  {
    id: "aa",
    ipa: "/ɑː/",
    name: "LOT (lock)",
    example: "lock",
    spanishAnchor: "a",
    chapterSlug: "luck-or-lock",
    nx: 0.2,
    ny: 0.96,
    rx: 0.15,
    ry: 0.15,
    defaultF1: 755,
    defaultF2: 1150,
    defaultF3: 2460,
    typicalDurationMs: 200,
    cueEn: "Drop your jaw all the way down—like at the doctor ('Say ah!'). Unrounded lips.",
    cueEs: "Baja mucho la mandíbula, como en el médico ('di aaa'). Sin redondear los labios.",
  },
  {
    id: "ao",
    ipa: "/ɔː/",
    name: "THOUGHT (law)",
    example: "law",
    spanishAnchor: "o",
    nx: 0.08,
    ny: 0.64,
    rx: 0.13,
    ry: 0.14,
    defaultF1: 605,
    defaultF2: 970,
    defaultF3: 2420,
    typicalDurationMs: 215,
    cueEn: "Open back vowel with gentle oval lip rounding—between Spanish 'a' and 'o'.",
    cueEs: "Vocal abierta y atrás con labios ovalados, entre 'a' y 'o' del español.",
  },
  {
    id: "ow",
    ipa: "/oʊ/",
    name: "GOAT (boat)",
    example: "boat",
    spanishAnchor: "o",
    nx: 0.12,
    ny: 0.4,
    rx: 0.13,
    ry: 0.13,
    defaultF1: 495,
    defaultF2: 1030,
    defaultF3: 2420,
    typicalDurationMs: 215,
    cueEn: "Start on 'o' and tighten your lips into a small 'u' kiss at the end.",
    cueEs: "Empieza en 'o' y cierra los labios hacia una 'u' pequeñita al terminar.",
  },
  {
    id: "uh",
    ipa: "/ʊ/",
    name: "FOOT (full)",
    example: "full",
    spanishAnchor: "u",
    chapterSlug: "full-or-fool",
    nx: 0.24,
    ny: 0.3,
    rx: 0.14,
    ry: 0.14,
    defaultF1: 450,
    defaultF2: 1200,
    defaultF3: 2380,
    typicalDurationMs: 115,
    cueEn: "Relax your lips! Don't pucker like Spanish 'u'—aim halfway toward 'o' and keep it short.",
    cueEs: "¡Suelta los labios! No los frunzas como en la 'u' española; relájalos hacia la 'o' y hazla corta.",
  },
  {
    id: "uw",
    ipa: "/uː/",
    name: "GOOSE (fool)",
    example: "fool",
    spanishAnchor: "u",
    chapterSlug: "full-or-fool",
    nx: 0.04,
    ny: 0.06,
    rx: 0.14,
    ry: 0.14,
    defaultF1: 335,
    defaultF2: 910,
    defaultF3: 2320,
    typicalDurationMs: 220,
    cueEn: "Push lips forward into a tight whistle shape and sustain the vowel cleanly.",
    cueEs: "Saca los labios hacia adelante en un círculo apretado (como soplando) y mantenla larga.",
  },
  {
    id: "er",
    ipa: "/ɝ/",
    name: "NURSE (bird)",
    example: "bird",
    spanishAnchor: "e",
    nx: 0.36,
    ny: 0.38,
    rx: 0.13,
    ry: 0.13,
    defaultF1: 485,
    defaultF2: 1390,
    defaultF3: 1750,
    typicalDurationMs: 200,
    cueEn: "Bunch or curl the middle of your tongue up without touching the roof; light lip rounding.",
    cueEs: "Eleva y retrae la lengua sin tocar el paladar (nada de 'r' vibrante) con labios apenas redondeados.",
  },
  {
    id: "ay",
    ipa: "/aɪ/",
    name: "PRICE (time)",
    example: "time",
    spanishAnchor: "a",
    nx: 0.32,
    ny: 0.86,
    rx: 0.14,
    ry: 0.14,
    defaultF1: 710,
    defaultF2: 1330,
    defaultF3: 2490,
    typicalDurationMs: 230,
    cueEn: "Begin with an open 'ah' jaw drop and sweep smoothly up toward 'ih'.",
    cueEs: "Comienza abriendo en 'a' y sube suavemente hacia 'i' en un solo movimiento fluido.",
  },
];

export function getVowelTarget(id: string): VowelTarget | undefined {
  return ENGLISH_VOWEL_TARGETS.find((v) => v.id === id);
}

/**
 * Convert raw F1/F2 (Hz) into speaker-normalized (nx, ny) coordinates using
 * the user's Spanish i / a / u calibration triangle.
 */
export function normalizeFormants(
  f1: number,
  f2: number,
  cal: SpeakerCalibration
): { nx: number; ny: number } {
  const f1High = (cal.i.f1 + cal.u.f1) / 2;
  const f1Low = Math.max(cal.a.f1, f1High + 180);
  const f2Back = cal.u.f2;
  const f2Front = Math.max(cal.i.f2, f2Back + 600);

  const ny = (f1 - f1High) / (f1Low - f1High);
  const nx = (f2 - f2Back) / (f2Front - f2Back);

  return {
    nx: Math.max(-0.25, Math.min(1.25, nx)),
    ny: Math.max(-0.25, Math.min(1.25, ny)),
  };
}

/**
 * Convert a normalized vowel coordinate back to Hz for the user's voice calibration.
 */
export function denormalizeFormants(
  nx: number,
  ny: number,
  cal: SpeakerCalibration
): { f1: number; f2: number } {
  const f1High = (cal.i.f1 + cal.u.f1) / 2;
  const f1Low = Math.max(cal.a.f1, f1High + 180);
  const f2Back = cal.u.f2;
  const f2Front = Math.max(cal.i.f2, f2Back + 600);

  return {
    f1: Math.round(f1High + ny * (f1Low - f1High)),
    f2: Math.round(f2Back + nx * (f2Front - f2Back)),
  };
}

/**
 * Evaluate how close a normalized (nx, ny) measurement is to a target vowel ellipse.
 */
export function evaluateVowelHit(
  nx: number,
  ny: number,
  target: VowelTarget
): {
  distance: number;
  inZone: boolean;
  closeness: number;
  hintEn: string;
  hintEs: string;
} {
  const dx = (nx - target.nx) / target.rx;
  const dy = (ny - target.ny) / target.ry;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const inZone = dist <= 1.05;
  const closeness = Math.round(Math.max(12, Math.min(100, 100 - Math.max(0, dist - 0.35) * 34)));

  if (inZone) {
    return {
      distance: dist,
      inZone: true,
      closeness,
      hintEn: `Spot on! Hold ${target.ipa} steady.`,
      hintEs: `¡En el blanco! Mantén ${target.ipa} estable.`,
    };
  }

  // Provide directional articulatory guidance
  if (Math.abs(dy) >= Math.abs(dx)) {
    if (dy < 0) {
      return {
        distance: dist,
        inZone: false,
        closeness,
        hintEn: "Drop your jaw slightly — sound is too high/tight.",
        hintEs: "Baja un poco la mandíbula — suena demasiado cerrada.",
      };
    }
    return {
      distance: dist,
      inZone: false,
      closeness,
      hintEn: "Raise your tongue slightly — mouth is a bit too open.",
      hintEs: "Sube un poco la lengua — la boca está muy abierta.",
    };
  }

  if (dx < 0) {
    return {
      distance: dist,
      inZone: false,
      closeness,
      hintEn: "Move your tongue forward and spread lips gently.",
      hintEs: "Adelanta un poco la lengua y abre ligeramente los labios.",
    };
  }
  return {
    distance: dist,
    inZone: false,
    closeness,
    hintEn: "Pull tongue slightly back and round or relax lips.",
    hintEs: "Lleva la lengua un poco hacia atrás y relaja o redondea los labios.",
  };
}
