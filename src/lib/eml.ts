const base64 = (text: string): string => btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(""));
const oneLine = (text: string): string => text.replace(/[\r\n]+/g, " ").trim();

/** An e-mail as a file that Outlook, Apple Mail and Thunderbird open. "X-Unsent" makes Outlook show it as a
 *  draft. Line breaks in a header would start a new header, so there are none. */
export function emlOf(mail: { to: string | null; subject: string; body: string }): string {
  const subject = oneLine(mail.subject);
  return [
    ...(mail.to ? [`To: ${oneLine(mail.to)}`] : []),
    `Subject: ${/^[\x20-\x7e]*$/.test(subject) ? subject : `=?UTF-8?B?${base64(subject)}?=`}`,
    "X-Unsent: 1",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64(mail.body.replace(/\r?\n/g, "\r\n")).replace(/.{76}(?=.)/g, "$&\r\n"),
    "",
  ].join("\r\n");
}

/** Opens the mail program of the person who clicks. It never holds the address of an office. */
export const mailtoOf = (mail: { to: string | null; subject: string; body: string }): string =>
  `mailto:${mail.to ? encodeURIComponent(mail.to).replace("%40", "@") : ""}?subject=${encodeURIComponent(oneLine(mail.subject))}&body=${encodeURIComponent(mail.body.replace(/\r?\n/g, "\r\n"))}`;
