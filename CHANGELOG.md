# Changelog

Only published versions get a number section. Everything since the last published beta is collected under **Unreleased**.
Format: English line, then Hungarian line (`HU:`).
Publishing: rename `## Unreleased` to e.g. `## v0.8.31 (2026-12-20)` and add a fresh `## Unreleased` above it. The app shows the newest numbered section once after install (and from the tray menu, "What's new").

## Unreleased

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
- Special rings and amulets (Dusk, Gloam, Penumbra, Tenebrous, Twisted, Distorted, Lament, Portent, Absent) are now scored with their real prefix/suffix limits (e.g. Penumbra Ring: 5 prefixes / 1 suffix), so no fake open slots or impossible suggestions. Granted skills (Lament, Portent, Absent) are shown and marked as not scored. An open slot is now valued by its own side (prefix or suffix), which can move some scores by about 0.1.
  HU: A speciális gyűrűk és amulettek (Dusk, Gloam, Penumbra, Tenebrous, Twisted, Distorted, Lament, Portent, Absent) mostantól a valódi prefix/suffix limitjükkel pontozódnak (pl. Penumbra Ring: 5 prefix / 1 suffix), így nincs hamis üres hely és lehetetlen javaslat. A kapott skillt (Lament, Portent, Absent) kiírja, és jelzi, hogy nem pontozza. Az üres hely értéke mostantól oldalanként (prefix / suffix) számolódik, ezért egyes pontszámok kb. 0,1-gyel változhatnak.
- Desecrate / veiled suggestions now show the score per tier (T1, T2, T3...). All "Best moves" rows are clickable (blue hint + expandable details). The veiled list only shows mods that improve the score.
  HU: A desecrate / veiled javaslatok tierenként mutatják a pontot (T1, T2, T3...). A "Legjobb lépések" minden sora lenyitható (kék jelzés + részletek). A veiled lista csak a pontszámot javító modokat mutatja.
- Belts: an open prefix is worth less (open suffix unchanged), the base bonus is halved, elemental resistances count 10% more (chaos unchanged).
  HU: Öv: a nyitott prefix kevesebbet ér (a nyitott suffix ugyanannyi), az alap bónusza felére csökkent, az elemi rezi 10%-kal többet ér (a káosz változatlan).
- Boots: a missing movement speed now costs a separate -2.5 (outside the shared missing-stat cap).
  HU: Cipő: a hiányzó mozgási sebesség külön -2,5 pontot von le (a közös hiányzó-stat limiten kívül).
- Non-supported items (maps, uniques, magic items, ...) now get one clear message: "This program only works on rare equipment and jewels." The "coming later" messages are gone.
  HU: A nem támogatott itemek (map, unique, magic ...) egyetlen érthető üzenetet kapnak: "Ez a program csak rare felszerelésen és jeweleken működik." A "később jön" üzenetek megszűntek.
- Item types with too little data (e.g. Quarterstaves) now say that too few top builds use them for reliable data, instead of "No data for this item class".
  HU: A kevés adatú itemtípusok (pl. Quarterstaff) mostantól azt írják ki, hogy túl kevés top build használja őket megbízható adathoz, a "nincs adat" helyett.
- Crafting suggestions: "+% to all Elemental Resistances" is now merged into the single "+% to any Elemental Resistance" row (best score shown).
  HU: Crafting javaslatok: a "+% to all Elemental Resistances" mostantól egy sorba kerül a "+% to any Elemental Resistance" javaslattal (a jobb pontszám látszik).
- The help screen is now titled "Colour guide" in English.
  HU: A súgó képernyő angol címe mostantól "Colour guide".

- Unidentified items are no longer scored: the panel says the program cannot score the item until it is identified (before, it showed 6 open mods).
  HU: Az azonosítatlan itemeket nem pontozza: a panel kiírja, hogy beazonosításig a program nem tudja pontozni (korábban 6 üres modot mutatott).
- Random crafting moves (Exalt, Chaos, Desecrate) now have an orange strip saying that the result is random with this method and only the best possible outcomes are listed.
  HU: A véletlenszerű craft lépések (Exalt, Chaos, Desecrate) fölött narancs sáv jelzi, hogy ezzel a módszerrel véletlenszerű az eredmény, és csak a legjobb eshetőségek vannak felsorolva.
- Open beta 0.9.0: normal version numbers (set by hand with `tools/set_version.mjs`), installers for Windows and Linux are published on the GitHub Releases page.
  HU: Open béta 0.9.0: normális verziószámok (kézzel állítva), a Windows és Linux telepítők a GitHub Releases oldalon érhetők el.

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
