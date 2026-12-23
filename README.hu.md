<p align="center"><img src="docs/logo.png" width="128" alt="PoE2 Item Scorer logó"></p>
<h1 align="center">PoE2 Item Scorer</h1>
<p align="center">Rare item pontozó a Path of Exile 2 endgame-hez</p>
<p align="center"><a href="README.md">English</a> | <b>Magyar</b></p>
<p align="center"><b><a href="../../releases/latest">⬇ Letöltés</a></b> &nbsp;·&nbsp; <a href="https://discord.gg/TWQjbKbwtS">Discord</a> &nbsp;·&nbsp; <a href="https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml">Hibajelentés</a></p>

> [!IMPORTANT]
> **Ez a végleges verzió.** A build adatok a 2026. december 23-i állapotot mutatják, és előreláthatólag nem lesz adatbázis-bővítés, így a később népszerűvé váló buildek nincsenek benne. Mindenki saját felelősségére használja.

Találtál egy rare itemet a földön a Path of Exile 2 endgame-jében (65+ item level), és nem tudod, megéri-e foglalkozni vele? Húzd az egeret az itemre, és nyomd meg a gyorsgombot (alapértelmezés: Ctrl+Q, a Beállításokban átállítható), és az overlay megmondja.

## Két elrendezés (Beállítások)

<table>
<tr><th width="50%">Simple (egyszerű)</th><th width="50%">Advanced (haladó)</th></tr>
<tr><td valign="top">Csak a pontszámot teszi eléd. A modokat, a crafting lehetőségeket (Fill, Crafts) és a hozzád illő buildeket egy kattintással, füleken éred el.</td><td valign="top">A pontszámot, az összes modot és néhány egyszerű crafting lépést egyetlen listában mutatja, így a craftolási ötletek rögtön szem előtt vannak.</td></tr>
<tr><td align="center" valign="top"><img src="docs/screenshots/simple_hu.png" width="380" alt="Simple elrendezés"></td><td align="center" valign="top"><img src="docs/screenshots/advanced_hu.png" width="380" alt="Advanced elrendezés"></td></tr>
</table>

## Nézd meg a pontszámot bármelyik buildre

A fő pontszám azt mutatja, mennyire jó az item annak a buildnek, amelyikhez a legjobban illik. Te mással játszol? A panel alján az **Összes build** lista (a Simple elrendezésben a Buildek fülön találod) a top 3 buildre mutatja az item pontszámát, egy gombbal pedig kinyithatod az összes többit, amelyikhez van elég adat az adott itemtípusból. Keress rá a classodra vagy a skilledre, és kattints rá: a pontok, a leggyengébb mod és a craft ötletek innentől arra a buildre vonatkoznak. A **Vissza** gombbal térhetsz vissza a szokásos nézethez.

<table>
<tr><th width="50%">1. Válassz egy buildet a listából</th><th width="50%">2. Nézd meg, mennyit ér neki az item</th></tr>
<tr><td align="center" valign="top"><img src="docs/screenshots/build_list_hu.png" width="380" alt="Az Összes build lista a buildenkénti pontszámokkal"></td><td align="center" valign="top"><img src="docs/screenshots/build_view_hu.png" width="380" alt="A panel a kiválasztott buildre számolt pontszámmal"></td></tr>
</table>

## Kinek szól?

Elsősorban azoknak, akik még tanulják a játékot, nem a profi craftolóknak. Egyetlen egyszerű kérdésre válaszol: *érdemes-e ezzel a rare itemmel foglalkoznom, vagy nyugodtan figyelmen kívül hagyhatom?* Ezért **pontozó** program, nem craftoló szimulátor: csak néhány alap crafting lehetőséget mutat, és nem sorolja fel az összeset.

## Hogyan működik

- **Pontszám 0-tól 10-ig.** Az item prefixeit és suffixeit, valamint a base itemet (az itemtípust) összeveti azzal, amit a jelenleg legnépszerűbb buildek ténylegesen viselnek. A jó, buildhez illő modok emelik a pontszámot, a haszontalanok lehúzzák.
- **Build.** Itt a build ascendancy + fő skill (például *Infernalist / Ravenous Swarm*). Jelenleg 20 build és kb. 2000 karakter adatából dolgozik, a [poe.ninja](https://poe.ninja) alapján. A panel megmutatja, melyik buildekhez illik legjobban az item, és bármelyik másik buildre is megnézheted a pontszámát. Páncélnál csak azok a buildek számítanak, amelyek tényleg ilyen alapú (Strength, Dexterity, Intelligence vagy vegyes) páncélt hordanak.
- **A Rarity bónusz.** A Rarity több lootot hoz, de a karaktert nem teszi erősebbé. Ha nincs az itemen, azért nem jár levonás, ha pedig van, csak akkor ad pontot, ha a többi mod is jó.
- **Néhány crafting ötlet.** A pontszám mellett a panel pár alap crafting lehetőséget javasol (szabad hely kitöltése, gyenge mod cseréje, essence, desecrate ...), és megmutatja, mennyit mozdíthat a pontszámon. Egy javaslatra kattintva minden tiert látsz az értéktartományával és azzal a pontszámmal, amit adna (zöld = jobb, piros = rosszabb, mint most). Csak olyan tier szerepel, amit az item level megenged.
- **Csak endgame-re: 65-ös vagy magasabb item level.** Az itemeket endgame karakterek felszereléséhez hasonlítja, ezért a szintezős felszerelés pontszáma félrevezető lenne. 65-ös item level alatt a panel ezt írja ki pontszám helyett.
- **Csak rare felszerelésen és jeweleken** működik. A többi item (map, unique, magic ...) nincs pontozva, és a panel ezt ki is írja.

<details>
<summary><b>További részletek</b></summary>

- **Nem mindenre.** Ha egy itemtípust a jelenlegi ligában túl kevés top build használ (például Quarterstaff), nincs mihez megbízhatóan viszonyítani, ezért a panel ezt írja ki ahelyett, hogy kamu pontszámot adna. Az ilyen item attól még lehet értékes.
- **Ingyenes**: nincs bejelentkezés, fiók vagy előfizetés. A pontozás teljesen offline működik, és az app nem küld el rólad vagy az itemeidről semmilyen adatot. Az egyetlen netes kapcsolat egy kis ellenőrzés a GitHubon, hogy van-e új verzió (indításkor és pár óránként), és annak letöltése; a talált frissítés az app bezárásakor települ. Kézzel is kereshetsz frissítést a Beállításokban.
- **Dátumozott adatok**: a panel kiírja a build adatok dátumát.
- Az item szövegét a vágólapról olvassa (gyorsgombonként egyetlen másolás-billentyű, hogy a játék a teljes szöveget adja), a játék memóriájához nem nyúl.
- A felület angol és magyar nyelven is elérhető (Beállítások).

</details>

### A "? Súgó" képernyő

A panel láblécében a "? Súgó" link egy jelmagyarázatot nyit meg (olyat, mint a térképeken: megmondja, melyik szín mit jelent), ami elmagyaráz minden színt, keretet és feliratot a panelen. A játékban a súgó görgethető, a kép az egészet mutatja, négy részre osztva.

<p align="center"><img src="docs/screenshots/help_grid_hu.png" width="860" alt="A súgó jelmagyarázata"></p>

## Letöltés

A legfrissebb verzió a [Releases oldalon](../../releases) található: Windowshoz `.exe` telepítő, Linuxhoz `.AppImage` / `.deb` (kísérleti).

**Windows figyelmeztetés:** a telepítő nincs digitálisan aláírva (az pénzbe kerül), ezért a Windows SmartScreen "A Windows megvédte a számítógépét" üzenetet adhat. Kattints a "További információ", majd a "Futtatás mindenképpen" gombra. A teljes forráskód ebben a repóban van, a telepítőket a GitHub Actions építi belőle automatikusan.

Ez egy nyílt béta (0.9.x): a pontozási súlyok még finomodnak, ezért ha furcsa pontszámot látsz, nyiss egy issue-t, és told be az item szövegét.

## Hibát találtál, vagy van javaslatod?

Írj nekünk! Nyiss egy hibajegyet a [GitHub Issues](https://github.com/hubertus92/poe2-item-scorer/issues) oldalon, vagy csatlakozz a [Discord szerverhez](https://discord.gg/TWQjbKbwtS). Egy rövid űrlap vár: illeszd be az item szövegét (Ctrl+Alt+C az item fölött), és írd le, mit vártál. Ugyanez a két gomb az appban a "? Súgó" képernyőn is megvan.

## Adatforrások, licenc

**Licenc.** A [LICENSE](LICENSE) fájlban lévő MIT licenc csak a program kódjára vonatkozik. A `data/` mappa fájljaira nem.

- A Path of Exile játékadatok a Grinding Gear Games tulajdonát képezik.
- A mod- és alaptárgy-adatok a [RePoE](https://github.com/repoe-fork/repoe) projektből származnak; az ott generált adatfájlok a Grinding Gear Games tulajdonát képezik.
- A modsúlyok és a craft-táblák a [PoE2DB](https://poe2db.tw) oldalról származnak, vagy abból készültek. A PoE2DB a wikitartalmát, ahol mást nem jelez, [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) licenc alatt teszi közzé; a `data/` mappa innen származó részei ugyanezen feltételekkel adhatók tovább (nem kereskedelmi célra, a forrás megjelölésével, azonos licenccel). Az eredeti táblákat átalakítottuk és összesítettük.
- A build statisztikák a [poe.ninja](https://poe.ninja) adataiból készült összesítések.

Ez a program semmilyen módon nem áll kapcsolatban a Grinding Gear Gamesszel, és a Grinding Gear Games nem hagyta jóvá; ugyanez igaz a poe.ninja, a PoE2DB és a RePoE oldalakra.
