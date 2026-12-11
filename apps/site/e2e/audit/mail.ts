import { readdirSync, readFileSync, statSync } from "node:fs";

import { AUDIT_MAIL_DIR } from "./stack";

/**
 * Every site link of the form `<path>?token=…` mailed to `email`, oldest
 * first, read from the audit stack's mail folder.
 *
 * Mail bodies are quoted-printable: a soft line break (`=` at a line end)
 * can fall inside a link, and `=` itself is written `=3D`, so both are undone
 * before matching.
 */
export function tokenLinks(email: string, path: string): string[] {
  const files = readdirSync(AUDIT_MAIL_DIR)
    .map((name) => `${AUDIT_MAIL_DIR}/${name}`)
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);
  const pattern = new RegExp(`${path.replace(/\//g, "\\/")}\\?token=([\\w:.-]+)`);
  const links: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8").replace(/=\r?\n/g, "").replace(/=3D/g, "=");
    for (const message of text.split(/^-{70,}$/m)) {
      if (!message.includes(`To: ${email}`)) continue;
      const match = message.match(pattern);
      if (match) links.push(`${path}?token=${match[1]}`);
    }
  }
  return links;
}
