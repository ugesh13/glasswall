import type { Metadata } from "next";
import Link from "next/link";
import { FileForm } from "@/components/forms/file-form";
import { Ready } from "@/components/forms/ready";
import { PageHead } from "@/components/page-head";
import { pageSession } from "@/lib/auth/guards";
import { withDb } from "@/lib/db";
import { wardLabel } from "@/lib/directory/wards";
import { listWards } from "@/lib/services/directory";
import { listDepartments } from "@/lib/services/reads";

export const metadata: Metadata = { title: "File a complaint" };
export const dynamic = "force-dynamic";

const NEXT = [
  { title: "The clock starts at once", text: "The time limit is fixed when you file. Passing the case to another officer does not reset it." },
  { title: "You can see who holds it", text: "Every change of officer is recorded with a reason. The public sees the holder and the hours, never your text." },
  { title: "If it is late, it moves up by itself", text: "A supervisor at 100% of the time, the department head at 150%, the nodal officer at 200%." },
  { title: "You decide when it is fixed", text: "The department can only claim it. You have 7 days to say yes or no." },
];

export default async function NewComplaint() {
  const { claims } = await pageSession("/citizen/new", "citizen");
  const { departments, wards } = await withDb((db) => db.asUser(claims, async (tx) => ({ departments: await listDepartments(tx), wards: (await listWards(tx)).map(wardLabel) })));
  return (
    <div className="wrap">
      <PageHead title="File a complaint" />
      <div className="grid items-start gap-x-16 gap-y-14 lg:grid-cols-[1.6fr_1fr]">
        <Ready><FileForm departments={departments} wards={wards} /></Ready>
        <aside aria-labelledby="next" className="grid gap-5 lg:sticky lg:top-32">
          <h2 id="next" className="text-lg">What happens next</h2>
          <ol className="grid gap-5">{NEXT.map((n) => <li key={n.title}><h3 className="text-base font-medium">{n.title}</h3><p className="text-muted">{n.text}</p></li>)}</ol>
          <p><Link href="/how-it-works" className="link">How it works in detail</Link></p>
        </aside>
      </div>
    </div>
  );
}
