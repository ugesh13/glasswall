import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail } from "@/components/contact";
import { Policy } from "@/components/policy";
import { CONSENT_VERSION } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Privacy notice" };

export default function Privacy() {
  return (
    <Policy title="Privacy notice" version={CONSENT_VERSION} intro="Glass Wall is a hackathon prototype by Team DEV BYTES. It is a demonstration, not a real grievance service.">
      <section><h2>What we store</h2>
        <p>If you use a demo person, we store the complaint text you type, the actions you take, the time, and which version of this notice you accepted. If you name a ward or a neighbourhood, we store that too. We do not ask for a name, phone number, address or ID number. <strong>Please do not enter any.</strong></p>
      </section>
      <section><h2>Calls to the helpline</h2>
        <p>On the page <a href="/call" className="link">Call</a> your browser turns your speech into text. Chrome sends the sound to Google for that, under Google&apos;s terms. We never receive or store sound.</p>
        <p>We store what was said as text once you have agreed at the start of the call, without e-mail addresses and long numbers. It is deleted after 7 days, or sooner with a demo reset. A complaint that you file by voice is kept like any other complaint. Your secret code is not stored.</p>
      </section>
      <section><h2>Why</h2><p>Only to run the demonstration.</p></section>
      <section><h2>Who sees it</h2>
        <p>The team, and the services listed under <Link href="/data-disclosure" className="link">data and services</Link>. Other visitors who choose the same demo person can see what you typed. Public pages show only numbers, codes and fixed wording, never your text.</p>
      </section>
      <section><h2>Cookies</h2>
        <p>Only essential cookies, and no analytics or advertising trackers:</p>
        <ul><li>A login cookie, set when you choose a demo person. It ends when you log out.</li><li><span className="num">gw_device</span>, a random number for this browser, set when you submit a closure, answer one or call the helpline. It lets the system notice an officer who confirms their own work, and a caller who reports the same problem twice. We store only a hash of it, and the cookie expires after 30 days.</li></ul>
      </section>
      <section><h2>How we limit misuse</h2><p>To limit the number of requests, we count them per network. We store only a salted hash of the network address, never the address itself.</p></section>
      <section><h2>How long</h2><p>Demo data is deleted within 30 days of the hackathon result, or sooner on request. A demo reset also removes everything that visitors typed.</p></section>
      <section><h2>Your rights</h2><p>You can see, download and delete what a demo person typed on the page “My complaints”. You can also ask us to do it, or withdraw your consent: <ContactEmail />. For complaints, see the <Link href="/grievance" className="link">grievance contact</Link>.</p></section>
      <section><h2>Children</h2><p>This site is for people aged 18 and over.</p></section>
    </Policy>
  );
}
