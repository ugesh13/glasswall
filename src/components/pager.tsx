import Link from "next/link";

/** Plain links, so paging works without scripts and every page has its own address. */
export function Pager({ page, more, hrefOf, label }: { page: number; more: boolean; hrefOf: (page: number) => string; label: string }) {
  if (page === 1 && !more) return null;
  return (
    <nav aria-label={label} className="flex items-center gap-3">
      {page > 1 && <Link href={hrefOf(page - 1)} prefetch={false} scroll={false} className="btn btn-small">Previous page</Link>}
      {more && <Link href={hrefOf(page + 1)} prefetch={false} scroll={false} className="btn btn-small">Next page</Link>}
      <p className="text-sm text-muted">Page {page}</p>
    </nav>
  );
}
