import { describe, expect, it } from "vitest";
import { emlOf, mailtoOf } from "@/lib/eml";

const mail = { to: null, subject: "GW/2026/ROA/000123: Pothole, escalated to level 1", body: "Case GW/2026/ROA/000123\n\nWard: Hebbal & more?\nhttps://site.test/case/GW-2026-ROA-000123" };
const parts = (eml: string) => { const [head, ...rest] = eml.split("\r\n\r\n"); return { head: head!.split("\r\n"), body: Buffer.from(rest.join(""), "base64").toString("utf8") }; };

describe("taking an approved e-mail along", () => {
  it("the file is an unsent message with the whole text", () => {
    const { head, body } = parts(emlOf(mail));
    expect(head).toEqual([`Subject: ${mail.subject}`, "X-Unsent: 1", "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64"]);
    expect(body).toBe(mail.body.replaceAll("\n", "\r\n"));
    expect(emlOf(mail).split("\r\n").every((l) => l.length <= 76)).toBe(true);
  });

  it("keeps other scripts, and a line break in the subject cannot add a recipient", () => {
    const { head, body } = parts(emlOf({ to: "team@test.test", subject: "गड्ढा\r\nBcc: office@gov.test", body: "वार्ड ".repeat(60) }));
    expect(head.map((l) => l.split(":")[0])).toEqual(["To", "Subject", "X-Unsent", "MIME-Version", "Content-Type", "Content-Transfer-Encoding"]);
    expect(body).toBe("वार्ड ".repeat(60));
    expect(Buffer.from(/=\?UTF-8\?B\?(.*)\?=/.exec(head[1]!)![1]!, "base64").toString("utf8")).toBe("गड्ढा Bcc: office@gov.test");
  });

  it("the mail link holds subject and text, and no address unless it is the team's own", () => {
    const link = new URL(mailtoOf(mail));
    expect(link.pathname).toBe("");
    expect(link.searchParams.get("subject")).toBe(mail.subject);
    expect(link.searchParams.get("body")).toBe(mail.body.replaceAll("\n", "\r\n"));
    expect(mailtoOf({ ...mail, to: "team@test.test" })).toMatch(/^mailto:team@test\.test\?subject=/);
    expect(mailtoOf({ ...mail, to: "a@b.test?bcc=office@gov.test" })).toMatch(/^mailto:a@b\.test%3Fbcc%3Doffice%40gov\.test\?subject=/);
  });
});
