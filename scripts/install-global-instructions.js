// Idempotently point every machine's global OpenCode config at the shared
// AGENTS.md in agent-hub. Works with plain Node or Bun, no dependencies.
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ENTRY = "~/agent-hub/AGENTS.md";
const hub = join(homedir(), "agent-hub");
const dir = join(homedir(), ".config", "opencode");
const config = join(dir, "opencode.jsonc");
const template = join(hub, "opencode", "cloud.json");

mkdirSync(dir, { recursive: true });

if (!existsSync(config) && existsSync(template)) {
  copyFileSync(template, config);
  console.log(`Installed shared config template: ${config}`);
}

if (!existsSync(config)) {
  console.log(`SKIP: no config at ${config}`);
  process.exit(0);
}

let text = readFileSync(config, "utf8");

if (text.includes("agent-hub/AGENTS.md")) {
  console.log("OK: shared instructions already configured");
  process.exit(0);
}

const statement = `\n  "instructions": ["${ENTRY}"],`;
if (/"instructions"\s*:/.test(text)) {
  text = text.replace(/"instructions"\s*:\s*\[/, `"instructions": [\n    "${ENTRY}",`);
  console.log("Added shared path to existing instructions array");
} else if (/"\$schema"\s*:/.test(text)) {
  text = text.replace(/^([^\n]*"\$schema"[^\n]*\n)/m, `$1${statement}\n`);
  console.log("Added instructions after $schema");
} else {
  text = text.replace(/^(\s*\{)/, `$1${statement}`);
  console.log("Added instructions after opening brace");
}

writeFileSync(config, text, "utf8");
console.log(`OK: all agents now load ${ENTRY}`);
