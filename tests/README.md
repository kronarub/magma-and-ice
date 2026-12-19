# Tests (Playwright, Python)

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
