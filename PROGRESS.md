# Progress — 2026-12-28, build 2026-12-28.10

## Done
- Running jump (build 28.3): side view, «wide step» pose on the way up and one for falling, then straight back to run with no landing squash; a strictly vertical jump keeps the front view. Уголёк's side head is now round (run too). User picked this from mockups; not yet seen by them in game.
- Level 2 «Качели» (build .6, was 11th in .5): seesaws (`saws:[{x,y,hw,a0,max,stop}]`), one-way tilting planks; a block weighs twice a hero and a peg stops it short of the pivot. Stage 1: the block is the counterweight; stage 2: heroes counterweight each other, then a lever raises a lift. Progress moved to `mi-prog2` (old `mi-prog` numbers are remapped once). Levels 12–15 are the fuse levels the user asked for, one idea each: 12 «Подпорка» (the seesaw prop burns away), 13 «Плита» (a slab drops as a bridge over lava), 14 «Мостик» (a rope bridge `saws:[{bridge:true,ox,ha,hold}]` drops one end into a ramp), 15 «Груз» (a hanging weight falls and becomes a step). A fuse is a lever with `fuse` frames and `rope`; only Уголёк lights it. 12–15 are `open:true` for trying on /dev/: remove that before merging to main. Recordings hold seesaw angles and fuse burn. Not played by a human or on a phone.
- Level 4 is now «Темнота» (`dark:true`): only Уголёк carries light, `i` tiles are ice steps drawn only for Льдинка online (faintly for both on one computer). Gems and doors glimmer in the dark. User picked this idea on 2026-12-28; not yet played by a human. Lava on its top floor glows and lights its surroundings (user 2026-12-28: it cannot be dark next to lava; keep the lava). The ice steps and the block stay out of the lava's reach. The "cranes" level idea is postponed by the user.
- Slopes and pushable blocks (build .15, in `dev`): map chars `/` (up to the right), `N` (down to the right), `X` (block). Heroes slide down unless running uphill. Blocks: whoever pushes drives it (positions in the `pos` packets), the host wins conflicts; a block that falls into liquid returns, and on levels with `keepBox` also when it drops off its tier. Ramps on levels 3, 5, 6, 9. Block puzzles on levels 2 (step), 3 (exits on a ledge), 4 (step in the dark), 6 (two blocks hold door buttons). A block cannot be pulled: if pushed past its spot the players use «Начать заново» in pause. In «respawn» mode level 6 door d3 stays down across the bottom tier while its button is held. Bot passes all 10. Not tried by a human or on a phone.
- 10 levels on the map (levels 3–10 added 2026-12-26), all built from existing mechanics. Each of 3–10 was passed by a scripted waypoint bot (7–24 s of game time); none has been played by a human, so real play time is unknown. Re-check with the autoplay test once it lands in dev.
- Levels 4–10 were lengthened on 2026-12-26 (bot: 12–45 s each): latching "seal" levers (`once:true`) and `all:true` gates (every trigger needed, snapshot uses `platOn`), exits back at the start in 5, 9, 10. Levers passed again on a return trip must be `once:true`, or they switch off and shut a door.
- Gotchas for level design: walls are drawn over platforms, so a lift resting inside solid floor is invisible; a door with positive `dy` sinks into the tier below and blocks it.
- Weak devices: graphics tiers (Settings → Графика, `?gfx=0|1|2`): glows are baked once into sprites (`glow()`, never shadowBlur per frame); tiers cap canvas at 2× / 1.25× / 1× (no glow on 1×); auto steps down when frames average over 22 ms. Draw rate capped near 60 fps. Not checked on a real phone.
- Heroes are drawn in code (`paintHero`, design approved by the user 2026-12-26): big flame/water head with black outline, tiny body with straight limbs (no elbows, knees or feet); idle, run, jump, fall. Frames are cached to offscreen canvases.
- Level map screen (nodes + paths, locks, 4 "скоро" stubs) and level 2 «Верхний ярус» (button+lift, lever+door on the stairs). Levels live in `LEVELS`, `loadLevel(i)`; progress in localStorage `mi-prog`. Online: the host picks the level (snapshot fields `li`, `mp`); the guest sees a read-only map; the guest map shows the host progress (snapshot field `pg`).
- One level (30×16 tiles): lava/water/acid, two levers, a button, a door and a lift, gems, two exits.
- Local play on one keyboard (Уголёк: A D W, Льдинка: arrows) and online by room link/QR/code (P2P, TURN in Settings when NAT blocks the direct path).
- Netcode tuned for 200 ms ping (unreliable position channel, send-time interpolation, lag compensation for platforms/levers). Debug: log, 90 s game recording with per-second net stats, replay viewer, net panel (key I).
- UI redesign: full-viewport screens (title → online → lobby), HUD with gem sockets, pause (Esc), win screen, help, Settings, debug drawer; self-hosted Unbounded + Golos Text.
- Settings: "if a hero dies" rule (restart level / respawn at start), touch layout, fullscreen on phones, net panel.
- Touch layouts: side, row, over, pad (sector d-pad), drag, face (two players face to face, ◀ ▶ ▲ in each side strip), duo2 (two players, swipe halves), duo (two d-pads). Jump keeps running direction on touch. Hero switch for one-device play with one set of buttons.
- Fullscreen button/F, auto fullscreen on phones, pull-to-refresh and reload protection, home-screen install (manifest).

## Not verified
- Nothing has been tried on a real phone since the touch layouts, fullscreen, orientation lock, home-screen install and the face layout were added (only Chrome device emulation).
- Firefox and the fast `mi-pos` channel on a real network: untested since build .17.
- `t.py` online win check failed once in ~35 runs and could not be reproduced; it now dumps both sides' state on failure.

## Open decisions (ask the user)
- Face-to-face layout: the user approved a sketch with each player's buttons rotated toward them; build .23 kept screen-direction arrows instead without asking. The user has not yet decided which way it should be (open question: with rotated buttons, should ◀ move the hero toward or away from the player who pressed it?).
- Whether to remove the two-d-pad layout (`duo`) and other single-player layouts once the user has tested them.
- Levels: 10 exist, more each fitting one screen, short but possibly hard. No checkpoints needed.
- Level 2 was solved only by a bot (about 17 s); not played by a human yet. Old scripts in `tests/` other than `t.py` still click `#bLocal`/host and expect the game to start, they need `__g.pickLevel(0)` after.

## Next step
Wait for the user's real-phone feedback on the touch layouts and the face-to-face decision above.
