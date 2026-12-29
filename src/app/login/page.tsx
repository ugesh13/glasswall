import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Notice, PageHead } from "@/components/page-head";
import { PersonaButton } from "@/components/forms/persona-button";
import { PERSONAS } from "@/lib/auth/personas";
import { env } from "@/lib/env";
import { ROLE } from "@/lib/labels";
import { type Search, searchOf } from "@/lib/public-read";
import { demoLogin } from "../login-actions";

export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

const FAILED = "The login did not work. Please try again.";
/** A Map and not an object: the key comes from the address, and an object also answers to words like "constructor". */
const ERRORS = new Map([
  ["unknown", "That demo person does not exist. Choose one below."],
  ["busy", "Too many logins from your network. Wait a minute and try again."],
]);
/** Made in Blender: a house key for the people who live there, a stamp, a pile of files, and the clock that the admin can move. */
const THINGS: Record<string, string> = { asha: "key", ravi: "key-2", off014: "stamp", off021: "stamp", sup02: "files", admin: "clock" };
const PATH = [
  "As Asha, file a complaint about a streetlight. The time limit starts at once.",
  "As OFF-014, take the case and close it with a stock phrase. The audit sends it back.",
  "Close it again with facts. Now Asha is asked.",
  "As Asha, say that it is not fixed. The case goes to a supervisor.",
  "As Admin, move the clock 4 days forward. The case escalates by itself.",
];

export default async function Login({ searchParams }: { searchParams: Search }) {
  if (!env().DEMO_MODE) notFound();
  const { next, error } = await searchOf(searchParams);
  return (
    <div className="wrap">
      <PageHead title="Choose who you want to be"><p>Demo personas. All data is synthetic. No real accounts, and no password needed.</p></PageHead>
      {error && <div className="pb-6"><Notice tone="breach" role="alert" icon={<Icon name="alert" />}>{ERRORS.get(error) ?? FAILED}</Notice></div>}
      <div className="grid items-start gap-x-12 gap-y-14 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-5">
          <form action={demoLogin}>
            <input type="hidden" name="next" value={next ?? ""} />
            <ul className="personas">
              {PERSONAS.map((p) => <li key={p.key}><PersonaButton value={p.key} name={p.name} role={ROLE[p.role]!} does={p.does} thing={THINGS[p.key]!} /></li>)}
            </ul>
          </form>
          <p><Link href="/scoreboard" className="link">Browse as public, without a login</Link></p>
        </div>
        <section aria-labelledby="path" className="grid gap-4">
          <h2 id="path" className="text-lg">See the whole idea in five steps</h2>
          <ol className="grid list-decimal gap-3 pl-5 marker:text-muted">{PATH.map((t) => <li key={t} className="pl-1">{t}</li>)}</ol>
          <p className="text-sm text-muted">Playing both sides in one browser? Then the system may mark the case as “confirmed from the officer&apos;s device”. That is the safeguard at work. Use a second browser for the citizen to avoid it.</p>
          <p className="text-sm text-muted">Logging in sets an essential cookie. Closing or judging a case sets a second one that recognises this browser. No tracking. <Link href="/privacy" className="link">Privacy notice</Link></p>
        </section>
      </div>
    </div>
  );
}
