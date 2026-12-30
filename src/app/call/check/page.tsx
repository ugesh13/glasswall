import type { Metadata } from "next";
import { Ready } from "@/components/forms/ready";
import { PageHead } from "@/components/page-head";
import { CallCheck } from "@/components/voice/call-check";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Test your microphone", description: "Shows whether this browser can speak and listen on the helpline page.", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function CallCheckPage() {
  return (
    <div className="wrap">
      <PageHead title="Can this device talk to the helpline?"><p>Two short tests. Nothing is filed and nothing is stored.</p></PageHead>
      <div className="grid items-start gap-x-14 gap-y-12 lg:grid-cols-[1.45fr_1fr]">
        <Ready><CallCheck hindiReviewed={env().VOICE_HI_REVIEWED} /></Ready>
        <div className="grid gap-9">
          <section aria-labelledby="fails" className="grid gap-3">
            <h2 id="fails" className="text-lg">If something fails</h2>
            <ol className="grid list-decimal gap-2 pl-5 marker:font-semibold marker:text-action">
              <li className="pl-1">Use Chrome on a computer or an Android phone.</li>
              <li className="pl-1">Allow the microphone when the browser asks.</li>
              <li className="pl-1">If it still fails, type your answers. Every question of the helpline can be answered in writing.</li>
            </ol>
            <a href="/call" className="link w-fit">Go to the helpline</a>
          </section>
          <section aria-labelledby="sound" className="grid gap-2">
            <h2 id="sound" className="text-lg">Where the sound goes</h2>
            <p>We receive no sound. Your browser turns it into text. Chrome sends the sound to Google for that. The text of this test stays on your device.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
