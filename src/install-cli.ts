import { spawnSync } from "node:child_process";

const USAGE = "Usage: moreplay install <claude|codex|agy>";

export function installCli(args: string[]): number {
  const [client] = args;
  if (args.length === 1 && (client === "--help" || client === "-h")) {
    console.log(USAGE);
    return 0;
  }
  if (args.length !== 1 || (client !== "claude" && client !== "codex" && client !== "agy")) {
    console.error(USAGE);
    return 2;
  }

  const windows = process.platform === "win32";
  const app = client === "claude" ? "Claude Code" : client === "codex" ? "Codex" : "Antigravity";
  // Windows needs cmd.exe to launch npm's .cmd shims. Only fixed arguments reach it.
  const runner = windows ? ["cmd.exe", "/d", "/c", "npx"] : ["npx"];
  const run = (argv: string[], capture = false) => {
    const result = spawnSync(
      windows ? "cmd.exe" : client,
      windows ? ["/d", "/c", client, ...argv] : argv,
      { stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit", encoding: "utf8", timeout: 30_000 },
    );
    const error = result.error as NodeJS.ErrnoException | undefined;
    if (error?.code === "ENOENT" || (windows && result.status === 9009)) {
      console.error(`${app} CLI not found. Install it and make sure \`${client}\` is on PATH, then retry.`);
    } else if (error || result.signal) {
      console.error(`Could not run ${app}: ${error?.message ?? result.signal}`);
    }
    return result;
  };

  // Unlike Claude Code, these clients can replace an existing server on add.
  if (client !== "claude") {
    const list = run(client === "codex" ? ["mcp", "list", "--json"] : ["mcp", "list"], true);
    if (list.status !== 0) return 1;
    let exists: boolean;
    try {
      if (client === "codex") {
        const servers = JSON.parse(list.stdout);
        if (!Array.isArray(servers) || !servers.every((server) => typeof server?.name === "string")) {
          throw new Error("Unexpected server list");
        }
        exists = servers.some((server) => server.name === "moreplay");
      } else {
        const lines = list.stdout.trim().split(/\r?\n/);
        if (lines[0] !== "No MCP servers configured." && !/^NAME\s+TYPE\s+STATUS\s+COMMAND\/URL$/.test(lines[0])) {
          throw new Error("Unexpected server list");
        }
        exists = lines.slice(1).some((line) => /^moreplay\s/.test(line));
      }
    } catch {
      console.error(`Could not read ${app}'s MCP server list; no changes made.`);
      return 1;
    }
    if (exists) {
      console.error(`MCP server moreplay already exists in ${app}; no changes made.`);
      return 1;
    }
  }

  const scope = client === "claude" ? ["--scope", "user"] : [];
  if (run(["mcp", "add", ...scope, "moreplay", "--", ...runner, "-y", "moreplay"]).status !== 0) return 1;
  const check = client === "claude" ? "/mcp" : `\`${client} mcp list\``;
  console.log(`Restart ${app}, then use ${check} to check the moreplay connection.`);
  return 0;
}
