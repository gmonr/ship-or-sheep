import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CHAPTERS, getChapterBySlug } from "@/data/curriculum";
import { ChapterStudio } from "@/components/ChapterStudio";

export function generateStaticParams() {
  return CHAPTERS.map((chapter) => ({ slug: chapter.slug }));
}

export default async function ChapterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const chapter = getChapterBySlug(slug);

  if (!chapter) {
    return (
      <div className="surface-card rounded-3xl p-6 text-center">
        <h1 className="font-display text-2xl font-semibold">Chapter not found</h1>
        <p className="mt-2 text-sm text-[#57534E]">
          That pronunciation chapter does not exist.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-[#0F5C6E] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Chapters
        </Link>
      </div>
    );
  }

  return <ChapterStudio chapter={chapter} />;
}
