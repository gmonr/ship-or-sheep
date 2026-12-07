import { NextRequest, NextResponse } from "next/server";
import { getChapterBySlug } from "@/data/curriculum";
import {
  runBilingualCoaching,
  runPronunciationAssessment,
} from "@/lib/ai/registry";
import { AssessmentRequest } from "@/lib/ai/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<AssessmentRequest> & {
      targetSide?: "A" | "B";
    };

    if (!body.referenceText || !body.chapterSlug || !body.metrics) {
      return NextResponse.json(
        { error: "Missing required fields: referenceText, chapterSlug, metrics." },
        { status: 400 }
      );
    }

    const chapter = getChapterBySlug(body.chapterSlug);
    const side = body.targetSide === "B" ? "B" : "A";
    const targetSound = chapter ? (side === "A" ? chapter.soundA : chapter.soundB) : undefined;
    const contrastSound = chapter ? (side === "A" ? chapter.soundB : chapter.soundA) : undefined;

    const assessReq: AssessmentRequest = {
      referenceText: body.referenceText,
      chapterSlug: body.chapterSlug,
      targetIpa: body.targetIpa || targetSound?.ipa || "/ɪ/",
      contrastIpa: body.contrastIpa || contrastSound?.ipa || "/iː/",
      targetVowelId: body.targetVowelId ?? targetSound?.vowelId,
      acousticProfile: body.acousticProfile || targetSound?.acousticProfile || "lax-short",
      metrics: body.metrics,
      calibration: body.calibration,
      audioBase64: body.audioBase64,
      audioMimeType: body.audioMimeType,
    };

    const assessment = await runPronunciationAssessment(assessReq);
    const coaching = await runBilingualCoaching({
      referenceText: assessReq.referenceText,
      targetIpa: assessReq.targetIpa,
      contrastIpa: assessReq.contrastIpa,
      chapterTitle: chapter?.title ?? "Pronunciation Drill",
      spanishTrapEn: chapter?.spanishTrapEn ?? "",
      spanishTrapEs: chapter?.spanishTrapEs ?? "",
      cueEn: targetSound?.cueEn ?? "Exaggerate the target mouth position clearly.",
      cueEs: targetSound?.cueEs ?? "Exagera ligeramente la posición de la boca para el sonido objetivo.",
      assessment,
      metrics: assessReq.metrics,
    });

    return NextResponse.json({ assessment, coaching });
  } catch (err) {
    console.error("[POST /api/assess] error:", err);
    return NextResponse.json(
      { error: "Unable to complete pronunciation assessment." },
      { status: 500 }
    );
  }
}
