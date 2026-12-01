# SECRETS — Rotation & vault checklist

## Status

The old `project-status.md` was synced to Google Drive with **plaintext credentials**.
It has been replaced in the hub by `redacted/project-status.md`. Assume the originals are compromised.

## Secrets that were exposed (do NOT paste values here)

| # | Secret | Where it appeared | Action |
|---|--------|-------------------|--------|
| 1 | VPS root console password | `project-status.md` | Rotate in Hostinger console |
| 2 | OpenCode web UI login password | `project-status.md` | Rotate, update container env |
| 3 | OmniRoute dashboard password | `project-status.md` | Rotate in OmniRoute dashboard |
| 4 | OpenRouter API key (partial shown) | `project-status.md`, `AVAILABLE-LLMS.md`, `opencode/cloud.json` | Revoke + issue new key; update gateway only |
| 5 | OpenCode Zen API key (partial shown) | `project-status.md` | Revoke (account out of credits) |
| 6 | GoDaddy account login + password | `project-status.md` | Rotate password, enable 2FA |
| 7 | Encrypted vault passphrase | `project-status.md` | Change passphrase, re-encrypt vault |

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
