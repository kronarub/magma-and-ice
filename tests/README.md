# Tests (Playwright, Python)

## Autoplay: can every level be finished

`node tests/bot.js` (node + playwright, no server needed) plays all levels and prints passed/failed,
gems taken, bot time and an estimate for people. Exit code 1 if any level fails. About 2 s with routes.

- `routes.js` (repo root) holds a hand-written route per level; the game uses the same routes for
  «Показать прохождение» on the level map. After editing a level, edit its route:
  per hero a list of `[column, floor row under the feet]` points and `{wait:()=>bool}` steps.
  A route must take every gem, otherwise the level counts as failed. `'hop'` as a third value jumps there.
- No route (or `--search`): the bot searches for a path itself, using the real physics. Minutes per level,
  and "not passed" then means "not found", not "impossible".
- `--reach`: search only until every gem and both exits have been reached at least once.
- The estimate for people is an assumption (first time = bot x4 + 15 s per lever/button + 20 s),
  to be replaced once there are real times.

## Other scripts

Copied as is from the work sessions, not adapted yet:
- most scripts expect the game served at `http://localhost:8765/index.html` (`python3 -m http.server 8765` from the repo root);
- `ui2.py` starts its own server on port 8766 from `/home/claude/magma-and-ice` and writes screenshots to `/home/claude/tests/ui2/`;
- Chrome is taken from `/usr/bin/google-chrome`.

| Script | Checks |
|---|---|
| `t.py` | main regression: physics, online sync, levers, lift, death/restart, win, third player, host leaving |
| `pick.py` | hero choice online |
| `rs.py` | respawn rule, local and online |
| `st.py` | game recording and replay |
| `pz.py` | pause, Esc, screen navigation |
| `ctl.py`, `ctl2.py`, `face.py` | touch layouts |
| `fs.py` | fullscreen, touch scroll blocking |
| `ui2.py` | screenshots of every screen at 4 sizes, clipped/overflowing controls |
| `net200.py` | partner jerks at 200 ms ping and packet loss |
| `neg.py` | the unreliable `mi-pos` channel opens |
| `win.py` | 20 online wins in a row (flaky win check hunt) |
