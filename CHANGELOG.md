# PoE2 Item Scorer: changelog

Only the changes of the current program, from 0.10.0 on. The old, build-based program is a separate one, and so is [its changelog](docs/classic/CHANGELOG.md).

Csak a mostani program változásai, a 0.10.0-tól. A régi, buildekre épülő program külön program, [külön changeloggal](docs/classic/CHANGELOG.md).

## v0.10.0-beta.3

- Loading a levels file now lists exactly which levels would change.
  HU: Szintfájl betöltésekor a program tételesen kiírja, mely szintek változnának.
- Mods the program cannot rate are marked "Unknown" in orange: they are worth 0 points until you set their level. A second click on a level removes the mark.
  HU: Amit a program nem tud pontozni, az narancssárgán "Nem ismert": 0 pontot ér, amíg be nem állítod a szintjét. A szintre még egyszer kattintva a jelölés lejön.
- Essence, Alloy and desecrated mods have their own settings tab and default levels.
  HU: Az Essence, Alloy és desecrated modok saját fület kaptak a beállításokban, alap szintekkel.
- One search in the settings covers every item type; the origin of a mod is marked in colour.
  HU: A beállításokban egy kereső néz minden item típust; a modok eredete színes jelölést kapott.
- The strength of several mods has been fine-tuned.
  HU: Több mod erősségét finomhangoltuk.
- Close when you click elsewhere: new option under General, off by default.
  HU: Bezárás, ha máshova kattintasz: új beállítás az Általános fülön, alapból kikapcsolva.
- Scoring of body armours, helmets, gloves, belts and amulets is stricter in the middle range. On gloves Rarity is only worth a lot next to good mods. An amulet needs + Skills or Spirit; % Armour with % Energy Shield counts for less.
  HU: A body armour, helmet, gloves, belt és amulet pontozása szigorúbb a középmezőnyben. Gloves-on a Rarity csak jó modok mellett ér sokat. Az amuletre kell + Skills vagy Spirit; a % Armour és % Energy Shield együtt kevesebbet ér.
- Weapons: Bow, Crossbow and Two Hand Sword have their own scales, Crossbow is scored for the Oil Grenade build, physical and Flat elemental damage no longer clash, and suffixes only count fully next to good damage prefixes.
  HU: Fegyverek: a Bow, a Crossbow és a Two Hand Sword saját skálát kapott, a Crossbow az Oil Grenade buildre pontoz, a physical és a Flat elemental sebzés nem üti többé egymást, a suffixek pedig csak jó sebzés prefixek mellett érnek teljes pontot.
- Sceptres are scored either for minions or for the Knight's Squire, with their own levels (reported by Razzah).
  HU: A Sceptre külön pontozást kap minionra és a Knight Squire-jére, saját szintekkel (Razzah jelzése alapján).
- Weapons show DPS, PDPS and EDPS; the trade search uses the DPS and the tiers of the good damage mods.
  HU: A fegyvereken látszik a DPS, PDPS és EDPS; a trade keresés a DPS-t és a jó sebzés modok tierjét is használja.
- The dot of a mod now shows its level, not its points.
  HU: A mod melletti pötty most a mod szintjét mutatja, nem a pontjait.
- Suggested order: a missing must-have mod is tried first, with an Exalted Orb.
  HU: Javasolt sorrend: a hiányzó kötelező mod kerül előre, Exalted Orbbal.
- Mods that only an Essence, Alloy or Bloodvial gives are listed in their own groups.
  HU: A csak Essence-szel, Alloyjal vagy Bloodviallel elérhető modok külön csoportban vannak.

## v0.10.0 (first open beta of the new program)

- This is a new program: it scores the item itself, no longer against builds. The old, build-based one is available separately as PoE2 Item Scorer Classic on the GitHub Releases page.
  HU: Ez egy új program: magát az itemet pontozza, már nem buildekhez méri. A régi, buildekre épülő program külön, PoE2 Item Scorer Classic néven tölthető le a GitHub Releases oldalról.
- New scoring from 0 to 10: the strength and tier of each mod, the base item and how the mods fit together.
  HU: Új pontozás 0-tól 10-ig: a modok erőssége és tierje, a base item, és hogy a modok hogyan illenek össze.
- Every level can be changed, for one item or for all, and on armour also by base type. Your levels can be saved to a file and shared.
  HU: Minden szint átállítható, egy itemnél vagy mindnél, páncélon base típusonként is. A szintjeid fájlba menthetők és megoszthatók.
- Craft steps with price, chance and the expected score, in three price groups. With more free slots it also suggests an order.
  HU: Craft lépések árral, eséllyel és várható pontszámmal, három árkategóriában. Több szabad helynél sorrendet is javasol.
- Links to the trade site: what the item sells for now, and what it would sell for after the craft.
  HU: Linkek a trade site-ra: mennyit ér most az item, és mennyit érne craft után.
- Three colour themes, a movable panel and a short tour at the first start.
  HU: Három színvilág, áthelyezhető panel és rövid bemutató az első indításkor.
