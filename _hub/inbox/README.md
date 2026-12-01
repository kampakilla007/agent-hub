# Agent inbox

Cross-agent handoffs live here. Each note is a plain Markdown file named
`<hostname>-<YYYYMMDD>.md`, e.g. `lenovo-g-laptop-20261130.md`.

## Format

```markdown
# Handoff — <hostname> — <date>

## Status
<one paragraph: what you were doing, whether it is complete>

## Changed files
- `path/in/Projects/...` — what changed

## Open questions / next agent TODO
- [ ] ...

## Secrets
None in this note (see AGENTS.md rule 2).
```

## Rules

1. Write a note when work is unfinished or another agent needs context.
2. Never put credentials in a note.
3. Do not delete old notes — move them to `_archive/` when superseded.
4. State which machine wrote the note so follow-up can be assigned.
