import { AzureSpeechAssessmentAdapter } from "./azure-speech-adapter";
import { GeminiCoachAdapter } from "./gemini-coach-adapter";
import { LocalAcousticAdapter, LocalCoachAdapter } from "./local-acoustic-adapter";
import {
  AssessmentRequest,
  AssessmentResult,
  CoachingFeedback,
  CoachingRequest,
  ProviderStatus,
} from "./types";

export function getProviderStatus(): ProviderStatus {
  const azure = new AzureSpeechAssessmentAdapter();
  const gemini = new GeminiCoachAdapter();

  return {
    azureConfigured: azure.isConfigured(),
    geminiConfigured: gemini.isConfigured(),
    activeAssessmentProvider: azure.isConfigured() ? "azure-speech" : "local-acoustic",
    activeCoachProvider: gemini.isConfigured() ? "gemini-flash" : "local-coach",
    geminiModel: gemini.getModel(),
  };
}

/**
 * Runs pronunciation assessment through Azure Speech if configured (with WAV/audio),
 * gracefully falling back to the Local Acoustic Engine so zero-key setups work immediately.
 */
export async function runPronunciationAssessment(
  req: AssessmentRequest
): Promise<AssessmentResult> {
  const azure = new AzureSpeechAssessmentAdapter();
  const local = new LocalAcousticAdapter();

  if (azure.isConfigured() && req.audioBase64) {
    try {
      return await azure.assess(req);
    } catch (err) {
      console.warn("[ShipOrSheep] Azure Speech unavailable, falling back to Local Acoustic Engine:", err);
    }
  }

  return local.assess(req);
}

/**
 * Runs bilingual coaching through Gemini Flash if configured,
 * falling back cleanly to the Local Bilingual Phonetics Coach.
 */
export async function runBilingualCoaching(
  req: CoachingRequest
): Promise<CoachingFeedback> {
  const gemini = new GeminiCoachAdapter();
  const local = new LocalCoachAdapter();

  if (gemini.isConfigured()) {
    try {
      return await gemini.generateCoaching(req);
    } catch (err) {
      console.warn("[ShipOrSheep] Gemini Flash unavailable, falling back to Local Coach:", err);
    }
  }

  return local.generateCoaching(req);
}
