<p align="center"><img src="docs/logo.png" width="128" alt="PoE2 Item Scorer logo"></p>
<h1 align="center">PoE2 Item Scorer</h1>
<p align="center">Rare item scorer for the Path of Exile 2 endgame</p>
<p align="center"><b>English</b> | <a href="README.hu.md">Magyar</a></p>
<p align="center"><b><a href="../../releases/latest">⬇ Download</a></b> &nbsp;·&nbsp; <a href="https://discord.gg/TWQjbKbwtS">Discord</a> &nbsp;·&nbsp; <a href="https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml">Report a bug</a></p>

> [!IMPORTANT]
> **This is the final version.** The build data is a snapshot of 23 December 2026 and no database expansion is expected, so builds that become popular later are not in it. Use at your own responsibility.

Found a rare item on the ground in the endgame of Path of Exile 2 (item level 65+) and not sure if it is worth your time? Move your mouse over it, press the hotkey (default: Ctrl+Q, changeable in Settings), and this overlay tells you.

## Two layouts (Settings)

<table>
<tr><th width="50%">Simple</th><th width="50%">Advanced</th></tr>
<tr><td valign="top">Puts the score in front of you and nothing else. The mods, the crafting options (Fill, Crafts) and the matching builds are one click away in tabs.</td><td valign="top">Shows the score, every mod and a few simple crafting ideas all in one list, so the crafting ideas are in your face right away.</td></tr>
<tr><td align="center" valign="top"><img src="docs/screenshots/simple.png" width="380" alt="Simple layout"></td><td align="center" valign="top"><img src="docs/screenshots/advanced.png" width="380" alt="Advanced layout"></td></tr>
</table>

## See the score for any build

The main score shows how good the item is for the build it fits best. Playing something else? The **All builds** list at the bottom of the panel (in the Simple layout: on the Builds tab) shows the item's score for the top 3 builds, and a button opens every other build that has enough data for this item type. Search for your class or skill and click it: the points, the weakest mod and the crafting ideas are now shown for that build. **Back** takes you to the normal view.

<table>
<tr><th width="50%">1. Pick a build from the list</th><th width="50%">2. See the item scored for that build</th></tr>
<tr><td align="center" valign="top"><img src="docs/screenshots/build_list.png" width="380" alt="The All builds list with the score for each build"></td><td align="center" valign="top"><img src="docs/screenshots/build_view.png" width="380" alt="The panel showing the score for the chosen build"></td></tr>
</table>

## Who is it for?

Mainly for players who are still learning the game, not for expert crafters. It answers one simple question: *is this rare item worth my attention, or can I ignore it?* That is why it is a **scoring** tool and not a crafting simulator: it only shows a few basic crafting options and does not list every possible crafting method.

## How it works

- **Score from 0 to 10.** The prefixes and suffixes of the item, and also its base item type, are compared with what the currently most popular builds actually wear. Good, build-relevant mods raise the score, useless ones pull it down.
- **Builds.** A "build" here means ascendancy + main skill (for example *Infernalist / Ravenous Swarm*). Right now the data covers 20 builds and about 2,000 characters from [poe.ninja](https://poe.ninja). The panel shows which builds fit the item best, and you can check the score for any other build too. Armour is only compared with builds that really wear that type of base (Strength, Dexterity, Intelligence or mixed).
- **Item Rarity is a bonus.** Rarity brings more loot but does not make a character stronger. A missing Rarity mod never lowers the score, and it only adds points when the other mods on the item are good.
- **A few crafting ideas.** Besides the score, the panel suggests a few basic crafting options (filling an open slot, replacing a weak mod, essences, desecration, ...) and shows how much each one could move the score. Click a suggestion to see every tier with its value range and the score it would give (green = better, red = worse than now). Only tiers that the item level allows are listed.
- **Endgame only: item level 65 or higher.** Items are compared with what endgame characters wear, so a score for levelling gear would be misleading. Below item level 65 the panel tells you this instead of a score.
- **Rare equipment and jewels only.** Other items (maps, uniques, magic items, ...) are not scored, and the panel tells you so.

<details>
<summary><b>More details</b></summary>

- **Not for everything.** If too few top builds use an item type in the current league (for example Quarterstaves), there is nothing reliable to compare against, so the panel says that instead of guessing a score. Such an item can still be valuable.
- **Free to use**: no login, no account, no subscription. Scoring works fully offline and no data about you or your items is sent anywhere. The only internet use is a small check for a new version on GitHub (and the download of it), at start and every few hours; a found update is installed when you close the app. You can also check by hand in Settings.
- **Dated data**: the panel shows the date of the build data.
- It reads the item text from the clipboard (one copy keystroke per hotkey press, so the game gives the full item text) and never touches game memory.
- Scoring rules: [docs/SCORING.md](docs/SCORING.md). Changes: [CHANGELOG.md](CHANGELOG.md).
- The interface is available in English and Hungarian (Settings).

</details>

### The "? Help" screen

The "? Help" link in the panel footer opens a colour guide (a key, like the legend on a map) that explains every colour, frame and label of the panel. In the game the help screen is scrollable; the picture shows all of it, split into four blocks.

<p align="center"><img src="docs/screenshots/help_grid.png" width="860" alt="The help legend"></p>

## Download

Get the latest version from the [Releases page](../../releases): the `.exe` installer for Windows, or the `.AppImage` / `.deb` for Linux (experimental; on Wayland you have to copy the item yourself, then press the hotkey or use the tray entry).

**Windows warning:** the installer is not code-signed (that costs money), so Windows SmartScreen may say "Windows protected your PC". Click "More info", then "Run anyway". The full source code is in this repository and the installers are built automatically by GitHub Actions from it (`.github/workflows/build.yml`).

This is an open beta (0.9.x): scoring weights are still being tuned, so please report odd scores as an issue and include the item text.

## Found a bug or have a suggestion?

Please tell us! Open an issue on [GitHub Issues](https://github.com/hubertus92/poe2-item-scorer/issues) or join the [Discord server](https://discord.gg/TWQjbKbwtS). There is a short bug report form: paste the item text (Ctrl+Alt+C over the item) and say what you expected. The same two buttons are on the "? Help" screen in the app.

## Data credits

**Licence.** The MIT licence in [LICENSE](LICENSE) covers the program code only. It does not cover the files in `data/`.

- Path of Exile game data belongs to Grinding Gear Games.
- Mod and base item data comes from [RePoE](https://github.com/repoe-fork/repoe); its generated data files are owned by Grinding Gear Games.
- Mod weights and crafting tables are taken or derived from [PoE2DB](https://poe2db.tw). PoE2DB publishes its wiki content under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) unless otherwise noted; the parts of `data/` that come from it are shared under the same terms (non-commercial, with attribution, share alike). We converted and aggregated the original tables.
- Build statistics are aggregated from [poe.ninja](https://poe.ninja).

This product isn't affiliated with or endorsed by Grinding Gear Games in any way, nor by poe.ninja, PoE2DB or RePoE.

Path of Exile is a trademark of Grinding Gear Games.

## For developers

<details>
<summary><b>Project layout and build</b></summary>

- `engine/` parser and scorer (plain JavaScript, no dependencies)
- `ui/` panel, settings and "What's new" windows
- `src-tauri/` the desktop shell (Tauri / Rust)
- `data/` generated scoring data; `tools/` scripts that regenerate it
- `tests/` sample items and test runners (`node tests/run_items.mjs <items_dir>`)

Releases are built when a version tag (`v0.9.0`) is pushed. Bump the version first with `node tools/set_version.mjs X.Y.Z`.

Quick try without installing: `node tools/build_preview.mjs` builds `dist/preview/index.html`; paste an item text and score it.

</details>

## License

[MIT](LICENSE)
