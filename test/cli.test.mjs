import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";

const run = (...args) => promisify(execFile)("node", ["dist/index.js", ...args]);

test("--version prints the package version", async () => {
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  assert.equal((await run("--version")).stdout.trim(), version);
});

test("--help lists the commands", async () => {
  const { stdout } = await run("--help");
  assert.match(stdout, /moreplay doctor/);
  assert.match(stdout, /moreplay install <claude\|codex\|agy>/);
});

test("install: help and usage errors do not invoke a client", async () => {
  assert.match((await run("install", "--help")).stdout, /moreplay install <claude\|codex\|agy>/);
  for (const args of [[], ["unknown"], ["claude", "--nope"]]) {
    await assert.rejects(run("install", ...args), (e) => e.code === 2 && /Usage: moreplay install <claude\|codex\|agy>/.test(e.stderr));
  }
});

test("install claude: registers at user scope and handles client failures", { skip: process.platform === "win32" }, async (t) => {
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "moreplay-install-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const install = () => promisify(execFile)(process.execPath, ["dist/index.js", "install", "claude"], {
    env: { ...process.env, PATH: dir },
  });
  await assert.rejects(install(), (e) => e.code === 1 && /Claude Code CLI not found/.test(e.stderr));

  const fake = join(dir, "claude");
  await writeFile(fake, '#!/bin/sh\nprintf "%s\\n" "$@"\n', { mode: 0o700 });
  const { stdout } = await install();
  assert.deepEqual(stdout.trim().split("\n"), [
    "mcp", "add", "--scope", "user", "moreplay", "--", "npx", "-y", "moreplay",
    "Restart Claude Code, then use /mcp to check the moreplay connection.",
  ]);

  await writeFile(fake, '#!/bin/sh\nprintf "MCP server moreplay already exists\\n" >&2\nexit 1\n');
  await assert.rejects(install(), (e) => e.code === 1 && /already exists/.test(e.stderr) && !/Restart/.test(e.stdout));
});

for (const [client, listArgs, empty, duplicate] of [
  ["codex", "mcp list --json", "[]", '[{"name":"moreplay","enabled":false}]'],
  ["agy", "mcp list", "No MCP servers configured.", "NAME TYPE STATUS COMMAND/URL\nmoreplay stdio disabled other"],
]) {
  test(`install ${client}: adds only when no moreplay entry exists`, { skip: process.platform === "win32" }, async (t) => {
    const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "moreplay-install-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    await writeFile(join(dir, client), `#!/bin/sh\nif [ "$*" = '${listArgs}' ]; then\n  printf '%s\\n' "$MCP_LIST"\nelse\n  printf '%s\\n' "$@"\nfi\n`, { mode: 0o700 });
    const install = (list) => promisify(execFile)(process.execPath, ["dist/index.js", "install", client], {
      env: { ...process.env, PATH: dir, MCP_LIST: list },
    });
    const { stdout } = await install(empty);
    assert.deepEqual(stdout.trim().split("\n").slice(0, -1), ["mcp", "add", "moreplay", "--", "npx", "-y", "moreplay"]);
    await assert.rejects(install(duplicate), (e) => e.code === 1 && /already exists/.test(e.stderr) && !e.stdout);
    await assert.rejects(install("unrecognized output"), (e) => e.code === 1 && /no changes made/.test(e.stderr) && !e.stdout);
  });
}

test("unknown commands exit with 2", async () => {
  await assert.rejects(run("nope"), (e) => e.code === 2 && /unknown command: nope/.test(e.stderr));
});

test("run: usage errors exit 2; a folder with nothing left after tags exits 1 before touching a device", async () => {
  await assert.rejects(run("run"), (e) => e.code === 2 && /usage: moreplay run/.test(e.stderr));
  await assert.rejects(run("run", "x", "--nope"), (e) => e.code === 2 && /unknown option: --nope/.test(e.stderr));
  await assert.rejects(run("run", "x", "--include-tags"), (e) => e.code === 2 && /--include-tags needs a value/.test(e.stderr));
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "moreplay-"));
  try {
    await writeFile(join(dir, "slow.yaml"), "name: slow\ntags: [slow]\nsteps: []\n");
    await assert.rejects(run("run", dir, "--exclude-tags", "slow"), (e) => e.code === 1 && /no flows to run \(1 found, 1 skipped by tags\)/.test(e.stderr));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
