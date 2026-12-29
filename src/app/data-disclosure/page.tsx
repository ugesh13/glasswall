import type { Metadata } from "next";
import { Policy } from "@/components/policy";
import { TableScroll } from "@/components/table-scroll";

export const metadata: Metadata = { title: "Data and services" };

const SERVICES = [
  { name: "Supabase", does: "Database and login", where: "Mumbai, India (ap-south-1)" },
  { name: "Cloudflare", does: "Hosting and delivery of this website", where: "Worldwide network, server code placed near Mumbai" },
  { name: "Anthropic", does: "AI audit of the complaint and closure text", where: "Used only when an audit is not already saved and live audits are switched on" },
];

export default function Disclosure() {
  return (
    <Policy title="Data and services" intro="All cases, people, departments and numbers in this demo are synthetic.">
      <section><h2>Where the data comes from</h2>
        <p>Our own generator made the 1,500 cases. The sentences were written with an AI model from situations we listed, and a script filled in places, dates and numbers. The structure imitates CPGRAMS-style grievance records. It is not CPGRAMS data and has no connection to any government system.</p>
      </section>
      <section><h2>What this data cannot show</h2><p>It cannot show how real departments behave, or how well the audit would work on real complaints. Time limits per department are our own simulation rules, not official ones.</p></section>
      <section><h2>Services we use</h2>
        <TableScroll name="Services that process data"><table className="table">
          <caption className="sr-only">Services that process data for this website</caption>
          <thead><tr><th scope="col">Service</th><th scope="col">What it does</th><th scope="col">Where</th></tr></thead>
          <tbody>{SERVICES.map((s) => <tr key={s.name}><th scope="row" className="!text-base !text-text">{s.name}</th><td>{s.does}</td><td className="text-muted">{s.where}</td></tr>)}</tbody>
        </table></TableScroll>
      </section>
      <p>There are no advertising or analytics providers. Do not enter personal data: text you type may be sent to the services above.</p>
    </Policy>
  );
}
