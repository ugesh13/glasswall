import type { Metadata } from "next";
import { ContactEmail } from "@/components/contact";
import { Policy } from "@/components/policy";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = { title: "Grievance contact" };

export default function Grievance() {
  return (
    <Policy title="Grievance contact" intro="For problems with this website: privacy, content, accessibility or security. We cannot help with real complaints about public services.">
      <dl className="window sm:grid-cols-2 [&_dt]:text-sm [&_dt]:text-muted">
        <div><dt>Name</dt><dd>{CONTACT.name}</dd></div><div><dt>Role</dt><dd>Grievance officer, Team DEV BYTES</dd></div>
        <div><dt>Email</dt><dd className="break-words"><ContactEmail /></dd></div><div><dt>Answer time</dt><dd>We confirm receipt within 48 hours and aim to answer within 15 days.</dd></div>
      </dl>
      <p>For a security problem, please write “SECURITY” in the subject line.</p>
    </Policy>
  );
}
