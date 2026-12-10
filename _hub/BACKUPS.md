# Backups

What is backed up, where the copies live, and how to restore. Read `AGENTS.md` rule 3:
large data belongs on a real disk, not in git.

## 1. Forgejo (VPS → cbitlab) — ✅ live

Forgejo on the VPS (`vmi3533121`) stores all repos + its SQLite DB. Because the DB uses a
write-ahead log, a plain file copy is **not** safe; the backup uses `forgejo dump`, which
produces one consistent archive (repos + DB + `app.ini`).

| | |
|---|---|
| Script (VPS) | `/usr/local/bin/forgejo-backup.sh` |
| Schedule | `/etc/cron.d/forgejo-backup` — daily 03:30 (root) |
| Local copy | `/var/backups/forgejo/forgejo-<ts>.tar.gz` (kept 28) |
| Remote copy | `ubuntu-cbitlab` `jsfadmin@100.104.15.122:/home/jsfadmin/backups/forgejo/` (kept 28) |
| Log | `/var/log/forgejo-backup.log` |
| Size | ~26 MB per dump; ~<1 GB for 28 days |

The dump is written **outside** the data directory inside a throwaway path and copied out, so
archives never nest or include each other. Each run verifies the archive with `tar tzf` before
uploading.

Manual run:

```bash
ssh vps-ts /usr/local/bin/forgejo-backup.sh
ssh vps-ts 'tail -5 /var/log/forgejo-backup.log'
ssh vps-ts 'ssh jsfadmin@100.104.15.122 "ls -lh ~/backups/forgejo/"'
```

Restore (sketch): stand up Forgejo, stop it, `forgejo restore` the archive into place (see
`forgejo restore --help`), start it, then clone repos to rebuild working copies. **A live restore
test has not been done yet** — that is the next step to make this backup trustworthy.

## 2. Whole VPS → external 1 TB drive on cbitlab — 📋 planned

Goal: a second physical location for the entire VPS, so losing the provider's disk is survivable.

Facts:

- VPS root disk is 774 GB but only **~60 GB actually used** (`/var` 56 GB, much of it Docker
  build cache; `/opt` 377 MB, `/root` 4 GB).
- cbitlab already has `jsfadmin` + SSH + Tailscale, and the VPS can log in to it.
- `restic` is installed on the VPS (0.18.1).

Plan: mount the external drive on cbitlab (ext4, e.g. `/srv/vps-backup`), then run
`restic` from the VPS over SFTP to that mount. Restic gives encrypted, deduplicated,
incremental snapshots and single-file restores — better than a raw disk image.

```bash
# on the VPS, once the drive is mounted on cbitlab
export RESTIC_PASSWORD=...            # store in the broker, never in a repo
restic -r sftp:jsfadmin@100.104.15.122:/srv/vps-backup init
restic -r sftp:jsfadmin@100.104.15.122:/srv/vps-backup backup \
  /etc /root /home /opt \
  /var/lib/docker/volumes /var/spool/cron \
  --exclude-caches --exclude /var/lib/docker/overlay2 \
  --exclude /var/cache --exclude /var/log
```

Then a nightly `restic forget --keep-daily 14 --keep-weekly 8 --keep-monthly 12 --prune`.

Notes:

- **Do not** image the 774 GB virtual disk. 60 GB of files is enough to rebuild from; the base OS
  is one `apt` away.
- Docker images/build cache are excluded and can be rebuilt; volumes and bind-mounted data are
  kept.
- Pre-backup hook: run `forgejo-backup.sh` and any SQLite dumps first, then restic, so DB files
  are consistent.
- Keep the provider's own snapshot (if offered) as a third copy; the external drive protects
  against the provider losing the VM, not against fire/theft at home.

## 3. Existing cbitlab backup volume (not the VPS)

cbitlab already has `/srv/backup` (2.2 TB ext4, 2.1 TB free) with a daily file snapshot and
libvirt VM images (`kali-pentest`, `ubuntu24.04`, `ubuntu-python`). That is separate from the
VPS backup; the external 1 TB drive can be dedicated to the VPS as Jamie asked.

## Open items

- [ ] Mount the external 1 TB drive on cbitlab and point restic at it.
- [ ] Store the restic repo password in the secrets broker (`_hub/SECRET-BROKER.md`).
- [ ] Do one real Forgejo restore test so the dump is proven.
- [ ] Do one real restic restore of a sample file.
