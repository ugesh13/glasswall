"use client";
import type Lenis from "lenis";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { STATUS_OF_WALL } from "@/components/wall/legend";
import type { Pane } from "@/components/wall/static-wall";
import { refSlug } from "@/lib/format";
import { BEATS, SCREENS, toBeat, toProgress, wordsAt } from "./script";
import type { Stage } from "./stage";

/** The same condition as in film.css. Everyone else reads the story as a normal page with pictures. */
const PLAYS = "(prefers-reduced-motion: no-preference) and (min-height: 30rem)";
/** Where the words of each beat can be read best. */
const REST = [0, 1.75, 2.72, 3.75, 4.72, 5.72, 7] as const;

export interface Beat { name: string; tone: "proven" | "unproven" | "breach" | "info" | "quiet"; content: ReactNode }

/** The story of one streetlight. The text is ordinary HTML that is always there; the canvas behind it is decoration. */
export function Film({ panes, beats, still }: { panes: readonly Pane[]; beats: readonly Beat[]; still: ReactNode }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), list = useRef<HTMLOListElement>(null);
  const stage = useRef<Stage | null>(null), smooth = useRef<Lenis | null>(null), latest = useRef(panes);
  const router = useRouter();
  const [off, setOff] = useState(false);
  const [ready, setReady] = useState(false);
  const [here, setHere] = useState(0);
  const [tip, setTip] = useState<{ pane: Pane; x: number; y: number } | null>(null);

  useEffect(() => { latest.current = panes; stage.current?.update(panes); }, [panes]);

  /** Scroll position at which the film ends. It starts at the top of the page. */
  const length = useCallback(() => {
    const box = root.current!.getBoundingClientRect();
    return box.top + window.scrollY + box.height - (canvas.current?.clientHeight ?? window.innerHeight);
  }, []);
  const go = useCallback((index: number) => {
    const top = toProgress(REST[index]!) * length();
    if (smooth.current) smooth.current.scrollTo(top, { duration: 1.6 }); else window.scrollTo({ top, behavior: "smooth" });
  }, [length]);

  useEffect(() => {
    const plays = matchMedia(PLAYS);
    const quit = new AbortController();
    let gone = false;
    const words = () => [...(list.current?.children ?? [])] as HTMLElement[];
    const show = (beat: number) => {
      let best = 0;
      words().forEach((li, i) => {
        const seen = wordsAt(beat, i);
        if (seen > 0.5) best = i;
        li.style.opacity = seen.toFixed(3);
        li.style.transform = `translate3d(0, ${((beat < i + 0.5 ? 1 : -1) * (1 - seen) * 22).toFixed(1)}px, 0)`;
        li.toggleAttribute("data-here", seen > 0.6);
      });
      setHere(best);
    };
    const rest = () => { for (const li of words()) { li.style.opacity = li.style.transform = ""; li.removeAttribute("data-here"); } };
    const follow = () => stage.current?.seek(toBeat(window.scrollY / Math.max(1, length())));
    const stop = () => {
      smooth.current?.destroy(); smooth.current = null;
      stage.current?.dispose(); stage.current = null;
      setReady(false); setTip(null); rest();
    };
    const fail = () => { stop(); setOff(true); };
    const start = async () => {
      const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
      if (saving || latest.current.length === 0) return fail();
      try {
        const [{ createStage }, { default: Smooth }, pictures] = await Promise.all([
          import("./stage"), import("lenis"), import("@/components/wall/act").then(({ loadWall }) => loadWall(window.innerWidth < 900, quit.signal)), document.fonts.load("700 48px 'Public Sans'"),
        ]);
        if (gone || stage.current || !plays.matches || !canvas.current) return Object.values(pictures).forEach((t) => t.dispose());
        stage.current = createStage(canvas.current, {
          panes: latest.current,
          pictures,
          measure: () => {
            const top = canvas.current!.getBoundingClientRect().top;
            const text = Math.min(...words().map((li) => li.querySelector<HTMLElement>(".film-words")!.offsetTop));
            return { head: (document.querySelector("header")?.getBoundingClientRect().height ?? 0) - Math.max(0, top), text };
          },
          onReady: () => setReady(true),
          onBeat: show,
          onHover: (pane, x, y) => setTip(pane && { pane, x, y }),
          onPick: (pane) => router.push(`/case/${refSlug(pane.refNo)}`),
          onLost: fail,
        });
        stage.current.seek(toBeat(window.scrollY / Math.max(1, length())), true);
        smooth.current = new Smooth({ autoRaf: true, lerp: 0.11 });
      } catch { if (!gone) fail(); }
    };
    const change = () => { if (plays.matches) void start(); else stop(); };
    const idle = window.setTimeout(change, 60);
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    plays.addEventListener("change", change);
    return () => {
      gone = true;
      quit.abort();
      window.clearTimeout(idle);
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      plays.removeEventListener("change", change);
      stop();
    };
  }, [router, length]);

  return (
    <section ref={root} className="film" data-film={off ? "off" : undefined} data-ready={ready || undefined} aria-label="How a closed case becomes a proven one" style={{ "--screens": SCREENS + 1 } as React.CSSProperties}>
      <div className="film-stage">
        <canvas ref={canvas} className="film-canvas" aria-hidden="true" />
        <div className="film-shade" aria-hidden="true" />
        <ol ref={list} className="film-beats">
          {beats.map((beat, i) => (
            <li key={beat.name} data-first={i === 0 || undefined} onFocus={(e) => { if (stage.current && !e.currentTarget.hasAttribute("data-here") && e.target.matches(":focus-visible")) go(i); }}>
              <div className="wrap film-row">
                <div className="film-words">{beat.content}</div>
                <div className="film-still" aria-hidden="true">{i === 0 || i === BEATS.length - 1 ? still : <img src={`/photo/film-${BEATS[i]!.id}.webp`} alt="" width={1200} height={900} loading="lazy" decoding="async" />}</div>
              </div>
            </li>
          ))}
        </ol>
        <nav className="film-rail" aria-label="Parts of the story">
          <ol>{beats.map((beat, i) => <li key={beat.name}><button type="button" className={`tone-${beat.tone}`} aria-label={beat.name} title={beat.name} aria-current={here === i ? "step" : undefined} onClick={() => go(i)} /></li>)}</ol>
        </nav>
        {tip && (
          <div className="glass film-tip" aria-hidden="true" style={{ left: Math.max(8, tip.x - 90), top: tip.y + 22 }}>
            <span className="num block font-medium">{tip.pane.refNo}</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[2px]" style={{ background: STATUS_OF_WALL[tip.pane.state].fill }} />{STATUS_OF_WALL[tip.pane.state].label}</span>
          </div>
        )}
      </div>
    </section>
  );
}
