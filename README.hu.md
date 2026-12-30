<p align="center"><img src="docs/logo.png" width="128" alt="PoE2 Item Scorer logó"></p>
<h1 align="center">PoE2 Item Scorer</h1>
<p align="center">Item pontozó és craft segéd a Path of Exile 2 endgame-hez</p>
<p align="center"><a href="README.md">English</a> | <b>Magyar</b></p>
<p align="center">
  <a href="../../releases/latest"><img src="docs/buttons/download_hu.png" width="220" alt="Letöltés"></a>&nbsp;
  <a href="https://discord.gg/TWQjbKbwtS"><img src="docs/buttons/discord_hu.png" width="220" alt="Discord"></a>&nbsp;
  <a href="https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml"><img src="docs/buttons/bug_hu.png" width="220" alt="Hibajelentés"></a>&nbsp;
</p>

Vidd az egeret egy rare itemre, és nyomd meg a hotkeyt (Ctrl+Q, átállítható). Egy panelen azonnal látod:

- **hány pontos az item** a 10-ből, és melyik mod mennyit ad hozzá,
- **mit érdemes rátenni**, craft lépésekkel, árral és eséllyel,
- **mennyit ér most, és mennyit érne craft után**, egy kattintással a trade site-on.

<p align="center"><img src="docs/screenshots/panel_hu.png" width="900" alt="A panel: pontozás, ajánlott modok és craft lépések egymás mellett"></p>

<table><tr><td>

**A pontszám kiindulópont, nem ítélet.** A program nem azt mondja, hogy ami ritka, az jó, és azt sem, hogy amit kiszámolt, az biztos. Az alap szinteket kézzel állítottuk be, saját tapasztalat és a piac mostani állása alapján. Adatbázisból nem lehet őket minden buildhez vagy a metához igazítani, és mindkettő bármikor változhat, ezért mindegyik szint **módosítható, személyre szabható**.

</td></tr></table>

<table><tr><td>

⚠ **Tesztüzem, első fázis:** a program már a jeweleket, a rare és magic tableteket és a T15-T16 mapokat is pontozza. Ez a pontozás még kísérleti, az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.

</td></tr></table>

## Miből áll össze a pontszám?

1. **A mod erőssége.** Minden modnak van egy szintje itemtípusonként: Nagyon erős, Erős, Közepes vagy Gyenge.
2. **A mod tierje.** Egy T1 Nagyon erős mod 10 pontot ér, alacsonyabb tieren kevesebbet.
3. **A base item.** Ugyanaz a mod mást ér egy jó és egy gyenge base-en.
4. **Hogyan illenek össze a modok.** Ami együtt erősebb, plusz pontot kap. Ami ütközik, például attack és caster mod egy itemen, az kevesebbet ér. A fegyvereknél az is számít, mire használják őket, és a panel kiírja a DPS-t.
5. **A te módosításaid.** Ezek mindig felülírják az alap szinteket.

Amit a program nem ismer, azt megmondja: a mod **Nem ismert** jelölést kap, és 0 pontot ér, amíg be nem állítod a szintjét.

A modok gyakorisága nem a pontszámba számít bele, hanem a craft lépések esélyébe. Attól, hogy egy mod ritka, még nem lesz jó.

## Jewel, tablet és Waystone (tesztüzem)

A jeweleknél az összetartozó modok, a tableteknél (rare és magic) a modok kombinációja, a mapeknél a map számai döntik el a pontot. A tablet és Waystone szabályok a Beállításokban átírhatók.

<p align="center"><img src="docs/screenshots/jewel_hu.png" width="900" alt="Jewel pontozás"></p>
<p align="center"><img src="docs/screenshots/tablet_hu.png" width="420" alt="Magic tablet pontozás"></p>
<p align="center"><img src="docs/screenshots/waystone_hu.png" width="420" alt="Waystone pontozás"></p>
<p align="center"><img src="docs/screenshots/rules_hu.png" width="860" alt="Tablet szabályok a Beállításokban"></p>

## Szabd személyre

A te builded vagy a piac mást is értékelhet, mint az alap szintek.

- **Egy itemnél:** kattints a modra a panelen, és válassz másik szintet. Ha bepipálod, hogy csak ennél az itemnél, a többire nem hat.
- **Minden itemnél:** a Beállításokban itemtípusonként ott az összes mod és base. Páncélon ugyanaz a mod mást is érhet Armour, Evasion és Energy Shield base-en. Amit átállítottál, lila hátteret kap, és mellette látod az eredeti szintet.
- **Saját profilok:** a szinteket elnevezett profilba mentheted, például attribute stackerhez, és a panelen válthatsz köztük. A program szól, ha egy item valamelyik profiloddal jóval többet ér.
- **Megosztható:** az összes szintedet vagy egyetlen profilt is fájlba mentheted, átadhatod másnak, vagy betöltheted valaki másét.
- **Megmarad:** egy új verzió nem írja felül, amit átállítottál. Ha mégis az alap szinteket szeretnéd, egy gombbal visszaállíthatod, és onnantól a legfrissebb alap érvényes.

<p align="center"><img src="docs/screenshots/settings_hu.png" width="860" alt="A modok szintjei a Beállításokban"></p>

## Craft lépések, árral és eséllyel

Válassz egy modot, és a program megmutatja, hogyan teheted rá az itemre. A lépések három árkategóriában jönnek: **olcsó**, **közepes** és **drága**. A drágábbakat csak akkor mutatja, ha az item elég jó hozzájuk. Minden kártya egy próbálkozás, és ezt látod rajta:

- mennyibe kerül (poe.ninja árak a te ligádban, maguktól frissülnek),
- mekkora eséllyel jön a kiválasztott mod,
- hány pontos lesz az item, ha bejön, és hány, ha nem,
- melyik modot veheti le, vagy melyik szabad helyre kerül az új: ha a kártyára viszed az egeret, a listában megjelöli.

Ha egy modról nincs megbízható adat, a program azt írja ki, hogy az esély nem ismert. Nem talál ki számot.

**Mit csinálj most?** A „Következő lépés” doboz csak a soron következő lépést mutatja, az árával. Az olcsó Exalted Orb megelőzi a drága desecrate-et.

<p align="center"><img src="docs/screenshots/next_step_hu.png" width="420" alt="A Következő lépés doboz"></p>

## Nézd meg az árát, mielőtt költesz

- **„Mennyit ér most?”** A pontozás alatti gomb a mostanihoz hasonló itemeket keres, a fontos modokra.
- **„Mennyit érne ezzel?”** A craft kártyán lévő gomb egy lehetséges eredményre keres. Így még a craft előtt látod, megéri-e.

Mindkettő a böngésződben nyitja meg a hivatalos trade site-ot, kitöltött kereséssel. A program maga nem keres rajta, és nem mond árat az itemre.

## Kinek szól?

Annak, aki endgame-ben gyűjti a rare itemeket, és gyorsan el akarja dönteni: eldobja, eladja, vagy craftol rajta. Ha már tudod, melyik mod mit ér neked, a saját szintjeiddel fogod igazán szeretni. Ha még tanulod, az alap szintek jó kiindulást adnak.

## Mit tud, és mit nem?

<table align="center">
<tr><th>Pontozza</th><th>Nem pontozza</th></tr>
<tr><td>Rare ring, amulet, belt</td><td>Unique item, és magic (a tableten kívül)</td></tr>
<tr><td>Rare páncél, off-hand</td><td>65-ös item level alatti item</td></tr>
<tr><td>Rare fegyver</td><td></td></tr>
<tr><td>Rare jewel, rare és magic tablet, T15-T16 Waystone (tesztüzem)</td><td></td></tr>
</table>

- **Három színvilág:** világos, sötét, extra sötét.
- **Két nyelv:** magyar és angol. A játék kifejezései mindig angolul maradnak.
- **Bemutató:** az első indításkor végigvezet a fontosabb lépéseken, és ki is hagyható.

<p align="center"><img src="docs/screenshots/themes_hu.png" width="860" alt="A három színvilág: világos, sötét, extra sötét"></p>

<details>
<summary><b>További részletek: adatvédelem és működés</b></summary>

- **Ingyenes.** Nincs bejelentkezés, fiók vagy előfizetés.
- **Nem küld el rólad vagy az itemeidről semmit.** Az internetet két dologra használja: letölti a friss árakat, és megnézi a GitHubon, van-e új verzió.
- **A játék memóriájához nem nyúl.** Az item szövegét a vágólapról olvassa, hotkeyenként egyetlen másolással.
- Változások: [CHANGELOG.md](CHANGELOG.md)

</details>

## Letöltés

A legfrissebb verzió a [Releases oldalon](../../releases) van: Windowshoz `.exe` telepítő, Linuxhoz `.AppImage` vagy `.deb` (kísérleti; Waylanden neked kell kimásolnod az itemet, utána nyomd meg a hotkeyt).

**Windows figyelmeztetés:** a telepítő nincs digitálisan aláírva, ezért a Windows SmartScreen azt írhatja: „A Windows megvédte a számítógépét”. Kattints a „További információ”, majd a „Futtatás mindenképpen” gombra. A teljes forráskód ebben a repóban van, a telepítőt a GitHub Actions építi belőle.

Ez egy **nyílt béta** (0.11.x). Mindenki saját felelősségére használja.

<table><tr><td>

<h3>📦 A régi, buildekre épülő verziót keresed?</h3>

A 0.10 egy teljesen új program. A régi **Classic** néven [külön letölthető marad](../../releases/tag/v0.9.8-classic). Már nem fejlesztjük, és magától nem frissül az újra.

</td></tr></table>

## Hibát találtál, vagy másképp látsz egy modot?

Írj nekünk [GitHubon](https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml) vagy a [Discord szerveren](https://discord.gg/TWQjbKbwtS). Ha egy pontszám furcsa, küldd el az item szövegét (Ctrl+Alt+C az item fölött), és írd meg, melyik modot milyen szintűnek látod. Az ilyen visszajelzésekből lesznek jobbak az alap szintek.

## Adatforrások, licenc

Ez a program semmilyen módon nem áll kapcsolatban a Grinding Gear Gamesszel, és a Grinding Gear Games nem hagyta jóvá. Ugyanez igaz a poe.ninja, a PoE2DB és a RePoE oldalakra. A Path of Exile a Grinding Gear Games védjegye.

A [LICENSE](LICENSE) fájlban lévő MIT licenc csak a program kódjára vonatkozik. A `data/` mappára és a játék képeire nem.

- A játékadatok és a currency ikonok a Grinding Gear Games tulajdonát képezik.
- A mod- és base-adatok a [RePoE](https://github.com/repoe-fork/repoe) projektből származnak.
- A modok gyakorisága és a craft-táblák a [PoE2DB](https://poe2db.tw) oldalról származnak, vagy abból készültek ([CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)). Az innen származó részek ugyanezen feltételekkel adhatók tovább: nem kereskedelmi célra, a forrás megjelölésével, azonos licenccel. Az eredeti táblákat átalakítottuk és összesítettük.
- Az árak a [poe.ninja](https://poe.ninja) oldalról származnak.
