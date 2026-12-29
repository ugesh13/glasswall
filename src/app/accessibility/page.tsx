import type { Metadata } from "next";
import Link from "next/link";
import { Policy } from "@/components/policy";

export const metadata: Metadata = { title: "Accessibility" };

export default function Accessibility() {
  return (
    <Policy title="Accessibility" intro="We aim for WCAG 2.1 level AA. This is our own check, not a certificate.">
      <section><h2>What we did</h2><ul>
        <li>Every page works with the keyboard and shows where you are.</li><li>Every state has an icon and words, never colour alone.</li><li>Charts have a table with the same numbers.</li>
        <li>If you ask your device for less motion, the glass wall stands still.</li>
      </ul></section>
      <section><h2>Known gaps</h2><ul>
        <li>The 3D glass wall on the start page cannot be used with a keyboard. Every case in it can also be opened from the <Link href="/scoreboard" className="link">scoreboard</Link>.</li>
        <li>Wide tables scroll sideways on small screens.</li><li>We tested with automated tools and the keyboard, not yet with screen reader users.</li><li>The site is in English only.</li>
      </ul></section>
      <p>Something does not work for you? Tell us through the <Link href="/grievance" className="link">grievance contact</Link>.</p>
    </Policy>
  );
}
