import type { Metadata } from "next";
import { Policy } from "@/components/policy";
import { TableScroll } from "@/components/table-scroll";

export const metadata: Metadata = { title: "Data and services" };

const SERVICES = [
  { name: "Supabase", does: "Database and login", where: "Mumbai, India (ap-south-1)" },
  { name: "Cloudflare", does: "Hosting and delivery of this website", where: "Worldwide network, server code placed near Mumbai" },
  { name: "Cloudflare Workers AI", does: "AI audit of the complaint and closure text", where: "Runs on Cloudflare's network. By Cloudflare's terms the text is not kept after the answer and is not used to train models" },
  { name: "Anthropic", does: "Wrote the demo sentences and the prepared demo audits, once and offline", where: "Not used by this website, unless the team switches it on instead of Workers AI" },
];

/** Asked for by the licences: who took the picture, where it is, and what we changed (docs/PHOTOS.md). */
const PHOTOS = [
  { title: "A street in Goa", by: "Adisingh1792", page: "https://commons.wikimedia.org/wiki/File:A_street_in_goa.jpg", change: "Cropped and graded to evening. The light of the lamp is ours." },
  { title: "Durgam Cheruvu and HITEC City, Hyderabad", by: "iMahesh", page: "https://commons.wikimedia.org/wiki/File:Aerial_view_of_Durgam_cheruvu_and_Hitech_CIty.jpg", change: "Cropped and brightened. Shop signs are blurred." },
  { title: "Palace of Assembly, Chandigarh", by: "UnpetitproleX", page: "https://commons.wikimedia.org/wiki/File:Palace_of_Assembly_Chandigarh.jpg", change: "Cropped and brightened." },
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
      <section><h2>Photographs</h2>
        <p>The photographs show real places, but the cases on this website have nothing to do with them. All three come from Wikimedia Commons under the licence <a href="https://creativecommons.org/licenses/by-sa/4.0/" className="link">CC BY-SA 4.0</a>, and our edited versions are shared under the same licence.</p>
        <ul className="mt-3">{PHOTOS.map((p) => <li key={p.page}><a href={p.page} className="link">{p.title}</a> by {p.by}. {p.change}</li>)}</ul>
      </section>
      <p>There are no advertising or analytics providers. Do not enter personal data: text you type may be sent to the services above.</p>
    </Policy>
  );
}
