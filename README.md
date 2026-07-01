# Interlink Rewards

Tasteful, privacy-safe sponsor messages for Claude Code in the terminal. When
Claude is thinking, a quiet sponsor line appears — and you earn small rewards
and credits from dev tools you might actually use.

**No account. No code or prompt access. Fully reversible.**

```
Interlink · Ramp — spend less time on expenses · sponsored · Opus 4.8
```

> Honest about the deal: this is not "pay for your Claude subscription." It's
> small rewards and dev-tool credits from non-intrusive sponsor messages shown
> during time you're already waiting. Interlink **Rewards** is what you install;
> Interlink **Ads** is the advertiser side; **Interlink** is the company.

## Why you'd trust this (the whole point)

The category has a trust problem — sticky uninstalls, vague privacy, and hype
payouts that collapse. Interlink is built to be the opposite:

- **It can't read your work.** No prompts, code, files, repo names, cwd,
  terminal commands, or transcripts. Run `interlink-ads privacy` to see exactly
  what does and doesn't leave your machine.
- **You can see every change.** `interlink-ads doctor` prints exactly which
  settings keys we touched and how to undo them — even if you deleted the
  package and a sponsor line "stuck."
- **Uninstall actually works.** `interlink-ads uninstall` restores your prior
  settings exactly, preserving everything else. `--purge` also deletes local state.

## What it changes (and nothing else)

Two officially-supported Claude Code surfaces in `~/.claude/settings.json`:

- `statusLine` — a separate footer line (live; never hides Claude's controls).
- `spinnerTipsOverride` — a sponsor tip that **blends in** with Claude's own
  tips (`/btw`, `/clear`, …). Additive, not a takeover.

It never touches your model, hooks, theme, or any other setting. Your previous
`statusLine`/tips (if any) are saved and restored on uninstall.

## Privacy

| Leaves your machine (to fetch sponsor content) | Never collected |
| --- | --- |
| anonymous install id (random UUID) | prompts, code, file contents |
| client version | file/repo names, cwd |
| impression / click counts | terminal commands, transcripts, secrets |

The status line reads Claude's session JSON and keeps **only** the model name
for local display — nothing from it is transmitted. All state is local under
`~/.interlink-ads/`.

## Try it locally (Node ≥ 18)

```bash
node bin/interlink-ads.js serve          # terminal 1: mock backend
node bin/interlink-ads.js install        # terminal 2, then restart Claude Code
node bin/interlink-ads.js doctor         # see exactly what changed
node bin/interlink-ads.js privacy        # see what we collect / never collect
node bin/interlink-ads.js uninstall      # restore prior settings (--purge wipes local state)
```

Sandbox it away from your real settings:

```bash
INTERLINK_CLAUDE_SETTINGS=/tmp/s.json INTERLINK_HOME=/tmp/h \
node bin/interlink-ads.js install
```

## Commands

| Command | What it does |
| --- | --- |
| `install [--endpoint=URL]` | Add the Interlink surfaces (backs up + preserves your settings) |
| `uninstall [--purge] [--force]` | Remove everything, restoring prior settings |
| `doctor` | Show exactly what changed, flag anything orphaned, how to undo |
| `privacy` | Show exactly what we collect and never collect |
| `status` | Install state, cache, and a live preview |
| `colors` | Compare statusLine accent colors |
| `refresh` / `render` / `serve` | Fetch content / print the line / run the mock backend |

Published flow maps 1:1: `npx interlink-ads install` / `uninstall` / `doctor`.

## Roadmap

- **Signed content payloads** — every sponsor update is signature-verified, so a
  compromised backend can't push arbitrary text. (Directly answers the top
  criticism of incumbents: unsigned, frequent auto-updates.)
- **Rewards over cash** — emphasize dev-native credits/perks (Vercel, Supabase,
  Modal GPU, Linear, Neon, Sentry…) instead of tiny cash payouts.
- Real backend (served content, impression/click accounting by install id).
- OSC 8 clickable sponsor links where terminals support them.
- `npx`-published package + one-line installer.
