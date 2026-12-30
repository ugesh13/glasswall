import { writeFileSync } from "node:fs";
import { hindiReview } from "./lib/hindi";

/** pnpm hindi: writes docs/hindi-review.md anew. Corrections in the old file are lost, so copy them first. */
writeFileSync("docs/hindi-review.md", hindiReview());
console.log("docs/hindi-review.md written");
