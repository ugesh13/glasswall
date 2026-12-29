/** The smallest database surface the app needs. postgres.js implements it in production and
 *  scripts; PGlite implements it in the integration tests, so the same service code runs in both. */
export interface Tx {
  query<T = Record<string, unknown>>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

export interface Claims {
  sub: string;
  role: "authenticated";
  app_metadata: { role: string; department_id: string | null };
}

export interface Db {
  /** Privileged work, only after an application-level authorization check. */
  asApp<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** Reads with the signed-in person's rights: Row Level Security applies. */
  asUser<T>(claims: Claims, fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** Reads with the public's rights: only the v_public_* views and functions are visible. */
  asAnon<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}

export type Runner = <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;

/** Neither driver can encode a list whose element type it does not know (our enums), and postgres.js
 *  would need an extra query per connection to learn them. So lists are always sent as array literals. */
const encode = (value: unknown): unknown =>
  Array.isArray(value) ? `{${value.map((v) => (v === null ? "NULL" : `"${String(v).replace(/[\\"]/g, "\\$&")}"`)).join(",")}}` : value;

/** Builds the three access levels from one "run this in a transaction" primitive. */
export function makeDb(runRaw: Runner): Db {
  const run: Runner = (fn) => runRaw((raw) => fn({ query: (text, params = []) => raw.query(text, params.map(encode)) }));
  return {
    asApp: (fn) => run(fn),
    asUser: (claims, fn) =>
      run(async (tx) => {
        await tx.query("select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)", [
          JSON.stringify(claims),
        ]);
        return fn(tx);
      }),
    asAnon: (fn) =>
      run(async (tx) => {
        await tx.query("select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true), set_config('role', 'anon', true)");
        return fn(tx);
      }),
  };
}
