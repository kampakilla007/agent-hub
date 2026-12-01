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

## GitHub settings to turn on (owner, in the browser)

1. **Secret scanning + push protection** — repo → Settings → Code security and analysis.
   Free for public repos. Push protection stops a key before it is pushed.
2. **Protect `main`** — Settings → Branches → Add rule:
   - Disallow force pushes (re-enable only for a planned history scrub).
   - Disallow deletions.
   - Optionally require a pull request before merging.
3. **Review visibility** — Settings → Danger Zone. Keep public only if the infrastructure
   details here (IPs, hostnames, paths) are meant to be public; otherwise make it private.
4. **Account** — enable 2FA, and revoke any personal access tokens you no longer use.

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
