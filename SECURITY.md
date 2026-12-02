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
5. **Still open:** account **2FA is OFF** — enable it at Settings → Password and authentication.
6. **Review visibility** — Settings → Danger Zone. Keep public only if the infrastructure
   details here (IPs, hostnames, paths) are meant to be public; otherwise make it private.

## Rotation log — what to track for every credential

Record one row per credential, but **never the secret value itself**:

| Date | Credential | Where it lives | Machines using it | Action taken | Verified |
|------|------------|----------------|-------------------|--------------|----------|
| 2026-11-30 | OpenRouter/OmniRoute key | OmniRoute gateway (not repo) | all gateway clients | scrubbed from git + Drive | yes |
| 2026-11-30 | PolyStrata key | PolyStrata server | PolyStrata clients | scrubbed from git + Drive | yes |
| 2026-11-30 | NVIDIA NIM key | NVIDIA account | local scripts | scrubbed from git + Drive | yes |
| 2026-12-01 | GitHub OAuth (GCM) | Windows Credential Manager | this PC | revoked + re-authorized | yes |
| 2026-12-01 | OpenRouter key | OmniRoute gateway connection | all gateway clients | new key `omniroute-2026-12` installed; old `openrouter-key` deleted; gateway request verified | yes |
| pending | PolyStrata key | PolyStrata server | PolyStrata | **revoke + reissue** | no |
| pending | NVIDIA NIM key | NVIDIA account | local scripts | **revoke + reissue** | no |

For each new rotation, note: the credential's name, the system that issues it, every machine or
config that holds it, the date, and how you verified the old one stopped working. Store the new
secret only in the encrypted vault or the service's own config — never in this table.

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
