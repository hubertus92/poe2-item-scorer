# PoE2 Item Scorer: changelog

Only the changes of the current program, from 0.10.0 on. The old, build-based program is a separate one, and so is [its changelog](docs/classic/CHANGELOG.md).

Csak a mostani program változásai, a 0.10.0-tól. A régi, buildekre épülő program külön program, [külön changeloggal](docs/classic/CHANGELOG.md).

## v0.11.7

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Tablets (test): the rolls count too. Good rolls add points to the rule, as much as real prices show for that pair: a lot on Breach "Hiveblood + Wombgifts" or Irradiated "Effectiveness + Rare Monsters", hardly anything on others. For pairs without checked prices it is a careful estimate.
  HU: Tabletek (teszt): a rollok is számítanak. A jó rollok pontot adnak a szabályhoz, annyit, amennyit a valós árak az adott párnál mutatnak: a Breach „Hiveblood + Wombgifts” vagy az Irradiated „Effectiveness + Rare Monsters” párnál sokat, másoknál alig valamit. Ahol még nincs ellenőrzött ár, ott ez óvatos becslés.
- Tablets and Waystones (test): when a rule fits, the trade search asks for the item's own numbers, so the prices you see are those of equally good ones.
  HU: Tablet és Waystone (teszt): ha illik rá szabály, a trade keresés az item saját számait kéri, így az ugyanolyan jók árát látod.
- Trade search: only Exalted, Chaos and Divine prices are listed, for every item type.
  HU: Trade keresés: minden itemtípusnál csak az Exalted, Chaos és Divine árak jelennek meg.
- Tablet and T15 Waystone rules (test): "Hiveblood + Wombgifts", "Effectiveness + Rare Monsters" (Irradiated) and "Omen chance + revived Monsters Rare" score higher; new rule for "Pack Size 30+, Monster Rarity 40+, Waystone Drop Chance 150+". Your own rules and changes are kept.
  HU: Tablet és T15 Waystone szabályok (teszt): a „Hiveblood + Wombgifts”, az „Effectiveness + Rare Monsters” (Irradiated) és az „Omen chance + revived Monsters Rare” több pontot kap; új szabály a „Pack Size 30+, Monster Rarity 40+, Waystone Drop Chance 150+” kombinációra. A saját szabályaid és módosításaid megmaradnak.

## v0.11.6

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Tablets (test): about 35 new rules from real prices (Breach, Expedition, Delirium, Ritual, Overseer, Abyss, Temple, Irradiated). A few Delirium combinations score higher. Your own rules and changes are kept.
  HU: Tabletek (teszt): kb. 35 új szabály valós árak alapján (Breach, Expedition, Delirium, Ritual, Overseer, Abyss, Temple, Irradiated). Néhány Delirium kombináció magasabb pontot kap. A saját szabályaid és módosításaid megmaradnak.
- T15 Waystones (test): two rules are stricter, so cheap Waystones no longer score 5. "Monster Rarity 65+" now also needs Waystone Drop Chance 110+, and "Pack Size 30+ with Monster Rarity 40+" needs Waystone Drop Chance 120+.
  HU: T15 Waystone-ok (teszt): két szabály szigorodott, így az olcsó Waystone-ok nem kapnak 5 pontot. A „Monster Rarity 65+” mellé már Waystone Drop Chance 110+ is kell, a „Pack Size 30+ és Monster Rarity 40+” mellé pedig Waystone Drop Chance 120+.

## v0.11.5

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Tablets (test): many new rules from real prices (Abyss, Delirium, Irradiated, Temple, Ritual), so valuable combinations no longer score low. "Effectiveness + Rare Monsters" now counts only on Irradiated and Abyss tablets. Your own rules and changes are kept.
  HU: Tabletek (teszt): sok új szabály valós árak alapján (Abyss, Delirium, Irradiated, Temple, Ritual), így az értékes kombinációk nem kapnak alacsony pontot. Az „Effectiveness + Rare Monsters” mostantól csak Irradiated és Abyss tableten számít. A saját szabályaid és módosításaid megmaradnak.

## v0.11.4

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Faster: the score appears at once after the hotkey, the craft ideas follow a moment later. Before, some items showed a black window first.
  HU: Gyorsabb: a hotkey után azonnal megjelenik a pontszám, a craft ötletek egy pillanattal később jönnek. Eddig néhány itemnél előbb fekete ablak látszott.

## v0.11.3

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Waystones (test): refined with more real prices, with several new rules, also for cheaper maps. Your own rules and changes are kept.
  HU: Waystone (teszt): további valós árak alapján finomítva, több új szabállyal, az olcsóbb mapokra is. A saját szabályaid és módosításaid megmaradnak.
- Waystones (test): a map that no rule fits now gets 2 points at most (before 3.5).
  HU: Waystone (teszt): az a map, amelyre egy szabály sem illik, mostantól legfeljebb 2 pontot kap (eddig 3,5-öt).

## v0.11.2

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Waystones (test): many new and changed Tier 15 and 16 rules, based on price checks. Your own rules and changes are kept.
  HU: Waystone (teszt): sok új és módosított T15 és T16 szabály, árellenőrzések alapján. A saját szabályaid és módosításaid megmaradnak.
- Waystones (test): Pack Size and Waystone Drop Chance count too; they are shown on the panel, can be used in the rules and are part of the trade search.
  HU: Waystone (teszt): a Pack Size és a Waystone Drop Chance is számít; a panel mutatja őket, a szabályokban használhatók, és a trade keresés is figyeli őket.
- Fixed: a value of 100% or more (for example "+103%") ran past the edge of the panel.
  HU: Javítva: a 100% vagy nagyobb érték (például „+103%”) kilógott a panel szélén.

## v0.11.1

- ⚠ TEST PHASE: the scoring of jewels, tablets and Waystones is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM: a jewelek, tabletek és Waystone-ok pontozása még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Jewels (test): pairs of mods that are valuable on their own now score, from low rolls to near maximum rolls. A fitting third mod adds points. Energy Shield raises a Sapphire a little. The "Melee + Armour" set is gone.
  HU: Jewel (teszt): a magukban is értékes modpárok mostantól pontot kapnak, a gyenge rolltól a közel maximális rollig. Az illő harmadik mod pontot ad hozzá. Az Energy Shield egy kicsit emeli a Sapphire-t. A „Melee + Armour” set megszűnt.
- Tablets and Waystones (test): the rules were refined from price checks, with several new combinations.
  HU: Tablet és Waystone (teszt): a szabályokat árellenőrzések alapján finomítottuk, több új kombinációval.
- Fixed: "Check for updates" now gets the newest version even when an older one was already downloaded (reported by Rockka). Coming from 0.11.0, this one update still runs the old way.
  HU: Javítva: a „Frissítés keresése” egyből a legfrissebb verziót tölti le, akkor is, ha egy régebbi már letöltve várt (reported by Rockka). A 0.11.0-ról ez az egy frissítés még a régi módon fut.

## v0.11.0

- ⚠ TEST PHASE, FIRST VERSION: rare jewels, rare and magic tablets and Tier 15-16 Waystones are scored too. This scoring is still experimental; feedback is welcome, so that the data can be made more accurate.
  HU: ⚠ TESZTÜZEM, ELSŐ FÁZIS: a program már a rare jeweleket, a rare és magic tableteket és a T15-T16 mapokat is pontozza. Ez a pontozás még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.
- Jewels (test): rare Sapphire, Ruby, Emerald and Diamond. Mods that belong together decide the score; with liquid craft ideas and a trade search.
  HU: Jewel (teszt): rare Sapphire, Ruby, Emerald és Diamond. Az összetartozó modok döntik el a pontot; liquid craft ötletekkel és trade kereséssel.
- Tablets (test): rare and magic tablets; the combination of mods gives the score, a free slot counts too. A magic tablet is judged as magic, not as a rare one. With a trade search.
  HU: Tablet (teszt): rare és magic tablet; a modok kombinációja adja a pontot, a szabad hely is számít. A magic tabletet magicként értékeli, nem rare-ként. Trade kereséssel.
- Tablet and Waystone rules (test): the combinations that give the score can be changed, switched off or added in Settings.
  HU: Tablet és Waystone szabályok (teszt): a pontot adó kombinációkat a Beállításokban átírhatod, kikapcsolhatod, és sajátot is felvehetsz.
- Waystones (test): rare Tier 15 and 16 maps, scored by their numbers; with a trade search.
  HU: Waystone (teszt): rare T15 és T16 map, a számai alapján pontozva; trade kereséssel.
- Fixed: the Bloodmark mods of Focus and of Tower Shield, Crest Shield, Targe and Buckler were missing. On Focus, Cooldown Recovery Rate counts as Very strong.
  HU: Javítva: a Focus, Tower Shield, Crest Shield, Targe és Buckler Bloodmark modjai hiányoztak. Focuson a Cooldown Recovery Rate Nagyon erős.

## v0.10.5

- Fixed: the trade search now shows Instant Buyout listings only. Before it also listed In Person ones, whose prices are misleading.
  HU: Javítva: a trade keresés mostantól csak az Instant Buyout hirdetéseket mutatja. Eddig az In Person hirdetések is benne voltak, és ezek ára félrevezető.

## v0.10.4

- Bloodmark mods are listed one by one under "Other mod", each with its own score. The trade search asks for exactly the chosen one; before it was only the best of them.
  HU: A Bloodmark modok egyenként szerepelnek az „Egyéb mod” listában, saját pontszámmal. A trade keresés pontosan a kiválasztottra keres; eddig csak a legjobbra.
- The Bloodvial step says that the mod is random and names every mod that can come, each with its own Trade link.
  HU: A Bloodvial lépés kiírja, hogy a mod véletlen, felsorolja mindet, ami jöhet, és mindegyikhez ad Trade linket.
- Boots: Immune to Chill now counts as a Medium Bloodmark mod, Decompose as "does not count".
  HU: Boots: az Immune to Chill mostantól Közepes erősségű Bloodmark mod, a Decompose „Nem számít”.

## v0.10.3

- Fixed: searching for a second Rarity of Items mod next to a crafted one also found items with only one. The plain Rarity line now asks for more than a single mod can roll.
  HU: Javítva: a crafted mellé keresett második Rarity of Items mod olyan itemeket is talált, amiken csak egy volt. A sima Rarity sor most többet kér, mint amennyit egy mod adhat.
- The same for Life and Mana when a crafted mod and a hybrid mod give it together: the plain line asks for their total.
  HU: Ugyanez Life-nál és Manánál, ha egy crafted és egy hybrid mod adja együtt: a sima sor a kettő összegét kéri.

## v0.10.2

- The desecrated Elemental and Chaos hybrid resistance is worth as much as a T2 elemental resistance, a T1 one is a little better.
  HU: A desecrated Elemental and Chaos hibrid resist annyit ér, mint egy T2 elemi resist, a T1 kicsivel jobb nála.
- A cheap desecrate (Rib, Jawbone, Collarbone) is suggested below 6 points too, when it costs about as much as the Exalted.
  HU: Az olcsó desecrate (Rib, Jawbone, Collarbone) 6 pont alatt is megjelenik, ha nagyjából annyiba kerül, mint az Exalted.
- The program looks for a new version every hour, not only every 6 hours, so updates arrive sooner.
  HU: A program óránként nézi meg, van-e új verzió, nem csak 6 óránként, így hamarabb megjön a frissítés.
- Middling Body Armours score lower: good defence alone is not enough without good suffixes.
  HU: A közepes Body Armourök kevesebb pontot kapnak: a jó védelem magában kevés, ha a suffixek gyengék.

## v0.10.1

- Fixed: an Essence or Alloy was suggested for an item that already has a crafted mod. An item can only have one; two with the rune Astrid's Creativity in a socket. (reported by Rockatona)
  HU: Javítva: a program Essence-t vagy Alloyt ajánlott olyan itemre, amin már van crafted mod. Egy itemen csak egy lehet, az Astrid's Creativity rúnával a socketben kettő. (jelentette: Rockatona)
- Rings with good Life and three elemental resistances score higher.
  HU: A jó Life + három elemi resist gyűrűk több pontot kapnak.
- Hidden desecrated mod: every mod in the "What can the reveal give?" list has a Trade link that shows what the item would sell for with it.
  HU: Rejtett desecrated mod: a „Mit adhat a felfedés?” lista minden modjánál van egy Trade link, ami megmutatja, mennyit érne vele az item.

## v0.10.0 (first open beta of the new program)

- This is a new program: it scores the item itself, no longer against builds. The old, build-based one is available separately as PoE2 Item Scorer Classic on the GitHub Releases page.
  HU: Ez egy új program: magát az itemet pontozza, már nem buildekhez méri. A régi, buildekre épülő program külön, PoE2 Item Scorer Classic néven tölthető le a GitHub Releases oldalról.
- New scoring from 0 to 10: the strength and tier of each mod, the base item and how the mods fit together.
  HU: Új pontozás 0-tól 10-ig: a modok erőssége és tierje, a base item, és hogy a modok hogyan illenek össze.
- Every level can be changed, for one item or for all, and on armour also by base type. Your levels can be saved to a file and shared.
  HU: Minden szint átállítható, egy itemnél vagy mindnél, páncélon base típusonként is. A szintjeid fájlba menthetők és megoszthatók.
- Your own profiles: save levels under a name, switch between them on the panel, share one as a file. The program tells you when an item is worth much more with one of them.
  HU: Saját profilok: a szinteket elnevezett profilba mentheted, a panelen válthatsz köztük, és egyet fájlként is megoszthatsz. A program szól, ha egy item valamelyikkel jóval többet ér.
- Craft steps with price, chance and the expected score, in three price groups. The "Next step" box shows what to do now.
  HU: Craft lépések árral, eséllyel és várható pontszámmal, három árkategóriában. A „Következő lépés” doboz megmutatja, mit csinálj most.
- Weapons show DPS, PDPS and EDPS, and are scored by what they are used for.
  HU: A fegyvereken látszik a DPS, PDPS és EDPS, és a pontozás azt is nézi, mire használják őket.
- Mods the program cannot rate are marked "Unknown" instead of getting a made-up score.
  HU: Amit a program nem tud pontozni, az „Nem ismert” jelölést kap, nem kitalált pontot.
- Links to the trade site: what the item sells for now, and what it would sell for after the craft.
  HU: Linkek a trade site-ra: mennyit ér most az item, és mennyit érne craft után.
- Three colour themes, a movable panel and a short tour at the first start.
  HU: Három színvilág, áthelyezhető panel és rövid bemutató az első indításkor.

## v0.10.0-beta.6

- "Next step" box instead of the suggested order: it shows only what to do now, with its price; a cheap Exalted comes before an expensive desecrate.
  HU: „Következő lépés” doboz a javasolt sorrend helyett: csak azt mutatja, mit csinálj most, az árával; az olcsó Exalted megelőzi a drága desecrate-et.
- Rarity on armour counts more realistically: it lifts a very good item a lot, a middling one a little, a bad one not at all.
  HU: Az armorokon a Rarity reálisabban számít: nagyon jó itemet sokat emel, közepeset keveset, rosszat semennyit.
- Discord and GitHub links in the bottom row; the GitHub one opens the bug report form.
  HU: Discord és GitHub link az alsó sorban; a GitHub a hibajelentő űrlapot nyitja meg.

## v0.10.0-beta.5

- Craft ideas also below 5 points, when the item already has two good mods and a free slot; a note says why.
  HU: Craft ötletek 5 pont alatt is, ha az itemen már van két jó mod és szabad hely; a program meg is írja, miért.
- Prismatic Ring base is rated higher.
  HU: A Prismatic Ring base értékesebbnek számít.

## v0.10.0-beta.4

- Your own profiles: save mod levels under a name (for example for an attribute stacker), switch between them on the panel, and share one as a file. The program tells you when a profile scores an item much higher.
  HU: Saját profilok: a modok szintjeit elnevezett profilba mentheted (például attribute stackerhez), a panelen válthatsz köztük, és fájlként megoszthatod őket. A program szól, ha egy profillal az item jóval többet ér.
- The base stands on top of the score list with its level in words; pointing at it also names the skill it grants.
  HU: A base a pontozás tetején áll, szavakkal kiírt szinttel; ha ráviszed az egeret, a kapott skillt is leírja.
- "Gain % of Damage as Extra Fire / Cold / Lightning Damage" is one common suggestion.
  HU: A „Gain % of Damage as Extra Fire / Cold / Lightning Damage” egy közös javaslat lett.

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
- Simpler score panel: signal bars show how strong a mod is, the tier and the points are green, yellow or red, the origin of a mod is a small label, and clashing mods are told in one line.
  HU: Egyszerűbb pontozó panel: térerő-sávok mutatják a mod erősségét, a tier és a pont zöld, sárga vagy piros, a mod eredete kis címke, az ütközést egyetlen sor jelzi.
- Body Armour: the upper middle range is stricter, and a mod in its lowest tier is worth no points. Belt charm slots now count (1 is Weak, 2 is Medium).
  HU: Body Armour: a felső középmezőny szigorúbb, és a legalacsonyabb tierű mod nem ér pontot. A Belt charm slotjai mostantól számítanak (1 = Gyenge, 2 = Közepes).
- New option: close the panel when you open a trade link. Close and Esc no longer pull the game in front of your browser.
  HU: Új beállítás: a panel bezárása a trade link megnyitásakor. A Bezár gomb és az Esc nem rántja többé a játékot a böngésző elé.
- Print Screen no longer closes the panel when "close when you click elsewhere" is on.
  HU: A Print Screen már nem zárja be a panelt, ha a „Bezárás, ha máshova kattintasz” be van kapcsolva.
- Suggested order: a missing must-have mod is tried first, with an Exalted Orb.
  HU: Javasolt sorrend: a hiányzó kötelező mod kerül előre, Exalted Orbbal.
- Mods that only an Essence, Alloy or Bloodvial gives are listed in their own groups.
  HU: A csak Essence-szel, Alloyjal vagy Bloodviallel elérhető modok külön csoportban vannak.
