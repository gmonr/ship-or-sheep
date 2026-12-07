let sharedAudioCtx: AudioContext | null = null;

async function getReadyAudioContext(): Promise<AudioContext | null> {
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
      await sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Play a warm, audible 3-formant synthesized vowel sound (source-filter model)
 * so users can hear any target vowel zone immediately on tap — zero external audio needed.
 */
export function playSynthesizedVowel(
  f1: number,
  f2: number,
  f3 = 2550,
  durationMs = 560,
  pitchHz = 148
): void {
  void getReadyAudioContext().then((ctx) => {
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const dur = Math.max(0.22, durationMs / 1000);

    // Rich glottal source: sawtooth + subtle vibrato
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

    // Gentle spectral tilt keeping F1, F2, F3 clearly audible
    const tilt = ctx.createBiquadFilter();
    tilt.type = "lowpass";
    tilt.frequency.value = 3600;
    osc.connect(tilt);

    // 3 parallel vocal tract formant resonators (F1, F2, F3)
    const formants: Array<{ freq: number; q: number; gain: number }> = [
      { freq: Math.max(220, Math.min(1100, f1)), q: 4.5, gain: 1.4 },
      { freq: Math.max(650, Math.min(2900, f2)), q: 5.5, gain: 1.1 },
      { freq: Math.max(1600, Math.min(3500, f3)), q: 7.0, gain: 0.45 },
    ];

    const compressor = ctx.createDynamicsCompressor();
    compressor.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.55, now + 0.04);
    master.gain.setValueAtTime(0.5, now + Math.max(0.08, dur - 0.08));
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
  });
}

/**
 * Play audible tactile feedback chimes for Ear Training, Tuner hits, and audio test.
 */
export function playFeedbackTone(kind: "correct" | "wrong" | "target" | "tick"): void {
  void getReadyAudioContext().then((ctx) => {
    if (!ctx) return;

    const now = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "correct") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === "wrong") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.linearRampToValueAtTime(215, now + 0.2);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.27);
    } else if (kind === "target") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.36);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  });
}
