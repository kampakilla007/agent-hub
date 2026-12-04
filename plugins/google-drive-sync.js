import { $ } from "bun";
import { homedir } from "os";
import { join } from "path";

const isWindows = process.platform === "win32";
const SCRIPT = isWindows
  ? join(homedir(), "agent-hub", "scripts", "google-drive-sync.ps1")
  : join(homedir(), "agent-hub", "scripts", "google-drive-sync.sh");

async function runDriveAction(action) {
  try {
    const result = isWindows
      ? await $`powershell.exe -NoProfile -ExecutionPolicy Bypass -File ${SCRIPT} -Action ${action}`.quiet()
      : await $`bash ${SCRIPT} ${action}`.quiet();
    const out = result.stdout.toString().trim();
    if (out) console.log(out);
  } catch (error) {
    console.error(`[google-drive-sync] ${action} failed:`, error.message ?? error);
  }
}

export const GoogleDriveSync = async () => {
  return {
    event: async ({ event }) => {
      // Check the Drive-backed project layout when a session starts.
      // agent-hub-sync.js still handles the git pull/push side.
      if (event.type === "session.created") {
        await runDriveAction("verify");
      }

      // On idle, confirm every project is saved into Google Drive.
      if (event.type === "session.idle") {
        await runDriveAction("save");
      }
    },
  };
};
