import type { Metadata } from "next";
import Link from "next/link";
import { Ready } from "@/components/forms/ready";
import { PageHead } from "@/components/page-head";
import { CallPanel } from "@/components/voice/call-panel";
import { CALL_ACTION, turnstileOf } from "@/lib/api/turnstile";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Call the helpline", description: "Report a problem by voice in the browser, and say later whether it was really fixed. Part of a synthetic demo." };
export const dynamic = "force-dynamic";

const STEPS = [
  "The helpline asks what happened, where, since when, and whether it is dangerous.",
  "It reads everything back. It files the complaint only after you say yes.",
  "You get a case number and a secret code. Write both down.",
  "When the department says the work is done, call again. Your yes or no decides whether the case counts as proven.",
];

export default function Call() {
  return (
    <div className="wrap">
      <PageHead title="Report by voice, and say later if it was fixed"><p>For people who would rather speak than fill in a form. The helpline asks one question at a time. No login needed.</p></PageHead>
      <div className="grid items-start gap-x-14 gap-y-12 lg:grid-cols-[1.45fr_1fr]">
        <div><Ready><CallPanel siteKey={turnstileOf(env())?.siteKey ?? null} action={CALL_ACTION} hindiReviewed={env().VOICE_HI_REVIEWED} /></Ready></div>
        <div className="grid gap-9">
          <section aria-labelledby="how" className="grid gap-3">
            <h2 id="how" className="text-lg">How a call goes</h2>
            <ol className="grid list-decimal gap-2 pl-5 marker:font-semibold marker:text-action">{STEPS.map((s) => <li key={s} className="pl-1">{s}</li>)}</ol>
          </section>
          <section aria-labelledby="number" className="grid gap-2">
            <h2 id="number" className="text-lg">Why there is no number to dial</h2>
            <p>This call runs inside the website. A telephone number in India is given out only after a check of company papers, which a student prototype does not have.</p>
            <p>Nothing here reaches a real authority. In an emergency, dial 112.</p>
          </section>
          <section aria-labelledby="voice" className="grid gap-2">
            <h2 id="voice" className="text-lg">Your voice and your words</h2>
            <p>We never receive or store sound. Your browser turns speech into text. Chrome sends the sound to Google for that. If you do not want this, choose “Type instead”.</p>
            <p>The text of a call is deleted after 7 days. Please do not say real names, phone numbers or addresses. <Link href="/privacy" className="link">Privacy notice</Link></p>
          </section>
          <section aria-labelledby="works" className="grid gap-2">
            <h2 id="works" className="text-lg">What works where</h2>
            <p>Speaking needs a browser with speech recognition, for example Chrome. In Firefox you type or choose the answers, and the rest is the same.</p>
            <p>The languages are English and Hindi. We do not offer Kannada yet, because we could not check how well browsers understand it.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
