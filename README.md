<p align="center"><img src="docs/logo.png" width="128" alt="PoE2 Item Scorer logo"></p>

# PoE2 Item Scorer

**English** | [Magyar](README.hu.md)

Found a rare item on the ground in the endgame of Path of Exile 2 (item level 65+) and not sure if it is worth your time? Move your mouse over it, press the hotkey (default: Ctrl+Q, changeable in Settings), and this overlay tells you.

## Two layouts (Settings)

| Simple | Advanced |
|---|---|
| <img src="docs/screenshots/simple.png" width="300" alt="Simple layout"> | <img src="docs/screenshots/advanced.png" width="300" alt="Advanced layout"> |
| Puts the score in front of you and nothing else. The mods, the crafting options (Fill, Crafts) and the matching builds are one click away in tabs. | Shows the score, every mod and the best crafting moves all in one list, so the crafting ideas are in your face right away. |

## Who is it for?

Mainly for players who are still learning the game, not for expert crafters. It answers one simple question: *is this rare item worth my attention, or can I ignore it?* That is why it is a **scoring** tool and not a crafting simulator: it only shows a few basic crafting options and does not list every possible crafting method.

## How it works

- **Score from 0 to 10.** The prefixes and suffixes of the item, and also its base item type, are compared with what the currently most popular builds actually wear. Good, build-relevant mods raise the score, useless ones pull it down.
- **Builds.** A "build" here means ascendancy + main skill (for example *Infernalist / Ravenous Swarm*). Right now the data covers 35 builds and about 1,200 characters from [poe.ninja](https://poe.ninja). The panel shows which build fits the item best.
- **A few crafting ideas.** Besides the score, the panel suggests a few basic crafting options (filling an open slot, replacing a weak mod, essences, desecration, ...) and shows how much each one could move the score. Click a suggestion to see every tier with its value range and the score it would give (green = better, red = worse than now). Only tiers that the item level allows are listed.
- **Endgame only: item level 65 or higher.** Items are compared with what endgame characters wear, so a score for levelling gear would be misleading. Below item level 65 the panel tells you this instead of a score.
- **Rare equipment and jewels only.** Other items (maps, uniques, magic items, ...) are not scored, and the panel tells you so.
- **Not for everything.** If too few top builds use an item type in the current league (for example Quarterstaves), there is nothing reliable to compare against, so the panel says that instead of guessing a score. Such an item can still be valuable.
- **Free to use**: no login, no account, no subscription. Scoring works fully offline and no data about you or your items is sent anywhere. The only internet use is a small check for a new version on GitHub (and the download of it), at start and every few hours; a found update is installed when you close the app.
- **Fresh data**: the build data is refreshed about once a week and shipped with new versions.
- It reads the item text from the clipboard (one copy keystroke per hotkey press, so the game gives the full item text) and never touches game memory.
- Scoring rules: [docs/SCORING.md](docs/SCORING.md). Changes: [CHANGELOG.md](CHANGELOG.md).
- The interface is available in English and Hungarian (Settings).

### The "? Help" screen

The "? Help" link in the panel footer opens a colour guide (a key, like the legend on a map) that explains every colour, frame and label of the panel. In the game the help screen is scrollable; the picture shows all of it, split into four blocks.

<img src="docs/screenshots/help_grid.png" width="860" alt="The help legend">

## Download

Get the latest version from the [Releases page](../../releases): the `.exe` installer for Windows, or the `.AppImage` / `.deb` for Linux (experimental; on Wayland you have to copy the item yourself, then press the hotkey or use the tray entry).

**Windows warning:** the installer is not code-signed (that costs money), so Windows SmartScreen may say "Windows protected your PC". Click "More info", then "Run anyway". The full source code is in this repository and the installers are built automatically by GitHub Actions from it (`.github/workflows/build.yml`).

This is an open beta (0.9.x): scoring weights are still being tuned, so please report odd scores as an issue and include the item text.

## Project layout

- `engine/` parser and scorer (plain JavaScript, no dependencies)
- `ui/` panel, settings and "What's new" windows
- `src-tauri/` the desktop shell (Tauri / Rust)
- `data/` generated scoring data; `tools/` scripts that regenerate it
- `tests/` sample items and test runners (`node tests/run_items.mjs <items_dir>`)

Releases are built when a version tag (`v0.9.0`) is pushed. Bump the version first with `node tools/set_version.mjs X.Y.Z`.

Quick try without installing: `node tools/build_preview.mjs` builds `dist/preview/index.html`; paste an item text and score it.

## Found a bug or have a suggestion?

Please tell us! Open an issue on [GitHub Issues](https://github.com/hubertus92/poe2-item-scorer/issues) or join the [Discord server](https://discord.gg/TWQjbKbwtS). There is a short bug report form: paste the item text (Ctrl+Alt+C over the item) and say what you expected. The same two buttons are on the "? Help" screen in the app.

## Data credits

- Character and build statistics: [poe.ninja](https://poe.ninja)
- Mod and base item data: [RePoE](https://github.com/repoe-fork/repoe) (PoE2 fork) and [poe2db.tw](https://poe2db.tw)

Path of Exile is a trademark of Grinding Gear Games. This project is not affiliated with or endorsed by Grinding Gear Games, poe.ninja or poe2db.

## License

[MIT](LICENSE)
