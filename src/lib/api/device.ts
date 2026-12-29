import "server-only";
import { cookies } from "next/headers";
import { env } from "../env";
import { sha256 } from "./limits";

const NAME = "gw_device";
/** A random number per browser. It lets the integrity check notice a closure that was "confirmed"
 *  from the same browser that submitted it. Only a hash is stored. The cookie notice mentions it. */
export async function deviceHash(): Promise<string> {
  const jar = await cookies();
  let id = jar.get(NAME)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = crypto.randomUUID();
    jar.set(NAME, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  return sha256(`${env().CRON_SECRET}:device:${id}`);
}
