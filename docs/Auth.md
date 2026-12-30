# File 11 of 15: docs/Auth.md

*(Authentication flow, roles, JWT, authorization rules. Pairs with Database.md as your document #5.)*

## 1. Principle

This is a **demo-persona** system, not a production identity system. Real citizen identity (mobile OTP, DigiLocker, Aadhaar-based eKYC) is cut. We still do authorization properly, because that is where real systems fail: roles are enforced at the route layer **and** at the database layer (RLS).

## 2. Roles

| Role | Can | Cannot |
|---|---|---|
| `citizen` | File complaints, read own complaints, answer info requests, confirm/reject closures, reopen once | See other citizens' data, see any officer actions except the timeline |
| `officer` | Read department cases (assigned + unassigned), assign to self, hand off (same dept), request info, submit closure, override audit with justification | Set `resolved_confirmed`, read other departments, see integrity panel |
| `supervisor` | Everything an officer can, plus reassign anywhere in dept, acknowledge escalations | Cross-department access |
| `admin` | Time machine, sweep, integrity panel, reset (only if `DEMO_MODE`), read all | Verify on behalf of a citizen |
| `anon` | Read **public views** only | Everything else |

## 3. Login flow (server-side)

1. `/login` shows persona buttons. Each button submits a **server action** `demoLogin(personaKey)`.
2. Server maps `personaKey` to a seeded email (e.g. `asha@glasswall.invalid`) from a fixed allow-list (`src/lib/auth/personas.ts`). An unknown key signs nobody in.
3. Server calls `supabase.auth.signInWithPassword` with that address and `DEMO_PASSWORD`, using the SSR client (`@supabase/ssr`), so the session lives in HTTP-only cookies.
4. Redirect by role, or back to the page the person came from. The browser never sees `DEMO_PASSWORD`.
5. Logout: server action `signOut()`; clears cookies.
6. If `DEMO_MODE !== 'true'`, `demoLogin` must return 404. (Never ship demo login to a production-like environment.)

## 4. Where the role comes from

- Roles and `department_id` live in the user's **`app_metadata`** (set with the admin API at seed time). **Never** read roles from `user_metadata`, which users can edit.
- `profiles.role` mirrors it for queries and display; the JWT is the authority for RLS.
- Every API route names its roles in one place, the wrapper `route({ who: [...] })` in `src/lib/api/handler.ts`. Pages use `src/lib/auth/guards.ts`. Whether a case belongs to a person is checked in the service, inside the transaction that locks the case.

## 5. Authorization matrix (route layer)

| Action | citizen | officer | supervisor | admin |
|---|---|---|---|---|
| POST /api/complaints | yes | no | no | no |
| GET own complaint | owner only | dept only | dept only | all |
| POST handoff | no | assigned officer only | any in dept | no |
| POST closure | no | **assigned officer only** | assigned only | no |
| POST verify | **filing citizen only** | no | no | no |
| POST admin/* | no | no | no | yes |
| GET /api/public/* | anyone | anyone | anyone | anyone |

Authorization failures return **404** for "exists but not yours" (avoid leaking existence) and **403** for "role not allowed."

## 6. Session and cookie rules

- Cookies: `HttpOnly`, `Secure` (in production), `SameSite=Lax`.
- `middleware.ts` refreshes the session and gates `/citizen`, `/officer`, `/admin` by role. Middleware is a convenience; **route handlers re-check**. Do not rely on middleware alone.
- CSRF: server actions have built-in origin checks; for route handlers that change state, require `Content-Type: application/json` and verify `Origin` matches `NEXT_PUBLIC_SITE_URL`.

## 7. Security tests for auth (must exist)

- Each role hitting each protected route: expected status table-driven test.
- A citizen token calling `/api/admin/*` gets 403.
- Editing `user_metadata.role` in a client-side call does not change authorization.
- `demoLogin` returns 404 when `DEMO_MODE=false`.

---

