import {
  CoachingFeedback,
  CoachingFeedbackAdapter,
  CoachingRequest,
} from "./types";

/**
 * Pluggable Google Gemini Flash bilingual EN/ES pronunciation coaching adapter.
 * Activated automatically when GEMINI_API_KEY is set in .env.local.
 */
export class GeminiCoachAdapter implements CoachingFeedbackAdapter {
  readonly id = "gemini-flash" as const;
  readonly name = "Gemini Flash Bilingual Coach";

  private apiKey: string | undefined;
  private model: string;

  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY?.trim();
    this.model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  getModel(): string {
    return this.model;
  }

  async generateCoaching(req: CoachingRequest): Promise<CoachingFeedback> {
    if (!this.isConfigured()) {
      throw new Error("Gemini Flash adapter is not configured.");
    }

    const prompt = [
      "You are an encouraging, precise General American English pronunciation coach specializing in native Spanish speakers.",
      `Phrase practiced: "${req.referenceText}"`,
      `Chapter: ${req.chapterTitle} (${req.targetIpa} vs ${req.contrastIpa})`,
      `Assessment score: ${req.assessment.closenessScore}/100 (verdict: ${req.assessment.verdict})`,
      req.metrics.medianF1 && req.metrics.medianF2
        ? `Acoustic measurements: median F1=${req.metrics.medianF1}Hz, F2=${req.metrics.medianF2}Hz, voiced duration=${req.metrics.voicedDurationMs}ms.`
        : `Acoustic measurements: centroid=${req.metrics.spectralCentroidHz}Hz, onsetSharpness=${req.metrics.onsetSharpness}.`,
      "Return ONLY valid JSON with exact keys: headlineEn, headlineEs, tipEn, tipEs, mouthAdjustmentEn, mouthAdjustmentEs.",
      "Keep each field concise (1-2 warm, actionable mobile-friendly sentences) with specific tongue, jaw, and lip cues.",
    ].join("\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey!)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini API HTTP ${res.status}`);
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Empty response from Gemini Flash.");
    }

    const parsed = JSON.parse(rawText) as Partial<CoachingFeedback>;
    return {
      provider: "gemini-flash",
      headlineEn: parsed.headlineEn || `Great work on ${req.targetIpa}!`,
      headlineEs: parsed.headlineEs || `¡Buen trabajo con ${req.targetIpa}!`,
      tipEn: parsed.tipEn || req.cueEn,
      tipEs: parsed.tipEs || req.cueEs,
      mouthAdjustmentEn: parsed.mouthAdjustmentEn || req.cueEn,
      mouthAdjustmentEs: parsed.mouthAdjustmentEs || req.cueEs,
    };
  }
}
