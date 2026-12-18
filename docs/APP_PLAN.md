# Desktop app – build plan (v1)

Goal: a tiny Windows overlay. Hotkey over an item in PoE2 → one copy → score with `engine/` → show panel **A** (see `docs/ui_mockups_v1.html`, variant A + Settings).

## Decisions (Hubi, 2026-12-18)
- Layout: **A only** (compact one column). C ("mini mode") maybe later. B dropped.
- Default hotkey **Ctrl+Q** (changeable in Settings). Close: **Esc** or **click outside**. No auto-hide.
- Fixed position like his EE2: full-height narrow panel (~340 px) docked **left of the PoE2 inventory** on the game's monitor. Side/offset adjustable in Settings.
- UI English. Installer is built by **GitHub Actions** (no dev tools on Hubi's PC).

## Stack
- **Tauri v2** (Rust shell + WebView2). Front end: plain HTML/CSS/JS, no framework, no bundler. The engine is already plain ES modules → import directly.
- Plugins: `global-shortcut`, `clipboard-manager`, `store` (settings JSON), tray icon (core). Key sending: `enigo` crate (or `windows` crate `SendInput`).
- Data: `data/scoring_data.json`, `mods_slim.json`, `power_ref.json`, `mod_weights.json` bundled as resources, loaded **once** at startup into the webview (scorer kept in memory). Target: < 50 ms hotkey → panel, < 80 MB RAM, ~0% CPU idle.

## Hotkey flow (the only thing that touches the game)
1. Global shortcut fires (Rust).
2. Optional guard: foreground window title is "Path of Exile 2" (setting, default on). Otherwise ignore.
3. Save current clipboard text, wait for the user's Q to be released is NOT needed; send **one Ctrl+Alt+C** (advanced copy, gives tiers). Setting: "Copy mode: Ctrl+Alt+C / Ctrl+C".
4. Poll clipboard every 10 ms up to 300 ms for a change; restore the old clipboard afterwards (setting, default on).
5. Emit `item-text` event to the panel window; panel runs `scorer.score(text)` and renders; window shows + focuses.
6. On Esc / blur: hide, give focus back to the PoE2 window.
- Never: memory reading, packet reading, repeated inputs, macros. One key combo per hotkey press, max 1 press / 300 ms (debounce).

## Windows
- `panel`: frameless, always-on-top, skip taskbar, not resizable, hidden at start. Position computed from the PoE2 window rect: inventory width ≈ 0.613 × game height (measured from Hubi's 1440p screenshot), panel placed just left of it, full game height. Settings: anchor (left of inventory / right edge / left edge), x-offset, width, scale.
- `settings`: normal small window (~460×560), opened from tray or ⚙ in the panel footer. Content = mockup Settings section: hotkeys (click box → press combo), overlay position/opacity/size, "only when PoE2 is active", scoring threshold, data info + "Update now" (disabled until the updater milestone).
- Tray: Settings, Open data folder, Quit.

## Panel content (maps to `scorer.score()` result)
Header: name/base/class/ilvl, big score (color: <4 red, 4–6 yellow, ≥6 green) · Mods list (tier badge, text, bar = points, weakest highlighted, fractured marker, open slots) · "Replace X with" table from `suggestion.replacements` (top 3 × tiers → new score) · Best builds from `topBuilds` · Footer: base popularity, low-data warning, power (DPS/def percentile), data date. States: "Not an item", "Unique – not scored", parser error.

## Milestones (each = one PR, coded with Sonnet)
1. **Skeleton + CI**: Tauri app shows an empty panel; GitHub Actions (windows-latest, `tauri-action`) produces an installer artifact. Verifies the pipeline first.
2. **Hotkey → copy → score → panel A** with default settings.
3. **Settings window + persisted settings** (hotkey rebinding live, position, copy mode).
4. **Polish**: focus return, clipboard restore, debounce, error states, test with Hubi's `items/*.txt` via a dev "paste text" box.
5. Later: in-app data updater (collector), rune suggestion display, mini mode C.

Note: installer is unsigned → Windows SmartScreen shows "More info → Run anyway" once.
