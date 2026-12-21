# PoE2 Item Scorer

A small overlay tool for Path of Exile 2. Hover an item, press the hotkey (Ctrl+Alt+C), and it scores the item from 0 to 10 based on what the top builds on poe.ninja actually use. It shows the weakest mod, the best crafting moves (fill, replace, essence, desecrate, ...) and which builds the item fits.

- Works offline: the app has no network access and only reads the item text from the clipboard.
- It sends one copy keystroke per hotkey press and never reads game memory.
- Windows installer is built by GitHub Actions (`.github/workflows/build.yml`); Linux builds are experimental.
- Scoring rules: [docs/SCORING.md](docs/SCORING.md). Changes: [CHANGELOG.md](CHANGELOG.md).

## Project layout

- `engine/` parser and scorer (plain JavaScript, no dependencies)
- `ui/` panel, settings and "What's new" windows
- `src-tauri/` the desktop shell (Tauri / Rust)
- `data/` generated scoring data; `tools/` scripts that regenerate it
- `tests/` sample items and test runners (`node tests/run_items.mjs <items_dir>`)

Quick try without installing: `node tools/build_preview.mjs` builds `dist/preview/index.html`; paste an item text and score it.

## Data credits

- Character and build statistics: [poe.ninja](https://poe.ninja)
- Mod and base item data: [RePoE](https://github.com/repoe-fork/repoe) (PoE2 fork) and [poe2db.tw](https://poe2db.tw)

Path of Exile is a trademark of Grinding Gear Games. This project is not affiliated with or endorsed by Grinding Gear Games, poe.ninja or poe2db.

## License

[MIT](LICENSE)
