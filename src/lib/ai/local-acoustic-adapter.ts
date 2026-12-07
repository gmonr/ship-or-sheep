import {
  DEFAULT_CALIBRATION,
  evaluateVowelHit,
  getVowelTarget,
  normalizeFormants,
} from "@/data/vowels";
import {
  AssessmentRequest,
  AssessmentResult,
  CoachingFeedback,
  CoachingFeedbackAdapter,
  CoachingRequest,
  PronunciationAssessmentAdapter,
} from "./types";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Zero-API-key Local Acoustic Pronunciation Evaluator.
 * Evaluates speaker-normalized F1/F2 vowel distance, vowel duration contrast,
 * fricative high-frequency energy, and onset sharpness directly from captured audio metrics.
 */
export class LocalAcousticAdapter implements PronunciationAssessmentAdapter {
  readonly id = "local-acoustic" as const;
  readonly name = "Local Acoustic Engine";

  isConfigured(): boolean {
    return true;
  }

  async assess(req: AssessmentRequest): Promise<AssessmentResult> {
    const { metrics, targetVowelId, acousticProfile, calibration } = req;
    const cal = calibration ?? DEFAULT_CALIBRATION;

    // 1. Signal presence & clarity check
    if (metrics.rmsPeak < 0.012 || metrics.totalDurationMs < 220) {
      return {
        provider: "local-acoustic",
        closenessScore: 34,
        accuracyScore: 32,
        fluencyScore: 40,
        contrastClarityScore: 30,
        detectedF1: metrics.medianF1,
        detectedF2: metrics.medianF2,
        verdict: "drift",
        subMetrics: [
          { labelEn: "Mic Signal", labelEs: "Señal de voz", score: 25 },
          { labelEn: "Target Match", labelEs: "Precisión", score: 32 },
          { labelEn: "Rhythm", labelEs: "Ritmo", score: 40 },
        ],
        rawDetails: "Audio level was very quiet — try speaking a little closer to your microphone.",
      };
    }

    let primaryMatch = 74;
    let durationOrBurstScore = 76;
    const clarityScore = clamp(62 + Math.min(34, metrics.rmsPeak * 120), 55, 96);

    // 2. Vowel contrast evaluation using real speaker-normalized F1/F2!
    const vowelTarget = targetVowelId ? getVowelTarget(targetVowelId) : undefined;
    if (vowelTarget && metrics.medianF1 && metrics.medianF2) {
      const { nx, ny } = normalizeFormants(metrics.medianF1, metrics.medianF2, cal);
      const hit = evaluateVowelHit(nx, ny, vowelTarget);
      primaryMatch = clamp(hit.closeness, 42, 98);

      // Evaluate tense/long vs lax/short duration ratio
      const expectedMs = vowelTarget.typicalDurationMs;
      const isLongTarget =
        acousticProfile === "tense-long" || acousticProfile === "low-back-long";
      if (isLongTarget) {
        durationOrBurstScore =
          metrics.voicedDurationMs >= expectedMs * 0.85
            ? clamp(84 + Math.min(14, (metrics.voicedDurationMs - expectedMs * 0.85) / 14), 72, 98)
            : clamp(58 + (metrics.voicedDurationMs / (expectedMs * 0.85)) * 24, 52, 82);
      } else {
        durationOrBurstScore =
          metrics.voicedDurationMs <= expectedMs * 2.2
            ? clamp(88 - Math.abs(metrics.voicedDurationMs - expectedMs) * 0.08, 68, 96)
            : clamp(66, 54, 78);
      }
    } else {
      // 3. Consonant contrast evaluation using spectral centroid, high-freq ratio & onset burstiness
      switch (acousticProfile) {
        case "fricative-sh":
        case "fricative-th":
        case "fricative-voiced": {
          // Smooth sustained frication: moderate-to-high centroid + smoother onset
          const hfScore = clamp(64 + metrics.highFreqRatio * 75, 58, 95);
          const smoothScore = clamp(92 - metrics.onsetSharpness * 32, 62, 95);
          primaryMatch = Math.round(hfScore * 0.65 + smoothScore * 0.35);
          durationOrBurstScore = smoothScore;
          break;
        }
        case "affricate-ch":
        case "affricate-voiced":
        case "stop-bilabial":
        case "stop-alveolar": {
          // Crisp stop/affricate: stronger onset burst
          const burstScore = clamp(62 + metrics.onsetSharpness * 55, 58, 96);
          primaryMatch = burstScore;
          durationOrBurstScore = clamp(70 + metrics.voicedFrameCount * 0.6, 65, 94);
          break;
        }
        case "glide-palatal": {
          // Smooth /j/ glide: low high-freq friction + steady voicing
          const glideSmoothness = clamp(94 - metrics.highFreqRatio * 55, 58, 96);
          primaryMatch = glideSmoothness;
          durationOrBurstScore = clamp(72 + Math.min(22, metrics.voicedFrameCount * 0.8), 68, 95);
          break;
        }
        default: {
          primaryMatch = clamp(74 + Math.min(20, metrics.voicedFrameCount * 0.5), 62, 92);
          durationOrBurstScore = clamp(75 + Math.min(18, metrics.rmsPeak * 55), 65, 93);
        }
      }
    }

    const closenessScore = clamp(
      primaryMatch * 0.54 + durationOrBurstScore * 0.26 + clarityScore * 0.2,
      38,
      98
    );

    const verdict: AssessmentResult["verdict"] =
      closenessScore >= 82 ? "nailed" : closenessScore >= 67 ? "close" : "drift";

    return {
      provider: "local-acoustic",
      closenessScore,
      accuracyScore: primaryMatch,
      fluencyScore: durationOrBurstScore,
      contrastClarityScore: clarityScore,
      detectedF1: metrics.medianF1,
      detectedF2: metrics.medianF2,
      verdict,
      subMetrics: [
        {
          labelEn: vowelTarget ? "Vowel Position" : "Sound Precision",
          labelEs: vowelTarget ? "Posición vocal" : "Precisión",
          score: primaryMatch,
        },
        {
          labelEn: vowelTarget ? "Length Contrast" : "Airflow / Burst",
          labelEs: vowelTarget ? "Duración" : "Flujo / Golpe",
          score: durationOrBurstScore,
        },
        {
          labelEn: "Voice Clarity",
          labelEs: "Claridad",
          score: clarityScore,
        },
      ],
    };
  }

  async generateCoaching(req: CoachingRequest): Promise<CoachingFeedback> {
    const { assessment, targetIpa, contrastIpa, cueEn, cueEs, spanishTrapEn, spanishTrapEs } = req;

    if (assessment.verdict === "nailed") {
      return {
        provider: "local-coach",
        headlineEn: `Crisp ${targetIpa} contrast!`,
        headlineEs: `¡Contraste ${targetIpa} muy claro!`,
        tipEn: `Your take clearly separated ${targetIpa} from ${contrastIpa}. Lock in that exact jaw and lip feel by repeating it once more at natural speed.`,
        tipEs: `Tu grabación separó muy bien ${targetIpa} de ${contrastIpa}. Fija esa sensación exacta repitiéndola una vez más a ritmo natural.`,
        mouthAdjustmentEn: cueEn,
        mouthAdjustmentEs: cueEs,
      };
    }

    if (assessment.verdict === "close") {
      return {
        provider: "local-coach",
        headlineEn: `Very close — exaggerate ${targetIpa} by 15%`,
        headlineEs: `Muy cerca — exagera ${targetIpa} un 15%`,
        tipEn: `You're right on the border between ${targetIpa} and ${contrastIpa}. Compare Your Voice vs. Native A/B above and slightly over-articulate on the next take.`,
        tipEs: `Estás justo en el límite entre ${targetIpa} y ${contrastIpa}. Compara Tu Voz vs. Nativo arriba y exagera apenas el gesto en el siguiente intento.`,
        mouthAdjustmentEn: cueEn,
        mouthAdjustmentEs: cueEs,
      };
    }

    return {
      provider: "local-coach",
      headlineEn: `Drifting toward ${contrastIpa}`,
      headlineEs: `Se acercó a ${contrastIpa}`,
      tipEn: spanishTrapEn,
      tipEs: spanishTrapEs,
      mouthAdjustmentEn: cueEn,
      mouthAdjustmentEs: cueEs,
    };
  }
}

export class LocalCoachAdapter implements CoachingFeedbackAdapter {
  readonly id = "local-coach" as const;
  readonly name = "Local Bilingual Phonetics Coach";
  private inner = new LocalAcousticAdapter();

  isConfigured(): boolean {
    return true;
  }

  generateCoaching(req: CoachingRequest): Promise<CoachingFeedback> {
    return this.inner.generateCoaching(req);
  }
}
