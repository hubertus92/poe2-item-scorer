# PoE2 Item Scorer – Scoring Spec v0.1

Status: draft v0.2 (fractured rule added). Scale **0.0–10.0**, one decimal. Rares, magics, jewels in scope. Uniques: out of scope for v1 (only show popularity).

## 1. Input (from one hotkey press)
- Hotkey sends **one Ctrl+Alt+C** (advanced copy). PoE2 then includes affix type and **tier** per mod, e.g. `{ Prefix Modifier "Tempered" (Tier: 3) }`, so no tier guessing is needed.
- Endgame only: items below item level 65 are not scored (`CFG.minIlvl`), because the reference data is endgame gear.
- Parsed fields: item class, base type, item level, rarity, quality, corrupted, explicit mods (family, prefix/suffix, tier, rolled value(s)), fractured/desecrated flags, open prefix/suffix count.

## 2. Data (built offline from poe.ninja + mod database)
Per **build archetype** `b` (currently 10 builds, ~320 chars) plus `global`, per slot `s`:
- `basePct[b][s][base]` – share of rares using that base.
- `modPct[b][s][family]` – share of rares having that mod family; `tiers` histogram.
- `combos2/3[b][s]` – common mod pairs/triples.
- Weapon slot is split by **item class** (Sword, Bow, Staff…), so a bow is only compared with builds using bows.
- From the mod database (RePoE PoE2): which families can roll on a base, tier count and ilvl requirements (needed for replacement suggestions and the ilvl check).

## 3. Per-mod value (0..1)
- Relevance `w = modPct / maxModPct(slot)` → the most common mod in that slot = 1.0.
- Tier quality `q`: T1 = 1.00, T2 = 0.85, T3 = 0.70, T4 = 0.55, T5+ = max(0.20, 0.55 − 0.1·(T−4)). Roll position inside the tier adds −0.05…+0.05.
- `v = w · q`. Mods with `w < 0.05` (off-build, e.g. ele damage on a phys sword) get `v = 0`: they **occupy an affix slot and so pull the score down**.
- **Open affix slot** = potential: `v_open = 0.35` on rares, `0.50` on magic (tunable). Corrupted items: open slots worth 0 (can't craft).
- Unrevealed desecrated mod: treated like an open slot.
- **Fractured mod** (cannot be removed or changed):
  - good fractured mod (`w >= 0.5`): `v · 1.15` (a guaranteed good mod is worth more as a crafting base),
  - weak fractured mod (`0.05 <= w < 0.5`): normal `v`,
  - bad fractured mod (`w < 0.05`): `v = −0.15` → **minus points**, the slot is blocked forever. The panel flags it and never suggests replacing it.

## 4. Item score for build b
- Mods part: `M = Σ v (3 prefix + 3 suffix positions) / Σ ideal` where ideal = top 3 prefix `w` + top 3 suffix `w` for that slot (q = 1).
- Base part: `B = basePct / maxBasePct`; unseen base = 0.1.
- Combo bonus `C`: +0.3 if the item has a common pair, +0.5 for a common triple (only for this build).
- **Rare:** `S_b = 10 · (0.80·M + 0.20·B) + C`, clamped to 0–10.
- **Magic (max 1 prefix + 1 suffix, crafting base):** `S_b = 10 · (0.55·M2 + 0.25·B + 0.20·L)`, where `M2` = (v_prefix + v_suffix) / (top prefix w + top suffix w), and `L` = item level factor (1.0 if ilvl allows T1 of the slot's core mods, scaled down below that).
- Final shown score = **best build** score; the top 3 builds are listed with their own scores. The global (all builds) score is shown as well.

## 5. Output panel
- Big number (e.g. **7.4**), item class + base + ilvl, base score.
- Each mod line with its points (`10·0.8·v/Σideal`), coloured green/yellow/red.
- **Weakest mod** + **top 3 replacements**: same affix type, not already on the item, can roll on this base at this ilvl, sorted by `w` for the best-fit build. Shows expected score after the swap.
- Best-fit builds (top 3).

## 6. Known limits / to tune later
- Only 10 builds × 30–50 characters: rare slots (jewels, offhand) have thin data. The in-app updater can add more builds.
- Current analysis file is truncated to the top 8 bases / 18 mods per slot; the data builder must keep full lists.
- All weights (0.80/0.20, tier table, open slot value) are first guesses; tune with real test items.

## 7. Implementation notes (engine v0.1, 2026-12-18)
- Data: 1254 top characters (33 builds), rares only. Groups = (build, item class) with ≥10 rares, plus "ALL" per class. Built by `tools/build_scoring_data.py`.
- Relevance is computed **per stat** (`w = statShare / maxStatShare`), a mod's `w` = max of its stats. This handles hybrid, essence and desecrated mods consistently.
- Mods in the item text are matched to the mod database by affix name + stat text + tier range; roll position comes from the `value(min-max)` pairs.
- Suggestion: if the item has an open slot, it is filled first; otherwise the weakest removable (non-fractured) mod is replaced. Only suggestions that raise the score are shown. Corrupted items get no suggestion.
- v0.2 tuning (2026-12-18): off-build/bad threshold `w < 0.15` (was 0.05), bad fractured mod `v = −0.30` (was −0.15), combo bonus removed (it pushed good items into the 10 cap).
- v0.3 (2026-12-18): stat shares are **desire-weighted**: each mod counts 0.5 + 0.5·relativeTier (filler low tiers count half), ×1.5 if crafted/desecrated (chosen on purpose). Tier quality = mean of the fixed table and the tier's position in that mod's own ladder. Open slot value = 0.35/0.50 × (ideal / number of slots), so it scales with the build. Next idea: real roll weights (poe2db `DropChance`) → lift = observed / expected.
- v0.4 (2026-12-18): fire/cold/lightning/all-ele res count as one stat (`pseudo_elemental_resistance`, same for max res); chaos res stays separate. In the ideal item an aliased stat fills at most 2 slots. Suggestions list up to 4 reachable tiers with gain and new total.
- v0.5 (2026-12-18): **Power**: weapon DPS (phys+ele, no crit) or armour defences computed from base + mods at **20% quality, no runes**, for the item and for top items alike (`tools/build_power_ref.mjs` → `data/power_ref.json`, compared with all top items of the class and defence type). Percentile blended in: weapons 30%, body armour 25%, other armour 15%. Rune sockets shown by a fixed rule (2H & body 2, other weapon/armour 1, exceptional more). Rune usage is NOT in the current data (collector must save socketed runes) → rune suggestions later.
- v0.6 (2026-12-18): **Lift** from real roll weights (poe2db `DropChance`, `tools/extract_poe2db_weights.py` → `data/mod_weights.json`): lift = share on top rares / share expected from random rolling (per class, ilvl-aware). Mod weight `w ×= clamp(√lift, 0.6, 1.3)`. poe2db pages also list all runes (socketables) per class → future rune suggestions.
- Small builds shrink towards the all-builds score: `t = n/(n+8)`.
- Low-data warning below 50 rares in the class (Wand, Spear, Focus, Talisman, shields, 1H Sword, maces).
- Not yet scored: jewels (no jewel data collected), uniques.

## 8. Mixed scoring (v0.7, 2026-12-18)
- Rare score in every group: `9*M + baseBonus`, baseBonus = −0.5 + 1.5·(baseShare/maxShare), −0.5 if the base is unseen. Magic unchanged.
- (Replaced by section 11.) Rare armour (base has a `*_armour` tag other than `body_armour`, TYPE group n ≥ 30): mods are measured in the `TYPE:<attr>|<class>` group (all builds with that armour type); final = power blend(9·M_type + baseBonus_type) + build bonus `min(0.5, 2·max(0, bestBuildM − M_type))`. No small-build shrink.
- Everything else: best build group as before, with small-build shrink (shown as a "Small-build correction" row).
- Suggestions are scored through the same pipeline (all affected groups), both open slots are evaluated, fire/cold/lightning res are one row.

## 9. Targeted crafts and jewels (v0.8)
- Rare jewels (Ruby/Emerald/Sapphire) are scored like other classes (class "Jewel", 2 prefix + 2 suffix, no base bonus, no key-mod bonus, no power). Jewel mods are domain `misc` in the mod data.
- `data/targeted.json` (tools/build_targeted.py, poe2db class tables cached in /mnt/project-files/data/poe2db_pages/craft): 69 Perfect Essence / Alloy rows {name, kind, id, cls[], lv}. Both remove a RANDOM modifier and add a guaranteed one.
- For each craft that fits the item class, ilvl and does not clash with an existing mod group, every removable mod (not fractured; the new mod's slot type must have room after the removal) is tried through the full score pipeline: `avg` = mean over removals, `best` = lucky case. Shown if best gain >= 0.3, ranked by avg gain, top 3. The new mod is valued at tier quality `targetQ` 0.95.

## Special mods (not scored, flagged)
Genesis Tree (Caster / Minion / Otherworldly), Bloodmarks, jewel desecrated "Lightless" mods and corrupted implicits only come from non-targetable sources and can be very expensive. They are removed from the item before scoring (0 points, their prefix/suffix slot is taken out of the slot count, never the weakest mod). The panel shows them with a white background, bold red text and a red star next to the score ("Special mod: can't roll on items normally"). A Genesis/Bloodmark mod that also rolls normally on the base (same text and name) is not special. Data: `data/special_mods.json`, built by `tools/build_special_mods.py` from poe2db class pages. Amanamu / Kurgal / Ulaman desecrated mods are omen-targetable and scored normally.

## 10. Scoring fixes (0.9.3, 2026-12-22)
All constants are in `CFG` (`engine/scorer.js`).
- **Unknown roll weights:** weight 1 in `data/mod_weights.json` means "poe2db has no data", not "ultra rare". The key mod bonus treats it like a missing weight (no rarity multiplier).
- **Key mod bonus:** at most 1.0 per mod (`coreModMax`), 3 in total (`coreMax`).
- **Ring / amulet base bonus:** a positive bonus is multiplied by `clamp((sum of the filled mods' v / ideal) / 0.4, 0, 1)`. A negative one is unchanged.
- **Hybrid defence mods** (2+ stats, one of them a local armour / evasion / ES `+%`): `w = min(1, sum(share x best roll in this mod family / best roll of the pure mod))`. No lift.
- **Open slots** on rares are worth half of the former value (`openRareMul`). Unrevealed slots, magic items and the belt multipliers are unchanged.
- **Ideal item:** may contain at most one essence / alloy mod of the class (`data/targeted.json`) if that raises the ideal.
- **Wand / staff "Gain x% of Damage as Extra fire / cold / lightning / chaos"** is one family: `w = max(own w, min(1, sum of the four shares / maxStat), 0.5 x the same in the ALL group)`, at most 2 of them in the ideal item.
- **Rows add up:** every row is returned scaled by the share of the mods part (1 − power weight), plus a DPS / defence row (`powerPts`) and, only when the 0–10 limits cut the score, `limitAdj`.
- **`weightsUnknown`** (panel note): `"all"` when the item type has no real weight at all (every weight is 1, or no table), else the list of the item's key mods with weight 1, else `null`. Weights only change the key mod bonus, so an unknown weight on any other mod gives no note. Jewels don't use roll weights.
- Dagger lift was rebuilt with real weights from the 1204 character dump (`poe2_chars_v2_2026-12-19.json`), the one `data/scoring_data.json` is built from.
- **Tier value vs top characters:** `tiers` in the ALL groups of `data/scoring_data.json` = [n, share of T1, T2, ...] on the top characters' items. `q = min(q0, (1 - t) x q0 + t x share)`, where q0 is the fixed table value, share = part of those items with this tier or worse, `t = topTierW x n / (n + topTierK)`. It only lowers a value; newer data tightens it by itself. What counts as a key mod (T1 / T2) still uses q0.
- **Low movement speed tier:** if less than `lowTierShare` (7%) of the top boots have this tier or worse, the item gets `2.5 x (1 - share / 7%)` of the missing-movement-speed penalty (`lowPen`, own row).
- **Weapon DPS reference** (`tools/build_power_ref.mjs`): only builds whose median DPS is at least 60% of the best build's median. `power_ref.json` is now built from the same dump as the scoring data.
- **Weapon builds:** a build whose most common weapon stat is under 77% (`weaponFocusMin`) of the all-builds one is not used for that weapon class (today: Dart Traps and Cluster Trap on daggers).
- Shields, bucklers and foci use the `<class>|-` page of `mod_weights.json` (they never found their weights before). Their lift is built since the 2026-12-23 data.
- **"Weakest" mark:** not on a mod with a fixed tier value of at least 0.6 (`wantedQ`) that another build with 30+ items (`wantedMinN`) wants (w >= 0.4, `wantedW`); the next worst mod is marked, or none if the displayed build wants that one (w >= 0.4). The skipped mods get `wantedBy` (the build with the highest w). Display and replacement target only, points don't change.
- **`alsoSuits`:** up to 2 builds outside the top 3 (30+ items) that want a T1 / T2 mod of the item (w >= 0.4) at least 3 times as much as the ALL group, if the item scores at least 60% of its best build score there. The panel marks them in the build list ("◆ wants") with the mod they want most (`mod`).
- **Jewel desecration (Cranium):** normal jewel mods only, best of 2: one of the 3 offered mods is a desecrated-only one, which is a special mod and not scored.
- **Per-build view (`score(text, { build })`):** points, weakest mod and suggestions for one build. On rare armour only the builds of section 11 can be picked. `allBuilds` lists every build with its score.
- **Item Rarity:** no part of the ideal item, the stat maximum, key mods or missing-mod penalties (weight 0). Each Rarity mod gets `rarityMax x average ideal mod x tier value x f`, where f = clamp((R - 0.35) / (0.7 - 0.35), 0, 1) and R = sum of the other mods' v / ideal of the slots without Rarity. It is never marked "weakest".

## 11. Armour per build (2026-12-22)
Applies to rare items whose base has an attribute type (`str_armour`, `dex_armour`, `str_dex_armour`, ...). Order: the attribute type selects the builds that really wear it, the explicits pick the best of them, the concrete base is scored last by how much that build uses it. The item's score is the score for that build.
- **Data:** `armour` in `data/scoring_data.json`, key `<class>|<attr>_armour`, built by `armour_groups()` in `tools/build_scoring_data.py`. `n` = the build's pieces of this type, `tot` = its pieces of the class.
- **A build is listed** with at least 10 rares of the class, at least 3 of this type, and the type being at least 5% of them.
- **Shares** are blended with the type, 12 pieces' worth (K = 12, chosen by leave-one-out test): `(n x own + 12 x prior) / (n + 12)`. The prior is the type's share. For non-defence stats it is first moved by the build's other pieces of the class (m of them): `(m x other + 12 x type) / (m + 12)`. Local defence stats depend on the type, so they skip that step. Base shares: `(n x own + 12 x type) / (n + 12)`.
- **`ALL`** is the whole type, with 12 pieces' worth of the class average blended into its non-defence stats. It scores the item when no build is listed (shields, bucklers, Strength/Dexterity/Intelligence bodies).
- **Close scores (`leadGap`, 0.3):** among the builds within 0.3 of the highest score (rounded to one decimal), the one with the largest `n / tot` leads the list and gives the item's score. The panel says so in the list when another build scores higher (`leadByWear`).
- These groups get no small-build correction, they are already blended. A mod can no longer borrow weight from a build that does not wear the type, and there is no build bonus.
- Lift, tier shares, roll weights and the low-data note still use the whole class. `wantedMinN` (30) looks at `tot`.

## 12. Data round 2026-12-23
- `poe2_chars_v6_2026-12-23.json`: 1997 characters, 16639 rares (before: `poe2_chars_v2_2026-12-19.json`, 1204 and 10588).
- **Builds** (`tools/builds.py`): skills played by the same people are one build (`variantOf` in the export's `meta`). A character counts once in each of its builds and once in ALL. "<class> / other" characters (326) only count in the all-builds and armour type groups.
- **Build names:** the highest DPS skill, if it is the strongest one for at least 40% of the build and at least 65% play it. Heralds, companions, summons and basic attacks don't count. Otherwise the most played skill stays. Spark is no Stormweaver name: 56% play it, it is the strongest for 12%.
- **Rebuild:** `python tools/build_scoring_data.py <chars> <mods.min> <base_items.min> data`, `python tools/builds.py <chars> builds.json`, `node tools/build_power_ref.mjs <chars> <mods.min> <base_items.min> data/power_ref.json builds.json`.
- Lift is now also built for Sceptre, shields, bucklers and foci.
- ALL is not weighted by the number of players per build.
- Collection stopped in "Knight / other": the later "other" groups and the rare weapon top-up are missing.
- **Missing common mod:** the penalty counts missing mods, not stats ("Adds X to Y Damage" has two stats, min and max).
