import type { Metadata } from "next";
import { Policy } from "@/components/policy";
import { CONTACT } from "@/lib/site";
import { CONSENT_VERSION } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <Policy title="Terms of use" version={CONSENT_VERSION} intro="This is a demonstration only. All cases and people are synthetic. Only the Bengaluru reality check shows real public counts.">
      <section><h2>What you may not do</h2><ul><li>Submit real complaints or personal data.</li><li>Write about real people or real departments.</li><li>Try to disrupt the service.</li></ul></section>
      <section><h2>What we do not promise</h2><p>There is no warranty. We may reset or remove the service at any time.</p></section>
      <section><h2>The AI audit</h2><p>The audit is an automated opinion about text. It is not evidence of fact, and it cannot see whether work was done.</p></section>
      <section><h2>Flags</h2><p>A flag on a department, officer or zone is a reason to look, not a finding of wrongdoing. All of them are invented.</p></section>
      <section><h2>Law</h2><p>The law of India applies, with courts at {CONTACT.city}. We may update these terms and will then change the version date.</p></section>
    </Policy>
  );
}
