/** Photographs the film for everyone who reads the story without motion, for link previews and for the page background.
 *  Run it after a change to the film, while `pnpm dev` is running:  pnpm exec tsx scripts/film-stills.ts */
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { toProgress } from "../src/components/film/script";

const SHOTS = { closed: 1.86, audit: 2.66, look: 3.86, rejected: 4.62, proven: 5.74 } as const;
const base = process.env.BASE ?? "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }), desk = await browser.newPage();
/** The browser shrinks and packs the pictures, so no extra tool is needed. */
const save = async (file: string, png: string, width: number, height: number, quality: number) => {
  const packed = await desk.evaluate(`(async () => {
    const image = new Image();
    image.src = ${JSON.stringify(png)};
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = ${width}; canvas.height = ${height};
    const g = canvas.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(image, 0, 0, ${width}, ${height});
    return canvas.toDataURL("image/${file.endsWith("jpg") ? "jpeg" : "webp"}", ${quality});
  })()`) as string;
  writeFileSync(`public/film/${file}`, Buffer.from(packed.split(",")[1]!, "base64"));
};
await page.goto(`${base}/`, { waitUntil: "load" });
await page.waitForSelector(".film[data-ready]");
await page.addStyleTag({ content: "header, .film-beats, .film-shade, .film-rail { visibility: hidden !important }" });
await page.waitForTimeout(4500);
const shoot = async (beat: number, clip: { x: number; y: number; width: number; height: number }) => {
  await page.evaluate((p) => { const f = document.querySelector(".film")!.getBoundingClientRect(); window.scrollTo(0, p * (f.top + scrollY + f.height - innerHeight)); }, toProgress(beat));
  await page.waitForTimeout(2200);
  return `data:image/png;base64,${(await page.screenshot({ clip })).toString("base64")}`;
};
for (const [name, beat] of Object.entries(SHOTS)) await save(`${name}.webp`, await shoot(beat, { x: 580, y: 145, width: 860, height: 645 }), 1200, 900, 0.8);
await page.addStyleTag({ content: ".film-beats, .film-shade { visibility: visible !important } .film-words .btn, .film-words .text-sm { display: none !important }" });
await save("share.jpg", await shoot(0, { x: 0, y: 72, width: 1440, height: 756 }), 1200, 630, 0.86);
// The blurred night city behind the wall also lies behind the glass panels of every page.
await save("city.webp", await page.evaluate(`import("/src/components/wall/city.ts").then((m) => m.paintCity().soft.toDataURL("image/png"))`) as string, 960, 600, 0.72);
await browser.close();
