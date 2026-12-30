import "server-only";
import { env as bindings } from "cloudflare:workers";
import { env } from "./env";

/** The only place that can send an e-mail. While the site is a demo, the one possible recipient is the team's
 *  own test address (TEST_MAIL_TO). A real office can never get mail from it, whatever the draft says. */
export interface Mail { to: string; subject: string; text: string }
export type Delivery = { sent: true } | { sent: false; reason: string };
export type Transport = (mail: Mail) => Promise<unknown>;
export interface MailRules { demo: boolean; testAddress: string | null; transport: Transport | null }

export async function deliver(rules: MailRules, mail: { officeAddress: string | null; subject: string; text: string }): Promise<Delivery> {
  if (!rules.transport) return { sent: false, reason: "No mail service is connected to this website. Take the text along with one of the buttons." };
  if (rules.demo && !rules.testAddress) return { sent: false, reason: "This is a demo, so no real office gets mail, and no test address is set." };
  const to = rules.demo ? rules.testAddress : mail.officeAddress;
  if (!to) return { sent: false, reason: "This office has no public e-mail address." };
  try {
    await rules.transport({ to, subject: rules.demo ? `[Demo] ${mail.subject}` : mail.subject, text: mail.text });
    return { sent: true };
  } catch (err) {
    console.error("mail not sent", { error: err instanceof Error ? err.name : "unknown" });
    return { sent: false, reason: "The mail service did not accept the message." };
  }
}

/** Cloudflare Email Service, if the Worker has the binding EMAIL and a sender address. It needs a domain of our
 *  own, which the account does not have, so this path has never run (docs/BLOCKERS.md). */
export function mailRules(): MailRules {
  const e = env();
  const service = (bindings as unknown as { EMAIL?: { send(m: { from: string; to: string; subject: string; text: string }): Promise<unknown> } }).EMAIL;
  const from = e.MAIL_FROM;
  return { demo: e.DEMO_MODE, testAddress: e.TEST_MAIL_TO, transport: service && from ? (m) => service.send({ from, ...m }) : null };
}

/** What the pages need to know about it. */
export const mailState = (): { testAddress: string | null; connected: boolean } => { const r = mailRules(); return { testAddress: r.testAddress, connected: r.transport !== null }; };
