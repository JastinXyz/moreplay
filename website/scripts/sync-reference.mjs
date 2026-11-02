// docs/reference/*.md is the source: it ships in the npm package and `flow help` serves it.
// Copy it into the site, turning the first "# Title" into frontmatter. The README's GIFs too.
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "..", "docs", "reference");
const to = join(root, "src", "content", "docs", "reference");

await rm(to, { recursive: true, force: true });
await mkdir(to, { recursive: true });
for (const file of (await readdir(from)).filter((f) => f.endsWith(".md"))) {
  const text = await readFile(join(from, file), "utf8");
  const match = text.match(/^# (.+)\n+/);
  if (!match) throw new Error(`${file}: expected a "# Title" first line`);
  const body = text.slice(match[0].length);
  await writeFile(join(to, file), `---\ntitle: ${JSON.stringify(match[1])}\n---\n\n${body}`);
}

// The demo GIFs live next to the README; serve them from public/ instead of keeping two copies.
const media = join(root, "public", "media");
await mkdir(media, { recursive: true });
for (const gif of ["demo.gif", "replay.gif"]) await copyFile(join(from, "..", gif), join(media, gif));
