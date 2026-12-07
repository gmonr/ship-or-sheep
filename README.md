# Ship or Sheep — ¿Oveja o Barco?

A mobile-first **Next.js (App Router, TypeScript, Tailwind CSS) PWA** pronunciation coach crafted specifically for native Spanish speakers learning **General American English**.

## Curriculum

Each chapter pairs **HVPT Ear Training** (unlocks the outer **Ear Ring**), **Voice Coach Drills** (Minimal Pairs, Everyday Sentences, Work Phrases, Tongue Twisters — unlocks the inner **Voice Ring**), and toggleable **English / Español** tongue, jaw, and lip cues:

1. **Ch. 1 — Ship or Sheep** (`/ɪ/` vs `/iː/`)
2. **Ch. 2 — Full or Fool** (`/ʊ/` vs `/uː/`)
3. **Ch. 3 — Bat or Bet** (`/æ/` vs `/ɛ/`)
4. **Ch. 4 — Luck or Lock** (`/ʌ/` vs `/ɑː/`)
5. **Ch. 5 — Berry or Very** (`/b/` vs `/v/`)
6. **Ch. 6 — Share or Chair** (`/ʃ/` vs `/tʃ/`)
7. **Ch. 7 — Tree or Three** (`/t/` vs `/θ/`)
8. **Ch. 8 — Joke or Yolk** (`/dʒ/` vs `/j/`)
9. **Bonus Opt-In Pack — "Spicy / Don't Say This at Work"** (`beach`, `sheet`, `focus`, `peace`, `fork`, `Coke` — toggleable from Home or Settings)

## Core Features

- **Live Vowel Biofeedback Tuner (`/tuner`)**: Real-time Web Audio Levinson-Durbin LPC F1/F2 formant tracker, guided **Spanish `i / a / u` voice calibration**, interactive 2D vowel space comparing the **5 Spanish anchors → 14 General American vowel target zones**, tap-to-hear 3-formant vowel synthesizer, and live Demo Sweep mode.
- **Ear Training (HVPT) (`/chapter/[slug]`)**: High Variability Phonetic Training minimal-pair listening drills cycling across General American talkers to unlock each chapter's Ear Ring.
- **Voice Coach Drills (`/chapter/[slug]`)**: Minimal pairs, everyday sentences, work phrases, and tongue twisters with a **Closeness Gauge**, instant **Your Voice vs. Native A/B** playback, and toggleable **EN / ES / EN+ES** articulatory cues.
- **Pluggable AI Backend (`src/lib/ai/`)**: Clean `PronunciationAssessmentAdapter` and `CoachingFeedbackAdapter` interfaces supporting **Azure Speech Pronunciation Assessment** + **Gemini Flash** bilingual coaching via `.env.local`, paired with a zero-API-key **Local Acoustic Engine** so every screen works immediately out of the box.
- **Couples & Friends "Can They Tell?" Mode (`/duo`)**: Pass-the-phone partner mode where Player 1 secretly records a minimal-pair word inside a sentence and Player 2 listens and guesses which word they heard.
- **Sound Map & Audio Time Capsule (`/map`)**: Dual concentric Ear + Voice mastery rings per phoneme, two-player profile switcher, and IndexedDB-backed **Day-1 vs. Today** benchmark comparison.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` on desktop or mobile (installable as a PWA).

### Optional AI Provider Upgrade (`.env.local`)

Everything works locally with **zero API keys**. To enable cloud phoneme scoring and/or Gemini bilingual coaching, copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

```env
AZURE_SPEECH_KEY=your_azure_key
AZURE_SPEECH_REGION=eastus

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.0-flash
```
