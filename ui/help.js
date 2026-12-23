// Colour guide ("?" in the panel footer): every colour, frame and label of the panel, explained.
// Each entry: [sample class(es), sample text, EN text, HU text]; "H" = section heading.
const L = [
  ["H", "What it is for", "Mire való"],
  [["dim"], "Item level 65+", "The program is made for the endgame: it scores rare equipment and jewels of item level 65 or higher. Levelling items below that get no score.", "A program endgame-re készült: 65-ös vagy magasabb item levelű rare felszerelést és jewelt pontoz. Az ennél alacsonyabb, szintezős itemek nem kapnak pontot."],
  ["H", "Score", "Pontszám"],
  [["score g"], "7.2", "0–10 scale, score of the item for its best-fitting top build. Armour is only compared with builds that really wear that type of base (Strength, Dexterity, Intelligence or mixed). Green = 6 or more (good), yellow = 4–6 (average), red = under 4 (weak). Bigger = better.", "0–10 skála, az item pontszáma a hozzá legjobban illő top buildre. Páncélnál csak azok a buildek számítanak, amelyek tényleg ilyen alapú (Strength, Dexterity, Intelligence vagy vegyes) páncélt hordanak. Zöld = 6 vagy több (jó), sárga = 4–6 (közepes), piros = 4 alatt (gyenge)."],
  [["score r"], "3.1", "Red score: weak item for every top build.", "Piros pontszám: egyik top buildnek sem jó item."],
  [["spstar"], "★", "Red star next to the score: the item has a special mod that can't roll naturally (Genesis Tree, Bloodmark, corrupted implicit…). The score does not include it; check its value by hand, it may be expensive.", "Piros csillag a pontszám mellett: az itemen speciális mod van, ami normál módon nem rollolható (Genesis Tree, Bloodmark, corrupted implicit…). A pontszámban nincs benne, nézd meg kézzel az értékét, drága lehet."],
  [["tag"], "Base +2.0", "Bonus/penalty for the item base (how much the build the item is compared with uses this base).", "Az item base-ének bónusza/büntetése (mennyire használja ezt a base-t az a build, amelyikhez a program az itemet méri)."],
  [["tag opn"], "2 open prefix", "Free prefix/suffix slots: you can still craft a mod there.", "Szabad prefix/suffix helyek: még craftolhatsz oda modot."],
  [["keyline"], "★ 2 key mods", "Yellow banner: the best mods of the item (key mods); \"held back by weak mods\" = the other mods drag it down.", "Sárga sáv: az item legjobb modjai (kulcsmodok); a \"held back\" azt jelenti, hogy a gyengébb modok lehúzzák."],
  [["y"], "⚠", "Yellow line under the item name: the roll weights are not known yet for this item type, or for the key mod it names, so the score may be less accurate.", "Sárga sor az item neve alatt: ennél az itemtípusnál vagy a megnevezett kulcsmodnál még nem ismert a weight, ezért a pontszám pontatlanabb lehet."],
  ["H", "Mods list", "Modok listája"],
  [["t"], "T1 S", "Tier (T1 = best) and slot: P = prefix, S = suffix.", "Tier (T1 = legjobb) és hely: P = prefix, S = suffix."],
  [["n r"], "−0.13", "Points of the mod. Red = at most 0.2 (useless or hurting), green = 1.2 or more (strong). The bar shows the same.", "A mod pontja. Piros = legfeljebb 0,2 (haszontalan vagy árt), zöld = 1,2 vagy több (erős). A sáv ugyanezt mutatja."],
  [["mod key"], "★ Key mod", "Gold frame and star: key mod, it gives an extra bonus.", "Arany keret és csillag: kulcsmod, extra bónuszt ad."],
  [["loot"], "loot", "Item Rarity: it only changes the loot. It adds points on a good item, nothing on a weak one, and a missing Rarity costs nothing.", "Item Rarity: csak a lootra hat. Jó itemen plusz pontot ad, gyengén semmit, és a hiányáért nem jár levonás."],
  [["mod weak"], "Weakest", "Red background: the weakest mod, the best one to replace. A good mod that another build wants is never marked, it gets a \"wanted by\" note.", "Piros háttér: a leggyengébb mod, ezt érdemes legjobban lecserélni. Jó modot, amely egy másik buildnek kell, nem jelöl meg, csak kiírja, melyik buildnek kell."],
  [["mod des"], "Desecrated", "Green background: desecrated mod.", "Zöld háttér: desecrated mod."],
  [["mod cra"], "Crafted", "Blue background: crafted mod (essence, alloy…).", "Kék háttér: crafted mod (essence, alloy…)."],
  [["mod fra"], "Fractured", "Yellow background: fractured mod, it can never be removed.", "Sárga háttér: fractured mod, soha nem törölhető."],
  [["mod sp"], "Special", "White row, bold red text: special mod, 0 points (see the red star).", "Fehér sor, vastag piros szöveg: speciális mod, 0 pont (lásd a piros csillagot)."],
  [["mod openslot"], "+ open suffix", "Green dashed row: free slot, with the points an average new mod would add.", "Zöld szaggatott sor: szabad hely, mellette hány pontot ad egy átlagos új mod."],
  [["dim"], "Key mod bonus, Base, …", "Grey rows without a tier are the rest of the sum: DPS or defence, key mod bonus, missing common mod, base, small-build correction. All the rows together give the score.", "A tier nélküli szürke sorok a végösszeg többi része: DPS vagy védelem, kulcsmod bónusz, hiányzó gyakori mod, base, kis build korrekció. Az összes sor együtt adja ki a pontszámot."],
  ["H", "Crafting ideas", "Craft ötletek"],
  [["mgrp mgrp-fill"], "Fill open …", "Olive-framed box: moves that fill a free slot. Blue box: targeted craft (essence, alloy, liquid). Grey box: replace a mod.", "Olajzöldes keret: szabad hely kitöltése. Kék keret: célzott craft (essence, alloy, liquid). Szürke keret: mod cseréje."],
  [["luck"], "🎲 Random", "Orange strip: with this method the result is random. The rows show the best outcomes, not what you will surely get. Some mods can be targeted in other, usually much more expensive ways.", "Narancs sáv: ezzel a módszerrel véletlenszerű az eredmény. A sorok a legjobb eshetőségeket mutatják, nem azt, ami biztosan lesz. Egyes modok más, általában jóval drágább módszerrel targetelhetők."],
  [["chip c-chipExalt"], "Exalt", "Exalted Orb: adds a random mod to a free slot.", "Exalted Orb: véletlen modot ad egy szabad helyre."],
  [["chip c-chipDes"], "Desecrate", "Bone (and omens): offers 3 mods, you pick the best. \"Lord\" = guaranteed lord mod with the matching omen.", "Bone (és omenek): 3 modot kínál, a legjobbat választod. \"Lord\" = a megfelelő omennel garantált lord mod."],
  [["chip c-chipEss"], "Essence", "Targeted craft: removes a random mod and adds a guaranteed one (Essence, Alloy, Liquid).", "Célzott craft: töröl egy véletlen modot és garantáltan hozzáad egyet (Essence, Alloy, Liquid)."],
  [["chip c-chipRandom"], "Random replace", "Dashed grey: Chaos Orb or bone, a random mod is removed.", "Szaggatott szürke: Chaos Orb vagy bone, véletlen mod törlődik."],
  [["n g"], "8.7", "New score after the move. Green = better than now, red (in the tier lists) = worse than now, plain = no change. ø = average over all outcomes, \"lucky\" = best outcome.", "Új pontszám a lépés után. Zöld = jobb, mint most, piros (a tierlistákban) = rosszabb, mint most, színtelen = nem változik. ø = az összes kimenetel átlaga, \"lucky\" = a legjobb kimenetel."],
  [["mod rm-cand"], "Hover", "Hover a move: the Mods list shows what it can remove (red dashed frame, the rest dimmed). The struck-through mod is the lucky one the shown number assumes. Fill moves light up the free slot.", "Egérrel egy lépés fölé állva a Modok listában látod, mit törölhet (piros szaggatott keret, a többi halvány). Az áthúzott mod a szerencsés eset, erre számol a szám. A kitöltő lépések a szabad helyet világítják."],
  [["dim"], "Click", "Click a move for the details (tiers, removed mod, builds).", "Kattints egy lépésre a részletekért (tierek, törölt mod, buildek)."],
  ["H", "Builds", "Buildek"],
  [["bview"], "Class / Skill ↗", "Blue bar at the top: the build the score is measured for, at first the one the item fits best. ↗ opens it on poe.ninja. Where no build has enough data (e.g. shields), it says what the item is compared with instead.", "Kék sáv felül: az a build, amelyikre a pontszám vonatkozik, először az, amelyikhez az item legjobban illik. A ↗ a poe.ninján nyitja meg. Ahol egyetlen buildről sincs elég adat (pl. pajzsok), ott azt írja ki, mihez méri az itemet a program."],
  [["blrow on"], "1. Class / Skill", "\"All builds\" list: the item's score for the top 3 builds, the button opens the rest. On armour, when builds are within 0.3 points, the one that wears this armour type the most comes first. Click a build: the whole panel shows the score for it, \"Back\" returns.", "\"Összes build\" lista: az item pontszáma a top 3 buildre, a többit a gomb nyitja ki. Páncélnál, ha a buildek között legfeljebb 0,3 pont a különbség, az kerül előre, amelyik leginkább ilyen típusú páncélt hord. Ha egy buildre kattintasz, az egész panel arra mutatja a pontszámot, a \"Vissza\" gomb visszahozza az eredetit."],
  [["blwant"], "◆ wants", "A build outside the top 3 that especially looks for this good mod of the item.", "Olyan build a top 3-on kívül, amelyik kifejezetten keresi az itemnek ezt a jó modját."],
  [["dim"], "Data: poe.ninja", "The date at the bottom of the panel: the day the build database was made. No database expansion is expected in the future, so builds that become popular later are not in it.", "A dátum a panel alján: ekkor készült a build adatbázis. Előreláthatólag nem lesz adatbázis-bővítés a jövőben, így a később népszerűvé váló buildek nincsenek benne."],
  ["H", "Notes", "Megjegyzések"],
  [["warn w-bad"], "Corrupted", "Red: bad news (for example corrupted).", "Piros: rossz hír (például corrupted)."],
  [["warn w-fra"], "Fractured", "Yellow: fractured mods.", "Sárga: fractured modok."],
  [["warn w-good"], "Desecrated", "Green: desecrated / crafted / unrevealed mods.", "Zöld: desecrated / crafted / felfedetlen modok."],
];

export function renderHelp(lang, el, backText, onBack, openUrl) {
  const hu = lang === "hu";
  const root = el("div", "help");
  const bar = el("div", "hhead");
  const b = el("a", "hback", "← " + backText);
  b.href = "#"; b.addEventListener("click", (e) => { e.preventDefault(); onBack(); });
  bar.append(b, el("b", "", hu ? "Jelmagyarázat" : "Colour guide"));
  root.append(bar);
  const fb = el("div", "hfb");
  fb.append(el("div", "hfbt", hu ? "Hibát találtál, vagy van javaslatod?" : "Found a bug or have a suggestion?"));
  const btns = el("div", "hfbb");
  for (const [txt, url] of [["GitHub Issues", "https://github.com/hubertus92/poe2-item-scorer/issues"], ["Discord", "https://discord.gg/TWQjbKbwtS"]]) {
    const a = el("a", "hfbtn", txt + " ↗"); a.href = "#";
    a.addEventListener("click", (e) => { e.preventDefault(); openUrl(url); });
    btns.append(a);
  }
  fb.append(btns);
  root.append(fb);
  for (const e of L) {
    if (e[0] === "H") { root.append(el("div", "hsec", hu ? e[2] : e[1])); continue; }
    const row = el("div", "hrow"), smp = el("div", "hsmp"), s = el("span", e[0].join(" "), e[1]);
    smp.append(s);
    row.append(smp, el("div", "htxt", hu ? e[3] : e[2]));
    root.append(row);
  }
  return root;
}
