"use client";
import { PageHead } from "@/components/page-head";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="wrap" role="alert">
      <PageHead title="This page did not load"><p>The problem is on our side. Nothing you entered was changed.</p>{error.digest && <p className="text-sm">Error code <span className="num">{error.digest}</span></p>}</PageHead>
      <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-main" onClick={reset}>Try again</button><a href="/" className="btn">Go to the start page</a></div>
    </div>
  );
}
