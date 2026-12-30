import "server-only";
import { waitUntil } from "cloudflare:workers";

/** Cloudflare stops a request when the visitor closes the page. Work that changes something must still
 *  finish: a closure without its audit would leave the case half-way (docs/BUGS-30DEC.md, number 13). */
export const finishAnyway = (work: Promise<unknown>): void => waitUntil(work.catch(() => {}));
