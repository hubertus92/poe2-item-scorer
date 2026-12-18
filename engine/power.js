// Item "power": weapon DPS or armour defences, normalised to a given quality (default 20%) and WITHOUT runes,
// so a fresh drop and a finished poe.ninja item are compared on the same footing.
export const QUALITY = 20;
const DEF = {
  armour: { flat: ["local_base_physical_damage_reduction_rating"], inc: ["local_physical_damage_reduction_rating_+%", "local_armour_and_evasion_+%", "local_armour_and_energy_shield_+%", "local_armour_and_evasion_and_energy_shield_+%"] },
  evasion: { flat: ["local_base_evasion_rating"], inc: ["local_evasion_rating_+%", "local_armour_and_evasion_+%", "local_evasion_and_energy_shield_+%", "local_armour_and_evasion_and_energy_shield_+%"] },
  energy_shield: { flat: ["local_energy_shield"], inc: ["local_energy_shield_+%", "local_armour_and_energy_shield_+%", "local_evasion_and_energy_shield_+%", "local_armour_and_evasion_and_energy_shield_+%"] },
};
const ELE = ["fire", "cold", "lightning", "chaos"];

// props: base_items "properties"; st: {stat_id: value} summed over the item's explicit mods.
export function itemPower(props, st, quality = QUALITY) {
  if (!props) return null;
  const g = (k) => st[k] || 0;
  if (props.physical_damage_max && props.attack_time) {
    const aps = (1000 / props.attack_time) * (1 + g("local_attack_speed_+%") / 100);
    const pAvg = (props.physical_damage_min + g("local_minimum_added_physical_damage") + props.physical_damage_max + g("local_maximum_added_physical_damage")) / 2;
    const pdps = pAvg * (1 + (g("local_physical_damage_+%") + quality) / 100) * aps;
    const edps = ELE.reduce((a, e) => a + (g(`local_minimum_added_${e}_damage`) + g(`local_maximum_added_${e}_damage`)) / 2, 0) * aps;
    return { kind: "dps", sig: "dps", value: pdps + edps, pdps, edps };
  }
  const defs = {};
  for (const [k, d] of Object.entries(DEF)) {
    const base = props[k]?.max;
    if (!base) continue;
    const flat = d.flat.reduce((a, s) => a + g(s), 0);
    const inc = d.inc.reduce((a, s) => a + g(s), 0);
    defs[k] = Math.round((base + flat) * (1 + (inc + quality) / 100));
  }
  const keys = Object.keys(defs);
  return keys.length ? { kind: "def", sig: keys.sort().join("+"), defs } : null;
}

// Rune sockets a fresh item can have (Hubi's rule; exceptional bases can have more).
export function socketRule(itemClass, tags) {
  if (tags?.includes("twohand") || itemClass === "Body Armour") return 2;
  if (tags?.includes("weapon") || tags?.includes("armour") || tags?.includes("shield")) return 1;
  return 0;
}
