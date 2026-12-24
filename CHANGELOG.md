# Changelog

Only published versions get a number section. Everything since the last published beta is collected under **Unreleased**.
Format: English line, then Hungarian line (`HU:`).
Publishing: rename `## Unreleased` to e.g. `## v0.8.31 (2026-12-20)` and add a fresh `## Unreleased` above it. The app shows the newest numbered section once after install (and from the tray menu, "What's new").

## Unreleased

## v0.9.8 (2026-12-24)
- Classic edition of the build-based program: it no longer updates itself and installs as a separate program, "PoE2 Item Scorer Classic". The default hotkey is Ctrl+Shift+Q.
  HU: A buildes program Classic kiadása: nem frissíti magát, és külön programként települ „PoE2 Item Scorer Classic” néven. Az alap gyorsbillentyű Ctrl+Shift+Q.

## v0.9.7 (2026-12-23)
- "Uncertain score" note on an otherwise good item that has a top mod no known build looks for. The score is not changed.
  HU: „Bizonytalan pontszám” jelzés olyan, egyébként jó itemen, amin egy top modot egyik ismert build sem keres. A pontszám nem változik.
- A short message at program start: no database expansion is expected, use at your own responsibility.
  HU: Rövid üzenet a program indulásakor: előreláthatólag nem lesz adatbázis-bővítés, mindenki saját felelősségére használja.

## v0.9.6 (2026-12-23)

- Fresh database: the program now compares items with 1997 top characters instead of 1204 (state of 23 December), and with 16,639 rare items instead of 10,588. More characters per build, so scores depend less on a few players.
  HU: Friss adatbázis: a program mostantól 1204 helyett 1997 top karakterhez (december 23-i állapot), 10 588 helyett 16 639 rare itemhez méri az itemeket. Több karakter jut egy buildre, így a pontszám kevésbé múlik néhány játékoson.
- The panel now shows the date of the build data at the bottom. This is a snapshot from 23 December 2026, no database expansion is expected in the future.
  HU: A panel alján mostantól látszik a build adatok dátuma. Ez a 2026. december 23-i állapot, előreláthatólag nem lesz adatbázis-bővítés a jövőben.
- New builds: Knight / Holyflame Link, Knight / Shield Wall, and Dark Consequences for Infernalist, Acolyte of Chayula and Blood Mage. Master at Arms / Sunder is gone: it is no longer among the popular builds.
  HU: Új buildek: Knight / Holyflame Link, Knight / Shield Wall, valamint a Dark Consequences Infernalist, Acolyte of Chayula és Blood Mage kaszttal. Kikerült a Master at Arms / Sunder, mert már nincs a népszerű buildek között.
- Skills that the same players use together are now one build, so the build list is shorter and clearer: 20 builds instead of 35 (counted the same way it was 16 before).
  HU: Azok a skillek, amelyeket ugyanazok a játékosok használnak együtt, mostantól egy buildnek számítanak, így a lista rövidebb és átláthatóbb: 35 helyett 20 build (ugyanígy számolva eddig 16 volt).
- Where it is clear, a build is now named after the skill that deals the most damage, so it is easier to recognise: Infiltrator / Blazing Vortex is now Gas Arrow, Stormweaver / Frost Bomb is now Firestorm.
  HU: Ahol egyértelmű, a build a legtöbbet sebző skillről kapja a nevét, így könnyebb felismerni: az Infiltrator / Blazing Vortex új neve Gas Arrow, a Stormweaver / Frost Bomb új neve Firestorm.
- Belts: flat Armour no longer counts as a key mod, maximum Life (T1-T2) is the key prefix.
  HU: Övek: a sima Armour már nem számít kulcsmodnak, a kulcs prefix a maximum Life (T1-T2).
- Sceptres, shields and foci: scores now also use how hard their mods are to roll.
  HU: Sceptre, pajzs és focus: a pontszám már azt is figyelembe veszi, mennyire nehéz kidobni a modjaikat.
- Fix: a missing "Adds X to Y Damage" mod was subtracted twice, so some swords and crossbows scored up to 0.6 points too low.
  HU: Javítás: egy hiányzó "Adds X to Y Damage" modért kétszer vont le pontot a program, így néhány kard és crossbow akár 0,6 ponttal kevesebbet kapott.
- Still little data (scores are less certain): Spear, Trap, One Hand Sword, Talisman, Crest Shield, Targe, Buckler and Quarterstaff.
  HU: Még kevés az adat (bizonytalanabb pontszám): Spear, Trap, One Hand Sword, Talisman, Crest Shield, Targe, Buckler és Quarterstaff.

## v0.9.5 (2026-12-22)

- Armour is now scored for the builds that really wear that type of base: the base's type (Strength, Dexterity, Intelligence or mixed) selects the builds first, then the mods decide which of them fits best, and the base itself is scored last. A mod no longer gets points because of a build that could never wear the item (e.g. Spirit on a Strength body armour). When several builds are within 0.3 points, the one that wears this type of armour the most is used.
  HU: A páncélokat a program mostantól azokhoz a buildekhez méri, amelyek tényleg ilyen alapú páncélt hordanak: először a base típusa (Strength, Dexterity, Intelligence vagy vegyes) választja ki a buildeket, aztán a modok döntik el, melyikhez illik legjobban, és legvégül kap pontot maga a base. Egy mod többé nem kap pontot olyan build miatt, amelyik az itemet fel sem tudná venni (pl. Spirit egy Strength alapú body armouron). Ha több build között legfeljebb 0,3 pont a különbség, az számít, amelyik leginkább ilyen típusú páncélt hord.
- Simpler builds area: the blue bar at the top always says which build the score is measured for. The "Best builds" and "Also suits" rows are gone, the "All builds" list shows the top 3 and a button opens the rest. A build further down that especially wants a good mod of the item gets a "◆ wants" mark.
  HU: Egyszerűbb build rész: a felső kék sáv mindig kiírja, melyik buildre vonatkozik a pontszám. A "Legjobb buildek" és az "Ezeknek is jó lehet" sor megszűnt, az "Összes build" lista a top 3-at mutatja, a többit egy gomb nyitja ki. Ha egy hátrébb álló build kifejezetten keresi az item egyik jó modját, azt "◆ ez kell neki" jel mutatja.
- The "Key mod bonus" row now names its mods, and the bottom line says clearly what armour is compared with.
  HU: A "Kulcsmod bónusz" sor kiírja, melyik modokért jár, és az alsó sorban érthetően látszik, mihez méri a program a páncélt.

## v0.9.4 (2026-12-22)

- New: see the score for any build. Click a build, or open the "All builds" list, search in it and pick one: the points, the weakest mod and the crafting ideas are then all shown for that build. "Back" returns to the normal view, and the ↗ next to a build still opens poe.ninja.
  HU: Új: bármelyik buildre megnézheted a pontszámot. Kattints egy buildre, vagy nyisd le az "Összes build" listát, keress benne és válassz: a pontok, a leggyengébb mod és a craft ötletek is arra a buildre vonatkoznak. A "Vissza" gomb visszahozza a szokásos nézetet, a build melletti ↗ pedig továbbra is a poe.ninját nyitja meg.
- Item Rarity is now a loot bonus: it no longer counts as a key mod, a missing Rarity never lowers the score, and it only adds points when the other mods are good. A weak item with two T1 Rarity mods stays a weak item. Rarity mods have their own "loot" label.
  HU: Az Item Rarity mostantól loot bónusz: már nem kulcsmod, a hiánya sosem viszi lejjebb a pontszámot, és csak akkor ad pontot, ha a többi mod jó. Egy gyenge item két T1 Rarityvel is gyenge marad. A Rarity modok külön "loot" jelölést kapnak.
- The yellow "weights not known" note only shows where it matters: when no weights are known for the item type (swords, traps, targes, crest and tower shields), or for a key mod on the item, which it names.
  HU: A sárga "nem ismert weight" jelzés csak ott jelenik meg, ahol számít: ha az itemtípusnak egyáltalán nincs ismert weightje (kardok, trapek, targe, crest és tower shield), vagy ha az item egyik kulcsmodjáé hiányzik, és ezt a modot meg is nevezi.
- Jewels: Desecrate (Cranium) is now suggested too, for an open slot or as a replacement, and an unrevealed desecrated mod on a jewel gets its list of best results.
  HU: Jewel: a program már a Desecrate-et (Cranium) is ajánlja üres helyre vagy cserének, és a jewelen lévő felfedetlen desecrated modnál is listázza a legjobb eredményeket.
- Fix: in Settings you could not go back to the current hotkey (e.g. Ctrl+Q) after picking another one, only after saving in between.
  HU: Javítás: a Beállításokban egy másik hotkey kiválasztása után csak mentés után lehetett visszaállítani az eredetit (pl. Ctrl+Q).
- Fairer "weakest" mark: a good mod that another popular build wants (e.g. increased Fire Damage on a ring for Oil Grenade) is no longer marked as the weakest, the panel shows which build wants it. Scores do not change. (Reported by Dzsoza1)
  HU: Igazságosabb "leggyengébb" jelölés: ha egy jó mod egy másik népszerű buildnek kell (pl. increased Fire Damage gyűrűn az Oil Grenade-nek), a program már nem jelöli leggyengébbnek, hanem kiírja, melyik buildnek kell. A pontszámok nem változnak. (Dzsoza1 észrevétele alapján)
- New "Also suits" row under the best builds: up to 2 more builds that especially look for a good mod of the item, with the item's score for them. (Reported by Dzsoza1)
  HU: Új "Ezeknek is jó lehet" sor a legjobb buildek alatt: legfeljebb 2 további build, amely kifejezetten keresi az item egyik jó modját, az itemnek náluk elért pontszámával. (Dzsoza1 észrevétele alapján)

## v0.9.3 (2026-12-22)

- Fairer scores: items with mediocre mods no longer score high because of a popular ring / amulet base, a single "rare" mod whose real roll weight is unknown, or a hybrid defence mod. Many average items score 0.3-1 lower, a few rings and amulets more. (Reported by day48590)
  HU: Igazságosabb pontszámok: a közepes modokkal rendelkező itemek már nem kapnak magas pontot egy népszerű gyűrű / amulett base, egyetlen "ritka", de valójában ismeretlen weightű mod vagy egy hibrid védelmi mod miatt. Sok átlagos item 0,3-1 ponttal kevesebbet kap, néhány gyűrű és amulett többel is. (day48590 észrevétele alapján)
- Stricter tiers: a tier is now measured against what top characters really wear, so tiers most of them have outgrown (e.g. T3-T4 resistances) give fewer points.
  HU: Szigorúbb tierek: a program ahhoz méri a tiert, amit a top karakterek tényleg viselnek, így amit a többségük már kinőtt (pl. T3-T4 rezi), az kevesebb pontot ér.
- Boots with a very low movement speed tier lose nearly as many points as boots without movement speed.
  HU: A nagyon alacsony tierű movement speeddel rendelkező cipő majdnem annyi pontot veszít, mint amelyiken nincs movement speed.
- Weapons: DPS is compared only with builds that really hit with the weapon, and a build that hardly cares about its weapon no longer sets the score (mostly daggers).
  HU: Fegyverek: a DPS-t csak azokhoz a buildekhez méri, amelyek tényleg a fegyverrel ütnek, és amelyik buildnek alig számít a fegyvere, az már nem adhatja a pontszámot (főleg daggereknél).
- Fixed: rare key mods on shields, bucklers and foci got too small a bonus.
  HU: Javítva: a ritka kulcsmodok shielden, buckleren és focuson túl kevés bónuszt kaptak.
- Open prefix / suffix slots are worth half as much as before.
  HU: A nyitott prefix / suffix helyek feleannyi pontot érnek, mint eddig.
- Wands and staves: "Gain % of Damage as Extra Fire / Cold / Lightning / Chaos" is worth the same good points for every element.
  HU: Wand és staff: a "Gain % of Damage as Extra Fire / Cold / Lightning / Chaos" minden elemnél ugyanolyan jó pontot ér.
- The rows of the mods list now add up to the score: new DPS / Defence row on weapons and armour.
  HU: A modok listájának sorai most már kiadják a pontszámot: új DPS / Védelem sor a fegyvereken és páncélokon.
- A small yellow note shows when the exact mod weights are not known yet for the item, so its score may be inaccurate.
  HU: Kis sárga jelzés mutatja, ha az itemnél még nem ismert minden mod pontos weightje, ezért a pontszám pontatlan lehet.
- Simpler text for Desecrate with a lord omen.
  HU: Egyszerűbb szöveg a lord omenes Desecrate-nél.
- The "Esc" text at the bottom is now a clickable "Close (Esc)" button.
  HU: Az alsó "Esc" felirat most kattintható "Bezár (Esc)" gomb.
- Special mods have their own header, and the panel says that the score does not include them.
  HU: A speciális modok saját fejlécet kaptak, és a panel kiírja, hogy a pontszámban nincsenek benne.
- Linux (XWayland): the automatic copy now works with the hotkey on systems where you had to copy the item by hand first. (Reported and first fixed by Bandi158, #23)
  HU: Linux (XWayland): a gyorsgombbal az automatikus másolás azokon a gépeken is működik, ahol eddig előbb kézzel kellett kimásolni az itemet. (Bandi158 jelentette és javította először, #23)

## v0.9.2 (2026-12-22)

- "Check for updates" button in Settings and in the tray menu: it tells you whether you have the latest version. (The automatic check stays as it was.)
  HU: "Frissítés keresése" gomb a Beállításokban és a tálcaikon menüjében: megmondja, hogy a legfrissebb verziód van-e. (Az automatikus ellenőrzés is megmaradt.)
- "Best moves" is now called "Crafting ideas": the program shows a few simple crafting options, not the best possible ones.
  HU: A "Legjobb lépések" új neve "Craft ötletek": a program néhány egyszerű crafting lehetőséget mutat, nem a lehető legjobbakat.
- Omen of Sinistral / Dextral Necromancy is only suggested when it helps. Before, it could be listed even when Desecrate without the omen was better.
  HU: Az Omen of Sinistral / Dextral Necromancy csak akkor szerepel, ha segít. Eddig akkor is megjelenhetett, ha omen nélkül jobb volt a Desecrate.
- Elemental resistance is one row when replacing a mod, and it names only the elements the item can still get (e.g. "Fire or Lightning Resistance" when it already has cold).
  HU: Mod cseréjénél az elemi rezi egyetlen sor, és csak azokat az elemeket nevezi meg, amelyek még rákerülhetnek az itemre (pl. "Fire or Lightning Resistance", ha cold már van rajta).

## v0.9.1 (2026-12-21)

- Tier lists: a tier that would lower the score of the item is now red (green = better, plain = no change).
  HU: Tierlisták: piros a pont annál a tiernél, ami rontana az itemen (zöld = javít, színtelen = nem változik).
- Fixed: Desecrate with a lord omen could show an average higher than its "lucky" case. "Lucky" is now the best of everything the reveal can offer, the row also names the best lord mod, and a lord omen is only suggested when it beats Desecrate without the omen.
  HU: Javítva: a lord omenes Desecrate-nél az átlag nagyobb lehetett, mint a "szerencsés" eset. A "szerencsés" most a felkínálható modok közül a legjobb, a sor a legjobb lord modot is kiírja, és lord oment csak akkor ajánl, ha jobb, mint omen nélkül a Desecrate.
- "Exalt x2" can be opened too: it lists the score per tier for both mods.
  HU: Az "Exalt x2" is lenyitható: mindkét modnál mutatja a pontot tierenként.
- Elemental resistance is always listed for an open or veiled slot when it improves the item, even if three other mods would score higher.
  HU: Az elemi rezi mindig szerepel az üres vagy veiled hely javaslatai között, ha javít az itemen, akkor is, ha három másik mod több pontot adna.
- Fixed: hovering "Exalt x2" now highlights both open slots it fills, also when both are prefixes or both are suffixes.
  HU: Javítva: az "Exalt x2" fölé állva mindkét üres hely kiemelődik, akkor is, ha mindkettő prefix vagy mindkettő suffix.
- Items below item level 65 are no longer scored: the program is made for the endgame, so a score for levelling gear was misleading. The panel says so instead.
  HU: A 65-ös item level alatti itemeket már nem pontozza: a program endgame-re készült, ezért a szintezős felszerelés pontszáma félrevezető volt. Helyette üzenetet ír ki.
- Predicted scores are now exact: every suggestion (veiled, desecrate, exalt, replace, Essence, Alloy) is scored as if the finished item was scanned, with an average roll. Before, the prediction was an estimate and could be off by half a point or more.
  HU: A jósolt pontszámok pontosak: minden javaslatot (veiled, desecrate, exalt, csere, Essence, Alloy) úgy pontoz a program, mintha a kész itemet olvasná be, átlagos rollal. Korábban ez becslés volt, és fél ponttal vagy többel is eltérhetett.
- The panel is wider by default (440 px instead of 340; a width you set yourself is kept) and suggestions also show the roll range of the mod.
  HU: Az ablak alapból szélesebb (340 helyett 440 px; a saját beállított szélességed megmarad), és a javaslatoknál is látszik a mod értéktartománya.
- Suggestions follow the item level: a tier (or Perfect Essence mod) that needs a higher item level is never offered (Alloys work on any item level), and tiers keep their real number (an item level 80 item starts at T2 if T1 needs 82). Scores of suggestions on lower level items are more accurate.
  HU: A javaslatok az item levelhez igazodnak: olyan tiert (vagy Perfect Essence modot), amihez magasabb item level kell, nem ajánl (az Alloy bármilyen item levelre mehet), és a tierek a valódi számukat kapják (80-as itemen T2-vel indul a lista, ha a T1-hez 82 kell). Alacsonyabb szintű itemeken pontosabb a javaslatok pontszáma.
- The tier lists (desecrate, veiled and other Best moves details) now show the value range of every tier, e.g. T6 (27-42)% increased Energy Shield, so you can tell which tier the Well of Souls is offering.
  HU: A tierlisták (desecrate, veiled és a többi "Legjobb lépés" részletei) mostantól minden tiernél mutatják az értéktartományt is, pl. T6 (27-42)% increased Energy Shield, így látod, hogy a Well of Souls melyik tiert kínálja.
- Fixed: Bloodmark mods with a fixed value (e.g. "Cannot be Frozen - Unscalable Value" on boots) were not recognized as special and even cost points. They now get 0 points and the red star like all other special mods.
  HU: Javítva: a fix értékű Bloodmark modokat (pl. cipőn "Cannot be Frozen - Unscalable Value") nem ismerte fel különlegesnek, sőt pontot vont le. Mostantól 0 pont és piros csillag jár nekik, mint a többi különleges modnak.

## v0.9.0 (2026-12-21)

- First public beta: installers for Windows and Linux on the GitHub Releases page.
  HU: Első nyilvános béta: Windows és Linux telepítők a GitHub Releases oldalon.
- Automatic updates: the app checks GitHub for a newer version, downloads it in the background, shows a notice in the panel and installs it when you close the app.
  HU: Automatikus frissítés: a program ellenőrzi a GitHubon az új verziót, a háttérben letölti, értesítést mutat a panelben, és a program bezárásakor telepíti.
- Special rings and amulets (Dusk, Gloam, Penumbra, Twisted, Distorted, Lament, Portent, Absent, ...) are scored with their real prefix/suffix limits; granted skills are shown but not scored.
  HU: A speciális gyűrűk és amulettek (Dusk, Gloam, Penumbra, Twisted, Distorted, Lament, Portent, Absent, ...) a valódi prefix/suffix limitjükkel pontozódnak; a kapott skillt kiírja, de nem pontozza.
- Clearer messages: unsupported items (maps, uniques, ...), unidentified items and item types with too little data now each say exactly why there is no score.
  HU: Érthetőbb üzenetek: a nem támogatott (map, unique ...), az azonosítatlan és a kevés adatú itemek mind pontosan kiírják, miért nincs pontszám.
- Crafting suggestions: score per tier for Desecrate / veiled mods, expandable rows, an orange note for random outcomes, merged elemental resistance row; belt and boots scoring tuned.
  HU: Crafting javaslatok: tierenkénti pontszám a Desecrate / veiled modokhoz, lenyitható sorok, narancs jelzés a véletlen kimenetelű lépésekhez, összevont elemi rezi sor; az öv és a cipő pontozása finomítva.

## v0.8.80 (2026-12-20)

- Fixed: Essences/Alloys meant for Quarterstaves (e.g. Perfect Essence of Electricity) were suggested on caster Staves; now they only appear on Quarterstaves.
  HU: Javítva: a Quarterstaff-ra szánt Essence/Alloy (pl. Perfect Essence of Electricity) casteres Staffra is feljött; mostantól csak Quarterstaffra ajánlja.
- Fixed: Quarterstaves and Traps now count as lord-omen weapons (Liege/Sovereign/Blackblooded, Jawbone); the game data has Amanamu/Kurgal/Ulaman mods for them. (Quarterstaves have no scoring data yet, so nothing is shown for them in the app.)
  HU: Javítva: a Quarterstaff és a Trap is lord-omenes fegyvernek számít (Liege/Sovereign/Blackblooded, Jawbone); a játékadatban van Amanamu/Kurgal/Ulaman modjuk. (Quarterstaffhoz még nincs pontozási adat, ezért az appban most nem jelenik meg.)

## v0.8.75 (2026-12-20)

- Removed: the Catalyst + Omen of Catalysing Exaltation suggestion is gone from the app everywhere (it is an expensive, advanced craft that only confuses new players).
  HU: Eltávolítva: a Catalyst + Omen of Catalysing Exaltation javaslat mindenhonnan kikerült az appból (drága, haladó craft, ami csak összezavarja az új játékosokat).
- New "? Help" link in the panel footer: a legend that explains every colour, frame, chip and label of the panel (English / Hungarian).
  HU: Új "? Súgó" link a panel láblécében: jelmagyarázat, ami elmagyarázza a panel minden színét, keretét, chipjét és feliratát (angolul / magyarul).
- Fix: clicking suggestion rows repeatedly made the panel a little wider each time (the resize used the outer window width as the inner width). Fixed.
  HU: Javítás: a javaslat sorokra kattintgatva a panel minden kattintásnál kicsit szélesebb lett (az átméretezés a külső ablakszélességet használta belsőnek). Javítva.
- Best moves: Essence / Alloy / Liquid rows have their own box ("Targeted craft"), between Fill and Replace. When the new mod's side is full they say "removes a random prefix/suffix", because the removed mod is always on the same side as the new one (the numbers already worked this way).
  HU: Best moves: az Essence / Alloy / Liquid sorok saját keretet kaptak ("Célzott craft"), a Kitöltés és a Csere között. Ha az új mod oldala tele van, azt írják, hogy "véletlen prefix/suffix modot töröl", mert a törölt mod mindig az újjal azonos oldalú (a számítás eddig is így működött).

- Fix: the Diluted Liquid Emotions (Ire, Guilt, Greed) and Liquid Paranoia / Envy were missing from the jewel suggestions (e.g. Diluted Liquid Ire → % increased maximum Energy Shield on a Sapphire). Concentrated liquids now show their full name.
  HU: Javítás: a Diluted Liquid Emotionök (Ire, Guilt, Greed), valamint a Liquid Paranoia és Envy hiányoztak a jewel javaslatokból (pl. Diluted Liquid Ire → % increased maximum Energy Shield Sapphire-en). A Concentrated liquidok most teljes nevükkel látszanak.
- Fix: on jewels the bone is a Cranium (not a Rib); on quivers the Random replace tooltip says Jawbone.
  HU: Javítás: jewelen a bone Cranium (nem Rib); quivernél a Random replace buborék Jawbone-t ír.
- Best moves: hovering a suggestion marks in the Mods list what that craft can remove (red dashed frame, the others dim, the "lucky" mod struck through); fill moves highlight the open slot instead. The long "removes a random…" / "replaces: …" lines under the rows are gone (details still open on click), group headers are shorter, and Essence/Alloy/Liquid crafts have their own "Targeted craft" box.
  HU: Best moves: ha egy javaslat fölé viszed az egeret, a Modok listában megjelöli, mit törölhet az a craft (piros szaggatott keret, a többi halványul, a "szerencsés" mod áthúzva); a kitöltő lépéseknél a nyitott helyet emeli ki. A sorok alatti hosszú "véletlen modot töröl…" / "cseréli: …" sorok eltűntek (részletek kattintásra), rövidebb csoportfejlécek, az Essence/Alloy/Liquid craftoknak külön "Célzott craft" keret.
- Open prefix/suffix is now conspicuous on every item type: green dashed row "+ open prefix" in the Mods list and a green tag under the item name (e.g. "2 open prefix").
  HU: A nyitott prefix/suffix minden itemtípusnál feltűnő: zöld szaggatott sor "+ üres prefix" a Modok listában, és zöld címke az itemnév alatt (pl. "2 nyitott prefix").
- Best builds are clickable: opens that build on poe.ninja in the default browser (the app itself still makes no network requests).
  HU: A Legjobb buildek kattinthatók: az alapértelmezett böngészőben megnyitják az adott buildet a poe.ninján (maga az app továbbra sem használ hálózatot).

## v0.8.64 (2026-12-20)

- Fix: rare armour is measured against its base type (all builds), so build-defining mods that are rare on the type as a whole (e.g. +2 Minion Skills on an int helmet: 11% of int helmets, 91–100% of minion builds) scored as off-build. Now a mod that one of the item's top 3 builds has on at least 75% of its items counts at that build's weight (shrunk by build size). Honour Veil (Sorcerous Tiara, +2 minion, life, 2× T1 res): 4.1 → 5.9.
  HU: Javítás: a rare páncélt a base típusához (összes build) mérjük, ezért a buildet meghatározó, de a típuson ritka modok (pl. +2 Minion Skills int sisakon: az int sisakok 11%-a, minion buildek 91–100%-a) build-idegennek számítottak. Most ha az item top 3 buildje közül valamelyiknél a mod az itemek legalább 75%-án rajta van, annak a buildnek a súlyával számít (build méretével arányosan csökkentve). Honour Veil (Sorcerous Tiara, +2 minion, life, 2× T1 resi): 4,1 → 5,9.

- Best moves: "fill the open slot" and "replace a mod" options are now in two separate framed boxes, and a desecrate in the replace box is labelled "Desecrate replace", so it is not confused with the desecrate that fills an open slot.
  HU: Best moves: a "nyitott hely kitöltése" és a "mod cseréje" lehetőségek most két külön keretben vannak, a csere keretben lévő desecrate neve "Desecrate replace", így nem keverhető össze a nyitott helyet kitöltő desecrate-tel.
- Best moves: when one side has 2 or more open slots, Desecrate (best of 3) leads the fill box as the recommended first step.
  HU: Best moves: ha egy oldalon legalább 2 nyitott hely van, a Desecrate (best of 3) kerül a kitöltés keret élére, mint ajánlott első lépés.

## v0.8.59 (2026-12-19)

- Fix: replacing a resistance with a better-tier resistance was undervalued when the item already had three resistances (the suggestion always applied the third-resistance discount to the new mod, though a better mod pushes another one down instead). Suggestions now match the real re-score (Cold T4 → T1 on the Gale Suit: +0.8).
  HU: Javítás: egy resi jobb tierűre cserélése alulpontozott volt, ha az itemen már három resi volt (a javaslat mindig az új modra alkalmazta a harmadik resi levonását, pedig a jobb mod valójában egy másikat tol lejjebb). A javaslatok most egyeznek a valódi újrapontozással (Gale Suit Cold T4 → T1: +0,8).
- Already desecrated item: the Random replace tooltip no longer mentions a bone (only Chaos Orb). When the weakest mod has no better replacement the list says so.
  HU: Már desecrated itemnél a Random replace buborék nem említ bone-t (csak Chaos Orb). Ha a leggyengébb modra nincs jobb csere, a lista ezt kiírja.
- Veiled (unrevealed desecrated) slot: while it is on the item the panel shows only "Best results for the veiled mod" – the top mods the reveal can offer with the score each would give (plus lord-omen options on weapons/jewellery).
  HU: Veiled (felfedetlen desecrated) slot: amíg az itemen van, a panel csak a "Legjobb eredmények a veiled modra" listát mutatja – a legjobb modok, amiket a reveal kínálhat, a hozzájuk tartozó pontszámmal (fegyvernél/ékszernél úr-omenes opciókkal).
- Fix: a freshly desecrated, not yet revealed slot ("Desecrated Prefix/Suffix") is treated as an unrevealed slot, not as a mod: no negative points, never "weakest".
  HU: Javítás: a frissen desecrated, még nem felfedett hely ("Desecrated Prefix/Suffix") felfedetlen slotként kezelődik, nem modként: nincs negatív pontja és sosem "weakest".
- Lord desecrate hybrid resistance is shown as "any Elemental and Chaos Resistance".
  HU: A Lord desecrate hybrid res "any Elemental and Chaos Resistance" néven jelenik meg.
- Desecrate: a plain bone no longer offers lord-only mods (e.g. hybrid resistances); the three lord omens are merged into one "Lord desecrate" row when their best outcome is a resistance of similar value. Replace rows show prefix/suffix.
  HU: Desecrate: a sima bone többé nem kínál úr-specifikus modot (pl. hybrid rezit); a három úr-omen egy "Lord desecrate" sorba olvad, ha a legjobb kimenetük hasonló értékű res. A Replace sorok mutatják a prefix/suffix típust.
- Best moves are grouped by the real action: "Fill" (Exalt, bone into an open slot, Catalyst) and "Replace" (desecrate with an omen on the full side, Essence/Alloy/Liquid, Random replace). Up to 3 fill and 3 replace Desecrate rows. Random replace tooltip: only Chaos Orb while a slot is open.
  HU: A Best moves a tényleges művelet szerint csoportosít: "Fill" (Exalt, bone üres slotba, Catalyst) és "Replace" (desecrate omennel a teli oldalon, Essence/Alloy/Liquid, Random replace). Fillből és replace-ből is max. 3-3 Desecrate sor. A Random replace buborék üres slotnál csak Chaos Orb-ot ír.
- Essence/Alloy/Liquid rows: the main number is the outcome if the marked mod is removed (lucky), the average is shown small, and the row says it removes a random mod.
  HU: Essence/Alloy/Liquid sorok: a fő szám az, ami a megjelölt mod törlésekor lesz (szerencsés eset), az átlag kicsiben látszik, és kiírja, hogy véletlen modot töröl.
- Desecrate follows the real bone rules: an open slot takes the mod (no omen needed); with no open slot a random mod is replaced; Sinistral/Dextral omens are shown only when they change the outcome.
  HU: A Desecrate a valódi bone-szabályok szerint számol: üres slotba kerül a mod (omen nélkül is); ha nincs üres slot, véletlen mod cserélődik; a Sinistral/Dextral omen csak akkor látszik, ha változtat az eredményen.
- Mods show P (prefix) or S (suffix) next to the tier. Best moves has group headers ("Try to fill…", "Try to replace the weakest mod…"). Settings layout choice is now "Simple (tabs)" / "Advanced (one list)".
  HU: A modok tierje mellett P (prefix) vagy S (suffix) jelzés. A Best moves csoportfejlécekkel ("Próbáld kitölteni…", "Próbáld lecserélni a leggyengébb modot…"). A Settings elrendezés választó: "Simple (fülek)" / "Advanced (egy lista)".
- Special mods are flagged and left out of the score: Genesis Tree (incl. Otherworldly), Bloodmarks, special jewel desecrated ("Lightless") mods and corrupted implicits. Their row has a white background with bold red text, and a red star next to the score says "Potentially expensive mod – check manually". They give and take 0 points (their slot counts as neither filled nor open) and are never the weakest mod. Omen-targetable Amanamu / Kurgal / Ulaman mods are scored as before. List built from poe2db (tools/build_special_mods.py).
  HU: A speciális modok külön jelölést kapnak, és kimaradnak a pontozásból: Genesis Tree (Otherworldly is), Bloodmarks, speciális jewel desecrated ("Lightless") modok és corrupted implicit. A soruk fehér hátterű, vastag piros betűs, az összpontszám mellett piros csillag: "Potenciálisan drága mod – kézzel ellenőrizd". 0 pontot adnak és vesznek el (a helyük se nem foglalt, se nem nyitott), és soha nem lehetnek a leggyengébb mod. Az Omennel targetelhető Amanamu / Kurgal / Ulaman modok pontozása nem változik. A lista a poe2db-ből készül (tools/build_special_mods.py).
- Fix: Desecrate and targeted-craft (Essence/Alloy/Liquid) numbers now always belong to the best build; before, a gain computed for another build (e.g. "all Projectile Skills" for a projectile build) was added to this build's score and showed inflated results.
  HU: Javítás: a Desecrate és a célzott craft (Essence/Alloy/Liquid) számai mindig a legjobb build szerint számolódnak; korábban egy másik build nyeresége (pl. "all Projectile Skills") hozzáadódott ennek a buildnek a pontjához, és eltúlzott eredményt mutatott.
- Random replace and Desecrate rows: hover the chip to see the currency/bone needed; Desecrate titles now list only the omens.
  HU: Random csere és Desecrate sorok: a chipre víve látszik a szükséges currency/bone; a Desecrate címben csak az omenek szerepelnek.
- Best moves list is grouped by category (Exalt yellow, Desecrate green with the lord's name, Essence/Alloy/Liquid blue, Catalyst, Random replace grey).
  HU: A "Legjobb lépések" kategóriák szerint rendezett (Exalt sárga, Desecrate zöld az úr nevével, Essence/Alloy/Liquid kék, Catalyst, Random csere szürke).
- Fix: Desecrate with a plain bone (Rib/Jawbone/Collarbone) can reveal any mod that normally rolls on the item (prefix and suffix), so Sinistral/Dextral Necromancy omens are suggested again, with the average gain versus no omen.
  HU: Javítás: a sima bone-os Desecrate bármilyen, normálisan rollolható modot adhat (prefix és suffix is), ezért a Sinistral/Dextral omen újra megjelenik, az omen nélkülihez mért átlagnyereséggel.
- Panel redesign: new "Best moves" list (all options in one list, best first, tap a row for details). Alternative tab layout available in Settings → Panel layout.
  HU: Új panel: "Legjobb lépések" lista (minden opció egy listában, legjobb elöl, kattintásra részletek). Fülekes elrendezés is választható a Beállításokban.
- Catalyst + Omen of Catalysing Exaltation suggestion for rings and amulets (estimate: the omen's exact boost is not documented).
  HU: Catalyst + Omen of Catalysing Exaltation javaslat gyűrűkre és amuletekre (becslés: az omen pontos hatása nem dokumentált).
- "What's new" window after an update (language follows the app setting; also in the tray menu).
  HU: Frissítés után "Újdonságok" ablak (a tálca menüből is elérhető).
- Fix: the Settings "Close" button left a blank window behind.
  HU: Javítás: a Settings "Close" gombja üres ablakot hagyott maga után.
- Fix: an item copied right after starting the app (while data was still loading) could leave the panel empty; it is now shown as soon as the data is ready, and the panel background is dark from the start.
  HU: Javítás: ha az indítás után azonnal másoltál itemet (még töltött az adat), üres maradt a panel; most az adat betöltése után megjelenik, és a háttér végig sötét.
- Desecrate suggestions (Rib for armour, Jawbone for weapons and quivers, Collarbone for rings, amulets and belts; with Omen of Sinistral / Dextral Necromancy and the Liege / Sovereign / Blackblooded lord omens): average and lucky outcome, the best of 3 offered mods counted. Open slot is filled, otherwise a random mod of that type is removed.
  HU: Desecrate ajánlás (Abyssal Bone, Sinistral / Dextral Necromancy és Liege / Sovereign / Blackblooded omenekkel): átlag és szerencsés eset, a 3 felkínált mod legjobbikával számolva.
- Liquid Emotions on rare jewels: Liquid Disgust, Despair, Fear, Suffering, Isolation and Ferocity are suggested like essences (random mod removed, guaranteed mod added; the mod depends on the jewel type Ruby / Sapphire / Emerald).
  HU: Liquid Emotion ajánlás rare jewelekre (véletlen mod törlődik, garantált mod jön; a mod a jewel típusától függ: Ruby / Sapphire / Emerald).
- Replace suggestions now try every mod, not only the weakest one (e.g. "T7 %Evasion → Movement Speed").
  HU: A csere-javaslat minden modra kiszámolódik, nem csak a leggyengébbre, és kiírja, melyiket cseréli.
- Missing common mod: if a mod is on 90%+ of top items of that item type (e.g. Movement Speed on boots) and yours lacks it, the score drops by 0.8 (max 1.6). Shown as its own row.
  HU: Hiányzó általános mod büntetés (pl. Movement Speed csizmán), külön sorban látszik.
- A third (or fourth) elemental resistance is worth only 40% of a normal mod.
  HU: A 3. elemental res csak 40%-ot ér.
- Gold Ring, Gold Amulet and Solar Amulet get +1 base bonus (belts and armour unchanged).
  HU: Gold Ring, Gold Amulet, Solar Amulet +1 base bónuszt kap.
- Every build has its own version number (shown in the footer, the installer name and the tray tooltip).
  HU: Minden build saját verziószámot kap (lábléc, telepítő, tálca ikon).
- Security hardening and a data-source footer line (PR #2).
  HU: Biztonsági javítások és adatforrás sor a láblécben.
- Targeted crafts: Perfect Essence and Alloy suggestions (average and lucky outcome, random mod is removed).
  HU: Célzott craft ajánlás (Perfect Essence, Alloy): átlag és szerencsés eset.
- Rare jewels (Ruby, Emerald, Sapphire) are scored.
  HU: Rare jewelek pontozva vannak.
- New data set (1204 characters, 42 builds).
  HU: Új adatbázis (1204 karakter, 42 build).
- Linux build (X11 auto copy; on Wayland copy by hand, then hotkey or tray "Score clipboard").
  HU: Linux build (X11 alatt automatikus másolás, Waylanden kézi másolás).
