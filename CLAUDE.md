# Magma and Ice — agent notes

Browser co-op puzzle platformer (two heroes: Уголёк/magma, Льдинка/ice), inspired by the childhood fire-and-water games but original (no Fireboy & Watergirl names, art or levels — that IP belongs to Oslo Albet). Live at https://kronarub.github.io/magma-and-ice/. UI language: Russian. Current state and open decisions: `PROGRESS.md` — read it first.

## Hard constraints
- Static GitHub Pages only, no own server. Online = WebRTC P2P via Trystero 0.27 (Nostr signaling, `PREFERRED_RELAYS`), loaded from jsdelivr.
- The whole game is one `index.html` (styles + module script). Extra files: `vendor/qrcode.js`, `routes.js` (bot walkthrough per level, edit together with the level), `brain.js` (bot that plays the dark level knowing only what was lit), `fonts/` (OFL), `manifest.webmanifest`, `icon-*.png`.
- Never commit TURN credentials (the repo is public); they live in the player's localStorage `mi-turn`.
- Bump `const BUILD='YYYY-MM-DD.N'` on every gameplay/network change: players with different builds get a warning.

## Network model (don't break these)
- Each player is authoritative for their own hero; positions go over the unreliable channel `mi-pos` (last 3 positions per packet), events/snapshots over Trystero's reliable channel.
- The host is authoritative for the world (levers, button, platforms, gems, death, win) and sends snapshots at 10 Hz and on change.
- Pushable blocks are the exception: every side simulates them, the pusher sends their position in `mi-pos` packets, the host wins conflicts and corrects resting blocks by snapshot (`bx`).
- `S.ep` = level attempt number; stale messages from another epoch are dropped.
- Remote hero is drawn by sender timestamps with adaptive interpolation delay; ping 200 ms is treated as normal.
- Respawn rule (`S.respawn`) is decided by the host and sent in snapshots (`rs`).

## Testing
- `?net=bc` — online between two tabs of one browser (BroadcastChannel), `?lag=N` delay ms, `?loss=N` % position loss, `?debug`, `?ctl=side|row|over|pad|drag|face|duo2|duo` touch layout.
- `window.__g` exposes state (`S`, `remote`, `keys`, `net`, `peer`…) for tests.
- Playwright scripts are in `tests/` (see `tests/README.md`; copied as is, paths still point at the old work folder). Main regression: `tests/t.py`.
- Verify visually with screenshots, not only by reading code.

## Working with this user
- Before a big rework: send a plan of what will change and wait for a go-ahead.
- Build exactly the design the user approved. If something seems wrong with it, ask before building — never silently deviate.
- Check what can be checked (reproduce flaky tests, run it) before calling anything "not verified"; for UX decisions look up real player feedback (forums, reviews) instead of guessing.
- Explicitly name unsolved problems and unhandled scenarios, and ask whether they are worth tackling.
- When the user points out a mistake: say plainly what happened and why — no excuses, no apologies, no self-blame.
- Reply in Russian, short, without filler.

## Git
- English Conventional Commits: `type(scope): message`, types `feat fix perf refactor docs test chore`, scopes like `net ui touch game debug rec turn`.
- Commit author: `kronarub <kronarub@users.noreply.github.com>`; push `git -c push.negotiate=true push origin main`.
