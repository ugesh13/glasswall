import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { HOME } from "@/lib/auth/personas";
import { getSession } from "@/lib/auth/session";
import { ROLE } from "@/lib/labels";

export const metadata: Metadata = { title: "Not for your role", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Forbidden() {
  const session = await getSession();
  return (
    <div className="wrap">
      <PageHead title="This page is for another role">
        <p>{session ? `You are logged in as ${ROLE[session.user.role]?.toLowerCase()}. Choose another demo person to open it.` : "Log in with a demo person who may open it."}</p>
      </PageHead>
      <div className="flex flex-wrap gap-3"><Link href="/login" className="btn btn-main">Choose another person</Link>{session && <Link href={HOME[session.user.role]} className="btn">Go to my start page</Link>}</div>
    </div>
  );
}
