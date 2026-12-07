let sharedAudioCtx: AudioContext | null = null;

/**
 * Synchronously obtain & resume the shared AudioContext INSIDE a user click gesture
 * so Safari, iOS, and strict embedded webviews never drop user activation.
 */
function getSyncAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Fallback HTMLAudioElement WAV beep for environments where Web Audio nodes are muted.
 */
function playFallbackHtmlWav(freqHz: number, durationSec = 0.35): void {
  if (typeof window === "undefined") return;
  try {
    const sampleRate = 16000;
    const len = Math.floor(sampleRate * durationSec);
    const buf = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buf);
    const write = (off: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    write(0, "RIFF");
    view.setUint32(4, 36 + len * 2, true);
    write(8, "WAVE");
    write(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    write(36, "data");
    view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.sin((Math.PI * i) / len);
      const val = Math.sin(2 * Math.PI * freqHz * t) * env * 0.45;
      view.setInt16(44 + i * 2, Math.round(val * 0x7fff), true);
    }
    const blob = new Blob([buf], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    audio.onerror = () => URL.revokeObjectURL(url);
    audio.play().catch(() => URL.revokeObjectURL(url));
  } catch {
    // ignore
  }
}

/**
 * Play a warm, audible 3-formant synthesized vowel sound (source-filter model)
 * synchronously inside a click handler so every browser unlocks audio reliably.
 */
export function playSynthesizedVowel(
  f1: number,
  f2: number,
  f3 = 2550,
  durationMs = 560,
  pitchHz = 148
): void {
  const ctx = getSyncAudioContext();
  if (!ctx) {
    playFallbackHtmlWav(f1, durationMs / 1000);
    return;
  }

  try {
    const now = ctx.currentTime + 0.015;
    const dur = Math.max(0.24, durationMs / 1000);

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(pitchHz, now);
    osc.frequency.linearRampToValueAtTime(pitchHz * 0.94, now + dur);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.0;
    lfoGain.gain.value = 2.0;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const tilt = ctx.createBiquadFilter();
    tilt.type = "lowpass";
    tilt.frequency.value = 3600;
    osc.connect(tilt);

    const formants: Array<{ freq: number; q: number; gain: number }> = [
      { freq: Math.max(220, Math.min(1100, f1)), q: 4.5, gain: 1.4 },
      { freq: Math.max(650, Math.min(2900, f2)), q: 5.5, gain: 1.1 },
      { freq: Math.max(1600, Math.min(3500, f3)), q: 7.0, gain: 0.45 },
    ];

    const compressor = ctx.createDynamicsCompressor();
    compressor.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.6, now + 0.04);
    master.gain.setValueAtTime(0.55, now + Math.max(0.08, dur - 0.08));
    master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    master.connect(compressor);

    for (const fm of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(fm.freq, now);
      bp.Q.value = fm.q;

      const g = ctx.createGain();
      g.gain.value = fm.gain;

      tilt.connect(bp);
      bp.connect(g);
      g.connect(master);
    }

    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.05);
    lfo.stop(now + dur + 0.05);
  } catch {
    playFallbackHtmlWav(f1, durationMs / 1000);
  }
}

/**
 * Play audible tactile feedback chimes synchronously inside a click handler.
 */
export function playFeedbackTone(kind: "correct" | "wrong" | "target" | "tick"): void {
  const ctx = getSyncAudioContext();
  if (!ctx) {
    playFallbackHtmlWav(kind === "wrong" ? 240 : 587, 0.25);
    return;
  }

  try {
    const now = ctx.currentTime + 0.015;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "correct") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === "wrong") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.linearRampToValueAtTime(215, now + 0.2);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.27);
    } else if (kind === "target") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.36);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  } catch {
    playFallbackHtmlWav(kind === "wrong" ? 240 : 587, 0.25);
  }
}
