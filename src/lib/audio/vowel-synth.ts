let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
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
}

/**
 * Play a warm, realistic 3-formant synthesized vowel sound (source-filter model)
 * so users can hear any target vowel zone immediately on tap — zero external audio needed.
 */
export function playSynthesizedVowel(
  f1: number,
  f2: number,
  f3 = 2550,
  durationMs = 520,
  pitchHz = 148
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const dur = Math.max(0.18, durationMs / 1000);

  // Glottal source: sawtooth + gentle vibrato
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(pitchHz, now);
  osc.frequency.linearRampToValueAtTime(pitchHz * 0.96, now + dur);

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 5.2;
  lfoGain.gain.value = 2.2;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  // Soft glottal spectral tilt
  const tilt = ctx.createBiquadFilter();
  tilt.type = "lowpass";
  tilt.frequency.value = 1800;
  osc.connect(tilt);

  // 3 parallel vocal tract formant resonators (F1, F2, F3)
  const formants: Array<{ freq: number; q: number; gain: number }> = [
    { freq: Math.max(220, Math.min(1100, f1)), q: 6.5, gain: 1.0 },
    { freq: Math.max(650, Math.min(2900, f2)), q: 8.5, gain: 0.65 },
    { freq: Math.max(1600, Math.min(3500, f3)), q: 10.5, gain: 0.25 },
  ];

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.28, now + 0.05);
  master.gain.setValueAtTime(0.26, now + Math.max(0.08, dur - 0.09));
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  master.connect(ctx.destination);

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
  osc.stop(now + dur + 0.04);
  lfo.stop(now + dur + 0.04);
}

/**
 * Play subtle tactile feedback chimes for Ear Training & Tuner hits.
 */
export function playFeedbackTone(kind: "correct" | "wrong" | "target" | "tick"): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (kind === "correct") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.08);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.start(now);
    osc.stop(now + 0.28);
  } else if (kind === "wrong") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(215, now + 0.18);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.24);
  } else if (kind === "target") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.32);
  } else {
    osc.type = "sine";
    osc.frequency.setValueAtTime(440, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}
