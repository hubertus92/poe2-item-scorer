// Two languages. Texts in app.js / advisor.js / trade.js stand side by side: L.en ? "English" : "magyar".
// DICT translates the Hungarian strings that are also used as ids (reasons, type rules, groups) or come from data files.
export const L = { en: false };
const DICT = {
  "csak két Flat elemental mod, vagy % Physical és egy Flat elemental mod mellett erős": "only strong next to two Flat elemental mods, or next to % Physical and one Flat elemental mod",
  "gyenge a fegyver sebzése, a suffix önmagában keveset ér": "the weapon's damage is weak, a suffix is worth little on its own",
  "csak akkor ér sokat, ha legalább 2 modot ugyanaz a catalyst erősít": "it is only worth much if the same catalyst boosts at least 2 mods",
  "% Armour és % Energy Shield együtt ritkán kell egy buildnek, a gyengébbik a pontja harmadát éri": "few builds need % Armour and % Energy Shield together, the weaker one is worth a third",
  "a harmadik resist fél pontot ér, mert más mod többet érne a helyén": "a third resist is worth half, another mod would be worth more in its place",
  "minion itemen a saját crit gyenge, mert a minionokra nem hat": "your own crit is weak on a minion item, it does not affect minions",
  "jó Flat védelem nélkül a %-os védelem kevesebbet ad": "without good Flat defence, % defence gives less",
  "ez a mod legalacsonyabb tierje, ezért nem ér pontot": "this is the lowest tier of the mod, so it is worth no points",
  "egyetlen resist, a többi suffix gyenge és nincs szabad hely másik resistnek": "a single resist, the other suffixes are weak and there is no free slot for another resist",
  "két elpazarolt suffix mellett, szabad hely nélkül a prefixek is kevesebbet érnek": "with two wasted suffixes and no free slot the prefixes are worth less too",
  "gyenge suffixek mellett a jó prefixek is kevesebbet érnek": "next to weak suffixes good prefixes are worth less too",
  "a base két védelmen osztozik, ezért ebből a védelemből kevesebb van rajta": "the base is split between two defences, so it has less of this one",
  "a base három védelmen osztozik, ezért ebből a védelemből kevés van rajta": "the base is split between three defences, so it has little of this one",
  "gyenge a base, kevés a védelem rajta": "weak base, little defence on it",
  "gyenge a base, a %-os védelem keveset ad rajta": "weak base, % defence gives little on it",
  "a Rarity gyenge modok mellett keveset ér": "Rarity is worth little next to weak mods",
  "gyenge suffixek mellett a Rarity keveset ér": "Rarity is worth little next to weak suffixes",
  "gyenge itemen a Rarity keveset ér": "Rarity is worth little on a weak item",
  "csak egyébként is jó itemen ér sokat": "only worth much on an item that is good without it",
  "crossbow-n physical mod nélkül kevés embernek kell": "few people want a crossbow without a physical mod",
  "ütközik": "it clashes with another mod",
  "Olcsó": "Cheap", "Közepes": "Medium", "Drága": "Expensive", "Ár nem ismert": "Price unknown",
  "Wandon és Staffon a skill szint a legfontosabb.": "On a Wand or Staff the skill level matters most.",
  "Sceptre-ön a Spirit a legfontosabb mod.": "On a Sceptre, Spirit is the most important mod.",
  "magas Spirit vagy + Skills": "high Spirit or + Skills",
  "Az amulettek nagy részén van T1 vagy T2 Spirit vagy + Skills.": "Most amulets have T1 or T2 Spirit or + Skills.",
  "A Minion Skills mellé szinte mindig kell Spirit.": "Minion Skills almost always need Spirit next to them.",
  "Belten Life (vagy Energy Shield) nélkül kevés embernek kell.": "Few people want a Belt without Life (or Energy Shield).",
  "A Body Armour adja a legtöbb védelmet.": "A Body Armour gives the most defence.",
  "Bootson a Movement Speed a legfontosabb mod.": "On Boots, Movement Speed is the most important mod.",
  "Quiveren ez az egyik legfontosabb mod.": "On a Quiver this is one of the most important mods.",
  "védelmi mod": "defence mod",
};
export const tx = (s) => {
  if (!L.en || !s) return s;
  return DICT[s] ?? s.replace(/\+ ajándék (\d+) Spirites skill/, "+ a free skill with $1 Spirit").replace(/\+ (\d+) véletlen notable/, "+ $1 random notables").replace(/(\d+) Breach ring beváltásával/, "from trading in $1 Breach rings").replace("nem ad skillt", "gives no skill").replace(" vagy Impurity", " or Impurity").replace("Atziri legyőzése után", "after defeating Atziri");
};
