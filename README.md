# PoE2 Item Scorer

A small overlay tool for Path of Exile 2. Hover an item, press the hotkey (Ctrl+Alt+C), and it scores the item from 0 to 10 based on what the top builds on poe.ninja actually use. It shows the weakest mod, the best crafting moves (fill, replace, essence, desecrate, ...) and which builds the item fits.

![The scoring panel](docs/screenshots/panel.png)

- Works offline: the app has no network access and only reads the item text from the clipboard.
- It sends one copy keystroke per hotkey press and never reads game memory.
- Press `? Help` in the panel footer for a legend that explains every colour, frame and label:

  ![The help legend](docs/screenshots/help.png)

- The interface is available in English and Hungarian (Settings).
- Scoring rules: [docs/SCORING.md](docs/SCORING.md). Changes: [CHANGELOG.md](CHANGELOG.md).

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

## Data credits

- Character and build statistics: [poe.ninja](https://poe.ninja)
- Mod and base item data: [RePoE](https://github.com/repoe-fork/repoe) (PoE2 fork) and [poe2db.tw](https://poe2db.tw)

Path of Exile is a trademark of Grinding Gear Games. This project is not affiliated with or endorsed by Grinding Gear Games, poe.ninja or poe2db.

## License

[MIT](LICENSE)
