import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/page-head";
import { RefSearch } from "@/components/ref-search";
import { refSlug } from "@/lib/format";
import { type Search, searchOf } from "@/lib/public-read";
import { RefNo } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Find a case" };
export const dynamic = "force-dynamic";

export default async function FindCase({ searchParams }: { searchParams: Search }) {
  const { ref } = await searchOf(searchParams);
  const parsed = ref ? RefNo.safeParse(ref) : null;
  if (parsed?.success) redirect(`/case/${refSlug(parsed.data)}`);
  return (
    <div className="wrap">
      <PageHead title="Find a case"><p>Every case has a public page. It shows who held the case and what they did, without names or complaint text.</p></PageHead>
      <RefSearch value={ref?.slice(0, 30)} error={parsed ? "A case number looks like GW/2026/ROA/001272." : undefined} />
    </div>
  );
}
