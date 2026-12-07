import {
  SpeakerCalibration,
  normalizeFormants,
} from "@/data/vowels";

export interface FormantFrame {
  f1: number;
  f2: number;
  nx: number;
  ny: number;
  rms: number;
  voiced: boolean;
  spectralCentroidHz: number;
  timestamp: number;
}

export interface AcousticMetrics {
  medianF1: number | null;
  medianF2: number | null;
  voicedDurationMs: number;
  totalDurationMs: number;
  spectralCentroidHz: number;
  highFreqRatio: number;
  onsetSharpness: number;
  rmsPeak: number;
  voicedFrameCount: number;
}

/**
 * Downsample a Float32 PCM buffer to targetRate (~10 kHz) using simple box-averaging.
 * 10 kHz Nyquist (5 kHz) is ideal for LPC order 12 formant tracking (F1-F4).
 */
function downsample(
  samples: Float32Array,
  sourceRate: number,
  targetRate = 10000
): { data: Float32Array; rate: number } {
  const factor = Math.max(1, Math.round(sourceRate / targetRate));
  if (factor === 1) return { data: samples, rate: sourceRate };
  const outLen = Math.floor(samples.length / factor);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    let sum = 0;
    const base = i * factor;
    for (let j = 0; j < factor; j++) {
      sum += samples[base + j];
    }
    out[i] = sum / factor;
  }
  return { data: out, rate: sourceRate / factor };
}

/**
 * Compute Levinson-Durbin LPC coefficients of given order from autocorrelation r[0..order].
 */
function levinsonDurbin(r: Float64Array, order: number): Float64Array {
  const a = new Float64Array(order + 1);
  const prev = new Float64Array(order + 1);
  a[0] = 1.0;

  let err = r[0];
  if (err <= 1e-10) return a;

  for (let k = 1; k <= order; k++) {
    let acc = 0;
    for (let j = 1; j < k; j++) {
      acc += a[j] * r[k - j];
    }
    const reflection = -(r[k] + acc) / err;
    const clampedRefl = Math.max(-0.995, Math.min(0.995, reflection));

    prev.set(a);
    a[k] = clampedRefl;
    for (let j = 1; j < k; j++) {
      a[j] = prev[j] + clampedRefl * prev[k - j];
    }
    err *= 1 - clampedRefl * clampedRefl;
    if (err <= 1e-10) break;
  }
  return a;
}

/**
 * Estimate F1 & F2 (Hz) from a time-domain speech frame using pre-emphasized
 * Hamming-windowed Levinson-Durbin LPC spectral envelope peak picking.
 */
export function estimateFormantsLPC(
  rawSamples: Float32Array,
  sampleRate: number
): { f1: number; f2: number; rms: number; voiced: boolean; centroidHz: number } | null {
  // Compute RMS & Zero-Crossing Rate on raw frame for voicing gate
  let sumSq = 0;
  let zcr = 0;
  for (let i = 0; i < rawSamples.length; i++) {
    const s = rawSamples[i];
    sumSq += s * s;
    if (i > 0 && ((rawSamples[i - 1] >= 0 && s < 0) || (rawSamples[i - 1] < 0 && s >= 0))) {
      zcr++;
    }
  }
  const rms = Math.sqrt(sumSq / rawSamples.length);
  const zcrRate = (zcr / rawSamples.length) * sampleRate;

  // Silence or unvoiced fricative gate
  if (rms < 0.015) {
    return { f1: 0, f2: 0, rms, voiced: false, centroidHz: zcrRate * 0.5 };
  }

  // Downsample to ~10 kHz for clean vocal tract LPC
  const { data, rate } = downsample(rawSamples, sampleRate, 10000);
  const N = data.length;
  if (N < 128) return null;

  // Pre-emphasis (boosts F2/F3 relative to glottal rolloff) + Hamming window
  const windowed = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const pre = i === 0 ? data[0] : data[i] - 0.96 * data[i - 1];
    const hamming = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (N - 1));
    windowed[i] = pre * hamming;
  }

  // Autocorrelation up to LPC order (12 for ~10 kHz)
  const order = Math.max(10, Math.min(14, Math.round(rate / 1000) + 2));
  const r = new Float64Array(order + 1);
  for (let lag = 0; lag <= order; lag++) {
    let sum = 0;
    for (let i = 0; i < N - lag; i++) {
      sum += windowed[i] * windowed[i + lag];
    }
    r[lag] = sum;
  }
  // Small white-noise floor for numerical stability
  r[0] *= 1.0002;

  const lpc = levinsonDurbin(r, order);

  // Evaluate LPC envelope 1 / |A(e^{j*w})| from 180 Hz to 3100 Hz in 15 Hz steps
  const minFreq = 180;
  const maxFreq = Math.min(3100, rate * 0.46);
  const stepHz = 15;
  const numBins = Math.floor((maxFreq - minFreq) / stepHz);
  const magDb = new Float64Array(numBins);

  let weightedFreqSum = 0;
  let totalLinMag = 0;

  for (let b = 0; b < numBins; b++) {
    const freq = minFreq + b * stepHz;
    const omega = (2 * Math.PI * freq) / rate;
    let re = 1.0;
    let im = 0.0;
    for (let k = 1; k <= order; k++) {
      re += lpc[k] * Math.cos(omega * k);
      im -= lpc[k] * Math.sin(omega * k);
    }
    const denom = Math.sqrt(re * re + im * im) + 1e-8;
    const lin = 1 / denom;
    magDb[b] = 20 * Math.log10(lin);
    weightedFreqSum += freq * lin;
    totalLinMag += lin;
  }

  const centroidHz = totalLinMag > 0 ? weightedFreqSum / totalLinMag : zcrRate * 0.5;

  // Reject strongly unvoiced fricative noise (high ZCR, high centroid)
  const voiced = rms >= 0.018 && zcrRate < 3800;
  if (!voiced) {
    return { f1: 0, f2: 0, rms, voiced: false, centroidHz };
  }

  // Pick local spectral peaks with quadratic interpolation
  const peaks: Array<{ freq: number; db: number }> = [];
  for (let b = 2; b < numBins - 2; b++) {
    if (
      magDb[b] > magDb[b - 1] &&
      magDb[b] >= magDb[b + 1] &&
      magDb[b] > magDb[b - 2] &&
      magDb[b] >= magDb[b + 2]
    ) {
      const y1 = magDb[b - 1];
      const y2 = magDb[b];
      const y3 = magDb[b + 1];
      const denom = y1 - 2 * y2 + y3;
      const delta = Math.abs(denom) > 1e-6 ? (0.5 * (y1 - y3)) / denom : 0;
      const freq = minFreq + (b + Math.max(-0.5, Math.min(0.5, delta))) * stepHz;
      peaks.push({ freq, db: y2 });
    }
  }

  // Filter physiologically valid F1 (200..1020 Hz) and F2 (680..2900 Hz, F2 >= F1 + 220 Hz)
  const f1Candidates = peaks.filter((p) => p.freq >= 210 && p.freq <= 1020);
  if (f1Candidates.length === 0) {
    return { f1: 0, f2: 0, rms, voiced: false, centroidHz };
  }

  // Prefer the strongest peak in F1 band, favoring lower frequency if close in amplitude
  f1Candidates.sort((a, b) => b.db - a.db);
  const f1Peak = f1Candidates[0];

  const f2Candidates = peaks.filter(
    (p) => p.freq >= Math.max(680, f1Peak.freq + 230) && p.freq <= 2900
  );
  if (f2Candidates.length === 0) {
    return { f1: f1Peak.freq, f2: 0, rms, voiced: false, centroidHz };
  }

  // Among valid F2 peaks, select the lowest-frequency strong resonance (within 10 dB of peak)
  const maxF2Db = Math.max(...f2Candidates.map((p) => p.db));
  const strongF2 = f2Candidates.filter((p) => p.db >= maxF2Db - 10);
  strongF2.sort((a, b) => a.freq - b.freq);
  const f2Peak = strongF2[0];

  return {
    f1: f1Peak.freq,
    f2: f2Peak.freq,
    rms,
    voiced: true,
    centroidHz,
  };
}

/**
 * Live Web Audio microphone formant tracker with exponential smoothing.
 */
export class LiveFormantTracker {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private buffer: Float32Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private smoothF1 = 0;
  private smoothF2 = 0;
  private running = false;

  async start(
    onFrame: (frame: FormantFrame) => void,
    getCalibration: () => SpeakerCalibration
  ): Promise<void> {
    if (this.running) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone API not available in this browser.");
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: false, // Keep raw spectral shape for accurate formant tracking
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser);

    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
    this.running = true;
    this.smoothF1 = 0;
    this.smoothF2 = 0;

    const tick = () => {
      if (!this.running || !this.analyser || !this.buffer || !this.ctx) return;
      this.analyser.getFloatTimeDomainData(this.buffer);
      const est = estimateFormantsLPC(this.buffer, this.ctx.sampleRate);

      if (est && est.voiced && est.f1 > 0 && est.f2 > 0) {
        const alpha = 0.28;
        this.smoothF1 = this.smoothF1 === 0 ? est.f1 : this.smoothF1 * (1 - alpha) + est.f1 * alpha;
        this.smoothF2 = this.smoothF2 === 0 ? est.f2 : this.smoothF2 * (1 - alpha) + est.f2 * alpha;
        const { nx, ny } = normalizeFormants(this.smoothF1, this.smoothF2, getCalibration());
        onFrame({
          f1: Math.round(this.smoothF1),
          f2: Math.round(this.smoothF2),
          nx,
          ny,
          rms: est.rms,
          voiced: true,
          spectralCentroidHz: Math.round(est.centroidHz),
          timestamp: performance.now(),
        });
      } else {
        onFrame({
          f1: Math.round(this.smoothF1),
          f2: Math.round(this.smoothF2),
          nx: 0.5,
          ny: 0.5,
          rms: est?.rms ?? 0,
          voiced: false,
          spectralCentroidHz: Math.round(est?.centroidHz ?? 0),
          timestamp: performance.now(),
        });
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.analyser = null;
  }
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Extract acoustic summary metrics from a recorded AudioBuffer for the Local Acoustic Engine.
 */
export function analyzeRecordedBuffer(audioBuffer: AudioBuffer): AcousticMetrics {
  const channel = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;
  const frameSize = 1024;
  const hopSize = 512;

  const f1List: number[] = [];
  const f2List: number[] = [];
  const centroids: number[] = [];
  let rmsPeak = 0;
  let voicedFrames = 0;
  let highFreqFrames = 0;
  let activeFrames = 0;
  let maxDeltaRms = 0;
  let prevRms = 0;

  for (let start = 0; start + frameSize <= channel.length; start += hopSize) {
    const slice = channel.subarray(start, start + frameSize);
    const est = estimateFormantsLPC(slice, sampleRate);
    if (!est) continue;

    if (est.rms > rmsPeak) rmsPeak = est.rms;
    const delta = Math.max(0, est.rms - prevRms);
    if (delta > maxDeltaRms) maxDeltaRms = delta;
    prevRms = est.rms;

    if (est.rms >= 0.015) {
      activeFrames++;
      centroids.push(est.centroidHz);
      if (est.centroidHz > 1900) highFreqFrames++;
    }

    if (est.voiced && est.f1 > 0 && est.f2 > 0) {
      voicedFrames++;
      f1List.push(est.f1);
      f2List.push(est.f2);
    }
  }

  const hopMs = (hopSize / sampleRate) * 1000;
  return {
    medianF1: f1List.length > 0 ? Math.round(median(f1List)) : null,
    medianF2: f2List.length > 0 ? Math.round(median(f2List)) : null,
    voicedDurationMs: Math.round(voicedFrames * hopMs),
    totalDurationMs: Math.round(audioBuffer.duration * 1000),
    spectralCentroidHz: centroids.length > 0 ? Math.round(median(centroids)) : 1200,
    highFreqRatio: activeFrames > 0 ? Number((highFreqFrames / activeFrames).toFixed(3)) : 0,
    onsetSharpness: rmsPeak > 0 ? Number(Math.min(1, maxDeltaRms / rmsPeak).toFixed(3)) : 0.3,
    rmsPeak: Number(rmsPeak.toFixed(4)),
    voicedFrameCount: voicedFrames,
  };
}
