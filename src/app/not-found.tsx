import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { RefSearch } from "@/components/ref-search";

export default function NotFound() {
  return (
    <div className="wrap">
      <PageHead title="We could not find that"><p>The page or case does not exist, or it is not yours to open.</p></PageHead>
      <div className="grid gap-8"><RefSearch /><p><Link href="/" className="link">Go to the start page</Link></p></div>
    </div>
  );
}
