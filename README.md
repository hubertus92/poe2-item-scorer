# PoE2 Item Scorer

Scores Path of Exile 2 rare and magic items (0–10) from the clipboard text, based on what top poe.ninja builds use. Rules: [docs/SCORING.md](docs/SCORING.md).

- `engine/` – parser + scorer (plain JS module, no dependencies; used by the app later)
- `tools/build_scoring_data.py` – rebuilds `data/scoring_data.json` and `data/mods_slim.json` from a poe.ninja character dump and the RePoE PoE2 mod database
- `tests/` – `node tests/run_items.mjs <items_dir>` (set `VERBOSE=1` for per-mod points), `results.md` = latest test table

Rebuild data: `python tools/build_scoring_data.py data/poe2_chars_all.json mods.min.json base_items.min.json data` and `node tools/build_power_ref.mjs data/poe2_chars_all.json mods.min.json base_items.min.json data/power_ref.json`
