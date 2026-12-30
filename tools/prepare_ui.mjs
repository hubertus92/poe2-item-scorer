// Builds the pages the program shows: ui/index.html, ui/app.css, ui/data.js and ui/app.js from app/ and data/
// (run by `tauri build` / `tauri dev`).
import fs from "node:fs";
import { build } from "esbuild";
import { TYPES, addByBase } from "../app/src/types.js";
import { MEDIUM } from "../app/src/tablet.js";
const root = new URL("../", import.meta.url), at = (f) => new URL(f, root), j = (f) => JSON.parse(fs.readFileSync(at(f)));
const own = (f) => j("app/data/" + f);
const slim = j("data/mods_slim.json");
slim.bases["Torment Jacket"] ||= slim.bases["Sleek Jacket"]; // missing from the data, same base values (wiki)
// jewel mods roll like any item mod, only on their own base (the Time-Lost radius mods stay out)
for (const c of ["Sapphire", "Ruby", "Emerald"]) slim.bases[c] = { ...slim.bases[c], c };
for (const [id, m] of Object.entries(slim.mods)) if (/^(Jewel(?!Radius)|CraftedJewel)/.test(id) && m.d === "misc" && /^[ps]$/.test(m.g)) m.d = "item";
// tablet mods are not in the slim data
const TABLETS = own("tablets.json"), tabletMods = Object.values(TABLETS.mods);
Object.assign(slim.mods, TABLETS.mods); Object.assign(slim.bases, TABLETS.bases);
// only the scored types' bases, so the page stays small
slim.bases = Object.fromEntries(Object.entries(slim.bases).filter(([, b]) => TYPES[b.c]));
// ---- the maker's levels
const ratings = { Ring: own("ratings_ring.json"), ...own("ratings_jewellery.json") }; delete ratings.Ring._note; delete ratings._note;
const AR = own("ratings_armour.json");
Object.assign(ratings, { "Body Armour": AR.BodyArmour, Helmet: AR.Helmet, Gloves: AR.Gloves, Boots: AR.Boots, Defence: AR.Defence }); addByBase(ratings, AR._byBase);
const OFF = own("ratings_offhand.json");
for (const [c, l] of Object.entries(OFF)) ratings[c] = Object.fromEntries(l.map(([t, , level]) => [t, level]));
const W = own("weapons.json"); Object.assign(ratings, W.ratings); // weapon levels, bases and ranks
// mods only an Essence, an Alloy or a desecrate gives: the rest of them stay "not known"
for (const [c, l] of Object.entries(own("extra_levels.json"))) for (const [k, level] of Object.entries(l)) ratings[c][k] ??= level;
// the bases' own mods and where the special bases come from
const implicits = { ...own("bases.json"), ...W.own }, drop = own("drop.json"), defence = own("defence.json");
for (const [c, l] of Object.entries(implicits)) for (const b of l) ratings[c][b.key] = b.level;
// jewels, tablets, waystones (test phase)
const JW = own("ratings_jewel.json");
for (const [c, l] of Object.entries(JW)) ratings[c] = { ...l.levels };
ratings.Tablet = Object.fromEntries(tabletMods.map((m) => [m.t, MEDIUM.includes(m.t) ? 2 : 1]));
// a Diamond can roll the mods of all three colours: their lists together, the highest level of each
ratings.Diamond = {}; for (const c of Object.keys(JW)) for (const [k, v] of Object.entries(ratings[c])) ratings.Diamond[k] = Math.max(v, ratings.Diamond[k] ?? 0);
ratings.Waystone = {};
// mods that need a rune
const AM = own("augment_mods.json"); delete AM._note;
for (const [c, byTag] of Object.entries(AM)) for (const l of Object.values(byTag)) for (const [t, , level] of l) ratings[c]["aug:" + t] = level;
// ---- names: game terms are never translated, every mod has one English name, the same on all item types
const names = { Ring: own("names.json"), ...own("table_names.json"), ...Object.fromEntries(Object.entries(OFF).map(([c, l]) => [c, l.map(([t, n]) => [t, n])])) };
const runeOf = {};
for (const [c, byTag] of Object.entries(AM)) for (const [tag, l] of Object.entries(byTag)) for (const [t, name] of l) { names[c].push(["aug:" + t, name]); (runeOf[c] ||= {})["aug:" + t] = TYPES[c].augments.find(([x]) => x === tag)[1]; }
for (const [c, l] of Object.entries(W.types)) names[c] = l.map((t) => [t, ""]);
const jewelName = (t) => t.split("\n").join(" / ").replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\+?\(-?[\d.]+-[\d.]+\)%? ?/g, "").replace(/^\+?\d+% /, "").replace(/^Minions (have|deal) increased /, "Minion ").replace(/^Recover of maximum /, "").replace(/^faster /, "").replace(/^Area of Effect of Curses$/, "Curse Area of Effect").replace(/^(increased|to) /, "");
const jewelNames = {};
for (const [c, l] of Object.entries(JW)) names[c] = l.mods.map((id) => { const m = slim.mods[id]; jewelNames[m.t] = jewelName(m.tx); return [m.t, ""]; });
const tabletName = (t) => jewelName(t).replace(/ in Map\b/g, "").replace(/^Map (has|contains) /, "").replace(/^an /, "").replace(/^increased /, "").replace(/^% /, "").replace(/\s+/g, " ").replace(/^./, (c) => c.toUpperCase());
const TN = { MapMonsterRarityIncrease: "Monster Rarity", MapMonsterEffectiveness: "Monster Effectiveness", MapDroppedItemRarityIncrease: "Rarity of Items", MapAdditionalModifier: "1 additional random Modifier",
  ExpeditionChanceForVerisiumRemnant: "additional Verisium Remnant (Surpassing)", RitualAdditionalReroll: "Ritual reroll", DeliriumAdditionalShardsChance: "Mirror Shards", DeliriumDoodadsIncrease: "Fracturing Mirrors",
  AbyssExtraModifiers: "Abyssal Modifiers", AbyssDepthsChance: "Abyssal Depths", BreachAdditionalRares: "Rare Monsters when Stabilised", BreachRareMonsterPotency: "Effectiveness of Rare Breach Monsters",
  BreachHivebloodQuantity: "Hiveblood", BreachWombgiftQuantity: "Wombgifts", IncursionTokenChance: "additional Crystal" };
const tabletNames = Object.fromEntries(tabletMods.map((m) => [m.t, TN[m.t] || tabletName(m.tx)]));
names.Tablet = tabletMods.map((m) => [m.t, ""]);
names.Waystone = [];
names.Diamond = [...new Map(Object.keys(JW).flatMap((c) => names[c]).map((r) => [r[0], [...r]])).values()];
const EN = own("mod_names.json");
for (const [c, l] of Object.entries(names)) for (const r of l) { const t = r[0].replace(/^aug:/, ""), name = c === "Tablet" ? tabletNames[t] : JW[c] || c === "Diamond" ? jewelNames[t] : EN[t]; if (!name) throw new Error("no name: " + t); r[1] = name + (r[0] !== t && l.some((o) => o[0] === t) ? " (rune)" : ""); }
// ---- everything the engine reads
const all = own("trade_ids.json"), modStats = new Set(Object.values(slim.mods).flatMap((m) => m.s.map((s) => s[0])));
const tradeIds = Object.fromEntries(Object.entries(all).filter(([id]) => modStats.has(id) || id.startsWith("t:")));
const DATA = { slim, weights: j("data/mod_weights.json"), targeted: [...j("data/targeted.json"), ...own("targeted_extra.json")], special: j("data/special_mods.json"), prices: own("prices.json"), tradeIds, tags: own("mod_tags.json"), runeOf, implicits, drop, defence, weapons: { bases: W.bases, ranks: W.ranks } };
// which defence mods each armour type can roll, for its settings
const canRoll = (m, t) => { for (const [tag, w] of m.sw) if (t.includes(tag)) return w > 0; return false; };
DATA.defenceOf = Object.fromEntries(Object.keys(TYPES).filter((c) => TYPES[c].armour).map((c) => [c, Object.keys(ratings.Defence).filter((k) => Object.values(slim.mods).some((m) => m.t === k && m.d === "item" && Object.values(slim.bases).some((b) => b.c === c && canRoll(m, b.t))))]));
const { extra, ...lists } = own("special_lists.json");
for (const [c, l] of Object.entries(extra)) (DATA.special[c] ||= []).push(...l); // Bloodmark mods special_mods.json does not list
Object.assign(DATA, lists); // Bloodmark and Genesis Tree mods as listed in the settings
// their levels; a mod left out counts for nothing
{ const set = own("ratings_genesis.json"); for (const l of [DATA.blood, DATA.genesis]) for (const [c, m] of Object.entries(l)) for (const b of m) ratings[c][b.key] = set[c]?.[b.key] ?? -1; }
DATA.demo = fs.readFileSync(at("app/data/demo_item.txt"), "utf8"); // the item of the first start tour
// ---- the look
const css = `*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#0f0f12;color:#ddd;font:14px "Segoe UI",Arial,sans-serif;padding:8px}
main{max-width:1240px;margin:auto;background:#18181d;border:1px solid #2c2c33;border-radius:10px;padding:10px}
select,button{background:#222228;color:#ddd;border:1px solid #3a3a42;border-radius:6px;padding:5px 9px;font:inherit;cursor:pointer}textarea{display:block;width:100%;height:150px;margin:6px 0;background:#17171b;color:#ddd;border:1px solid #333;border-radius:6px;padding:8px;font:12px Consolas,monospace}
#top{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}#top select{max-width:230px}#paste{position:relative}#paste>div{position:absolute;z-index:8;top:calc(100% + 6px);left:0;width:min(560px,88vw);background:#222228;border:1px solid #4a4a55;border-radius:8px;padding:10px;box-shadow:0 6px 20px #000a}summary{cursor:pointer;display:inline-block;padding:5px 10px;border-radius:6px;background:#2b5f8f;color:#fff}.warn{font-size:13px;color:#c4c4cc;line-height:1.45;margin:6px 0 8px}.sub{font-size:13px;color:#c4c4cc}.dim.det{margin:6px 0 4px;color:#8c8c95}.sub.in{padding-left:20px}.bang{color:#f0a030}.note{font-size:12px;color:#d9a35a;margin-top:8px}a{color:#6c9ee0}
#head{display:flex;gap:12px;align-items:center;margin:10px 0}.score{font-size:40px;font-weight:700;line-height:1}.txt{flex:1;min-width:0}
#out{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;align-items:start}section{background:#141418;border:1px solid #2c2c33;border-radius:8px;padding:8px;min-width:0}h3{margin:0 0 6px;font-size:14px}#head label{white-space:nowrap}#list{columns:420px 2;column-gap:26px}#list h4{break-after:avoid;margin:12px 0 4px;font-size:13px}.row{break-inside:avoid}
h4{margin:8px 0 1px;font-size:12px;color:#b9b9c2}.dim{color:#a3a3ad;font-size:12px}
.mod{display:grid;grid-template-columns:20px minmax(0,1fr) auto 24px 36px;gap:8px;align-items:baseline;padding:2px 0 2px 4px;border-left:3px solid transparent}.mod b{text-align:right}.mod .txt{overflow-wrap:anywhere}
.bars{display:inline-flex;gap:2px;align-items:flex-end;width:20px;height:14px}.bars i{width:3px;background:#e8e8ee}.bars i.o{opacity:.2}.v-g{color:#6cc46c}.v-y{color:#d9b64a}.v-r{color:#d9675a}.tn{font-weight:600;font-size:13px;text-align:right}.marks{font-size:11px;color:#a3a3ad}.keys{display:grid;grid-template-columns:repeat(5,auto);justify-content:space-between;gap:8px 4px;margin-top:12px;padding:8px 10px;background:#202027;border-radius:6px}.keys>span{display:flex;flex-direction:column;gap:4px;align-items:center;white-space:nowrap}.keys .all{grid-column:1/-1;align-items:flex-start}.scored{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:4px 0 6px}.scored span{flex:1 1 200px}.scored button{border-color:#6db3f2;color:#8fc0f5;background:none;white-space:nowrap}.mod.click{cursor:pointer}.mod.click:hover{background:#202027}
.low{font-size:12px;color:#d9a35a}
.unk{border-left:3px solid #f0a030;background:#202027;border-radius:0 6px 6px 0;padding:4px 8px;margin:4px 0}.hm .unk{display:inline-block;margin:0}.q{color:#f0a030;font-weight:700;text-align:center}.need{color:#f0a030;line-height:1.4;margin-bottom:6px}.edit .onx,.row .onx{background:#f0a030;color:#141418;border-color:#f0a030}.edit{padding:6px 8px;background:#202027;border-radius:6px;margin-bottom:4px}.edit button{padding:4px 8px;margin:4px 4px 4px 0;font-size:12px}
.split>nav>h4:first-child{margin-top:4px}.split{display:grid;grid-template-columns:150px minmax(0,1fr);gap:18px;margin-top:12px}nav h4{margin:12px 0 3px 8px;font-size:12px;color:#8c8c95;font-weight:600}nav button{display:block;width:100%;text-align:left;background:none;border-color:transparent;padding:3px 8px}nav button:hover{background:#26262e}.order{border:1px solid #3a4f66;background:#1a222c;border-radius:6px;padding:8px;margin:4px 0 12px}.turn{display:grid;grid-template-columns:18px minmax(0,1fr);gap:4px;font-size:13px}.gate{border-left:3px solid #d9b64a;padding:2px 8px;margin:8px 0;font-size:13px}#parttabs{display:flex;gap:6px;margin-bottom:8px}#title{font-size:16px;padding:5px 0}h2{font-size:20px;margin:0 0 8px}.parts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}#items section .sub{margin:-2px 0 6px;color:#a3a3ad}.chip{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;align-items:center;width:100%;text-align:left;background:none;border-color:transparent;padding:5px 8px;cursor:pointer}.chip b{font-size:18px}.chip .txt{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.chip .dim{text-align:right}.chip:hover{background:#26262e;border-color:#3a3a42}.chip.now{border-color:#6c9ee0}.wide{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px;margin-top:8px}.own{background:#1d2735;border-radius:6px;padding:6px 10px;margin-bottom:10px;font-size:13px}.own button{font-size:12px;padding:2px 8px;margin-left:6px}.on4,nav .on4,nav .on4:hover,.edit .on4,.row .on4{background:#2b5f8f}.edit .on3,.row .on3{background:#2f5b34}.edit .on2,.row .on2{background:#6b5a1f}.edit .on1,.row .on1{background:#5a2b27}.edit .on0,.row .on0{background:#4a4a52}
.sum{border-top:1px solid #3a3a42;margin-top:8px;padding-top:6px}
.onlyif{color:#e8a33d;margin:4px 0 5px;line-height:1.4}.onlyif .li{font-weight:600;position:relative;padding-left:14px}.onlyif .li::before{content:'–';position:absolute;left:2px}.mod.may{background:#4a2326;outline:1px dashed #d9675a;outline-offset:-1px;border-radius:4px}.mod.may.main{background:#722d31;outline-style:solid}[data-gone]:hover{border-color:#d9675a}.mod.fill{background:#1f3a26;outline:1px solid #6cc46c;outline-offset:-1px;border-radius:4px}.mod.fill.perhaps{outline-style:dashed}.mod .here{color:#6cc46c;font-weight:600}[data-fill]:not([data-gone]):hover{border-color:#6cc46c}label.same{color:#c4c4cc;cursor:pointer}.lg{order:9;margin-left:auto;display:flex;gap:10px;align-items:center;flex-wrap:wrap}#paste{order:1}#top select{max-width:260px}.group{border:1px solid #3a3a42;border-radius:8px;background:#2b2b32;padding:9px 11px;margin-top:8px}.group:not(.none):hover{background:#34343d}.card:has(.goal:hover){border-color:#6db3f2}.aim{font-size:13px;margin:6px 0}.mats{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px}.facts{display:grid;grid-template-columns:62px minmax(0,1fr);gap:2px 8px;font-size:13px;align-items:baseline}.legend{display:flex;justify-content:space-between;gap:8px;font-size:12px;margin-top:3px}.info{display:inline-flex;flex:none;width:16px;height:16px;align-items:center;justify-content:center;border:1px solid #6a6a73;border-radius:50%;font-size:11px;font-weight:600;color:#b9b9c2;vertical-align:middle}.info:hover{color:#fff;border-color:#b9b9c2}h4.two{display:flex;justify-content:space-between;align-items:center}h4.two>span:last-child{font-weight:400;padding-right:9px}.edit label{display:block;margin-top:2px}.edit .dim:first-child{color:#b9b9c2}.ask{margin-top:6px;font-size:12px;color:#b9b9c2}.trade{border-top:1px solid #2c2c33;margin-top:10px;padding-top:8px}#find{background:#17171b;color:#ddd;border:1px solid #3a3a42;border-radius:6px;padding:6px 10px;font:inherit;width:260px;max-width:100%;margin:8px 0}.mat{white-space:nowrap;display:flex;gap:8px;align-items:center;margin:2px 0;line-height:1.25}.ic{display:inline-block;flex:none;width:26px;height:26px;background:center/contain no-repeat;vertical-align:middle}.tog{color:#6db3f2;font-size:13px;white-space:nowrap;min-width:74px;text-align:right}h3+.group{margin-top:0}.card+.group{margin-top:9px}#other,#instead{width:100%;margin-top:4px}h4.more{margin-top:14px}#anyway{margin-top:6px}.box+.sub{margin-top:8px}.star{color:#e0b84a}.mod .star{margin-left:-4px}.score .star{font-size:22px;vertical-align:top}.special .txt{color:#e0b84a}.group.none{cursor:default;background:none;border-color:transparent}.reveal summary{display:list-item;cursor:pointer;background:none;border:0;padding:0;margin:0;width:auto;text-align:left}.reveal summary .tier{display:inline-flex;justify-content:space-between;width:calc(100% - 18px);vertical-align:top}.reveal+.sub{margin-top:8px}.card{border:1px solid #2c2c33;border-radius:6px;padding:6px 8px;margin-top:6px;line-height:1.5}.card.on{border-color:#6c9ee0}.line{display:flex;gap:8px;align-items:center;cursor:pointer}.line>b{font-size:16px}
.tier{display:flex;justify-content:space-between;gap:8px;font-size:12px}.tier b{white-space:nowrap}.tier span{flex:1}.sells{white-space:nowrap}.up{color:#6cc46c}.same{color:#d9b64a}.down{color:#d9675a}[data-tip]{cursor:help;outline-offset:2px}.price{color:#fff;font-weight:600;border-bottom:1px dotted #8c8c95}.avg{white-space:nowrap;align-self:flex-start;text-align:right}.line .sub{font-weight:400}.miss{color:#fff;font-weight:600}#tip:has(.basetip){max-width:400px}.basetip{display:flex;gap:14px;align-items:center}.basetip img{flex:none;max-width:110px;max-height:110px}.basetip b{color:#fff}.basetip .dim{color:#a3a3ad}.basetip hr{border:0;border-top:1px solid #4a4a55;margin:5px 0}.tipped{border-bottom:1px dotted #6a6a73}.barbox{padding:5px 0 3px}.barbox .bar{margin-top:0}.line.step{cursor:default}#tip{position:fixed;z-index:9;max-width:300px;background:#26262e;color:#ddd;border:1px solid #4a4a55;border-radius:6px;padding:7px 10px;font-size:13px;line-height:1.45;white-space:pre-line;pointer-events:none;box-shadow:0 4px 14px #0009}.tosteps{margin-top:6px;font-size:12px}
.bar{display:flex;height:4px;border-radius:2px;overflow:hidden;margin-top:4px;background:#333}.bar i{display:block}.bar .g{background:#6cc46c}.bar .y{background:#d9b64a}.bar .r{background:#d9675a}
.stop{background:#3a2a14;border:1px solid #7a5a22;border-radius:8px;padding:10px;font-weight:600;margin-top:8px}.stop.big{grid-column:1/-1;font-size:18px;text-align:center;padding:22px;border:2px solid #f0a030}
.row{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:4px 6px;border-bottom:1px solid #26262c}.row.ch{background:#1d2735}.row>b{flex:1;min-width:0;font-weight:500}.row>div{white-space:nowrap}.row button{padding:2px 7px;margin-left:3px;font-size:11px}@media(max-width:560px){.row{flex-wrap:wrap}.row>b{flex-basis:100%}.lg{margin-left:0!important}}`;
// colours: every hex colour of the page becomes a variable, and the light and extra dark sets are derived from the dark one
const hsl = (hex) => { const n = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1), [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255); const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2; const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
const toHex = (h, s, l) => "#" + [0, 8, 4].map((k) => { const t = (k + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(t - 3, 9 - t, 1)))).toString(16).padStart(2, "0"); }).join("");
const THEME = {
  dark: (c) => c,
  black: (c) => { const [h, s, l] = hsl(c); return toHex(h, s, l < 0.45 ? l * 0.5 : l * 0.92); },
  light: (c) => { if (c === "#6a6a73") return "#5a5a62"; const [h, s, l] = hsl(c); if (s < 0.25) return toHex(h, s, l < 0.45 ? 1 - l * 0.55 : l < 0.7 ? 0.38 : Math.max(0.08, (1 - l) * 0.9)); return toHex(h, l < 0.45 ? Math.min(s, 0.75) : s, l < 0.45 ? (["#2b5f8f", "#2f5b34", "#6b5a1f", "#5a2b27"].includes(c) ? 0.74 : 0.88) : h > 25 && h < 70 ? 0.27 : h >= 70 && h < 180 ? 0.27 : 0.4); },
};
const colours = new Set(), vary = (t) => t.replace(/#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z_-])/gi, (m) => { colours.add(m.toLowerCase()); return `var(--c${m.slice(1).toLowerCase()})`; });
const EXTRA = `
html,body{height:100%}body{padding:0;overflow:hidden}
#panel{position:absolute;top:0;right:0;width:418px;display:flex;flex-direction:column;background:#18181d;border:1px solid #3a3a42;border-radius:10px;padding:8px}#panel[data-cols="2"]{width:826px}#panel[data-cols="3"]{width:1234px}
#head{margin:0 0 8px;cursor:move;flex:none}#out{display:flex;gap:8px;min-height:0;flex:0 1 auto;align-items:stretch}.col{flex:1 1 0;min-width:0;overflow:auto;display:flex;flex-direction:column;gap:8px}.col>section{flex:none}
#foot{flex:none;margin-top:8px;border-top:1px solid #2c2c33;padding-top:6px;font-size:12px;color:#a3a3ad}#foot a{color:#a3a3ad;text-decoration:none}#foot{display:flex;gap:5px}#fclose{margin-left:auto}#foot a:hover{color:#ddd}#foot{align-items:center;white-space:nowrap;column-gap:7px}#foot #fclose{padding:3px 8px}.ficons{display:flex;gap:4px}.ficon{display:inline-flex;align-items:center;gap:3px;padding:2px 1px}
.win{position:fixed;z-index:6;top:50%;left:50%;transform:translate(-50%,-50%);width:min(1040px,calc(100% - 16px));height:min(720px,calc(100% - 16px));background:#18181d;border:1px solid #4a4a55;border-radius:10px;box-shadow:0 10px 40px #000c,0 0 0 9999px #0008;display:flex;flex-direction:column}
.winbar{display:flex;justify-content:space-between;align-items:center;padding:6px 6px 6px 14px;border-bottom:1px solid #2c2c33;margin-bottom:10px}.winbar b{font-size:16px}#helpwin p{margin:4px 0 10px}#help h3{margin:16px 0 2px;font-size:15px}.winbody{flex:1;min-height:0;display:grid;grid-template-columns:180px minmax(0,1fr)}#tabs,#page,#help{overflow:auto;padding:0 12px 12px;min-height:0}#help{flex:1;line-height:1.5}
.org{font-size:11px;font-weight:600;border:1px solid;border-radius:4px;padding:0 5px;white-space:nowrap}.row.from{border-left:3px solid}.org.genesis,.from-genesis{color:#b48ef0}.row.from.genesis{border-left-color:#b48ef0}.org.bloodmark,.from-bloodmark{color:#c08a5a}.row.from.bloodmark{border-left-color:#c08a5a}.org.essence,.from-essence{color:#6db3f2}.row.from.essence{border-left-color:#6db3f2}.org.alloy,.from-alloy{color:#6db3f2}.row.from.alloy{border-left-color:#6db3f2}.org.desecrated,.from-desecrated{color:#4fc3b0}.row.from.desecrated{border-left-color:#4fc3b0}.org.base,.from-base{color:#a3a3ad}.row.from.base{border-left-color:#a3a3ad}.winbar #find{flex:1;max-width:440px;margin:0 14px}#parttabs{flex-wrap:wrap}nav button.top,nav button.grp,nav button.type{display:flex;justify-content:space-between;margin-top:4px;padding:6px 10px}nav button.grp{background:#222228;font-weight:600}nav button.type{padding-left:22px}nav button.on4{background:#2b5f8f}
.opt{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:5px 0}.opt .ctl{flex:none;text-align:right}#general h3{margin:14px 0 4px;border-top:1px solid #2c2c33;padding-top:10px}#general h2+h3{border:0;margin-top:0}
.note2{background:#1d2735;border:1px solid #3a6ea5;border-radius:8px;padding:8px 10px;font-size:13px;line-height:1.5;margin:6px 0}
.row.ch,.hm .row.ch{background:#33244a}.hm .row.ch{display:inline-block;border:0}.hm{display:grid;grid-template-columns:90px minmax(0,1fr);gap:10px;align-items:center;margin:3px 0}.hm .mod{display:inline-block;padding:1px 6px}.row.kind{padding-left:26px}.row.kind>b{font-weight:400}.row button.bybase{background:none;border-color:transparent;color:#a3a3ad;margin-left:6px;padding:1px 5px}.row button.bybase:hover{border-color:#4a4a55;color:#fff}.btn{display:inline-block;padding:5px 9px;border:1px solid #3a3a42;border-radius:6px;background:#222228;text-decoration:none}
.modal{position:fixed;inset:0;z-index:12;background:#0009;display:flex;align-items:center;justify-content:center}#askq{white-space:pre-line;max-height:60vh;overflow:auto}.modal>div{background:#222228;border:1px solid #4a4a55;border-radius:10px;padding:16px;max-width:380px;line-height:1.5}
#tour{position:fixed;inset:0;z-index:20}#hole{position:fixed;border:2px solid #6db3f2;border-radius:8px;box-shadow:0 0 0 9999px #000b}#hole.none{left:50%;top:50%;width:0;height:0;border:0}#bubble{position:fixed;width:min(340px,calc(100% - 16px));max-height:calc(100% - 16px);overflow:auto;background:#26262e;border:1px solid #6db3f2;border-radius:10px;padding:4px 14px;line-height:1.5;box-shadow:0 8px 30px #000a}.tb{display:flex;justify-content:space-between;gap:8px;align-items:center}
.pickwrap{position:relative;display:inline-block}#dir{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.menu{position:absolute;right:0;top:calc(100% + 4px);z-index:8;min-width:220px;max-height:340px;overflow:auto;background:#222228;border:1px solid #4a4a55;border-radius:8px;box-shadow:0 8px 24px #000a;padding:4px;cursor:default}.menu[hidden]{display:none}.menu .entry{display:block;width:100%;text-align:left;background:none;border-color:transparent;padding:4px 10px;color:#ddd}.menu .entry:hover{border-color:#6db3f2}.menu .entry.on4{background:#2b5f8f}.menu .mybuild{display:flex;gap:4px;align-items:center}.menu .mybuild .entry{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.menu .del{flex:none;background:none;border-color:transparent;color:#e0655a;padding:3px 6px;line-height:0}.menu .del:hover{border-color:#e0655a}.menu .sublist{padding-left:12px}.menu .fold{color:#b9b9c2}
.lvl{font-size:11px;color:#b9b9c2;border:1px solid #4a4a55;border-radius:4px;padding:0 5px;white-space:nowrap}.say{margin-top:6px;font-size:13px;color:#8fc0f5}.say button{margin-left:6px;padding:1px 8px}.org.prof{color:#b48ef0}#head{flex-wrap:wrap}#head>.prow{flex-basis:100%}
#editing{display:flex;justify-content:space-between;align-items:center;gap:10px;position:sticky;top:0;z-index:1;background:#33244a;border:1px solid #b48ef0;border-radius:8px;padding:7px 10px;font-size:13px}#editing[hidden]{display:none}#askname{width:100%;box-sizing:border-box;margin-bottom:6px}
.score small{font-size:14px;font-weight:400;color:#a3a3ad;margin-left:3px}
.cta{display:inline-block;padding:6px 12px;border:1px solid #3a6ea5;border-radius:6px;background:#1d2735;color:#8fc0f5;text-decoration:none;font-weight:600;font-size:13px}.cta:hover{border-color:#6db3f2}.trade .cta{display:block;text-align:center;font-size:14px;margin-bottom:6px}
.row [class^=on],.edit [class*=" on"]{font-weight:600}.facts b{font-size:14px}*{scrollbar-width:thin;scrollbar-color:#4a4a55 transparent}
:root[data-theme=light] .dot,:root[data-theme=light] .bars i,:root[data-theme=light] .bar i{filter:brightness(1.7) saturate(1.2)}`;
// the window is see-through around the panel, and as big as what is shown
const PROGRAM = `
html,body{background:transparent;user-select:none}.win{inset:0;transform:none;width:100%;height:100%;box-shadow:none}body.touring .win{inset:auto;top:50%;left:50%;transform:translate(-50%,-50%);width:min(1040px,calc(100% - 16px));height:min(720px,calc(100% - 16px))}body.win #panel{visibility:hidden}.winbar{cursor:move}#foot #fclose{color:var(--cddd);background:var(--c222228);border:1px solid var(--c6db3f2);border-radius:6px;padding:3px 12px;font-weight:600}#foot{align-items:center}`;
const styled = vary(css + EXTRA);
for (const m of fs.readFileSync(at("app/src/app.js"), "utf8").matchAll(/var\(--c([0-9a-f]{6})\)/g)) colours.add("#" + m[1]);
const sets = Object.entries(THEME).map(([name, f]) => `${name === "dark" ? ":root" : `:root[data-theme=${name}]`}{color-scheme:${name === "light" ? "light" : "dark"};${[...colours].map((c) => `--c${c.slice(1)}:${f(c)}`).join(";")}}`).join("");
const out = (f, text) => fs.writeFileSync(at("ui/" + f), text);
out("app.css", sets + styled + PROGRAM);
out("data.js", `const DATA=${JSON.stringify(DATA)};const DEFAULTS=${JSON.stringify(ratings)};const BASES=${JSON.stringify(own("base_info.json"))};const ICONS=${JSON.stringify(own("icons.json"))};const NAMES=${JSON.stringify(names)};`);
await build({ entryPoints: [at("app/src/app.js").pathname.replace(/^\/([A-Za-z]:)/, "$1")], bundle: true, format: "iife", minify: true, outfile: at("ui/app.js").pathname.replace(/^\/([A-Za-z]:)/, "$1") });
out("index.html", `<!DOCTYPE html><html lang="hu"><head><meta charset="utf-8"><title>PoE2 Item Scorer</title><link rel="stylesheet" href="app.css"></head><body>
<div id="panel" hidden><div id="head"></div><div id="out"></div><div id="foot"></div></div>
<div id="win" class="win" hidden><div class="winbar"><b id="wintitle"></b><input id="find" type="search"><button id="winclose"></button></div><div class="winbody"><nav id="tabs"></nav><div id="page"><div id="general"></div><div id="typepage"><div id="editing" hidden></div><h2 id="settype"></h2><div id="parttabs"></div><div class="sub" id="on"></div><div id="list"></div><p><button id="reset"></button></p></div></div></div></div>
<div id="helpwin" class="win" hidden><div class="winbar"><b id="helptitle"></b><button id="helpclose"></button></div><div id="help"></div></div>
<div id="ask" class="modal" hidden><div><p id="askq"></p><input id="askname" type="text" maxlength="40" hidden><p class="tb"><button id="askno"></button><button id="askalt" hidden></button><button id="askyes" class="on4"></button></p></div></div>
<div id="tour" hidden><div id="hole"></div><div id="bubble"></div></div>
<script src="boot.js"></script></body></html>`);
fs.writeFileSync(at("ui/version.json"), JSON.stringify({ build: (process.env.GITHUB_SHA || "dev").slice(0, 7), version: JSON.parse(fs.readFileSync(at("src-tauri/tauri.conf.json"), "utf8")).version }));
// CHANGELOG.md -> ui/changelog.json: [{ id, items: [{ en, hu }] }], newest first ("Unreleased" has id "Unreleased")
const sections = [];
for (const line of fs.readFileSync(at("CHANGELOG.md"), "utf8").split(/\r?\n/)) {
  if (line.startsWith("## ")) sections.push({ id: line.slice(3).trim(), items: [] });
  else if (sections.length && line.startsWith("- ")) sections.at(-1).items.push({ en: line.slice(2).trim(), hu: "" });
  else if (sections.length && /^\s+HU:/.test(line)) sections.at(-1).items.at(-1).hu = line.replace(/^\s+HU:\s*/, "").trim();
}
fs.writeFileSync(at("ui/changelog.json"), JSON.stringify(sections));
console.log("ui prepared");
