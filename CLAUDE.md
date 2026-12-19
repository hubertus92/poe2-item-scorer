# Notes for Claude (this repo)

- The owner (Hubi) is not a programmer. Answer in Hungarian, keep it short, save usage. Mention cheaper or better options before big changes.
- Do not code before Hubi says "mehet" when he is still brainstorming. Batch changes into one commit/build.
- Keep `CHANGELOG.md` "Unreleased" up to date (English line + `HU:` line). Rename it to a version only when Hubi says he publishes.

## Quick preview (no installer)
`node tools/build_preview.mjs` builds `dist/preview/{index,panel}.html`: the real panel + engine + data, paste an item (Ctrl+Alt+C text) and score it.
It is also published as a private Claude artifact (slug 8d4ab282-81b0-480f-bd9e-86b66e36007a). After a change: rebuild, then republish both files with `publish_files` (slug + base_version from `get_artifact`).
Use it first for UI/scoring changes; build the real installer (GitHub Actions) only for finished versions. It does not test the hotkey or the overlay position.

## For other projects
Hubi wants this offered by default: when starting any program/app project where a UI or logic can run as plain web code, offer a "quick preview" (one self-contained page, no install, separate from any installed app) before suggesting installers or local dev setups.
