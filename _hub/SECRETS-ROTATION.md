# SECRETS — Rotation & vault checklist

## Status

The old `project-status.md` was synced to Google Drive with **plaintext credentials**.
It has been replaced in the hub by `redacted/project-status.md`. Assume the originals are compromised.

## Secrets that were exposed (do NOT paste values here)

| # | Secret | Where it appeared | Action |
|---|--------|-------------------|--------|
| 1 | VPS root console password | `project-status.md` | **Done 2026-12-02** — rotated over SSH with `chpasswd`; new value only in the user's password manager; verified against `/etc/shadow` |
| 2 | OpenCode web UI login password | `project-status.md` | Pending — lives in `/root/opencode-server/.env` (now mode `600`); rotate there and recreate the container |
| 3 | OmniRoute dashboard password | `project-status.md` | **Done 2026-12-02** — changed in Settings → Security; update `~/opencode-server/omniroute-pw.txt` if scripts still use it |
| 4 | OpenRouter API key (partial shown) | `project-status.md`, `AVAILABLE-LLMS.md`, `opencode/cloud.json` | **Done 2026-12-01** — new key `omniroute-2026-12` in gateway, old key deleted |
| 5 | OpenCode Zen API key (partial shown) | `project-status.md` | Pending — revoke (account out of credits) |
| 6 | GoDaddy account login + password | `project-status.md` | **Done 2026-12-02** — password rotated; 2FA handled (user confirmed) |
| 7 | Encrypted vault passphrase | `project-status.md` | Pending — change passphrase, re-encrypt vault |
| 8 | PolyStrata backend key | `AVAILABLE-LLMS.md`, local guides | **Done 2026-12-02** — rotated on jsfai-server + gateway; old key returns 401 |
| 9 | NVIDIA NIM key | `AVAILABLE-LLMS.md` | **Done 2026-12-04** — old key `JSFSTUDIO` deleted in NVIDIA dashboard, new `omniroute-2026-12` added to OmniRoute only; old key revoked |

**2026-12-02:** local plaintext copies in `Documents\Default Project`, `Downloads`, and
`.config\opencode\models.md` were redacted (21 key occurrences), plus the credentials in
`Downloads\project-status.md`. Values were not written to any synced file.

## Vault procedure (owner only, on a trusted machine)

1. Open the existing encrypted vault file locally.
2. Change its passphrase (item 7) and re-encrypt.
3. Store the rotated values for items 1–7 in the vault.
4. Store ONLY a reference like `vault://vps/root_password` in shared files.
5. Never upload the vault file or its passphrase to Drive/git/chat.

## After rotation

* Mark each item done here with a date (no secret values).
* Delete stale unredacted copies from local Downloads after confirming the redacted hub copy is sufficient.
* Ask the other agent to refresh any config that still embeds old keys.

## Prevention

* `_hub/AGENTS.md` rule 2: no secrets in synced files.
* Run a secret scan before any upload:
  `git grep -nE "sk-[A-Za-z0-9]|password|passphrase|api[_-]?key" -- .` and manually verify matches are placeholders.
* Use placeholders (`omniroute`, `REDACTED`) in all shared config.
