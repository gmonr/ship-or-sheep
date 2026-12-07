import { AcousticMetrics, analyzeRecordedBuffer } from "./formant-tracker";
import { getVowelTarget } from "@/data/vowels";

export interface RecordedClip {
  blob: Blob;
  url: string;
  durationMs: number;
  waveform: number[];
  metrics: AcousticMetrics;
  simulated?: boolean;
}

export class VoiceRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private chunks: Blob[] = [];
  private waveformSamples: number[] = [];
  private rafId: number | null = null;
  private startedAt = 0;

  async start(onLevel?: (level: number) => void): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone not supported in this browser.");
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    source.connect(this.analyser);

    const mimeType = pickSupportedMimeType();
    this.mediaRecorder = mimeType
      ? new MediaRecorder(this.stream, { mimeType })
      : new MediaRecorder(this.stream);
    this.chunks = [];
    this.waveformSamples = [];
    this.startedAt = performance.now();

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };

    this.mediaRecorder.start(100);

    const dataBuf = new Float32Array(this.analyser.fftSize);
    const sampleLevel = () => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(dataBuf);
      let sum = 0;
      for (let i = 0; i < dataBuf.length; i++) sum += dataBuf[i] * dataBuf[i];
      const rms = Math.sqrt(sum / dataBuf.length);
      const norm = Math.min(1, rms * 5.2);
      this.waveformSamples.push(norm);
      onLevel?.(norm);
      this.rafId = requestAnimationFrame(sampleLevel);
    };
    this.rafId = requestAnimationFrame(sampleLevel);
  }

  async stop(): Promise<RecordedClip> {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const durationMs = Math.max(250, Math.round(performance.now() - this.startedAt));

    const blob = await new Promise<Blob>((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === "inactive") {
        resolve(new Blob(this.chunks, { type: "audio/webm" }));
        return;
      }
      this.mediaRecorder.onstop = () => {
        resolve(
          new Blob(this.chunks, {
            type: this.mediaRecorder?.mimeType || "audio/webm",
          })
        );
      };
      this.mediaRecorder.stop();
    });

    const metrics = await decodeAndAnalyze(blob, durationMs);
    this.cleanup();

    const url = URL.createObjectURL(blob);
    return {
      blob,
      url,
      durationMs,
      waveform: downsampleWaveform(this.waveformSamples, 32),
      metrics,
    };
  }

  cancel(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.analyser = null;
    this.mediaRecorder = null;
  }
}

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}

async function decodeAndAnalyze(blob: Blob, fallbackDurationMs: number): Promise<AcousticMetrics> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const metrics = analyzeRecordedBuffer(decoded);
    ctx.close().catch(() => undefined);
    return metrics;
  } catch {
    return {
      medianF1: null,
      medianF2: null,
      voicedDurationMs: Math.round(fallbackDurationMs * 0.55),
      totalDurationMs: fallbackDurationMs,
      spectralCentroidHz: 1450,
      highFreqRatio: 0.22,
      onsetSharpness: 0.42,
      rmsPeak: 0.14,
      voicedFrameCount: 16,
    };
  }
}

function downsampleWaveform(samples: number[], bars: number): number[] {
  if (samples.length === 0) {
    return Array.from({ length: bars }, (_, i) => 0.18 + Math.sin(i * 0.5) * 0.14);
  }
  const out: number[] = [];
  const step = samples.length / bars;
  for (let i = 0; i < bars; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = start; j < end && j < samples.length; j++) sum += samples[j];
    const avg = sum / Math.max(1, end - start);
    out.push(Number(Math.max(0.08, Math.min(1, avg)).toFixed(2)));
  }
  return out;
}

/**
 * Generates a realistic playable WAV recording (using formant synthesis) + acoustic metrics
 * when testing without a microphone or in demo/offline environments.
 */
export function createSimulatedClip(options: {
  vowelId?: string;
  targetDurationMs?: number;
  quality?: "close" | "drift" | "auto";
}): RecordedClip {
  const { vowelId, targetDurationMs = 950 } = options;
  const quality =
    options.quality === "auto"
      ? Math.random() > 0.28
        ? "close"
        : "drift"
      : (options.quality ?? "close");
  const target = vowelId ? getVowelTarget(vowelId) : undefined;

  const jitter = quality === "close" ? 28 : 115;
  const baseF1 = target?.defaultF1 ?? 480;
  const baseF2 = target?.defaultF2 ?? 1680;
  const f1 = Math.round(baseF1 + (Math.random() - 0.5) * jitter);
  const f2 = Math.round(baseF2 + (Math.random() - 0.5) * jitter * 2.1);

  const sampleRate = 16000;
  const totalSec = Math.max(0.65, targetDurationMs / 1000);
  const numSamples = Math.floor(sampleRate * totalSec);
  const pcm = new Float32Array(numSamples);

  const f0 = 148;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.sin(Math.PI * Math.min(1, t / totalSec));
    const sig =
      0.48 * Math.sin(2 * Math.PI * f0 * t) +
      0.34 * Math.sin(2 * Math.PI * f1 * t) +
      0.18 * Math.sin(2 * Math.PI * f2 * t);
    pcm[i] = sig * env * 0.35;
  }

  const wavBlob = encodeWav(pcm, sampleRate);
  const url = URL.createObjectURL(wavBlob);

  const waveform = Array.from({ length: 32 }, (_, i) => {
    const env = Math.sin((Math.PI * (i + 0.5)) / 32);
    return Number(Math.max(0.1, Math.min(0.95, env * (0.55 + Math.random() * 0.35))).toFixed(2));
  });

  return {
    blob: wavBlob,
    url,
    durationMs: Math.round(totalSec * 1000),
    waveform,
    simulated: true,
    metrics: {
      medianF1: f1,
      medianF2: f2,
      voicedDurationMs: Math.round(
        (target?.typicalDurationMs ?? 170) * (quality === "close" ? 1.05 : 1.55)
      ),
      totalDurationMs: Math.round(totalSec * 1000),
      spectralCentroidHz: quality === "close" ? 1620 : 2180,
      highFreqRatio: quality === "close" ? 0.28 : 0.44,
      onsetSharpness: quality === "close" ? 0.48 : 0.25,
      rmsPeak: 0.26,
      voicedFrameCount: 24,
    },
  };
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}
