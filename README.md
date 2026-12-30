<p align="center"><img src="docs/logo.png" width="128" alt="PoE2 Item Scorer logo"></p>
<h1 align="center">PoE2 Item Scorer</h1>
<p align="center">Item scorer and craft helper for the Path of Exile 2 endgame</p>
<p align="center"><b>English</b> | <a href="README.hu.md">Magyar</a></p>
<p align="center">
  <a href="../../releases/latest"><img src="docs/buttons/download.png" width="220" alt="Download"></a>&nbsp;
  <a href="https://discord.gg/TWQjbKbwtS"><img src="docs/buttons/discord.png" width="220" alt="Discord"></a>&nbsp;
  <a href="https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml"><img src="docs/buttons/bug.png" width="220" alt="Report a bug"></a>&nbsp;
</p>

Move your mouse over a rare item and press the hotkey (Ctrl+Q, you can change it). One panel shows you right away:

- **how good the item is**, from 0 to 10, and how much each mod adds,
- **what to put on it**, with craft steps, their price and their chance,
- **what it sells for now, and what it would sell for after the craft**, one click away on the trade site.

<p align="center"><img src="docs/screenshots/panel.png" width="900" alt="The panel: score, suggested mods and craft steps side by side"></p>

<table><tr><td>

**The score is a starting point, not a verdict.** The program does not say that a mod is good because it is rare, or that a number is right because it was calculated. The default levels were set by hand, from own experience and the current state of the market. No database can match them to every build or to the meta, and both can change at any time, so **every one of them can be changed to suit you**.

</td></tr></table>

<table><tr><td>

⚠ **Test phase, first version:** the program now scores jewels, rare and magic tablets and Tier 15-16 maps too. This scoring is still experimental; feedback is welcome, so that the data can be made more accurate.

</td></tr></table>

## What makes up the score?

1. **How strong the mod is.** Every mod has a level for each item type: Very strong, Strong, Medium or Weak.
2. **The tier of the mod.** A Very strong mod at T1 is worth 10 points, and less at lower tiers.
3. **The base item.** The same mod is worth more on a good base than on a weak one.
4. **How the mods fit together.** Mods that are stronger together get extra points. Mods that clash, such as an attack and a caster mod on one item, are worth less. Weapons are also scored by what they are used for, and the panel shows their DPS.
5. **Your own changes.** They always override the default levels.

If the program does not know a mod, it says so: the mod is marked **Unknown** and is worth 0 points until you give it a level.

How often a mod rolls does not count in the score. It is used for the chances of the craft steps. A mod is not good just because it is rare.

## Jewels, tablets and Waystones (test phase)

On jewels the mods that belong together decide the score, on tablets (rare and magic) the combination of mods, on maps the numbers of the map. The tablet and Waystone rules can be changed in Settings.

<p align="center"><img src="docs/screenshots/jewel.png" width="900" alt="Jewel score"></p>
<p align="center"><img src="docs/screenshots/tablet.png" width="420" alt="Magic tablet score"></p>
<p align="center"><img src="docs/screenshots/waystone.png" width="420" alt="Waystone score"></p>
<p align="center"><img src="docs/screenshots/rules.png" width="860" alt="Tablet rules in Settings"></p>

## Make it yours

Your build or the market may value things differently than the default levels do.

- **For one item:** click the mod on the panel and pick another level. Tick "Only on this item" and nothing else changes.
- **For every item:** Settings lists all mods and bases for each item type. On armour the same mod can have a different level on Armour, Evasion and Energy Shield bases. What you change gets a purple background, with the original level next to it.
- **Your own profiles:** save levels under a name, for example for an attribute stacker, and switch between them on the panel. The program tells you when an item is worth much more with one of your profiles.
- **To share:** save your levels or a single profile to a file, give it to others, or load someone else's.
- **It stays:** a new version does not overwrite what you changed. If you want the defaults back, one button resets them, and from then on the newest defaults apply.

<p align="center"><img src="docs/screenshots/settings.png" width="860" alt="The levels of the mods in Settings"></p>

## Craft steps with price and chance

Pick a mod and the program shows how you can put it on the item. The steps come in three price groups: **cheap**, **medium** and **expensive**. The expensive ones are only shown when the item is good enough for them. Each card is one attempt and shows:

- what it costs (poe.ninja prices in your league, updated by themselves),
- the chance of getting the mod you picked,
- the score of the item if it hits, and if it does not,
- which mod it may remove, or which free slot the new one goes into: point at the card and the list marks it.

When there is no reliable data on a mod, the program says that the chance is unknown. It does not make up a number.

**What should you do now?** The "Next step" box shows only the step that comes next, with its price. A cheap Exalted Orb comes before an expensive desecrate.

<p align="center"><img src="docs/screenshots/next_step.png" width="420" alt="The Next step box"></p>

## Check the price before you spend

- **"What does it sell for now?"** The button under the score searches for items like yours, by the mods that matter.
- **"What would it sell for with…?"** The button on a craft card searches for one possible result, so you can see before the craft whether it pays.

Both open the official trade site in your browser with the search filled in. The program itself does not search there and does not put a price on your item.

## Who is it for?

For players who pick up rare items in the endgame and want to decide quickly: drop it, sell it, or craft on it. If you already know what each mod is worth to you, your own levels are where it shines. If you are still learning, the default levels are a good start.

## What it does and does not do

<table align="center">
<tr><th>Scored</th><th>Not scored</th></tr>
<tr><td>Rare rings, amulets, belts</td><td>Unique items, and magic ones except tablets</td></tr>
<tr><td>Rare armour, off-hands</td><td>Items below item level 65</td></tr>
<tr><td>Rare weapons</td><td></td></tr>
<tr><td>Rare jewels, rare and magic tablets, Tier 15-16 Waystones (test phase)</td><td></td></tr>
</table>

- **Three colour themes:** light, dark, extra dark.
- **Two languages:** English and Hungarian.
- **A short tour** takes you through the most important steps at the first start. You can skip it.

<p align="center"><img src="docs/screenshots/themes.png" width="860" alt="The three themes: light, dark, extra dark"></p>

<details>
<summary><b>More details: privacy and how it works</b></summary>

- **Free.** No login, no account, no subscription.
- **It sends nothing about you or your items.** It uses the internet for two things: to download fresh prices, and to check GitHub for a new version.
- **It never touches the game's memory.** It reads the item text from the clipboard, one copy per hotkey press.
- Changes: [CHANGELOG.md](CHANGELOG.md)

</details>

## Download

Get the latest version from the [Releases page](../../releases): the `.exe` installer for Windows, or the `.AppImage` / `.deb` for Linux (experimental; on Wayland you have to copy the item yourself, then press the hotkey).

**Windows warning:** the installer is not code-signed, so Windows SmartScreen may say "Windows protected your PC". Click "More info", then "Run anyway". The full source code is in this repository, and GitHub Actions builds the installer from it.

This is an **open beta** (0.11.x). Use at your own responsibility.

<table><tr><td>

<h3>📦 Looking for the old version based on builds?</h3>

0.10 is a completely new program. The old one [stays available separately](../../releases/tag/v0.9.8-classic) as the **Classic** edition. It is no longer developed and does not update itself to the new one.

</td></tr></table>

## Found a bug, or see a mod differently?

Tell us on [GitHub](https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml) or on the [Discord server](https://discord.gg/TWQjbKbwtS). If a score looks odd, send the item text (Ctrl+Alt+C over the item) and say which mod should have which level. That is how the default levels get better.

## Data sources and licence

This product isn't affiliated with or endorsed by Grinding Gear Games in any way, nor by poe.ninja, PoE2DB or RePoE. Path of Exile is a trademark of Grinding Gear Games.

The MIT licence in [LICENSE](LICENSE) covers the program code only. It does not cover the `data/` folder or the game's images.

- Game data and currency icons belong to Grinding Gear Games.
- Mod and base data comes from [RePoE](https://github.com/repoe-fork/repoe).
- Mod weights and crafting tables are taken or derived from [PoE2DB](https://poe2db.tw) ([CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)). The parts that come from it are shared under the same terms: non-commercial, with attribution, share alike. We converted and aggregated the original tables.
- Prices come from [poe.ninja](https://poe.ninja).
