# Repository security

Status: this repository is **public** on GitHub. Treat everything committed here as public,
including its entire history.

## Done

- Exposed API keys removed from all commits with `git filter-repo` and force-pushed.
- Pre-commit secret scanner added at `.githooks/pre-commit`.
- `.gitignore` blocks key/cert/vault file types.

## Enable on every clone (required)

```bash
cd ~/agent-hub
git config core.hooksPath .githooks
```

The hook then blocks commits containing API keys, tokens, private keys, or
`password = ...`-style credentials. It is local to each clone, so every machine must run it.

## GitHub settings (updated 2026-12-01)

1. **Secret scanning: ON.** Repo → Settings → Advanced Security → Secret Protection enabled.
2. **Push protection: ON.** Pushes containing supported secrets are now blocked.
3. **`main` protected.** Classic branch rule `main`: force pushes blocked, deletions blocked,
   and the rule applies to administrators. Temporarily edit the rule for a planned history scrub.
4. **GitHub OAuth credential rotated 2026-12-01.** The Git Credential Manager grant was revoked
   and re-authorized; the stored Windows credential `git:https://github.com` was deleted and
   recreated. No personal access tokens exist on the account.
5. **GitHub account 2FA is ON** (authenticator app, enabled 2026-12-02). Recovery codes: store them in the manager/vault.
6. **Review visibility** — Settings → Danger Zone. Keep public only if the infrastructure
   details here (IPs, hostnames, paths) are meant to be public; otherwise make it private.

## SSH access (2026-12-02)

- Per-machine key enrolled for `LENOVO-G-LAPTOP` on the VPS (`root`) and `jsfai-server` (`jforsyth`).
- `vps_key_moba` is break-glass; remove it from both `authorized_keys` once every machine is enrolled.
- Enrollment/revocation guide: `_hub/SSH-KEYS.md`.

## Rotation log — what to track for every credential

Record one row per credential, but **never the secret value itself**:

| Date | Credential | Where it lives | Machines using it | Action taken | Verified |
|------|------------|----------------|-------------------|--------------|----------|
| 2026-11-30 | OpenRouter/OmniRoute key | OmniRoute gateway (not repo) | all gateway clients | scrubbed from git + Drive | yes |
| 2026-11-30 | PolyStrata key | PolyStrata server | PolyStrata clients | scrubbed from git + Drive | yes |
| 2026-11-30 | NVIDIA NIM key | NVIDIA account | local scripts | scrubbed from git + Drive | yes |
| 2026-12-01 | GitHub OAuth (GCM) | Windows Credential Manager | this PC | revoked + re-authorized | yes |
| 2026-12-01 | OpenRouter key | OmniRoute gateway connection | all gateway clients | new key `omniroute-2026-12` installed; old `openrouter-key` deleted; gateway request verified | yes |
| 2026-12-02 | PolyStrata key | jsfai-server `strata-dsv4-ud-iq2_xxs.json` + OmniRoute connection | all gateway clients | new key set on server, service restarted, gateway connection updated; old key 401, new key 200, gateway chat OK | yes |
| 2026-12-04 | NVIDIA NIM key | NVIDIA account → **OmniRoute provider connection only** | none directly (gateway reaches `integrate.api.nvidia.com`) | old key `JSFSTUDIO` (`nvapi-…Y5E`) deleted in the NVIDIA dashboard; new key `omniroute-2026-12` created, added to OmniRoute as connection `nvidia-nim-omniroute-2026-12`; live `/models` catalog imported (68 `nvidia/*` ids); chat through the gateway returns 200 | yes — `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` and `nvidia/z-ai/glm-5.3-flash` both replied `OK` |
| 2026-12-02 | VPS root password | VPS `/etc/shadow` (console / Hostinger VNC only) | VPS | generated locally, set over SSH with `chpasswd`; value never printed or written to disk; saved to user's password manager, clipboard cleared | yes — clipboard value re-checked against the shadow hash (yescrypt `$y$`), MATCH |
| 2026-12-02 | OmniRoute dashboard password | OmniRoute auth | dashboard users | changed in Settings → Security; UI confirmed success | yes |
| 2026-12-02 | GoDaddy account password | GoDaddy | registrar | password rotated + 2FA handled (user confirmed) | yes |

For each new rotation, note: the credential's name, the system that issues it, every machine or
config that holds it, the date, and how you verified the old one stopped working. Store the new
secret only in the encrypted vault or the service's own config — never in this table.

## Account 2FA status (2026-12-02)

- **OmniRoute dashboard:** ON (authenticator app, 10 recovery codes left — store them in the manager/vault).
- **GoDaddy:** password rotated and 2FA handled (user confirmed).
- **GitHub:** ON — authenticator app (verified 2026-12-02); recovery codes belong in the manager/vault.

## Local plaintext cleanup (2026-12-02)

- Redacted 21 hard-coded key occurrences from local guides (`Documents\Default Project\*.md`,
  `Downloads\local-llms-via-omniroute.md`, `Downloads\ryzenservercmd's.txt`,
  `.config\opencode\models.md`). `AVAILABLE-LLMS.md` was already redacted.
- Redacted `Downloads\project-status.md`: VPS root password, OmniRoute dashboard password,
  GoDaddy login. All three have since been rotated (2026-12-02).
- **VPS file cleanup (2026-12-04):** `/root/opencode-server/omniroute-pw.txt` deleted (held the dead
  dashboard password; nothing referenced it). `/root/opencode-server/.env` was world-readable
  (`644`) and holds two **live** passwords (`INITIAL_PASSWORD`, `OPENCODE_SERVER_PASSWORD` — the
  OpenCode web UI login) → set to `600`. Those two still need rotating independently; rotating
  means editing that `.env` and recreating the `opencode-server` container.
- Root password rotation does not affect SSH: `PasswordAuthentication no`,
  `PermitRootLogin prohibit-password`. Per-machine keys keep working; `vps_key_moba` was untouched.
- The gateway access key in `opencode.jsonc` is service config, not documentation. Keep it out of
  docs and chat; rotate it only with a coordinated update of every agent's config.
- **Gateway key consumers** (all must be updated together when it rotates):
  `opencode.jsonc` on each machine, and `/root/.hermes/.env`
  (`HERMES_CUSTOM_127_0_0_1_20128_FE9AFA17_API_KEY`) on the VPS. See `_hub/HERMES.md`.
- **Per-key isolation:** agents use named gateway keys rather than the shared one where possible
  (`opencode-windows`, `opencode-windows-local`, `opencode-macbook`, and `ops` for the OPS page).
  Revoking one key does not disturb the others, so a compromise can be contained to a single app.
- `/opt/ops/.env` on the VPS holds only the `ops` gateway key (mode `600`, root-owned). It is the
  last gateway consumer added; revoke the `ops` key in the dashboard and drop a new one there if
  that key is ever exposed. See `_hub/OPS.md`.
- `/etc/cloudflared/token` on the VPS holds the `jsfvps` tunnel credential (mode `600`,
  root-owned), used by the `cloudflared` unit via `--token-file` so it never appears in `ps`.
  It grants the ability to run that tunnel — rotate it in the Cloudflare dashboard
  (Tunnels → `jsfvps` → Rotate token) if it ever leaks. See `_hub/OPS.md`.
- Drive was not mounted on this PC during the cleanup, so verify `_hub` copies separately once it is.

## Still required after the leak

- Revoke/rotate the exposed keys. Removing them from git does not revoke them.
- Other clones: `git fetch origin && git reset --hard origin/main` (or re-clone) so the old
  history is gone locally too.
- Do not sync the `.git` directory through Google Drive/Dropbox; it preserves old blobs.
  Keep Drive for project files and GitHub for history.

## If a secret is committed again

1. Revoke it immediately.
2. Scrub history (`git filter-repo --replace-text`), force-push, and reset other clones.
3. Ask GitHub Support to purge the dangling commit if it must disappear immediately.
