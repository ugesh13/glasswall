/** Same places and heights as the finished page, so nothing jumps when it arrives.
 *  Only for the signed-in areas: a page with this placeholder needs JavaScript to show its text and always answers 200,
 *  so the public pages do without it. */
export function PageLoading({ rows = 6 }: { rows?: number }) {
  return (
    <div className="wrap" role="status" aria-label="Loading">
      <div className="band mb-12 grid gap-4 pt-14 pb-12"><div className="skeleton h-11 w-3/5" /><div className="skeleton h-7 w-2/5" /></div>
      <div className="skeleton mb-10 h-32 rounded-lg" />
      <div className="grid gap-px overflow-hidden rounded-lg">{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-14 rounded-none" />)}</div>
    </div>
  );
}
