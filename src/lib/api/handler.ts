import "server-only";
import { z } from "zod";
import type { Session } from "../auth/claims";
import { requireRole } from "../auth/guards";
import { withDb } from "../db";
import type { Db, Tx } from "../db/types";
import { env } from "../env";
import { type Role, TransitionError } from "../state-machine";
import { ApiError, notFound } from "./errors";
import { finishAnyway } from "./keep-alive";
import { type Limit, limitKey, takeToken } from "./limits";

type Params = Record<string, string>;
interface Options<B, R extends readonly Role[] | "anyone"> { who: R; body?: z.ZodType<B>; limit?: Limit; status?: number; demoOnly?: boolean }
interface Context<B, S> { db: Db; session: S; body: B; params: Params; query: URLSearchParams; request: Request; take(tx: Tx, limit: Limit): Promise<void> }
type RouteFn = (request: Request, route: { params: Promise<Params | null | undefined> }) => Promise<Response>;

/** Every route goes through here, so none can forget a check. The order is fixed: origin, demo mode,
 *  sign-in, role, rate limit, body. Answers always carry a request id and are never cached. */
export function route<B = undefined, R extends readonly Role[] | "anyone" = "anyone">(
  options: Options<B, R>,
  work: (ctx: Context<B, R extends "anyone" ? null : Session>) => Promise<unknown>,
): RouteFn {
  return async (request, { params }) => {
    const requestId = `req_${crypto.randomUUID().slice(0, 12)}`;
    const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
      status === 204 ? new Response(null, { status, headers: { "x-request-id": requestId } }) : Response.json(body, { status, headers: { "cache-control": "no-store", "x-request-id": requestId, ...headers } });
    try {
      if (request.method !== "GET") assertSameOrigin(request);
      if (options.demoOnly && !env().DEMO_MODE) throw notFound();
      const session = options.who === "anyone" ? null : await requireRole(...(options.who as readonly Role[]));
      const url = new URL(request.url);
      const take = async (tx: Tx, limit: Limit) => takeToken(tx, await limitKey(limit, clientIp(request), session?.user.id ?? null, env().CRON_SECRET), limit);
      const working = withDb(async (db) => {
        if (options.limit) await db.asApp((tx) => take(tx, options.limit!));
        const body = options.body ? await readBody(request, options.body) : (undefined as B);
        return work({ db, session: session as never, body, params: decodeParams(await params), query: url.searchParams, request, take });
      });
      if (request.method !== "GET") finishAnyway(working);
      const result = await working;
      return reply(options.status ?? 200, { ...(result as object), requestId });
    } catch (err) {
      const e = toApiError(err);
      if (!(err instanceof ApiError)) console.error("request failed", { requestId, path: new URL(request.url).pathname, error: err instanceof Error ? `${err.name}: ${err.message}`.slice(0, 300) : "unknown" });
      const { retryAfter, ...extra } = e.extra;
      return reply(e.status, { error: { code: e.code, message: e.message, ...extra, requestId } }, retryAfter ? { "retry-after": String(retryAfter) } : {});
    }
  };
}

export const clientIp = (request: { headers: Headers }): string => request.headers.get("cf-connecting-ip") ?? "local";

/** vinext sends no params at all for a path without a [segment], where Next.js sends an empty object. */
const decodeParams = (params: Params | null | undefined): Params => Object.fromEntries(Object.entries(params ?? {}).map(([k, v]) => { try { return [k, decodeURIComponent(v)]; } catch { return [k, v]; } }));

/** A page on another site cannot send JSON here with the visitor's cookies: the browser reports where a request came from. */
function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (origin !== env().NEXT_PUBLIC_SITE_URL && origin !== new URL(request.url).origin) throw new ApiError(403, "FORBIDDEN", "Requests must come from this website.");
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ApiError(400, "MALFORMED", "Send JSON.");
}

const MAX_BODY = 32_768;
/** Reads at most MAX_BODY bytes. The rest of a larger request is never taken into memory. */
async function readText(request: Request): Promise<string> {
  const reader = (request.body as ReadableStream<Uint8Array> | null)?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "", size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel().catch(() => {});
      throw new ApiError(400, "MALFORMED", "The request is too large.");
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

async function readBody<B>(request: Request, schema: z.ZodType<B>): Promise<B> {
  const text = await readText(request);
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new ApiError(400, "MALFORMED", "The request is not valid JSON."); }
  return check(schema, json);
}

/** Turns zod's findings into one message per field, the way the forms show them. */
export function check<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) fields[issue.path.join(".") || "form"] ??= issue.message;
  throw new ApiError(422, "VALIDATION_ERROR", Object.values(fields)[0] ?? "Check the form.", { fields });
}

/** An id that is not an id cannot exist, so it is "not found" like any other unknown case. */
export function uuidParam(params: Params, name = "id"): string {
  const parsed = z.uuid().safeParse(params[name]);
  if (!parsed.success) throw notFound();
  return parsed.data;
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof TransitionError) return new ApiError(409, "CONFLICT", "This is not possible at this stage of the case.");
  return new ApiError(500, "INTERNAL", "Something went wrong on our side. Please try again.");
}
