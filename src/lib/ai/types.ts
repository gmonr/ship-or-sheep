import { AcousticMetrics } from "@/lib/audio/formant-tracker";
import { SpeakerCalibration } from "@/data/vowels";

export interface AssessmentRequest {
  referenceText: string;
  chapterSlug: string;
  targetIpa: string;
  contrastIpa: string;
  targetVowelId?: string;
  acousticProfile: string;
  metrics: AcousticMetrics;
  calibration?: SpeakerCalibration;
  /** Optional base64-encoded WAV/WebM audio when sending to Azure Speech */
  audioBase64?: string;
  audioMimeType?: string;
}

export interface SubMetric {
  labelEn: string;
  labelEs: string;
  score: number;
}

export interface AssessmentResult {
  provider: "azure-speech" | "local-acoustic";
  /** Overall 0–100 closeness score */
  closenessScore: number;
  accuracyScore: number;
  fluencyScore: number;
  contrastClarityScore: number;
  detectedF1?: number | null;
  detectedF2?: number | null;
  subMetrics: SubMetric[];
  verdict: "nailed" | "close" | "drift";
  rawDetails?: string;
}

export interface CoachingRequest {
  referenceText: string;
  targetIpa: string;
  contrastIpa: string;
  chapterTitle: string;
  spanishTrapEn: string;
  spanishTrapEs: string;
  cueEn: string;
  cueEs: string;
  assessment: AssessmentResult;
  metrics: AcousticMetrics;
}

export interface CoachingFeedback {
  provider: "gemini-flash" | "local-coach";
  headlineEn: string;
  headlineEs: string;
  tipEn: string;
  tipEs: string;
  mouthAdjustmentEn: string;
  mouthAdjustmentEs: string;
}

export interface PronunciationAssessmentAdapter {
  readonly id: "azure-speech" | "local-acoustic";
  readonly name: string;
  isConfigured(): boolean;
  assess(req: AssessmentRequest): Promise<AssessmentResult>;
}

export interface CoachingFeedbackAdapter {
  readonly id: "gemini-flash" | "local-coach";
  readonly name: string;
  isConfigured(): boolean;
  generateCoaching(req: CoachingRequest): Promise<CoachingFeedback>;
}

export interface ProviderStatus {
  azureConfigured: boolean;
  geminiConfigured: boolean;
  activeAssessmentProvider: "azure-speech" | "local-acoustic";
  activeCoachProvider: "gemini-flash" | "local-coach";
  geminiModel: string;
}
