// Weapon DPS from the mods (never from the item text: that has runes and the current quality in it): 20% quality, no runes.
export const DAMAGE = ["LocalPhysicalDamage", "LocalPhysicalDamagePercent", "LocalIncreasedPhysicalDamagePercentAndAccuracyRating"];
export const FLAT_ELE = ["LocalFireDamage", "LocalColdDamage", "LocalLightningDamage"];
// an item's own line has the roll ("21(16-24)"), a possible mod only the range ("(16-24)"): its middle is taken
const plain = (t) => t.replace(/(-?[\d.]+)\(-?[\d.]+-+-?[\d.]+\)/g, "$1").replace(/\((-?[\d.]+)-+(-?[\d.]+)\)/g, (_, a, b) => (+a + +b) / 2);
export function damageOf(list) {
  const out = { flatP: 0, incP: 0, flatE: 0, chaos: 0, as: 0 };
  for (const x of list) for (const l of plain(x.text).split(" / ")) {
    let m;
    if ((m = l.match(/^Adds ([\d.]+) to ([\d.]+) (Physical|Fire|Cold|Lightning|Chaos) [Dd]amage$/i))) { const v = (+m[1] + +m[2]) / 2; out[m[3] === "Physical" ? "flatP" : "flatE"] += v; }
    else if ((m = l.match(/^([\d.]+)% increased Physical Damage$/i))) out.incP += +m[1];
    else if ((m = l.match(/^([\d.]+)% increased Attack Speed$/i))) out.as += +m[1];
  }
  return out;
}
export const changesDps = (x) => Object.values(damageOf([x])).some((v) => v > 0);
// base: { avg: physical base, conv: share of it that is elemental, added: hidden elemental damage, time: attack time in ms }
export function dpsOf(base, list) {
  const d = damageOf(list), aps = (1000 / base.time) * (1 + d.as / 100);
  return { p: (base.avg * (1 - base.conv) + d.flatP) * (1 + d.incP / 100) * 1.2 * aps, e: (base.avg * base.conv + base.added + d.flatE) * aps };
}
