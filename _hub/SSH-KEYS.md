# SSH keys — per-machine access

**Policy:** one key per machine. Only the public key is shared. Private keys never leave the
machine and are never copied between machines. `vps_key_moba` is break-glass only and should be
removed once every machine has its own key.

## Enrolled

| Machine | Key comment | Enrolled | Access |
|---|---|---|---|
| LENOVO-G-LAPTOP | `LENOVO-G-LAPTOP` | 2026-12-02 | VPS `root`, jsfai `jforsyth` |
| AW-PC2025 | `AW-PC2025` | 2026-12-07 | VPS `root`, jsfai `jforsyth`; cbitlab + kali **pending** |
| vmi3533121 (VPS) | `root@vmi3533121` | 2026-12-04 | jsfai `jforsyth` — pulls `ops-host-status` JSON for the OPS page |
| break-glass | `vps_key_moba` | legacy | VPS + jsfai — retire after enrollment |

**Pending:** the second home server at `10.10.40.23` is not on Tailscale and has no key
enrolled yet. Once it is reachable, generate a key there and add it to the OPS monitoring
per `_hub/OPS.md`.

**Pending (AW-PC2025):** `ubuntu-cbitlab` (`100.104.15.122`) and `kali-pentest`
(`100.96.32.49`) run sshd but rejected the existing keys — enroll the `AW-PC2025` public key
from a session that can log in (password for cbitlab, console for kali):

```bash
# from AW-PC2025, prompts for the remote password
type %USERPROFILE%\.ssh\id_ed25519_aw-pc2025.pub | ssh jforsyth@100.104.15.122 "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

For kali (key-only), paste the same one-liner in its console/Proxmox shell, or run it there
with `ssh-copy-id` from whatever host already has access.

## Add a machine

On the **new machine**, generate a key (no passphrase, so agents can use it unattended):

### Windows

```powershell
ssh-keygen -t ed25519 -a 100 -C "$env:COMPUTERNAME"
Get-Content "$env:USERPROFILE\.ssh\id_ed25519.pub"
```

### macOS / Linux

```bash
ssh-keygen -t ed25519 -a 100 -C "$(hostname)"
cat ~/.ssh/id_ed25519.pub
```

Send **only** the `ssh-ed25519 AAAA... comment` line. Public keys are safe to paste in chat or
email; the private file (`id_ed25519`) must never be sent.

From an already-enrolled machine:

```bash
ssh vps "mkdir -p ~/.ssh && chmod 700 ~/.ssh && echo '<PUBLIC_KEY>' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
ssh jsfai "mkdir -p ~/.ssh && chmod 700 ~/.ssh && echo '<PUBLIC_KEY>' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
```

## Test from the new machine

```bash
ssh -i ~/.ssh/id_ed25519 root@89.117.23.163 hostname
ssh -i ~/.ssh/id_ed25519 jforsyth@100.125.73.21 hostname
```

Optional `~/.ssh/config`:

```
Host vps
    HostName 89.117.23.163
    User root
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes

Host jsfai
    HostName 100.125.73.21
    User jforsyth
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
```

Then it is just `ssh vps` or `ssh jsfai`.

## Revoke a machine

```bash
ssh vps "sed -i '/MACHINE-COMMENT/d' ~/.ssh/authorized_keys"
ssh jsfai "sed -i '/MACHINE-COMMENT/d' ~/.ssh/authorized_keys"
```

No password change and no effect on other machines.

## Notes

- **Pace your connections.** sshd runs the default `MaxStartups 10:30:100`: once ten
  unauthenticated connections are open it drops ~30% of new ones at random, which shows up as
  `kex_exchange_identification: read: Connection reset`. Batch remote work into a single `ssh`
  call instead of looping many quick connections.
- The VPS root password is for the Hostinger console / recovery only. SSH is key-only
  (`PasswordAuthentication no`, `PermitRootLogin prohibit-password`). Rotating the root password
  does not affect any enrolled key.
- Do not share the root password with a new machine; enroll its public key instead.
- If a private key is ever copied to another machine, treat it as shared and rotate it.
