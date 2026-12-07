import {
  AssessmentRequest,
  AssessmentResult,
  PronunciationAssessmentAdapter,
} from "./types";

/**
 * Pluggable Azure Cognitive Services Speech Pronunciation Assessment REST adapter.
 * Activated automatically when AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are set in .env.local.
 */
export class AzureSpeechAssessmentAdapter implements PronunciationAssessmentAdapter {
  readonly id = "azure-speech" as const;
  readonly name = "Azure Speech Pronunciation Assessment";

  private key: string | undefined;
  private region: string | undefined;

  constructor() {
    this.key = process.env.AZURE_SPEECH_KEY?.trim();
    this.region = process.env.AZURE_SPEECH_REGION?.trim() || "eastus";
  }

  isConfigured(): boolean {
    return Boolean(this.key && this.region);
  }

  async assess(req: AssessmentRequest): Promise<AssessmentResult> {
    if (!this.isConfigured() || !req.audioBase64) {
      throw new Error("Azure Speech adapter is not configured or audio payload is missing.");
    }

    const pronParams = {
      ReferenceText: req.referenceText,
      GradingSystem: "HundredMark",
      Granularity: "Phoneme",
      Dimension: "Comprehensive",
      EnableMiscue: true,
    };
    const pronHeader = Buffer.from(JSON.stringify(pronParams), "utf-8").toString("base64");

    const audioBuffer = Buffer.from(req.audioBase64, "base64");
    const contentType = req.audioMimeType?.includes("wav")
      ? "audio/wav; codecs=audio/pcm; samplerate=16000"
      : "audio/ogg; codecs=opus";

    const endpoint = `https://${this.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": this.key!,
        "Content-Type": contentType,
        Accept: "application/json",
        "Pronunciation-Assessment": pronHeader,
      },
      body: audioBuffer,
    });

    if (!response.ok) {
      throw new Error(`Azure Speech HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      NBest?: Array<{
        AccuracyScore?: number;
        FluencyScore?: number;
        CompletenessScore?: number;
        PronScore?: number;
      }>;
    };

    const best = data.NBest?.[0];
    if (!best) {
      throw new Error("Azure Speech returned no NBest pronunciation result.");
    }

    const accuracy = Math.round(best.AccuracyScore ?? 75);
    const fluency = Math.round(best.FluencyScore ?? 75);
    const completeness = Math.round(best.CompletenessScore ?? 80);
    const pronScore = Math.round(best.PronScore ?? (accuracy * 0.55 + fluency * 0.25 + completeness * 0.2));

    const verdict: AssessmentResult["verdict"] =
      pronScore >= 82 ? "nailed" : pronScore >= 66 ? "close" : "drift";

    return {
      provider: "azure-speech",
      closenessScore: pronScore,
      accuracyScore: accuracy,
      fluencyScore: fluency,
      contrastClarityScore: completeness,
      detectedF1: req.metrics.medianF1,
      detectedF2: req.metrics.medianF2,
      verdict,
      subMetrics: [
        { labelEn: "Phoneme Accuracy", labelEs: "Precisión fonética", score: accuracy },
        { labelEn: "Fluency", labelEs: "Fluidez", score: fluency },
        { labelEn: "Completeness", labelEs: "Completitud", score: completeness },
      ],
    };
  }
}
