import { redirect } from "next/navigation";

/** Keeps links shared before route pages moved to ?id=. */
export default async function OldRouteLink({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/explore/route?id=${encodeURIComponent(decodeURIComponent((await params).id))}`);
}
