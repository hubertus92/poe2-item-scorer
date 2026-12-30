// Everything that differs between item types. Ratings are in <ratings>.json, chosen by Hubi.
import { DAMAGE, FLAT_ELE } from "./weapons.js";
const BELT_IMPLICIT = [
  [/Charm Effect Duration/i, ["BeltIncreasedCharmDuration"]], [/Charm Charges gained/i, ["BeltIncreasedCharmChargesGained"]], [/Charm.*Charges used|Charges used.*Charm/i, ["BeltReducedCharmChargesUsed"]],
  [/Flask Life Recovery/i, ["BeltFlaskLifeRecoveryRate"]], [/Flask Mana Recovery/i, ["BeltFlaskManaRecoveryRate"]], [/Flask Charges gained/i, ["BeltIncreasedFlaskChargesGained"]],
  [/Flask Charges used/i, ["BeltReducedFlaskChargesUsed"]], [/Flasks? gain/i, ["AllFlaskChargeGeneration"]], [/Stun Threshold/i, ["StunThreshold"]], [/to Armour/i, ["PhysicalDamageReductionRating"]],
  [/to Strength/i, ["Strength"]], [/Cast Speed/i, ["IncreasedCastSpeed"]], [/Lightning damage to Attacks/i, ["LightningDamage"]], [/maximum Life/i, ["IncreasedLife"]], [/maximum Mana/i, ["IncreasedMana"]],
  [/Fire Resistance/i, ["FireResistance"]], [/Cold Resistance/i, ["ColdResistance"]], [/Lightning Resistance/i, ["LightningResistance"]], [/Chaos Resistance/i, ["ChaosResistance"]], [/Life Regeneration/i, ["LifeRegeneration"]],
];
const AMULET_IMPLICIT = [
  [/Rarity of Items/i, ["ItemFoundRarityIncrease"]], [/all Elemental Resistances/i, ["AllResistances"]], [/Mana Regeneration/i, ["ManaRegeneration"]], [/Life Regeneration/i, ["LifeRegeneration"]],
  [/all Attributes/i, ["AllAttributes"]], [/to Strength/i, ["Strength"]], [/to Dexterity/i, ["Dexterity"]], [/to Intelligence/i, ["Intelligence"]],
  [/maximum Energy Shield/i, ["EnergyShield"]], [/to Spirit/i, ["BaseSpirit"]], [/maximum Life/i, ["IncreasedLife"]], [/maximum Mana/i, ["IncreasedMana"]],
];
const RING_IMPLICIT = [
  [/Rarity of Items/i, ["ItemFoundRarityIncrease"]], [/to Maximum Quality/i, ["LocalMaximumQuality"]], [/Fire and Cold Res/i, ["FireResistance", "ColdResistance"]], [/Fire and Lightning Res/i, ["FireResistance", "LightningResistance"]],
  [/Cold and Lightning Res/i, ["ColdResistance", "LightningResistance"]], [/all (Elemental |maximum )?Resistances/i, ["AllResistances"]], [/Fire Resistance/i, ["FireResistance"]],
  [/Cold Resistance/i, ["ColdResistance"]], [/Lightning Resistance/i, ["LightningResistance"]], [/Chaos Resistance/i, ["ChaosResistance"]], [/maximum Life/i, ["IncreasedLife"]],
  [/maximum Mana/i, ["IncreasedMana"]], [/Physical Damage to Attacks/i, ["PhysicalDamage"]], [/Accuracy/i, ["IncreasedAccuracy"]], [/Cast Speed/i, ["IncreasedCastSpeed"]],
  [/increased Chaos Damage/i, ["IncreasedChaosDamage"]],
];
const JEWEL_FORGE = [["Greater", "Auric Gold", 35], ["Perfect", "Eternal Gold", 50]];

const ARMOUR_IMPLICIT = [[/Movement Speed/i, ["MovementVelocity"]], ...AMULET_IMPLICIT, ...RING_IMPLICIT];
// armour: defence mods are rated in one shared list ("Defence"), some mods have their own level by base type (_byBase)
const armour = (label, key, [ideal, top], category, on, samples) => ({ label, key, ideal, top, implicit: ARMOUR_IMPLICIT, thirdResist: true, directions: [], catalysts: false, forge: [["Greater", "Incurable Hide", 35], ["Perfect", "Undying Hide", 50]], bone: "Rib", armour: true, quality: true, augments: AUGMENTS[key.split("-")[0]], sockets: key.startsWith("body") ? 2 : 1, category, on, samples });

// runes that let the item roll extra mods while they are in a socket: [spawn tag in the mod data, rune]
const AUGMENTS = { body: [["soul", "Medved's Tending"]], helmet: [["berserking", "Vorana's Carnage"]], gloves: [["decay", "Katla's Gloom"], ["marksman", "Kolr's Hunt"]], boots: [["chronomancy", "Uhtred's Sidereus"]] };

// off-hands: no runes that add mods; one normal socket on shields and foci is assumed, quivers have none
const offhand = (label, key, ideal, category, on, samples, over = {}) => ({ ...armour(label, key, ideal, category, on, samples), augments: [], sockets: 1, ...over });

// weapons: attack weapons have a DPS (weapons.js), casters do not
const IRON = [["Greater", "Sanguine Iron", 35], ["Perfect", "Sovereign Iron", 50]];
const SKILL_UP = ["GlobalIncreaseMeleeSkillGemLevelWeapon", "GlobalIncreaseProjectileSkillGemLevelWeapon"];
const PHYS_PAIR = { any: DAMAGE, pts: 4, all: 8, when: "p" }, ELE_PAIR = { any: FLAT_ELE, pts: 4, all: 8, when: "e" };
// Passion of Aldur (a cheap rune) turns every Cold and Lightning mod of a weapon into Fire, so they count as Fire (Hubi 2026-12-25 12:21)
// Hubi 14:51: only physical + Flat Fire (with or without % Elemental Damage) is played; three Flat elemental mods without physical ask 5 divine, so no bonus without a physical mod (`also`)
const FIRE_PAIR = { any: [...FLAT_ELE, "LocalPhysicalDamage", "LocalPhysicalDamagePercent", "IncreasedWeaponElementalDamagePercent"], needs: FLAT_ELE, also: DAMAGE, pts: 4, all: 8, skill: 3, skillOf: [...SKILL_UP, "EssenceAttackSkillLevel"] };
// bow and 2H Sword: what the market pays for (Hubi 2026-12-25)
const STRONG_PHYS = { ...PHYS_PAIR, pts: 8, all: 12, trio: 2, skill: 5, skillOf: SKILL_UP };
// casters (Hubi 2026-12-24): a skill level is the core of a wand / staff, Spirit of a sceptre; the numbers are Claude's
const SPELL_LEVELS = ["", "Fire", "Cold", "Lightning", "Chaos", "Physical"].map((e) => `GlobalIncrease${e}SpellSkillGemLevelWeapon`);
const SPIRIT = ["LocalIncreasedSpiritPercent", "LocalIncreasedSpiritAndMana"];
// Hubi 2026-12-24 18:09: Demon Spell 15.5 points = 3.9, Havoc Bane 38 = 7.5
const CASTER_SCALE = { scale: [[15.5, 3.9], [38, 7.5], [56, 10]], dearFrom: 7.5, lightFrom: 8 };
const WAND = {
  tierRule: { steep: 1.6 }, // Hubi 2026-12-24 18:09: T3 % more Spell Damage and Gain as Extra gave too much on Havoc Bane
  pairs: [{ groups: [["WandMoreSpellDamage", "StaffMoreSpellDamage", "WandMoreSpellDamageManaHybrid", "StaffMoreSpellDamageManaHybrid"], ["DamageGainedAsFire", "DamageGainedAsCold", "DamageGainedAsLightning"]], extra: SPELL_LEVELS, pts: 4, all: 8 }],
  must: [{ types: SPELL_LEVELS, name: "+ Spell Skills", why: "Wandon és Staffon a skill szint a legfontosabb.", gen: "p", open: 0.75, none: 0.6 }],
};
// Hubi 2026-12-24 18:16: + Minion Skills and Spirit alone (26.2 points) are a 6, with Allies % increased Damage in a middle tier above 9
const SCEPTRE = {
  pairs: [{ core: [["GlobalIncreaseMinionSpellSkillGemLevelWeapon"], SPIRIT], third: ["AlliesInPresenceAllDamage"], pts: 6, plus: 20 }],
  must: [{ types: SPIRIT, name: "Spirit", why: "Sceptre-ön a Spirit a legfontosabb mod.", gen: "p", full: 50, open: 0.4, none: 0.4 }],
};
// Hubi 2026-12-25 12:32: the Knight's Squire (an ally with your weapons and skill gems) needs another sceptre than minions do: no Spirit needed.
// 128 rare sceptres of Squire players in the 2026-12-23 data: Allies % Damage 79%, Allies Attack Speed 70%, Flat for Allies 73%, Spirit 63%, + Minion Skills 26%.
// A tester's three examples (Hubi 12:47): "crit / crit multi / flat, Spirit is not that important".
const SQUIRE = {
  pairs: [{ many: ["AllDamage", "IncreasedAttackSpeed", "CriticalStrikeChance", "CriticalStrikeMultiplier", "AddedPhysicalDamage", "AddedFireDamage", "AddedColdDamage", "AddedLightningDamage"].map((e) => `AlliesInPresence${e}`), key: "AlliesInPresenceAllDamage", least: 3, from: 1.5, per: 6, max: 13 }],
  must: [], scale: [[22, 5], [33.5, 7.5], [44, 9], [54, 10]],
};
const weapon = (label, category, on, sockets, attack) => ({ label, key: "weapon-" + category + "-v1", ideal: attack ? 40 : 42, top: { Bow: 61, Crossbow: 60, "1H Mace": 57, "2H Mace": 54, Quarterstaff: 54, "1H Sword": 53 }[label] || 50, ...(attack ? { idealMod: 56, topMod: /bow$/i.test(label) ? 69 : 65 } : {}), implicit: [], thirdResist: false, directions: [], catalysts: false, forge: IRON, bone: "Jawbone", weapon: true, attack, quality: true, sockets, augments: [], category, on, samples: "Példa " + label.toLowerCase(), ...(attack ? { pairs: [PHYS_PAIR, ELE_PAIR] } : {}) });

// tierRule.low = mods from T4 down give this share of their points (Hubi 2026-12-24 17:17: T4 flats and resists gave too much on a ring)
// ideal = the points that would be a 10 on a straight scale (80% of it is an 8.0); top = the points of a real 10.0: the best mods of the type, all T1, on a good base
// Ring: Hubi's examples (2026-12-24 17:25, trade site): Beast Hold 17.1 points about 4.5-4.8; Sol Knot 22.5 points = 5 at most, with one more good mod about 6; Gold Ring 34.1 = 8.0; Amethyst Ring 40.9 = above 9.1
// dearFrom / lightFrom: from which score dear steps and Omen of Light are offered, where the type's own scale moved them (advisor.js DEAR_FROM, LIGHT_FROM)
const RING_SCALE = [[17.1, 4.5], [22.5, 5], [29, 6], [34.1, 8], [40.9, 9.5], [50, 10]];
// a level that differs by base type is stored beside the mod's own level as "Mod@str" (str = Armour, dex = Evasion, int = Energy Shield)
// or by the kind of build the item is for ("Mod@squire", TYPES[..].kinds)
export const ATTRS = ["str", "dex", "int", "minion", "squire"];
export function addByBase(ratings, byBase) {
  for (const [c, l] of Object.entries(byBase)) for (const [k, by] of Object.entries(l)) for (const [a, level] of Object.entries(by)) ratings[c === "BodyArmour" ? "Body Armour" : c][`${k}@${a}`] = level;
}
export const TYPES = {
  Ring: { label: "Ring", key: "ring-ratings-v1", ideal: 38, top: 50, scale: RING_SCALE, dearFrom: 7.5, lightFrom: 8, tierRule: { low: 0.8 }, implicit: RING_IMPLICIT, thirdResist: true, resistTrio: { total: 110, lifeTier: 2, pts: 4 }, directions: ["attack", "spell"], catalysts: true, quality: true, forge: JEWEL_FORGE, category: "accessory.ring", on: "gyűrűn", samples: "Példa gyűrűk" },
  Amulet: { label: "Amulet", key: "amulet-ratings-v1", ideal: 45, top: 61, scale: [[29.3, 5.9], [36, 8], [61, 10]], implicit: AMULET_IMPLICIT, thirdResist: true, directions: ["attack", "spell", "minion"], catalysts: true, quality: true, forge: JEWEL_FORGE, category: "accessory.amulet", on: "amuleten", samples: "Példa amuletek", pairs: [{ one: ["GlobalIncreaseSpellSkillGemLevel", "GlobalIncreaseMeleeSkillGemLevel", "GlobalIncreaseProjectileSkillGemLevel", "GlobalIncreaseMinionSpellSkillGemLevel"], two: "BaseSpirit", pts: 4 }], must: [{ types: ["BaseSpirit"], when: "GlobalIncreaseMinionSpellSkillGemLevel", name: "Spirit", why: "A Minion Skills mellé szinte mindig kell Spirit.", gen: "p", open: 0.85, none: 0.75 },
    // Hubi 2026-12-25: defensive mods alone are worth less without a key mod (91% of the amulets with one in the 2026-12-23 data also have T1 / T2 Spirit or Skill levels)
    { types: ["BaseSpirit", "GlobalIncreaseSpellSkillGemLevel", "GlobalIncreaseMeleeSkillGemLevel", "GlobalIncreaseProjectileSkillGemLevel", "GlobalIncreaseMinionSpellSkillGemLevel"], supports: /^(IncreasedLife|MaximumLifeIncreasePercent|EnergyShield|Global(EnergyShield|EvasionRating|PhysicalDamageReductionRating)Percent)$/, name: "magas Spirit vagy + Skills", why: "Az amulettek nagy részén van T1 vagy T2 Spirit vagy + Skills.", gen: "p", open: 0.85, none: 0.75 }] },
  Belt: { label: "Belt", key: "belt-ratings-v1", ideal: 32, top: 36, scale: [[21.1, 5.5], [27.6, 8], [36, 10]], implicit: BELT_IMPLICIT, thirdResist: false, directions: [], catalysts: false, forge: [["Greater", "Incurable Hide", 35], ["Perfect", "Undying Hide", 50]], category: "accessory.belt", on: "belten", samples: "Példa beltek", must: [{ types: ["IncreasedLife", "EnergyShield"], name: "Life", why: "Belten Life (vagy Energy Shield) nélkül kevés embernek kell.", gen: "p", open: 0.85, none: 0.75 }] },
  // wastedSuffixes (Hubi 2026-12-27, Brood Sanctuary): the share the prefixes keep when the suffixes are poor: [one good and one wasted suffix, two wasted and no free slot]
  // Hubi 2026-12-24 17:48: Chimeric Shell (19 points, one resist and no other useful suffix) is well below 6, Torment Shell (45.8) 8 to 8.7
  "Body Armour": { ...armour("Body Armour", "body-ratings-v1", [41.5, 55], "armour.chest", "mellvérten", "Példa mellvértek"), scale: [[19, 3.5], [31.4, 4.9], [39.7, 6.5], [44.7, 8], [45.8, 8.5], [55, 10]], bottomZero: true, wastedSuffixes: [0.8, 0.7], dearFrom: 7.5, lightFrom: 8, must: [{ types: [], match: /^Local.*(Armour|Evasion|EnergyShield|PhysicalDamageReduction)/, name: "védelmi mod", defence: true, why: "A Body Armour adja a legtöbb védelmet.", gen: "p", open: 0.7, none: 0.6 }] },
  // Hubi 2026-12-24 17:42: Gale Visor (43 points) is an 8.2-8.5
  Helmet: { ...armour("Helmet", "helmet-ratings-v1", [41.5, 62], "armour.helmet", "sisakon", "Példa sisakok"), scale: [[31.6, 5], [43, 8.4], [62, 10]], dearFrom: 7.5, lightFrom: 8 },
  // Hubi 2026-12-25 14:10: Mind Knuckle (T1 Rarity next to weak suffixes, 1 divine for days and not sold) was far too high at 7.8, now 28.3 points = 5.7; Golem Vise (31.1, 3-4 divine) is right at 7.1
  // rarityGate: the average of the other mods where Rarity starts to count and where it counts fully (2 and 4 on the other types)
  Gloves: { ...armour("Gloves", "gloves-ratings-v1", [43.5, 62], "armour.gloves", "kesztyűn", "Példa kesztyűk"), scale: [[27.9, 5.5], [31.1, 7.1], [34.8, 8], [62, 10]], rarityGate: [4, 6] },
  // pairs: two mods that are worth more together, both in a good tier (T1 or T2): extra points (Hubi: every skill level but Trap, with Spirit)
  // must: mods without which the item is worth less, however good the rest is. One of `types` (or a type that `match`es) is enough; `when` = only next to that mod.
  // scale: [points, score] from Hubi's own examples (2026-12-24 16:59: Dragonscale Boots 30.4 points = a 5 at best; Ancient Leggings with T1 Movement Speed 42 = 9)
  // What is kept without it: `open` with a free slot for it, `none` without one. full = the roll with no deduction.
  Boots: { ...armour("Boots", "boots-ratings-v1", [43.5, 59], "armour.boots", "csizmán", "Példa csizmák"), scale: [[30.4, 5], [42, 9], [59, 10]], must: [{ types: ["MovementVelocity"], name: "Movement Speed", why: "Bootson a Movement Speed a legfontosabb mod.", gen: "p", full: 30, open: 0.75, none: 0.6 }] },
  TowerShield: offhand("Tower Shield", "towershield-ratings-v1", [41.5, 59], "armour.shield", "tower shielden", "Példa tower shieldek"),
  CrestShield: offhand("Crest Shield", "crestshield-ratings-v1", [41.5, 56], "armour.shield", "crest shielden", "Példa crest shieldek"),
  Targe: offhand("Targe", "targe-ratings-v1", [41.5, 56], "armour.shield", "targe-on", "Példa targe-ok"),
  Buckler: offhand("Buckler", "buckler-ratings-v1", [41.5, 56], "armour.buckler", "buckleren", "Példa bucklerek"),
  // Hubi 2026-12-24 17:57: a middling Focus (T4 / T5 mods, two free slots) is a 5 at most, the 46.8 point one is right at 9.1
  Focus: offhand("Focus", "focus-ratings-v1", [43.5, 56], "armour.focus", "focuson", "Példa focusok", { scale: [[24, 4.9], [46.8, 9.1], [56, 10]], dearFrom: 7.5, lightFrom: 8 }),
  Quiver: offhand("Quiver", "quiver-ratings-v1", [42, 54], "armour.quiver", "quiveren", "Példa quiverek", { bone: "Jawbone", sockets: undefined, quality: false, must: [
    { types: ["GlobalIncreaseProjectileSkillGemLevel"], name: "+ Projectile Skills", why: "Quiveren ez az egyik legfontosabb mod.", gen: "s", open: 0.85, none: 0.75 },
    { types: ["DamageWithBowSkills"], name: "Damage with Bow Skills", why: "Quiveren ez az egyik legfontosabb mod.", gen: "p", open: 0.85, none: 0.75 }], forge: [["Greater", "Sanguine Iron", 35], ["Perfect", "Sovereign Iron", 50]] }),
  "One Hand Sword": weapon("1H Sword", "weapon.onesword", "1H Swordon", 1, true),
  // as the Bow: two good physical mods with Attack Speed ask 40 divine (Hubi 2026-12-25)
  "Two Hand Sword": { ...weapon("2H Sword", "weapon.twosword", "2H Swordon", 2, true), scale: [[26.4, 4.7], [36.2, 7.5], [53.4, 9], [60, 9.5], [74, 10]], pairs: [STRONG_PHYS, ELE_PAIR] },
  "One Hand Mace": weapon("1H Mace", "weapon.onemace", "1H Mace-en", 1, true),
  "Two Hand Mace": weapon("2H Mace", "weapon.twomace", "2H Mace-en", 2, true),
  Spear: weapon("Spear", "weapon.spear", "Spearen", 1, true),
  Dagger: weapon("Dagger", "weapon.dagger", "Daggeren", 1, true),
  Warstaff: weapon("Quarterstaff", "weapon.warstaff", "Quarterstaffon", 2, true),
  Talisman: weapon("Talisman", "weapon.talisman", "Talismanon", 2, true),
  // own scale: two T2 physical mods with weak suffixes ask 50 divine on a bow, 18 Exalted on a spear (Hubi 2026-12-25)
  Bow: { ...weapon("Bow", "weapon.bow", "Bow-n", 2, true), scale: [[26.4, 4.7], [36.2, 7.5], [53.4, 9], [60, 9.5], [78, 10]], pairs: [STRONG_PHYS, ELE_PAIR] },
  // Hubi 2026-12-25: two middling physical mods with Attack Speed sell for 2 chaos to 2 divine, about a 5
  // Hubi 2026-12-25 12:08: crossbows are the Oil Grenade / Incendiary Shot build's weapon (174 crossbows in the 2026-12-23 data: Flat Fire on 72%),
  // so Flat Fire is the core: physical and fire do not clash, and the bonus needs a good Flat Fire (types FIRE_PAIR, mixed)
  Crossbow: { ...weapon("Crossbow", "weapon.crossbow", "Crossbow-n", 2, true), scale: [[30.4, 5], [52, 9], [69, 10]], mixed: true, pairs: [FIRE_PAIR] },
  TrapTool: weapon("Trap", "weapon.trap", "Trapen", 2, true),
  Wand: { ...weapon("Wand", "weapon.wand", "Wandon", undefined, false), ...WAND, ideal: 48, top: 56, ...CASTER_SCALE },
  Staff: { ...weapon("Staff", "weapon.staff", "Staffon", undefined, false), ...WAND, ideal: 48, top: 56, ...CASTER_SCALE },
  Sceptre: { ...weapon("Sceptre", "weapon.sceptre", "Sceptre-ön", undefined, false), ...SCEPTRE, ideal: 48, top: 69, scale: [[26.2, 6], [39.8, 9.1], [69, 10]], dearFrom: 7.5, lightFrom: 8, kinds: ["minion", "squire"], byKind: { squire: SQUIRE } },
};
// jewels: the sets decide the score (jewel.js); no base, quality, socket or catalyst
for (const c of ["Sapphire", "Ruby", "Emerald", "Diamond"]) TYPES[c] = { label: c, key: c.toLowerCase() + "-ratings-v1", jewel: true, ideal: 40, top: 40, implicit: [], thirdResist: false, directions: [], catalysts: false, quality: false, forge: [], bone: "Cranium", category: "jewel", on: c + "-ön", samples: "Példa " + c };
// rare tablets: the combinations decide the score (tablet.js); one type for every tablet base
TYPES.Tablet = { label: "Tablet", key: "tablet-ratings-v1", tablet: true, ideal: 10, top: 10, implicit: [], thirdResist: false, directions: [], catalysts: false, quality: false, forge: [], category: "map.tablet", on: "Tableten", samples: "Példa Tablet" };
// rare T15 / T16 waystones: the header percentages in combinations (map.js)
TYPES.Waystone = { label: "Waystone", key: "waystone-ratings-v1", map: true, ideal: 10, top: 10, implicit: [], thirdResist: false, directions: [], catalysts: false, quality: false, forge: [], category: "map.waystone", on: "Waystone-on", samples: "Példa Waystone" };
// the type as it counts for the build kind the item is scored for
export const typeOf = (S) => { const t = TYPES[S.cls], k = t.byKind?.[S.kind]; return k ? { ...t, ...k } : t; };
