import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Notice, PageHead } from "@/components/page-head";
import { Person, PersonaButton } from "@/components/forms/persona-button";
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
/** The two sides of every case, each with the place it stands for. */
const SIDES = [
  { title: "The people who live there", photo: "lane-lit", roles: ["citizen"] },
  { title: "The department", photo: "assembly", roles: ["officer", "supervisor", "admin"] },
] as const;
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
      <PageHead title="Choose who you want to be"><p>Demo personas. All cases and people are synthetic. No real accounts, and no password needed.</p></PageHead>
      {error && <div className="pb-6"><Notice tone="breach" role="alert" icon={<Icon name="alert" />}>{ERRORS.get(error) ?? FAILED}</Notice></div>}
      <div className="grid gap-16">
        <div className="grid gap-6">
          <form action={demoLogin} className="grid items-start gap-6 lg:grid-cols-2">
            <input type="hidden" name="next" value={next ?? ""} />
            {SIDES.map((side) => (
              <section key={side.title} aria-label={side.title} className="side">
                <div className="side-photo"><img src={`/photo/${side.photo}.webp`} alt="" width={1600} height={1200} /><h2 className="text-lg">{side.title}</h2></div>
                <ul className="divide-y divide-line">
                  {PERSONAS.filter((p) => (side.roles as readonly string[]).includes(p.role)).map((p) => <li key={p.key}><PersonaButton value={p.key} name={p.name} role={ROLE[p.role]!} does={p.does} /></li>)}
                  {side.photo === "lane-lit" && <li><Link href="/scoreboard" className="person"><Person name="Anyone" role="No login" does="Sees every case and every department, without names" /><Icon name="eye" size={18} /></Link></li>}
                  {side.photo === "lane-lit" && <li><a href="/call" className="person"><Person name="Caller" role="No login" does="Reports by voice, and says later if it was fixed" /><Icon name="phone" size={18} /></a></li>}
                </ul>
              </section>
            ))}
          </form>
        </div>
        <section aria-labelledby="path" className="grid gap-x-12 gap-y-5 lg:grid-cols-[1.4fr_1fr]">
          <h2 id="path" className="text-xl lg:col-span-2">See the whole idea in five steps</h2>
          <ol className="grid list-decimal content-start gap-3 pl-5 marker:font-semibold marker:text-action">{PATH.map((t) => <li key={t} className="pl-2">{t}</li>)}</ol>
          <div className="grid content-start gap-3">
          <p className="text-sm text-muted">Playing both sides in one browser? Then the system may mark the case as “confirmed from the officer&apos;s device”. That is the safeguard at work. Use a second browser for the citizen to avoid it.</p>
          <p className="text-sm text-muted">Logging in sets an essential cookie. Closing or judging a case sets a second one that recognises this browser. No tracking. <Link href="/privacy" className="link">Privacy notice</Link></p>
          </div>
        </section>
      </div>
    </div>
  );
}
