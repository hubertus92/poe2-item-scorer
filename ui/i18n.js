// UI texts only (labels, explanations, warnings). Item / mod / build names always stay in English (game language).
const T = {
  en: {
    loading: "Loading data…", ready: "Ready. Hover an item and press the hotkey.", loadFail: "Failed to load data: ",
    notItem: "That is not an item.", unidentified: "This item is unidentified. The program cannot score it until you identify it.", luckNote: "🎲 Random with this method! Only the best possible outcomes are listed (ø = average).", notRare: "This program only works on rare equipment and jewels for the endgame (item level 65 or higher).",
    noData: "Too few top builds use this item type ({cls}) in the current league for us to have reliable data about it. It can still be valuable, but we have nothing to compare it against.", readFail: "Could not read this item.",
    lowIlvl: "This item is outside the range of the program: its item level is {n}. The program is made for endgame gear and only scores items of item level {min} or higher, because it compares them with what endgame characters wear. A score here would be misleading.",
    lowData: "Few data for {cls} ({n} rares)", base: "Base", mods: "Mods", pts: "pts", weakestTag: "◄ weakest", spTip: "Potentially expensive mod – check manually. Not counted in the score.", spKind_genesis: "Genesis Tree", spKind_bloodmark: "Bloodmarks", spKind_desecrated: "special desecrated", spKind_corrupted: "corrupted implicit", fractured: "fractured", desecrated: "desecrated", crafted: "crafted",
    grantedSkill: "Granted skill: {name}{lvl} – not scored", grantedLvl: " (level {n})", specialBase: "Special base: {p} prefix / {s} suffix",
    openPrefix: "+ open prefix", openSuffix: "+ open suffix", updReady: "Update v{v} downloaded: it installs when you close the app (tray menu: Quit).", helpLink: "? Help", helpBack: "Back", tagOpenP: "{n} open prefix", tagOpenS: "{n} open suffix", hdTarg: "Targeted craft", buildTip: "Open on poe.ninja", unrevealed: "(unrevealed desecrated)", baseRow: "Base ({b})", buildBonus: "Build bonus (fits a top build)", shrink: "Small-build correction",
    newTitle: "What's new", desTitle: "Desecrate – bone + omens (best of 3 offered mods):", desBest: "best option: ", desRem: "lucky = it removes: ", desOpen: "fills the open slot", replaceAnyTitle: "Best replacements – any mod:", fillTitle: "Fill open slot – best results:", replaceTitle: "Replace the weakest mod – best results:", fillBoth: "Fill both: ", weakestLabel: "weakest: ",
    replaces: "replaces: ", prefix: "prefix", suffix: "suffix", allTop: "all top builds", bestBuilds: "Best builds", notes: "Notes",
    corrupted: "Corrupted – cannot be modified", fractN: "Has {n} fractured mod(s) – cannot be changed", desN: "Already desecrated ({n} mod(s))", unrevN: "{n} unrevealed desecrated mod(s)", craftN: "Forgemastered / crafted mod(s)",
    targTitle: "Targeted craft – removes a random mod (from the new mod's side when it is full):", targAvg: "avg", targBest: "lucky", targIf: "lucky = it removes: ", targP: "{p}% of removals improve it",
    keyMods: "★ {n} key mods: {list}", held: " – held back by {k} weak mod(s)", coreRow: "Key mod bonus", missRow: "Missing common mod: {m}",
    vs: "vs. {x}", allBuilds: "all builds", armour: "armour", settings: "⚙ Settings", esc: "Esc", defence: "Defence",
    sTitle: "Settings", sHotkey: "Hotkey", sScore: "Score item under cursor", sHint: "click, then press the combo", sCopy: "Copy mode", sCopyAdv: "Ctrl+Alt+C (shows mod tiers)", sCopyPlain: "Ctrl+C",
    sReq: "Only when PoE2 is the active window", sRestore: "Restore my clipboard afterwards", sPanel: "Panel", sPos: "Position", sPosInv: "Left of the inventory", sPosR: "Right edge of the game", sPosL: "Left edge of the game",
    sOff: "Horizontal offset (px)", sWidth: "Width (px)", sOpacity: "Opacity (%)", sLang: "Language (app texts only)", sLangAuto: "Automatic", close: "Close", save: "Save", saved: "Saved.", pressKeys: "press keys…", needMod: "Use at least one modifier (Ctrl / Alt / Shift).",
    sLayout: "Panel layout", sLayMerged: "Advanced (everything in one list)", sLayTabs: "Simple (tabs)", hdFill: "Fill open {s}", hdWeakest: "Try to replace the weakest mod ({m}) with…", hdAny: "Try to replace one of your mods with…", hdReplace: "Replace a mod", randomTipOpen: "Random replace: Chaos Orb (a bone would fill the open slot instead)",
    omenGain: "omen: {g} avg vs. without", randomTip: "Random replace: Chaos Orb, or {bone} (desecrate removes a random mod)", boneTip: "Needs: {bone}", randomTipDes: "Random replace: Chaos Orb (an already desecrated item cannot take another bone)", noBetter: "Weakest mod ({m}): nothing better to replace it with.", revTitle: "Best results for the veiled {s} (pick the best of the 3 offered):", revLord: "If you used a lord omen:", rowHint: "▸ click: score per tier, details", clickHint: "▸ Click a row: score per tier, what it removes, builds", tierHint: "▸ click: score per tier", revNone: "No offered mod would improve the score – the reveal can only make it worse or equal.", revNote: "Score now: {n}. The reveal offers 3 random mods from this list.", tabVeiled: "Veiled", randRem: "removes a random mod", best3: "best of 3", movesTitle: "Best moves", tabMods: "Mods", tabFill: "Fill", tabReplace: "Replace", tabCrafts: "Crafts", tabBuilds: "Builds",
    chipExalt: "Exalt", chipExalt2: "Exalt ×2", chipReplace: "Replace", chipRandom: "Random replace", chipDesLord: "{l} desecrate", chipDesLords: "Lord desecrate", chipDes: "Desecrate", chipDesRep: "Desecrate replace", chipEss: "Essence", chipAlloy: "Alloy", chipLiquid: "Liquid",
        moreInfo: "tap a row for details",
  },
  hu: {
    loading: "Adatok betöltése…", ready: "Kész. Vidd az egeret egy itemre, és nyomd meg a hotkeyt.", loadFail: "Az adatok betöltése sikertelen: ",
    notItem: "Ez nem item.", unidentified: "Ez az item még nincs beazonosítva. Amíg nem azonosítod be, a program nem tudja pontozni.", luckNote: "🎲 Ezzel a módszerrel véletlenszerű! Csak a legjobb eshetőségeket látod (ø = átlag).",
    notRare: "Ez a program csak endgame (65-ös vagy magasabb item levelű) rare felszerelésen és jeweleken működik.",
    noData: "Túl kevés top build használja ezt az itemtípust ({cls}) a jelenlegi ligában, ezért nincs róla megbízható adatunk. Attól még lehet értékes, de nincs mihez viszonyítani.", readFail: "Ezt az itemet nem sikerült beolvasni.",
    lowIlvl: "Ez az item kívül esik a program határán: az item levelje {n}. A program endgame felszerelésre készült, és csak {min}-ös vagy magasabb item levelű itemeket pontoz, mert endgame karakterek felszereléséhez hasonlít. Itt a pontszám félrevezető lenne.",
    lowData: "Kevés adat: {cls} ({n} rare)", base: "Base", mods: "Modok", pts: "pont", weakestTag: "◄ leggyengébb", spTip: "Potenciálisan drága mod – kézzel ellenőrizd. A pontszámba nem számít bele.", spKind_genesis: "Genesis Tree", spKind_bloodmark: "Bloodmarks", spKind_desecrated: "speciális desecrated", spKind_corrupted: "corrupted implicit", fractured: "fractured", desecrated: "desecrated", crafted: "crafted",
    grantedSkill: "Kapott skill: {name}{lvl} – ezt a program nem pontozza", grantedLvl: " ({n}. szint)", specialBase: "Speciális base: {p} prefix / {s} suffix",
    openPrefix: "+ üres prefix", openSuffix: "+ üres suffix", updReady: "Frissítés (v{v}) letöltve: a program bezárásakor települ (tálca menü: Quit).", helpLink: "? Súgó", helpBack: "Vissza", tagOpenP: "{n} nyitott prefix", tagOpenS: "{n} nyitott suffix", hdTarg: "Célzott craft", buildTip: "Megnyitás a poe.ninja-n", unrevealed: "(felfedetlen desecrated)", baseRow: "Base ({b})", buildBonus: "Build bónusz (illik egy top buildhez)", shrink: "Kis build korrekció",
    desTitle: "Desecrate – bone + omenek (a 3 felkínált mod legjobbika):", desBest: "legjobb opció: ", desRem: "szerencsés = ezt törli: ", desOpen: "az üres helyre kerül", newTitle: "Újdonságok", replaceAnyTitle: "Legjobb cserék – bármelyik modra:", fillTitle: "Üres hely kitöltése – legjobb találatok:", replaceTitle: "A leggyengébb mod cseréje – legjobb találatok:", fillBoth: "Mindkettő kitöltve: ", weakestLabel: "leggyengébb: ",
    replaces: "cseréli: ", prefix: "prefix", suffix: "suffix", allTop: "mind a top build", bestBuilds: "Legjobb buildek", notes: "Megjegyzések",
    corrupted: "Corrupted – nem módosítható", fractN: "{n} fractured mod van rajta – nem változtatható", desN: "Már desecrated ({n} mod)", unrevN: "{n} felfedetlen desecrated mod", craftN: "Forgemastered / crafted mod",
    targTitle: "Célzott craft – véletlen modot töröl (ha az új mod oldala tele van, onnan):", targAvg: "átlag", targBest: "szerencsés", targIf: "szerencsés = ezt törli: ", targP: "a törlések {p}%-ánál javul",
    keyMods: "★ {n} kulcsmod: {list}", held: " – visszahúzza {k} gyenge mod", coreRow: "Kulcsmod bónusz", missRow: "Hiányzó, általános mod: {m}",
    vs: "mérce: {x}", allBuilds: "összes build", armour: "armour", settings: "⚙ Beállítások", esc: "Esc", defence: "Védelem",
    sTitle: "Beállítások", sHotkey: "Hotkey", sScore: "Item pontozása az egér alatt", sHint: "kattints, majd nyomd meg a kombinációt", sCopy: "Másolás módja", sCopyAdv: "Ctrl+Alt+C (mutatja a tiereket)", sCopyPlain: "Ctrl+C",
    sReq: "Csak ha a PoE2 az aktív ablak", sRestore: "A vágólapom visszaállítása utána", sPanel: "Panel", sPos: "Pozíció", sPosInv: "Az inventory bal oldalán", sPosR: "A játék jobb szélén", sPosL: "A játék bal szélén",
    sOff: "Vízszintes eltolás (px)", sWidth: "Szélesség (px)", sOpacity: "Átlátszóság (%)", sLang: "Nyelv (csak a program szövegei)", sLangAuto: "Automatikus", close: "Bezár", save: "Mentés", saved: "Elmentve.", pressKeys: "nyomj gombot…", needMod: "Legalább egy módosító kell (Ctrl / Alt / Shift).",
    sLayout: "Panel elrendezése", sLayMerged: "Advanced (minden egy listában)", sLayTabs: "Simple (fülek)", hdFill: "Nyitott {s} kitöltése", hdWeakest: "Próbáld lecserélni a leggyengébb modot ({m}) erre…", hdAny: "Próbáld lecserélni valamelyik modot erre…", hdReplace: "Mod cseréje", randomTipOpen: "Random csere: Chaos Orb (a bone ilyenkor az üres slotot töltené)",
    omenGain: "omen: {g} átlag az omen nélkülihez képest", randomTip: "Random csere: Chaos Orb, vagy {bone} (a desecrate véletlen modot töröl)", boneTip: "Kell hozzá: {bone}", randomTipDes: "Random csere: Chaos Orb (már desecrated itemre nem tehető újabb bone)", noBetter: "Leggyengébb mod ({m}): nincs nála jobb csere.", revTitle: "Legjobb eredmények a veiled {s} helyére (a 3 felkínált közül válaszd a legjobbat):", revLord: "Ha úr-oment használtál:", rowHint: "▸ kattints: pont tierenként, részletek", clickHint: "▸ Kattints egy sorra: pont tierenként, mit töröl, buildek", tierHint: "▸ kattints: pont tierenként", revNone: "Egyik felkínált mod sem javít a pontszámon – a reveal nem hozhat jobbat.", revNote: "Mostani pont: {n}. A reveal 3 véletlen modot kínál ebből a listából.", tabVeiled: "Veiled", randRem: "véletlen modot töröl", best3: "3 közül a legjobb", movesTitle: "Legjobb lépések", tabMods: "Modok", tabFill: "Fill", tabReplace: "Csere", tabCrafts: "Craftok", tabBuilds: "Buildek",
    chipExalt: "Exalt", chipExalt2: "Exalt ×2", chipReplace: "Csere", chipRandom: "Random csere", chipDesLord: "{l} desecrate", chipDesLords: "Lord desecrate", chipDes: "Desecrate", chipDesRep: "Desecrate replace", chipEss: "Essence", chipAlloy: "Alloy", chipLiquid: "Liquid",
        moreInfo: "kattints egy sorra a részletekért",
  },
};
let lang = "en";
export function setLang(l) {
  lang = l === "hu" ? "hu" : "en";
  return lang;
}
export const getLang = () => lang;
export function t(k, v) {
  let s = (T[lang] && T[lang][k]) ?? T.en[k] ?? k;
  if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll(`{${a}}`, b);
  return s;
}
