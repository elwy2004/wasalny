import { ExploreType } from "@/components/explore/ExploreType";

/** Listed so the store apps can ship these screens as files. */
export function generateStaticParams(): { type: string }[] {
  return ["metro", "microbus", "bus", "monorail", "lrt", "brt", "train"].map((type) => ({ type }));
}

export default async function ExploreTypePage({ params }: { params: Promise<{ type: string }> }) {
  return <ExploreType type={(await params).type} />;
}
