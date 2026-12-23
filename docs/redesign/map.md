# The arcade redesign map
This is the plan for dressing all 12 games and the site in the NIGHT PROTOCOL kit and the free pixel-art packs.
It covers the look, the shared parts, each game's screen, the tests, the performance gates and the move to bun.
Each game section stands on its own: read "The look" and "Parts" once, then only the game you are working on.
File paths are from the repo root. G means `src/components/games/phaser/<Game>/`. Pixel positions are canvas pixels.
Nothing here is built yet. "Today" means branch `revamp/new-assets` on 17 Dec 2026.

## The look
- **Kit:** NIGHT PROTOCOL (Studio Bexun, Green & Black Edition), nothing borrowed from another kit. Primary button: its own `btn_cta`. Secondary: `btn_neon`.
- **Source art** lives in `desiredassets/bought/`, never committed. Only recoloured, packed output is committed.
### Colour table
The kit keeps its shading. Each kit colour takes the hue of the arcade token for its family and keeps its own lightness: a darker shade of lime becomes a darker green, a paler one moves towards `--matrix-light`.
The greys and the base colours below are the mapping in `build_prototype.py` (the look in the kit pictures). The shades within a colour are not: the prototype flattened them, and the skin script must not (see Corrections 8).

| kit colour | what it is | becomes | token |
|---|---|---|---|
| #A6F04A | Toxic Green: outlines, fills, glows | #00FF00 | `--matrix-primary` |
| #C8FA7A, #D2FA96 | light lime highlights | about #35FF35, #56FF56 | primary, moved towards `--matrix-light` |
| #5D941A, #4A7A12 | lime gradient dark stops | about #009D00, #008200 | primary, darkened by the kit's own ratio |
| #35D6E8, #7EEBF7, #147380 | Neon Cyan and its gradient | #00FFAA, paler, darker | `--matrix-accent`, same rule |
| #FFB020, #FFD475, #8A5200 | Warning Amber and its gradient | #FFAA00, paler, darker | `--matrix-warning`, same rule |
| #DC2626, #EF4444, #9E0B0B, #8B0000 | Blood Red and its gradient | #FF3366, paler, darker | `--matrix-error`, same rule |
| #5C0000 | darkest red stop | #CC2C52 | between error and dark |
| #FFFFFF | white strokes | #CCFFCC | `--matrix-light` |
| #ECEFF6, #DCE3EE | Text White, pale silver | #BEF1BE, #B1E4B1 | ramp near light |
| #A9B3C4 | Chrome Silver | #6EA16E | ramp, middle |
| #586170, #596270 | grey ticks and outlines | #002F00 | ramp near `--matrix-secondary` |
| #3B424E, #2D323B, #272D36 | gunmetal gradient | #002600, #002100, #001F00 | ramp, dark |
| #1A1A1A, #0E1013, #0A0A0A | Gunmetal, Jet Black | #001800, #001600, #001400 | ramp, darkest |
| #000000 | black fills | #001100 | `--matrix-dark` |

- The boss bar is recoloured with every saturated hue forced to `--matrix-error`, as the prototype did.
- `pips` are recoloured twice: lit segments forced to `--matrix-primary`, unlit forced to `--matrix-secondary`.
- Muted text on shared screens uses #6EA16E (the mapped silver). Today's #338833 is not in the palette.
### Fonts
- The kit has no font. Press Start 2P (Google Fonts link, `index.html:7`) stays for all Phaser text.
- JetBrains Mono, MatrixType, AlphaProta and NotJam (`src/index.css:6-76`) stay on the site.
- Scenes wait for the web font before drawing text (see "The shared layer").
- Text on `button.primary` is #001100, because the CTA body is bright lime. Text on every other part is a token colour.
### The linear-filter rule
- Ten games set `pixelArt: true`, so Phaser samples their textures NEAREST.
- The `ui` atlas is set to LINEAR after it loads, in every game: `textures.get('ui').setFilter(LINEAR)`.
- Pixel art (backdrops, sprites, effects) stays NEAREST. In RhythmHacker and CtrlSWorld, which are not `pixelArt`, set NEAREST on their pixel-art textures by hand, as CtrlS already does (G/scenes/BootScene.ts:66-75).
### Backdrops
- One rule for every game: a backdrop (a kit room, a city skyline, a parallax layer, anything drawn behind play) is a green tint at 0.15 or less (`setTint` with `--matrix-primary`, `setAlpha` 0.15 at most), and nothing in it is brighter than the HUD in front of it.
- It is something you notice only when you look for it. Judge by the picture: take a play picture and read it. If a part of it still catches the eye behind a plate, it goes fainter, never brighter.
- Metris, CodeBreaker and Matrix Invaders meet it (18 Dec 2026): their brightest backdrop pixel on screen is #002500 or darker, against plate outlines near #00F200. Every game after them follows it; a per-game Backdrop line below that says otherwise is out of date.

## Parts
Names the code uses. Insets are in kit units, from the catalogue where it gives them; the rest are measured once and written in the manifest.

| name | kit part(s) | how it stretches | states | used for |
|---|---|---|---|---|
| `button.primary` | `btn_cta_{normal,hover,pressed}_l` (340x68) | three-part sideways, height fixed; insets set in the manifest | normal, hover, pressed; disabled = normal at alpha 0.4 (kit has none) | START, RESTART, JACK IN, selected track, site main actions |
| `button.secondary` | `btn_neon_{normal,hover,pressed,disabled}_m` (240x56) | three-part sideways, height fixed; left at least 80 (accent strip) | normal, hover, pressed, disabled | MENU, difficulty, track rows, hub start, dashbar, modal buttons |
| `panel.dialog` | `panel_dialog_default_l` (560x360) | nine-slice; top must hold the ~60-unit title strip (prototype: t70 r70 b40 l130) | one | game over, high-score entry, CtrlS puzzle and inventory, site modals, mobile gate |
| `panel.alert` | `panel_dialog_alert_l` (560x360) | nine-slice; bottom must hold the hazard stripe | one | crash fallback on the site |
| `panel.modal` | `panel_modal_dark_l` (640x440) | nine-slice | one | pause card on the site |
| `panel.screen` | `panel_terminal_crt_l` (680x460) | nine-slice (prototype: 60 on every side) | one | portal frame round the canvas, Metris playfield |
| `panel.small` | `panel_terminal_mini_m` (400x260) | nine-slice | one | Metris previews and cheat sheet, RhythmHacker track info, CtrlS hub tiles |
| `panel.grid` | `panel_matrix_grid_l` (600x400) | nine-slice | one | landing cards (later) |
| `plate` | `panel_header_sub_m` (420x56) | three-part sideways, left ~60 (the slashes), height fixed | one | score and label plates, clocks, toasts |
| `strip` | `panel_header_bar_l` (720x72) | three-part sideways, left ~60, height fixed | one | site dashbar |
| `bar.health` | `bar_health_{frame,full,low}_l` (360x44) | fixed aspect, scaled whole; fill cropped by width, never stretched | full; low below 30% | health, RhythmHacker health |
| `bar.energy` | `bar_energy_{frame,full}_l` (360x36) | as `bar.health` | one | bullet time, fuel, power-up timers, speed, hub progress |
| `bar.boss` | `bar_hack_progress_l` with its fill removed (frame) + `bar_hack_complete_l` (fill), 400x48, error tone | fixed; fill cropped; diamonds mark phases | one | every boss bar |
| `pips` | `bar_heat_max_m` (280x40), lit and unlit tones | fixed; frame cropped to `max` segments, lit copy cropped to `count` (segment edges measured in the manifest) | count 0 to 5 | lives, Kung Fu charges |
| `slot` | `slot_item_{normal,hover,selected,locked}_m` (128x128) | fixed | normal, hover, selected, locked | icon holders, high-score letters, portrait frame, inventory rows |
| `icon.<name>` | `icon_<name>_normal_m` (128x128): grenade, smg, medkit, credits, energy_drink, hologram, chip, katana, keycard, data_chip, datapad, neural_chip, id_card, map | fixed | one | pickups and indicators |
| `input` | `ctrl_input_{normal,focus}_l` (340x52) | three-part sideways, height fixed | normal, focus | CtrlS puzzle answer box |

Not used in this pass: the FX overlays (09), cursors (08), decor (07), tabs, tooltips, toggles, sliders, meters.

## The shared layer
Lives in `src/lib/phaser/ui/`. A scene asks by part name, never by kit file.

| function | options | returns | under Canvas |
|---|---|---|---|
| `panel(scene, o)` | `name`, `x, y, w, h`, `unit?`, `depth?`, `alpha?` | the object plus `inner` (content rect inside the insets) | filled rect #001400, 2 px #00FF00 stroke (alert: #FF3366) |
| `button(scene, o)` | `kind` primary or secondary, `x, y, w, h`, `label`, `onClick`, `disabled?` | container with `setDisabled`, `setFocused`; hit area is w x h | rect: primary fill #00FF00 with dark label; secondary outline |
| `bar(scene, o)` | `kind` health, energy or boss, `x, y, h`, `value` 0..1 | handle with `setValue(v)` | draws as normal (Images only) |
| `plate(scene, o)` | `x, y, w, h=22`, `label?`, `value?`, `align?` | handle with `setValue`, `setLabel`, `setVisible` | rect as `panel` |
| `pips(scene, o)` | `x, y, h`, `max`, `count`, `icon?` | handle with `setCount(n)`; above 5, repeats `icon` | draws as normal |
| `toast(scene, o)` | `text`, `icon?`, `colour?`, `ms=2000`, `y=0.38h` | handle; one toast at a time per scene, the rest queue | rect as `panel` |
| `icon(scene, o)` | `name`, `x, y, size=24`, `slot?` (a slot state) | image, or container with its slot | draws as normal |

- **Scale:** the manifest gives each part a `unit`: canvas pixels per kit unit (0.4 for HUD parts, 0.5 for dialogs). The atlas holds each part at twice that, so twice the size it is drawn on the canvas, which keeps thin lines whole and still sharp when FIT scales the canvas up. The factory sets the NineSlice scale to 0.5 and its size to twice the target. The CSS slices are separate files at twice kit units.
- **States** are separate objects toggled by visibility, so no code depends on NineSlice re-reading `scale9Borders` after `setFrame`.
- **Canvas fallback:** only NineSlice parts (panels, buttons, plates, toasts) need it; NineSlice draws nothing on Canvas in 3.90. Images draw on both renderers.
- **Where the atlas loads:** `BootScene.preload()` itself (`src/lib/phaser/scenes/BootScene.ts:31`), before `this.loadCommonAssets()`. Not in that hook: 11 games override it without `super`. MatrixFrogger overrides `preload()` and calls `super.preload()`, so it gets the atlas too.
- **Filter:** set LINEAR on `ui` in `BootScene.create()`, before the next scene starts.
- **Font wait:** `BootScene.create()` awaits `document.fonts.load('16px "Press Start 2P"')`, raced against 3 s, then starts the next scene. CtrlSWorld overrides `create()` (G/scenes/BootScene.ts:77-81), so it calls the same helper.
- **Clean-up:** each element subscribes to the scene's SHUTDOWN event itself. `BaseScene.shutdown()` never runs.
- **Test registry:** under `__TEST__`, every element writes `{scene, name, part, bounds, textWidth, innerWidth}` to `window.__UI_ELEMENTS__` and removes itself on destroy. The glitch specs read it.

## Shared screens
Ten games extend the shared Menu; RhythmHacker and CtrlSWorld draw their own. All 12 extend GameOver (CtrlS never starts it). HighScoreEntry is registered by 11 (not CtrlS). Colours change at these call sites, not in `MATRIX_COLORS`, which every game shares.
### Boot: `src/lib/phaser/scenes/BootScene.ts`
| element | today | after |
|---|---|---|
| background | black | stays |
| "LOADING..." | Text 20px green at (cx, cy-50), :62-67 | stays |
| progress bar | Graphics 320x30 `0x003300`, fill `0x00ff00`, :70-108 | stays: the atlas is still loading in this same `preload()` |
| percent, "READY" | Text 14px at cy+50, :81-86, :119 | stays |
### Menu: `src/lib/phaser/scenes/MenuScene.ts`
| element | today | after |
|---|---|---|
| rain | 30 Text glyphs, :39 | stays |
| title | Text 32px green at 0.25h, :46 | stays |
| subtitle | Text 12px #00ffff at 0.4h, :49 | stays, colour #00FFAA |
| START | Graphics 160x50 r8 at 0.75h, :83-132 | `button.primary` 200x40 at 0.75h; hover and keyboard focus show the hover frame |
| hint line | Text 10px alpha 0.3 at 0.92h, :58-64 | stays |
### Countdown: `src/lib/phaser/scenes/BaseScene.ts:212-273`
| element | today | after |
|---|---|---|
| 5 to 1 | Text 64px #00ff00, depth 200 | stays (pixel font) |
| "GO!" | Text #00ffff | stays, colour #00FFAA |
### Game over: `src/lib/phaser/scenes/GameOverScene.ts`
| element | today | after |
|---|---|---|
| backing | none (rain over black) | `panel.dialog` from 5% to 95% wide, 3% to 97% high, unit 0.5; rain stays behind it |
| title | Text 24/28px #ff0000, :68 | moves into the dialog's title strip, colour #FF3366 |
| reason | Text 11px #ffff00, :71 | stays, colour #FFAA00 |
| score label and value | Text 12px and 20/24px, :74-75 | stay |
| "NEW HIGH SCORE!" + flashing box | Text 14px yellow + Graphics 240x30, :79-80, :222-234 | stays, colour #FFAA00 for both |
| stats grid | separator `0x003300`, labels 8px #338833, values 10px, :123-158 | labels #6EA16E; rest stays |
| RESTART | Graphics 160x40 r6, :163-217 | `button.primary` 180x36 |
| MENU | same | `button.secondary` 180x36 |
### High-score entry: `src/lib/phaser/scenes/HighScoreEntryScene.ts`
| element | today | after |
|---|---|---|
| backing | rain only | `panel.dialog` as on game over |
| "NEW HIGH SCORE!" | Text 18px yellow at 0.10h, :56 | colour #FFAA00 |
| score | Text 24px at 0.20h, :57 | stays |
| "ENTER YOUR INITIALS" | Text 10px #338833 at 0.30h, :58 | colour #6EA16E |
| letter slots | Text 28px at 0.48h, 40 px apart from cx-40, :60-86 | each letter on a 40 px `slot`; active slot `selected`, others `normal`; spacing 52 |
| arrows | Text ▲ ▼ 14px at 0.38h and 0.58h | stay |
| hint | Text 7px #338833 at 0.72h, :90 | colour #6EA16E |

## The site
Slices come from `public/assets/skin/css/`; the pipeline also writes the `border-image` rules with the slice numbers from the manifest. Mobile and tablet (375 and 768 wide) show only the "desktop required" card.

| component | today | after |
|---|---|---|
| portal frame (`.ipod-screen`, GamePortal.tsx:637, animations.css:210) | CSS bezel | `panel.screen` border-image round the canvas area |
| dashbar (`.ipod-dashbar`, :750-830, css :412) | toolbar strip | `strip` background |
| dashbar buttons (`.dashbar-btn`, css :474) | CSS buttons | `button.secondary` slices; `:hover`, `:active`, `[disabled]` use the matching states |
| pause scrim (:674-683, css :631) | dim layer + text | dim stays; `panel.modal` card centred holding "PAUSED" and the hint |
| modals: GameInstructions, GameHighScores, AudioSettings, SaveLoadManager, About, AchievementDisplay | Tailwind `bg-gray-900 border-green-500 rounded-xl` | `panel.dialog`; the close button sits on the dialog's own close-box outline; buttons primary or secondary |
| scoreboard (`scoreboard/Scoreboard.tsx`) | Tailwind | `panel.dialog`; rows stay |
| toasts: AchievementNotification, PWAInstallPrompt, PWAUpdatePrompt | Tailwind cards | `plate` three-part slices at its natural height; PWA buttons primary and secondary |
| GameErrorBoundary | Tailwind | `panel.alert` + `button.primary` reset |
| IntroOverlay | pill buttons | `button.primary` and `button.secondary` |
| landing grid cards (LandingPage.tsx:226) | Tailwind | `panel.grid`; done after the eleven games |
| MobileWarning (375 and 768) | Tailwind card | `panel.dialog`; the only kit part at those widths |
| clickwheel, header icon buttons, MatrixRainCanvas, IpodBootOverlay, Suspense loading screen | own styles | stay |
| dead components (AchievementToast, GameOverModal, PowerUpIndicator, ui ScoreBoard, TransitionParticles) | not imported | not touched |

## Free packs: what goes where
Everything passes through `scripts/skin/`, which writes per-game files to `public/assets/skin/games/<id>/`.

**Committed (Tom's call, 18 Dec 2026):** the small tinted, cropped files in that folder are in git and precached like the rest; the raw packs stay in `desiredassets/bought/`, never committed. The free packs' licence allows changing the art and using it in a web game, and asks for no credit, but one clause (2.2.1) forbids passing on modified art files in a form another person could use, and this repo is public: `CREDITS.md` names the packs and says the art is licensed to this project and is not free to reuse. Every game still asks `textures.exists(...)` before it uses pack art and keeps its drawn look when a file is not there. The kit atlas is not held: its licence allows recolouring and forbids only passing the pack on as it is. The kit's two backdrops are kit art, so they go to `public/assets/skin/backdrops/`, which is committed.

| pack | used in | how (tint, size) | not used, and why |
|---|---|---|---|
| scrolling-city, Night layers 2-5 (576x324) | Matrix Invaders (still skyline), MatrixCloud (parallax), CloudJumper (far parallax) | each flat layer colour mapped to the dark ramp (#001800 to #003300); scaled to 800 wide, NEAREST | layer 1 sky (the camera colour shows through); Day sets; NeoJump (the layers tile sideways only) |
| kit backdrops `bg_underground_server_room`, `bg_hacker_terminal_room` | CodeBreaker (server room), Metris and RhythmHacker (terminal room) | written at their native 480x270, drawn scaled with NEAREST under the backdrop rule (The look) | the 1920x1080 copies (weight) |
| Effects `3 Sparks` (48x48 x4) | Invaders, CodeBreaker, VortexPong, Metris, CloudJumper, NeoJump, MatrixFrogger, RhythmHacker | as they are, drawn 24 to 48 px | |
| Effects `1 Smoke` (48x48 x4 or x6) | Invaders, Metris, MatrixCloud, NeoJump, AgentChase, MatrixFrogger | as they are | |
| Effects `2 Blood`, `4 Particles`, `5 Other`, `6 Extra` | none | | blood not wanted; particles and portals are black on black; the runner is pink and side-on |
| tileset Card (24x24 x8), Money (24x24 x6) | CloudJumper gem and coin | as they are | no other game has a matching pickup |
| Power-Station Trap (32x48 x4) | MatrixCloud zapper pipes | green tint | tiles, tubes, pylons: no game draws tiles, and pipes stretch one image with no cap code |
| Exclusion-Zone tiles, trees, grass | none | | outdoor side-view tiles; no game uses tiles |
| Sci-Fi Antagonists 1, 2, 3 (96x96 frames) | MatrixCloud bosses (1, 2, 3); NeoJump enemy (3) | the kit's hue map (blues land on accent, magenta on error) | top-down games; Invaders boss stays |
| Guns 32x32 | none | | `icon.smg` covers rapid fire; one Guns icon is the reserve if `icon.smg` does not read at 20 px |
| cyberpunk overlays | none | | blurred colour washes; a wash is easier in code |
| street backgrounds | none | | warm daytime scenes |
| post-apocalypse | none in this pass | P4 metro is allowed | no game has a place for it |

## Game by game
### Matrix Invaders
A wave shooter with a boss every fifth wave and bullet time. Canvas 800x450 (config.ts:139-140), `pixelArt`. Uses shared Boot, Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | Text 10px at (10, 12), GameScene.ts:249 | `plate` SCORE, top band x6-166, y3, h22 | |
| wave | Text 10px at (10, 30), :252 | `plate` WAVE, x172-262 | |
| high score | Text 10px right-aligned at (790, 12), :258 | `plate` HI, x634-794 | |
| boss bar | Graphics 100x6 following the boss at y18, :1034-1047 | `bar.boss`, top band centre x320-480, y4, h19 | boss waves only |
| health label + bar | Text 8px (590, 30) + Graphics 200x10 at (590, 42), :261-265 | "HP" 8px text + `bar.health` h16, bottom band x8-150, y430 | low frames below 30% |
| combo | Text 10px cyan at (10, 48), :255 | `plate` COMBO, bottom band x350-450, y428 | hidden at 0 |
| bullet-time label + meter | Text 8px magenta (10, 68) + Graphics 140x6 at (10, 80), :275-278 | "[B]" 8px text + `bar.energy` h14, bottom band x652-792, y432 | ready pulse kept as an alpha tween |
| bullet-time banner | Text 12px magenta at 0.45h, :267 | `toast` "BULLET TIME" | |
| bullet-time ready | Text 10px at 0.3h, :280 | `toast` "BULLET TIME READY" | |
| wave complete | Text 12px at 0.4h, :286 | `toast` with `icon.medkit`, "WAVE COMPLETE - HEALTH RESTORED" | must fit its plate |
| boss warning | Text 16px magenta at 0.3h, :290 | `toast` "BOSS INCOMING", text #FF3366 | |
| power-up legend | 4 Text lines from 0.70h, 12 px apart, :1391-1410 | one `toast` per pickup, with its icon | rows no longer overlap |
| shield aura | Graphics ring on the player | stays | |
| countdown | shared | shared | |
| menu hints | 3 lines 8px at 0.52/0.58/0.64h | stay | tested band |
#### Layout changes
- Top band y0-28 for plates. Move `GRID_START_Y` 35 to 46 (config.ts:175) so the top row clears it, and `BOSS_Y` 60 to 70 (config.ts:229).
- Bottom band y428-450 sits under the ship: ship centre y410 (`PLAYER_Y_OFFSET` 40), 30 px tall, bottom at y425.
- The boss bar stops following the boss, so it no longer crosses the score and HI zone.
- One toast slot at 0.38h replaces four floating banners (0.3h, 0.4h, 0.45h) and the 0.70h legend, so nothing stacks.
#### Backdrop
- Today: black, 30 rain glyphs, scanline Graphics at depth 8. `backdrop.png` is loaded but unused.
- After: the same, plus a still city skyline (Night layers 2-3, tinted) along the bottom, about y330-450, under the backdrop rule (green tint at 0.15), below rain and scanlines.
#### Sprites, pickups and effects
- Ship, invaders, boss, bullets: stay.
- Bomb pickup: `icon.grenade`. Rapid fire: `icon.smg`. Both drawn 20x20 like today's circles.
- Shield and 2X keep their generated circles (the kit has no shield or multiplier icon).
- Enemy death: Sparks in place of the Rectangle burst (:1211-1223). Player death: Smoke.
#### Stops loading
- `sprite_enemy_code`, `_agent`, `_sentinel`, `_virus` and `backdrop` (BootScene.ts:5-16).
#### Its open wishes this meets / does not meet
- Meets: death explosion, enemy death explosion, bomb and rapid-fire icons; wave counter, bullet-time meter, boss health bar, an alternative backdrop.
- Does not meet: thrust, hit flash, shield visual, enemy idles, boss sprite and projectile, star field; shield, bullet-time and multiplier icons, combo popup, audio.
#### Tests
- Spec: `e2e/playthrough/matrix-invaders.spec.ts`. Retake 6 darwin pictures; delete the 6 linux ones.
- Unit: `MenuScene.test.ts` (hint band), `GameScene.test.ts` (HUD positions change).
- Glitch, particular: reach wave 5 through a test-only start-wave parameter; the boss bar stays in the band and overlaps no plate; the top enemy row stays below y28; at most one toast shows. Known failures: none.
### CodeBreaker
Breakout with 12 levels, bosses on 5, 8 and 11, and bullet time. Canvas 800x450 (config.ts:301-302), `pixelArt`, own FIT. Uses shared Boot, Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | Text 9px at (10, 8), GameScene.ts:346 | `plate` SCORE, row 1 x6-156, y2, h20 | |
| level | Text 9px at (10, 24), :349 | `plate` LEVEL, row 1 x162-252 | |
| high score | Text 9px right at (790, 8), :355 | `plate` HI, row 1 x644-794 | |
| bullet-time label | Text 8px at (400, 8), :371 | `plate` BULLET TIME with READY, ACTIVE or n%, row 1 x300-500 | |
| bullet-time meter | Graphics 120x4 at x340-460, y22, :377 | `bar.energy` h14, row 2 x330-470, y26 | |
| combo | Text 8px cyan at (10, 40), :352 | `plate` COMBO, row 2 x6-116, y24 | hidden at 0 |
| lives | Text "LIVES: n" at (790, 24), :358 | `pips` max 3, row 2 x726-794, y26, h16 | |
| bullet-time banner | Text 12px magenta at 0.45h, :361 | `toast` | |
| level-complete banner | Text 14px at 0.4h, :380 | `toast` | |
| launch hint | Text 8px cyan at y390, :386 | stays, colour #00FFAA | |
| boss bar | two Graphics 100x6 above the boss, :731-749 | `bar.boss` h16, bottom band x320-480, y432 | boss levels only |
| power-up legend | 6 Text lines from 0.55h, :1420-1450 | one `toast` per pickup with the power-up's own image | |
| power-up timers | none | the power-up's own 16 px image + `bar.energy` h8, bottom band from x8, up to 3 | new |
| countdown | shared | shared | |
| menu legend | images + text at 0.40-0.65h, MenuScene.ts:52-72 | stays | must stay above 0.70h |
#### Layout changes
- Top band y0-46 in two rows of 20 px plates. Bricks start at y50 (`BRICK_OFFSET_Y` 50, config.ts:350), so no brick moves.
- Bottom band y430-450 below the paddle (`PADDLE_Y` 420, 14 px tall).
- The boss bar stops following the boss sprite.
#### Backdrop
- Today: black, 8 rain glyphs, `frame_bg` tinted green at alpha 0.15 (GameScene.ts:123-129).
- After: `bg_underground_server_room` in a green tint at 0.15 under the rain; `frame_bg` goes.
#### Sprites, pickups and effects
- Bricks, paddle, ball, agents, boss rectangle, power-up PNGs: stay.
- Brick destroy and laser impact: Sparks in place of the Rectangle burst (:1281-1300).
#### Stops loading
- Nothing is loaded and unused today; `frame_bg` (14.2 KB) goes with the new backdrop.
#### Its open wishes this meets / does not meet
- Meets: score display, power-up timer bar, boss health bar, lives and level indicators; Matrix background, hit flash and laser impact (Sparks), brick destruction.
- Does not meet: laser attachment, firewall glow, ball trail, multi-ball, EMP glow, brick cracks, boss and code bricks; Agent frames, power-up aura, laser beam, portal, level transition, audio.
#### Tests
- Spec: `e2e/playthrough/code-breaker.spec.ts` (also named in `edge-cases.spec.ts`). Retake 6 darwin; delete 6 linux.
- Unit: `MenuScene.test.ts` keeps the stack above 0.70h; the new 40 px button's top sits at y317, just below 0.70h (y315) on a 450 canvas.
- Glitch, particular: reach level 5 through a test-only start-level parameter; boss bar and timers never overlap; row 2 stays above y50. Known failures: none.
### VortexPong
Pong against an AI, first to 10. Canvas 800x450 (config.ts:18-19), `pixelArt`. Uses shared Boot, Menu (extended with its own difficulty selector), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| player score | Text 32px at (200, 30), GameScene.ts:1126 | stays | |
| AI score | Text 32px at (600, 30), :1129 | stays | |
| rally counter | Text 14px cyan at centre, y14, :1139 | `plate` RALLY x340-460, y4, h20, alpha 0.6 | hidden at 0 |
| combo | Text 14px yellow at centre, y60, :1132 | `plate` COMBO x340-460, y52, h20, alpha 0.6 | shown above 2 |
| active power-ups | Text 10px stacked up from (10, 430), :1201-1220 | `slot` 24 px + the power-up's own image + `bar.energy` h8 timer, a row from x12 at y418, alpha 0.7 | |
| power-up legend | 4 Text lines at 0.72h, :1236-1280 | one `toast` per pickup | |
| centre line | dashed Graphics | stays | |
| countdown | shared | shared | |
| difficulty button | Graphics 140x32 at 0.70h+8, MenuScene.ts:60-100 | `button.secondary` 140x32, same place | |
#### Layout changes
- No band: the arena is the whole canvas (paddles at x10 and x778).
- Plates sit over the playfield at alpha 0.6, depth 95: above the black scanline layer (depth 90), and see-through so the ball stays visible.
- Power-ups become one row at the bottom-left instead of a column.
#### Backdrop
- Kit only. Vortex, board overlay, rain and scanlines stay.
#### Sprites, pickups and effects
- Paddles, balls, power-up PNGs: stay.
- Goal: a Sparks burst on the goal line.
#### Stops loading
- `ball_motion` (1.2 KB).
#### Its open wishes this meets / does not meet
- Meets: goal explosion particle.
- Does not meet: wide paddle, goal flash line, border glow, screen-shake overlay, combo popup sprite, audio.
#### Tests
- Spec: `e2e/playthrough/vortex-pong.spec.ts`. Retake 6 darwin; delete 6 linux.
- Unit: `config.test.ts`, `MenuScene.test.ts` (difficulty button), `GameScene.test.ts`.
- Glitch, particular: RALLY and COMBO plates never overlap each other or the 32 px scores; the power-up row never meets the toast. Known failures: none.
### SnakeClassic
Grid Snake on a 20x20 board with 7 power-ups. Canvas 640x400 (config.ts:25-26), `pixelArt`. Uses shared Boot, Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| SCORE label + value | Text 10px / 12px at x100, y40 / y65, GameScene.ts:414-415 | label stays; value on a `plate` x40-160, y54, h24 | |
| HIGH label + value | at x100, y110 / y135 | label stays; value on a `plate` at y124 | |
| LEVEL label + value | at x100, y180 / y205; pop tween | label stays; value on a `plate` at y194; tween stays | |
| SPEED label + bar | Graphics 100x8 at x50-150, y280, :423-446 | label stays; `bar.energy` x40-160, y274, h12 | |
| POWER-UPS label | Text 8px at (580, 40) | stays | |
| active power-ups | Text 10px from y70, step 30, :452-490 | `slot` 24 px + icon, 8px text beside, same steps | 2X `icon.credits`, GHOST `icon.hologram`, HYPER `icon.energy_drink`; others keep their generated rings |
| FOOD | Text 8px at (580, 370) | `plate` x525-635, y362, h22 | |
| power-up legend | 2 Text lines at y378 and y392 | `toast` h20 pinned to the bottom strip, y378 | |
| score popup, bonus glyph, death bars | Text and Rectangles | stay | |
| countdown | shared | shared | |
#### Layout changes
- No board change. Left column is x0-164; right column is x516-640 (124 px), so right plates are 110 wide.
- The speed bar no longer fills from a hard-coded x50 (:442-446).
- The legend toast uses the 24 px strip under the bottom wall (y376-400).
#### Backdrop
- Kit only. Rain, grid lines, walls and both scanline layers stay.
#### Sprites, pickups and effects
- Snake, food and walls stay. Kit only.
#### Stops loading
- `snake_sprite_eyes`, `food_green_sprite`, `bomb_sprite` (4.4 KB).
#### Its open wishes this meets / does not meet
- Meets: score display panel, level indicator, three power-up icons (multiplier, ghost, speed).
- Does not meet: body corners, tails, powered and ghost heads, digits, agent, firewall, boss and its projectile and explosion; rain overlay, mini-map, combo popup, mode icons, shield and bullet-time icons, audio.
#### Tests
- Spec: `e2e/playthrough/snake-classic.spec.ts`. Retake 7 darwin (including `06-game-over`); delete 6 linux.
- Unit: `GameScene.test.ts` (HUD_X positions).
- Glitch, particular: with all 7 power-ups active the list ends inside the column (y250); a 5-digit score fits its plate. Known failures: none.
### Metris
Tetris with hold, next, ghost and a bullet-time meter. Canvas 800x450 (config.ts:72-73), `pixelArt`. Uses shared Boot, Menu (title and subtitle only), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| HOLD label | Text 8px at (150, 30), GameScene.ts:225 | stays, at y26 | |
| hold preview | Graphics 80x80 + `panel_tall` alpha 0.3, box x110-190, y48-128 | `panel.small` 96x96 at x102-198, y38-134 | |
| NEXT label | Text 8px at (650, 30) | stays, at y26 | |
| next preview | as hold, x610-690 | `panel.small` 96x96 at x602-698, y38-134 | |
| SCORE, LEVEL, LINES, COMBO | label 8px + value 10px, 20 px rows from y120, `panel_tall` behind | four `plate`s 140x20 at x80-220, y146/170/194/218, label left, value right | |
| bullet-time label | Text 8px at (150, 220) | stays, at y248 | |
| bullet-time meter | Graphics 120x12 at x90-210, y238, :952-968 | `bar.energy` h14 at x80-220, y260 | |
| bullet-time timer | Text 8px cyan at y258 | stays, at y280, colour #00FFAA | |
| HIGH SCORE | label + value yellow at x650, y120/135 | `plate` HIGH x580-720, y146 | |
| controls cheat sheet | 7 Text lines 7px, `panel_tall` behind, from y165 | text stays inside `panel.small` 150x124 at x575-725, y176-300 | |
| playfield | fill `0x001100`, grid lines, 2 px green frame at depth 10, :819-832 | fill and grid stay; `panel.screen` at unit 0.25 round it, x285-515, y10-440 | 15 px borders |
| countdown | shared | shared | |
#### Layout changes
- The left column restacks: hold panel y38-134, plates from y146. Today the stats start at y120 inside the hold box's reach.
- The right column restacks the same way.
- The frame fits the 25 px margins: board x300-500, y25-425 (`GRID_X` 300, `GRID_Y` 25).
#### Backdrop
- Today: black and 8 rain glyphs.
- After: `bg_hacker_terminal_room` in a green tint at 0.15 behind the rain; the board stays opaque so tiles read.
#### Sprites, pickups and effects
- Tiles stay.
- Line clear: Sparks along each cleared row. Hard drop: Smoke at the landing row.
#### Stops loading
- `panel_wide`, `panel_green` (unused), and `panel_tall` once the kit panels replace it; about 245 KB.
#### Its open wishes this meets / does not meet
- Meets: grid border frame, level display panel, bullet-time meter frame and fill; playfield background, line-clear burst, hard-drop impact.
- Does not meet: ghost, locked, flash and bullet-time tiles, grid background tile, top fade, rain overlay, level variants; combo popup, T-spin flash, bullet-time tint, celebrations, audio.
#### Tests
- Spec: `e2e/playthrough/metris.spec.ts`. Retake 6 darwin; delete 6 linux.
- Unit: `GameScene.test.ts`.
- Glitch, particular: preview panels never overlap the plates; a 7-digit score fits its 140 px plate. Known failures: none.
### MatrixCloud
A Flappy-style flyer, shown as "MATRIX BIRD", with bosses on levels 5, 10 and 15. Canvas 800x450 (config.ts:76-77) with a 40 px ground strip, `pixelArt`. Uses shared Boot, Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | Text 10px at (10, 10), GameScene.ts:431 | `plate` SCORE in the ground strip, x8-158, y416, h24 | |
| high score | Text 8px at (10, 28), :432 | `plate` HIGH, x164-284 | |
| power-up indicators | Text 7px down the right edge from y48, :452-472 | `slot` 24 px + icon, x300-380 | double points `icon.credits`; shield, slow keep generated icons |
| combo | Text 8px right at (790, 28), :434 | `plate` COMBO, x400-490 | |
| level | Text 10px right at (790, 10), :433 | `plate` LEVEL, x500-590 | |
| lives | heart glyphs at (400, 10), :435 | `pips` max 5, x680-792, y420, h16 | |
| score popup, boss reward | Text near player and boss | stay | |
| level-up banner | Text 16px cyan at centre, :1100 | `toast` | |
| boss name banner | Text 14px red at centre, :1441 | `toast`, text #FF3366 | |
| boss bar | Graphics 6 px following the boss, :1572-1585 | `bar.boss` h18, top centre x320-480, y6 | boss fights only |
| countdown | shared | shared | |
#### Layout changes
- The HUD leaves the top 40 px flight lane and moves onto the 40 px ground strip (`GROUND_HEIGHT` 40, config.ts:92).
- The ground tileSprite stays under the plates; the duplicate stroked Rectangle (GameScene.ts:314-323) goes.
- Only the boss bar stays at the top, during boss fights.
#### Backdrop
- Today: `bg_city` tileSprite tinted green at alpha 0.15, Text rain, ground.
- After: city Night layers 2-4 as three tileSprites at scroll 0.05, 0.1 and 0.2, replacing `bg_city`; rain and ground stay.
#### Sprites, pickups and effects
- Bird and pipes stay.
- Bosses: Agent Smith from Antagonist 2, Sentinel from 3, Architect from 1, drawn at 60/80/100 px facing the bird; boss laser from Antagonist 2's projectile.
- Extra-life pickup: `icon.medkit`. Double points: `icon.credits`.
- Zapper pipes: the Power-Station tesla Trap at the gap edge.
- Death: Smoke.
#### Stops loading
- `pipe_cap_sprite` (4 KB); `bg_city` (4 KB) once the city layers replace it.
#### Its open wishes this meets / does not meet
- Meets: Agent, Sentinel and Architect sprites, boss laser (weak), boss bar frame; lives icons, score marker, combo frame, extra-life and double-points icons, death puff.
- Does not meet: death animation, shield variant, glide frame, pipes and caps, gap glow; shield and time-slow icons, rain and code-bomb attacks, mid rain, near particles, audio.
#### Tests
- Spec: `e2e/playthrough/matrix-cloud.spec.ts` (also `edge-cases.spec.ts`). Retake 6 darwin; delete 6 linux.
- Unit: `GameScene.test.ts`, `MatrixBird.displayName.test.ts`.
- Glitch, particular: reach level 5 through a test-only start-level parameter; boss bar inside the canvas; ground plates never overlap; a 6-digit score fits. Known failures: none.
### CloudJumper
A side-scrolling cloud hopper. Canvas 800x450 (config.ts:19-20), `pixelArt`, background `0x0a1a0a`. Uses shared Boot, Menu (extended), GameOver (sets its own background), HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | Text 14px at (20, 20), stroke 3, GameScene.ts:315 | `plate` SCORE x12-212, y10, h24, depth 100 | |
| distance | Text 10px at (20, 45), :325 | `plate` DISTANCE x12-212, y38, h22 | |
| bounce streak | counted, not drawn | `plate` STREAK x652-792, y10 | new |
| countdown | shared | shared | |
| HOW TO PLAY | menu text at 48-64% | stays | |
#### Layout changes
- None to the playfield: plates take the corner the text uses today, at the same depth.
- The player ceiling stays at y20 (`CEILING_Y`, config.ts:90); the player passes under the plates as it passes under today's text.
- The game-over override sets `0x0a1a0a` (G/scenes/GameOverScene.ts:17-19); it becomes #001100 so the shared screen passes the palette check.
#### Backdrop
- Today: three cloud tileSprites tinted green at alpha 0.3 to 0.5.
- After: city Night layers 2-4 as a new far layer (depth -4), slow scroll; the cloud layers stay as mid and near.
#### Sprites, pickups and effects
- Player, clouds, bird, plane, star: stay.
- Gem: tileset Card (spinning, 8 frames). Coin: tileset Money (6 frames). Both lose today's green tint.
- Collect: a small Sparks burst.
#### Stops loading
- `cloud_base`, whose path does not exist (BootScene.ts:47).
#### Its open wishes this meets / does not meet
- Meets: far sky, score display, distance meter, bounce streak counter, spinning gem and coin.
- Does not meet: player frames, clouds, bird, drone, debris, star, mid cloud layer, near particles, audio.
#### Tests
- Spec: `e2e/playthrough/cloud-jumper.spec.ts` (also `edge-cases.spec.ts`). Retake 7 darwin (including game over); delete 6 linux.
- Unit: `GameScene.test.ts`.
- Glitch, particular: no failed request; the game-over background is in the palette. Known failures: none.
### NeoJump
A Doodle-Jump climber with a jetpack. Canvas 400x600 portrait (config.ts:19-20), `pixelArt`. Uses shared Boot, Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| altitude | Text 12px at (10, 10), GameScene.ts:486 | `plate` ALT x6-206, y4, h22 | |
| score | Text 10px cyan at (10, 28), :495 | `plate` SCORE x6-206, y28, h22 | |
| fuel bar | Graphics 100x15 at (290, 10), fill 96x11, :504-514 | `bar.energy` h14 at x250-394, y6 | pulses below 30% |
| fuel label | Text 8px at (290, 28) | stays, at (250, 22) | |
| shield timer | Text 8px magenta at (10, 44), :1466 | `bar.energy` h10 at x250-394, y36, with "SHIELD" 8px | while shielded |
| shield ring | Graphics on player | stays | |
| controls overlay | 2 Text lines at (200, 50), :542-585 | one `toast` at y96 | |
| spawn flash | alpha tween | stays | |
| countdown | shared | shared | |
#### Layout changes
- Top band y0-52 holds two rows. The shield text at y44 becomes a bar in the band.
- The controls overlay moves from y50 to a toast at y96, below the band.
- Player start and camera deadzone (GameScene.ts:1048) stay.
#### Backdrop
- Kit only. Procedural rain and the three generated building layers stay (no free layer tiles vertically).
#### Sprites, pickups and effects
- Player, platforms, collectibles, jetpack flame: stay.
- Enemy: Antagonist 3 (android) Idle and Walk frames, about 40 px tall, replacing `enemy.png` tinted red. Its Attack and Projectile frames are not used: no enemy shoots today.
- Enemy kill: Sparks. Death: Smoke.
#### Stops loading
- `enemy_flying_sprite`; `enemy.png` once replaced.
#### Its open wishes this meets / does not meet
- Meets: shooting enemy (art only), jetpack fuel bar fill and frame, score display.
- Does not meet: lives (the game has none), altitude meter and marker, vertical parallax, rain layer, audio.
#### Tests
- Spec: `e2e/playthrough/neo-jump.spec.ts` (also `edge-cases.spec.ts`). Retake 6 darwin; delete 6 linux.
- Unit: `GameScene.test.ts`, `MenuScene.test.ts`.
- Glitch, particular: on a 400 px canvas the plates and bars do not overlap; the toast fits the width. Known failures: none.
### AgentChase
A Pac-Man maze against four Agents. Canvas 560x620 portrait (config.ts:19-20), `pixelArt`. Uses shared Boot, Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | Text 14px at (10, 10), GameScene.ts:350 | `plate` SCORE x6-196, y8, h24 | |
| level | Text 14px at (400, 10), :364 | `plate` LEVEL x202-312, y8 | |
| lives | Text 14px at (200, 10), :357 | `pips` max 3, x480-554, y12, h16 | |
| map name | Text 10px at (10, 600) over maze row 28, :371 | `plate` MAP in the bottom band, x6-226, y668, h24 | |
| level-clear banner | Text 24px cyan, depth 200, :773-796 | `toast` | |
| map announcement | Text 18px, :803-820 | `toast` | |
| bullet-time overlay | cyan rect alpha 0.08, depth 50 | stays, below the HUD | |
| countdown | shared | shared | |
#### Layout changes
- The maze has no free band: 31 rows of 20 px from y40 end at y660, past today's 620 bottom. Rows 29-30 (a dot row and the outer wall) are off screen today.
- Chosen fix: canvas height 620 to 700 (config.ts:20). The maze keeps `offsetY = 40` (11 copies, untouched).
- Top band y0-40 for plates; bottom band y660-700 for the map plate.
- FIT draws the taller canvas a little smaller inside the 16:9 bezel.
#### Backdrop
- Kit only. Black, with the maze walls as the only background.
#### Sprites, pickups and effects
- Player, agents, dots, pellets, fruit, walls: stay.
- Player death: a Smoke puff at the player.
#### Stops loading
- Nothing (`player.png` loads under two keys, and both are used).
#### Its open wishes this meets / does not meet
- Meets: lives indicator (pips, not player icons), score display, level indicator, death effect (puff only).
- Does not meet: closed-mouth and powered-up player, death frames, new layouts, ghost-house tiles, READY overlay, audio.
#### Tests
- Spec: `e2e/playthrough/agent-chase.spec.ts` (also `edge-cases.spec.ts`). Retake 6 darwin; delete 6 linux.
- Unit: `GameScene.test.ts` (canvas height).
- Glitch, particular: row 30 is inside the canvas; neither band overlaps a maze row. Known failures: none.
### MatrixFrogger
A Frogger lane crosser in pseudo-3D with Kung Fu charges. Canvas 800x600 (config.ts:19-20), `pixelArt`. Uses shared Boot (overrides `preload()`, calls `super`), Menu (extended), GameOver, HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | Text 14px at (10, 10), GameScene.ts:481 | `plate` SCORE x8-168, y12, h24 | |
| distance | Text 12px at (10, 35), :489 | `plate` DISTANCE x174-314 | |
| combo | Text 10px at (10, 55), :506 | `plate` COMBO x320-420 | hidden at 0 |
| Kung Fu charges | label 10px + 3 icons at y95, :521-570 | `icon.katana` 24 px at x430 + `pips` max 3 at x458-526 | "[K]" 8px text under the icon keeps the key hint |
| active power-ups | 32 px sprites from (790, 10) leftwards, :958-985 | `slot` 28 px + icon, x560-690 | ghost `icon.hologram`; others keep their generated icons |
| level | Text 12px right at (790, 35), :497 | `plate` LEVEL x702-792 | |
| level-up banner | Text 32px cyan, :1329-1355 | `toast` | |
| lane labels | Text 8px at rows 0, 4, 8 | stay | |
| countdown | shared | shared | |
| menu legend | 6 images at 0.47-0.675h | stays; the Kung Fu image becomes `icon.katana` | |
#### Layout changes
- The HUD sits on the top lanes today: lanes start at y16 and the HUD runs to y107.
- Chosen fix: canvas height 600 to 640 (config.ts:20). Lane top y16 to y56 in `computeLaneLayout` (GameScene.ts:1460) and the `rowToY` fallback (:1481). Lanes end at y632.
- Top band y0-48 holds one row of plates.
#### Backdrop
- Kit only. Lane trapezoids, road dashes, flower tiles and rain stay.
#### Sprites, pickups and effects
- Frog, Neo, vehicles, agents, sentinel, pills: stay.
- Kung Fu pickup: `icon.katana`. NEO pickup: `icon.chip`.
- Enemy destroyed: Sparks in place of the 8 cyan circles (:748-766). Death: Smoke.
#### Stops loading
- `powerup_icon_speed`, `_shield`, `_ghost`, `_magnet`.
#### Its open wishes this meets / does not meet
- Meets: Kung Fu icon, NEO pickup, Kung Fu charges indicator, score with multiplier.
- Does not meet: Neo 64x64, Kung Fu frames, NEO glow, shield effect, chasing agent, sentinel, lane tiles; countdown display (numerals stay), lives (the game has none), speed and shield pickups, audio.
#### Tests
- Spec: `e2e/playthrough/matrix-frogger.spec.ts` (also `edge-cases.spec.ts`). Retake 6 darwin; delete 6 linux.
- Unit: `GameScene.test.ts`, `MenuScene.test.ts`.
- Glitch, particular: lane row 0 starts below the band; power-up slots never meet the LEVEL plate. Known failures: none.
### RhythmHacker
A four-lane falling-note rhythm game on five tracks. Canvas 800x700 (config.ts:18-19), not `pixelArt`. Uses shared Boot, GameOver (title override), HighScoreEntry; draws its own Menu.
#### Interface
| element | today | after | note |
|---|---|---|---|
| score | hologram panel ~152x55 + Text 12px, left gutter y25-70, GameScene.ts:406-418 | `plate` SCORE x12-160, y28, h24 | |
| time | hologram panel ~152x45 + Text 10px cyan, blinks low, :421-440 | `plate` TIME (clock text) x12-160, y60; low blink kept, #FF3366 | |
| track name + difficulty | Text 9px wrapped at (20, 160); Text 8px at (20, 195) | both inside `panel.small` x12-160, y96-176 | difficulty colours become primary, accent, warning, error |
| health | hologram panel + Graphics 140x16, :467-490 | `bar.health` h18 at x652-796, y28; low frames below 30% | |
| combo | Text 16px cyan, right gutter y90 | `plate` COMBO x652-796, y60 | hidden at 0 |
| multiplier | Text 10px yellow, y145 | `plate` MULT x652-796, y92 | |
| grade pop-ups, grade slot, combo milestone | Text | stay | |
| key receptors, hit line, lanes | generated images | stay | |
| countdown | own Text 120px | stays | |
| track-complete banner | Text 36px, :1255-1275 | `toast` | |
| menu track list | Graphics 500x60 at y150+90n, MenuScene.ts:130-230 | `button.secondary` 500x56; the highlighted track `button.primary` | dark label on primary |
| menu text | title, headings, HOW TO PLAY at y560-655 | stays | |
#### Layout changes
- The gutters are x0-162 and x652-800 (GameScene.ts:399-402). Plates are 148 and 144 wide so the lanes keep their width.
- Menu buttons drop from 60 to 56 tall on the same y steps; the clearance test still holds.
- Pause stays dashbar-only (P is a lane key).
#### Backdrop
- Today: none; lane images, divider images and Graphics grid lines.
- After: `bg_hacker_terminal_room` behind the lanes in a green tint at 0.15 or less, scaled to cover 700 high (sides cropped), NEAREST.
#### Sprites, pickups and effects
- Notes, holds, tails, keys: stay.
- Hit particles: Sparks in place of the pink, purple and yellow firework frames; the miss effect keeps its generated fallback.
#### Stops loading
- `ui_panel_red` (unused); `ui_panel_green`, `ui_panel_empty` and the 7 firework frames once the kit replaces them.
#### Its open wishes this meets / does not meet
- Meets: score panel, health bar with danger state, track info panel; gameplay background, combo counter, multiplier indicator, note hit burst.
- Does not meet: notes, hold body and tail, double indicator, lane background, hit line, receptors, beat visualiser; grade art, combo fire, countdown overlay, audio, note charts.
#### Tests
- Spec: `e2e/playthrough/rhythm-hacker.spec.ts`. Retake 6 darwin; delete 6 linux.
- Unit: `GameScene.test.ts`, `MenuScene.test.ts` (clearance), `GameOverScene.test.ts`, `charts.test.ts`.
- Glitch, particular: the longest track name fits `panel.small`; menu buttons do not overlap the HOW TO PLAY text. Known failures: none.
### CtrlSWorld
A narrative hacker story with puzzles, a hub and an inventory. Canvas 800x600 (config.ts:29-30), not `pixelArt`, own FIT. Uses shared Boot only; draws its own menu, hub, reader and modals. GameOver is registered but never started; no HighScoreEntry.
#### Interface
| element | today | after | note |
|---|---|---|---|
| ASCII title, subtitle, tagline, stats, hint | Text, MenuScene.ts:41-148 | stay; cyan becomes #00FFAA | |
| JACK IN | Graphics 200x56 at 0.75h, :170-220 | `button.primary` 200x56 | |
| hub header and subtitle | Text, ChapterHubScene.ts:129-133 | stay | |
| chapter tiles (6) | Graphics 340x114 with status fills, :185-343 | `panel.small` 340x114; the lock emoji becomes a `slot` in its `locked` state | the emoji depended on the system font |
| tile progress bar | Graphics 120x6, :274-300 | `bar.energy` 120 wide | |
| hub lines | Graphics | stay | |
| hub start button | Graphics 220x36, :361-410 | `button.secondary` 220x36 | |
| chapter title, body, cursor, prompt, sigil, ASCII art, choices, terminal | Text | stay | |
| portrait panel | Graphics 70x70 border + monogram, NarrativeScene.ts:1673-1832 | `slot` 70 px; monogram stays | |
| zone borders | Graphics L-brackets | stay | |
| puzzle modal | dim + Graphics 560x440, input box 500x32, timer Text, PuzzleScene.ts:75-290 | dim stays; `panel.dialog` 560x440; `input` 500x32 with focus state; timer on a `plate` | |
| inventory modal | Graphics 560x440, rows 11px at 34 px, InventoryScene.ts:57-200 | `panel.dialog`; each row a 28 px `slot` with a kit icon | |
#### Layout changes
- None in the reader: the LAYOUT constants and the "Funky Layout" test stay.
- Puzzle and inventory text keep their offsets, measured from the dialog's `inner` rect; the header text moves into the dialog's title strip.
- Scanlines (depth 1000) and vignette (990) stay above the panels on purpose.
#### Backdrop
- Kit only. Chapter images, theme particles, rain, scanlines and vignette stay.
#### Sprites, pickups and effects
- Inventory items get an `icon` field in their data: keycard, data_chip, datapad, neural_chip, id_card, map, hologram. Unknown items show `icon.data_chip`.
- Portraits stay monograms (no art covers them).
#### Stops loading
- The 10 requests for files that are not on disk: 4 portraits, 3 icons (also unused), and backgrounds `cyberpunk-city-1`, `cyberpunk-city-mid`, `hub-node-1` (BootScene.ts:9-31).
#### Its open wishes this meets / does not meet
- Meets: key-item icons, story items, puzzle input styling.
- Does not meet: NPC portraits, game-complete background, title-card background, hub line pulse, effects, scene wipe.
#### Tests
- Specs: `e2e/playthrough/ctrl-s-world-phaser.spec.ts` (1 test, 5 darwin pictures); `e2e/visual/ctrl-s-phaser.spec.ts` (4 tests, 8 pictures); two capture specs.
- Known failures: all 5 tests fail today and are carried as known failures until this turn.
- Fix at this turn: under `__TEST__`, `PhaserGame.tsx` sets the game config `seed` so `Phaser.Math.RND` is seeded (theme particles, glyphs and portrait glitch use it); then retake the darwin pictures and delete the linux ones.
- Delete the orphan folder `ctrl-s-world.spec.ts-snapshots` (8 pictures, no spec).
- Glitch, particular: no failed request once the missing loads go; modal text fits the dialog's inner rect; states come from `__PHASER_GAME_STATE__` (nothing sets `__CTRLS_STATE__`).

## The browser suite
- **What stays:** every spec under `e2e/playthrough`, `e2e/visual`, `e2e/visual/ui` and `e2e/responsive`, at today's 20% tolerance until its pictures are retaken.
- **The games table:** `e2e/support/games.ts` imports `GAME_REGISTRY` and `REGISTRY_TO_SAVE_KEY` and adds per-game test facts keyed by registry id (scene keys, scripted play, start-level parameter). A unit test checks its keys equal the registry ids. No sixth list.

| folder | asserts |
|---|---|
| `e2e/smoke` | each game loads, reaches its play scene, `renderer.type` is WEBGL, `textures.exists('ui')`, no console error, no failed request or Phaser `loaderror` |
| `e2e/glitch` | per game, in menu, play, game over and high-score entry: the glitch list below |
| `e2e/consistency` | the same shared screens across games: START and RESTART sizes and positions match, plate heights match, the font is loaded (`document.fonts.check`); still-screen pictures per game; site screens at 1280 |
| `e2e/perf` | per game, median frame time over 5 s of scripted play and bytes to first playable frame; writes `e2e/perf/baseline.json` once, then gates against it |

- **Known failures:** `e2e/glitch/known.ts` lists today's glitches per game. A game's entry is deleted at its turn, and the run must then pass.
- **Tolerance:** new still-screen pictures allow 1% of pixels to differ, under `?test=1&seed=42` (rain and scanlines off). Old specs keep 20% until their pictures are retaken.
- **Baselines:** made on this Mac (darwin). A game's linux pictures are deleted when its darwin ones are retaken.
- **WebGL:** test Chromium gets WebGL 2 with the suite's flags; `smoke` asserts it so a Canvas fallback cannot pass silently.
- **One Canvas test:** `smoke` opens Matrix Invaders once with Phaser forced to Canvas by a test-only flag and checks the shared screens draw their plain rectangles. Nothing else would ever run that path.
- **Skips:** the two tests skipped today stay skipped and are named in the baseline.
- **Perf runs against the build:** a separate `playwright.perf.config.ts` with webServer `bun run preview` and service workers blocked, so dev-server modules and precache downloads do not count as game bytes.
- **Agent-driven pass:** once, at QA time, an agent plays each game in a real browser and looks at the menu, a full run, game over, high-score entry, pause and the site modals. Findings become new glitch checks where a check can catch them.

A glitch is any of these:
- a console error, a failed request, or a Phaser `loaderror`;
- a missing texture (any display object using `__MISSING` under `__TEST__`);
- a blank canvas (fewer than 1% non-background pixels);
- a HUD element outside the canvas, or two overlapping (from `__UI_ELEMENTS__`);
- text wider than its panel's inner rect;
- a colour outside the palette on a shared screen: more than 0.5% of pixels further than a small distance from every token, ramp colour or blend of the two;
- frame time over its gate.

## Performance budget
| measure | before | gate |
|---|---|---|
| build time | 5.4 s | recorded |
| Phaser chunk | 1,444 KB | recorded (no new dependency, so it should not move) |
| app chunk | 418 KB | recorded |
| PWA precache | 263 files, 11.1 MB | under 12 MB |
| unit tests | 3,603 pass | all pass |
| e2e | 58 of 65 (5 known failures, 2 skipped) | no new failure |
| frame time, per game | to record before any game changes | no more than 15% worse |
| bytes to first playable frame, per game | to record before any game changes | no more than baseline + 300 KB |
| playthroughs | every milestone reached | every milestone still reached |

**Weight changes**
- `public/assets/audio/music/thelastmystery.wav` (42 MB, loaded by no code) moves to `desiredassets/global/audio/`. It leaves `dist/`; it was never precached (audio is outside the glob).
- Precache gains `ui.png`, `ui.json` and the CSS slices. Budget: `ui.png` at most 220 KB (the pipeline prints its size and fails above that), CSS slices at most 150 KB.
- Per-game skin files sit in `public/assets/skin/games/` and are precached with the rest (about 28 KB); the `globIgnores` entry went when they were committed.
- Loaded-but-unused textures stop loading in each game's turn (listed per game). The largest is Metris, about 245 KB.
- Not decided, Tom's to take: `public/assets/ui/icons` (6.7 MB, used by no code) matches the precache glob.

## The move to bun
One change. Bun installs and runs scripts; node stays underneath Vitest, Playwright and the build; never `--bun`.

| file | change |
|---|---|
| `package-lock.json` | removed |
| `bun.lock` | added (untracked today) |
| `package.json` scripts | add `"skin": "node scripts/skin/build.mjs"`; remove `test:e2e:docker` (its Docker files are not on disk) |
| `playwright.config.ts` | :93 `bun run dev --host 0.0.0.0`; comments :6-8 |
| `CLAUDE.md` | :6-12 and :39 |
| `AGENTS.md` | :7, :10, :13, :16, :25, :28, :31 (`bunx tsc --noEmit`), :34, :37, :149, :152, :155, :158, :161, :245 (`bunx playwright install chromium`), :248, :251 (also fix `e2e/gameplay/` to `e2e/playthrough/`), :254, :271, :274, :275 |
| `README.md` | :44-45, :64-71 |
| `PLAYWRIGHT_BULKUP.md`, `PERFORMANCE_AUDIT_v2.0.md`, `gameplaye2esuiteprd.md`, `loop-full.sh` | every `npm` and `npx` |

- `npm test -- --run` becomes `bun run test --run`. Never `bun test`: that is bun's own runner, not Vitest.
- Vercel installs with bun once `bun.lock` stands alone, and still builds on Node.

## Order of work
### Foundations (one sitting each)
1. **Move to bun.** Done when `bun install --frozen-lockfile` and `bun run build` pass, and `git ls-files package-lock.json` prints nothing.
2. **Games table and smoke.** Move the two `.webp` previews to `public/` as URL strings; add `e2e/support/games.ts` and `e2e/smoke`. Done when `bunx playwright test e2e/smoke` passes for 12 games with WEBGL (the `ui` check joins at step 7; CtrlSWorld's and CloudJumper's missing files are listed as known failures).
3. **Record the before numbers.** Add `e2e/perf` and its config. Done when `e2e/perf/baseline.json` holds frame time and bytes for all 12 games.
4. **Weight.** Move the wav. Done when `bun run build` leaves no `.wav` in `dist/` and the precache count is written down.
5. **Skin pipeline, part 1.** Manifest, recolour and Chromium rasterising of every part. Done when `bun run skin` writes one PNG per part and a contact sheet matches the prototype's colours.
6. **Skin pipeline, part 2.** Shelf packer (composed in the Chromium page, so no PNG library), `ui.json` with `scale9Borders`, CSS slices, kit backdrops, per-game outputs, `.gitignore` negation for `ui.png`, `ui.json`, `css/` and `backdrops/` only. Done when `git status` lists those, does not list `public/assets/skin/games/`, and `ui.png` is under 220 KB.
7. **Shared layer.** Factories, Canvas fallback, mock, atlas load, LINEAR filter, font wait, test registry. Done when `bun run test --run src/lib/phaser/ui` passes and smoke shows `ui` loaded in 12 games.
8. **Glitch and consistency checks.** Done when `bunx playwright test e2e/glitch` runs and `known.ts` holds today's glitches as the starting list.
### Matrix Invaders and the portal
9. **Shared screens.** Menu, countdown, game over, high-score entry. This changes all games at once, so every game's menu and final pictures are retaken now (darwin), and their linux pairs deleted. Done when consistency passes on all 12.
10. **Invaders HUD and layout.** Done when its glitch entry is deleted and glitch passes.
11. **Invaders backdrop, icons and effects; stops loading.** Done when its perf gates pass and its 6 pictures are retaken.
12. **The portal.** Frame, dashbar, pause card, modals, toasts, crash fallback, mobile gate. Done when `e2e/visual/ui` and `e2e/responsive` pictures are retaken and pass at 1%.
### Tom looks
13. **Tom looks** at the Invaders menu, a normal wave, a boss wave, game over, high-score entry, the portal frame, dashbar, pause, one modal and the mobile gate. Five questions for him: is the kit sharp enough at HUD size; are the backdrops too strong; is the plate the right part for scores; does he like the site's mint, amber and pink-red in place of the games' pure cyan, yellow and red; and does free-pack art go into the public repo. Nothing below starts until he says go.
### The other eleven (each one or two sittings, done when its glitch entry is gone, its pictures retaken and its perf gates pass)
14. CodeBreaker
15. VortexPong
16. SnakeClassic
17. Metris
18. MatrixCloud
19. CloudJumper
20. NeoJump
21. AgentChase
22. MatrixFrogger
23. RhythmHacker
24. CtrlSWorld (its five failing tests are fixed here)
25. Landing grid cards (`panel.grid`), then the agent-driven QA pass.

## Traps
- **`.gitignore:13` ignores `*.png`.** Negate `public/assets/skin/ui.png`, `css/` and `backdrops/` or the atlas and slices never reach git; negate `public/assets/skin/games/*/*.png` too (committed since 18 Dec). The 199 tracked PNGs were force-added.
- **`.gitignore:37` ignores `/e2e`.** New spec files need `git add -f` (AGENTS.md:241).
- **`.gitignore:27-28, :34, :36` list `package.json` and `package-lock.json`**, yet both are tracked. `bun.lock` is not ignored.
- **11 games override `loadCommonAssets()` without `super`.** The atlas must load in `BootScene.preload()` itself.
- **The boot screen cannot wear the kit**: the atlas is still loading in that same `preload()`.
- **CtrlSWorld overrides `BootScene.create()`**, so the font wait and the LINEAR filter must be called there too.
- **`BaseScene.shutdown()` never runs** (no SHUTDOWN subscription), so the UI layer cleans up on its own SHUTDOWN listener.
- **Ten games set `pixelArt`**, so the atlas is NEAREST unless the filter is set after load.
- **There are no mipmaps** (`mipmapFilter: ''`), so a part shrunk a long way loses its thin lines. The atlas holds each part at twice its on-canvas size, never at twice kit units. Check sharpness at HUD size on Tom's look.
- **NineSlice draws nothing on Canvas**, and the unit-test Phaser mock has no `add.nineslice`: add it to `src/test/setup.ts:9-23`.
- **Five copies of the games list** (registry, App bindings, fixture `GAME_IDS` and titles, `saveKeys.ts`, `SCOREBOARD_GAME_IDS`) and two id schemes (kebab and camel). New tests read the registry.
- **`gameRegistry.ts` imports two `.webp` files (:2-3)**, which Playwright cannot import. Move them first.
- **`waitForGameOver` matches the literal `GameOverScene`**, not CtrlS's own keys.
- **`MATRIX_COLORS` is shared by all games** and holds pure cyan #00ffff, yellow #ffff00 and red #ff0000, not the site's tokens. The one palette is the site's tokens (`src/styles/theme.css`). Change colours at the shared screens' call sites and in each game at its turn; the constants themselves change last, after the eleven, so no untouched game shifts.
- **The primary button is bright lime**: its label must be dark.
- **The precache glob takes every PNG and JSON in `public/`** up to 5 MiB. A file that should load only when its game opens needs `globIgnores`.
- **FIT letterboxes non-16:9 canvases** (560x700, 400x600, 800x700, 800x640, 640x400). The portal frame sits round the bezel, not the canvas.
- **Moving the wav does not shrink the repo**: it stays in git history.
- **`bun test` is not `bun run test`.**

## What this does not cover
- **Player sprites:** Neo (AgentChase, Frogger), bird variants, snake heads, invader ship animation, CloudJumper player.
- **Top-down and front-facing enemies:** Agent walkers, sentinel, the four invader types, the Invaders boss.
- **Game pieces:** tetromino tile states, brick cracks and special bricks, notes and lanes, cloud platforms, the wide paddle, pipes and caps, maze layouts, road tiles.
- **Text art:** countdown numerals, PERFECT/GREAT/GOOD/MISS, digits 0/1, title and glyph atlases.
- **Icons the kit lacks:** shield, clock or time-slow, heart, multiplier, star or rank.
- **Portraits:** the six CTRL-S NPCs.
- **Audio:** every music, sound and jingle wish.
- **Also out:** gameplay changes (such as NeoJump enemies that shoot), the 839 existing type errors (new or changed files add none), a new engine, pushing or deploying, and a legal reading of the licences. Neither licence asks for credit (read 17 Dec 2026); the README gets one credits line for both makers anyway.

## Decided for you, yours to overturn
1. One kit, NIGHT PROTOCOL; its CTA is the primary button and `btn_neon` the secondary.
2. Kit colours move to the arcade tokens by hue and keep their own lightness; greys become green-greys. The one palette is the site's tokens (mint #00FFAA, amber #FFAA00, pink-red #FF3366), so each game's pure cyan, yellow and red shift to those as it is reskinned.
3. No kit font: Press Start 2P and the arcade's fonts stay, and scenes wait for the font.
4. `bun run skin` builds one committed atlas and CSS slices from the uncommitted kit, with no new dependency. Each part is held at twice the size it is drawn.
5. One shared UI layer, asked by part name, NineSlice on WebGL, plain rectangles on Canvas, loaded in `BootScene.preload()`.
6. Stand-ins for what the kit lacks: header strip for toasts and plates, cropped energy bar for timers, boss bar from the hack bar in red, heat bar for 5 or fewer pips.
7. The site wears the kit through CSS `border-image`; phones and tablets see only the desktop-required card.
8. Free packs only where they fit: city layers, the kit's two backdrops, Sparks, Smoke, Card, Money, tesla trap, antagonists in side-view games. Free-pack art: you said commit it (see "Free packs").
9. Matrix Invaders goes first, end to end, with a kit HUD, icons, sparks, smoke and a skyline.
10. Order: foundations, Invaders and portal, Tom looks, then the eleven, CtrlSWorld last.
11. Four new test folders read the one games table; new pictures allow 1%; baselines on this Mac.
12. "No worse than today": frame time within 15%, bytes within 300 KB, precache under 12 MB, every playthrough still passes.
13. Bun installs and runs scripts; node stays underneath; one change with every doc.
14. Out of scope: type errors, a new engine, audio, art nothing here covers, pushing.

## Corrections
1. **Ten games set `pixelArt`, not nine.** `_shared.md` says nine; its own table and every `config.ts` show ten (all but CtrlSWorld and RhythmHacker). The Traps say ten.
2. **Matrix Invaders has no extra-life pickup.** Its power-ups are rapid fire, shield, score multiplier and bomb (config.ts:10). Decision 9's extra-life icon is written instead as `icon.medkit` on the "wave complete, health restored" toast. Shield and 2X keep their generated circles.
3. **No NeoJump enemy shoots today** (no enemy projectile code in its GameScene or config). The antagonist's Idle and Walk frames dress the existing enemy; its Attack and Projectile frames are not used.
4. **`GAME_REGISTRY` cannot be imported by Playwright as it stands**: `gameRegistry.ts:2-3` imports two `.webp` files. Written instead: move those two previews to `public/` as URL strings (the other ten are already URLs), then the suite imports the registry.
5. **AgentChase's maze is taller than its canvas.** 31 rows from y40 end at y660 on a 620 canvas, so rows 29-30 are off screen today. `offsetY = 40` appears 11 times in GameScene.ts, not 10. The map grows the canvas to 700.
6. **SnakeClassic's right HUD column is 124 px** (x516-640), not 164. Right plates are 110 wide.
7. **Approximate scene lines:** Invaders GameScene class is at :21 (not ~118) and BootScene at :18; VortexPong BootScene :18 and GameScene :51; CodeBreaker MenuScene :31; AgentChase MenuScene :8. No layout depends on them.
8. **The prototype's colour mapping flattens lime shading.** Every saturated colour at value 0.45 or above becomes the full token, so the lime gradient stops (#5D941A, #4A7A12, #C8FA7A) all become #00FF00. Settled after this was found: the skin script scales lightness within each token (the colour table shows the result), so the filled button keeps its gradient. The prototype's script is the reference for the greys only.
9. **The boot screen cannot wear the kit** under decision 5, because the atlas loads in the same `preload()`. Written: the boot bar stays Graphics. If Tom wants it skinned, Phaser's scene `pack` setting loads the atlas before `preload()`.
10. **Decision 12's "backdrops and sprites load when their game opens"** is not how the precache works today: the glob takes every PNG in `public/`, game sprites included. Written: new per-game skin files go under `public/assets/skin/games/` with a `globIgnores` entry; existing game folders stay precached as today.
