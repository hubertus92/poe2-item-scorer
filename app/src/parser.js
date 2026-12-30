// Parses the text PoE2 puts on the clipboard (Ctrl+C / Ctrl+Alt+C over an item).
// Item name and the "Note:" price line are ignored on purpose (see docs/SCORING.md).

const MOD_HEADER = /^\{\s*((?:[A-Z][a-z]+ )*)(Prefix|Suffix) Modifier(?: "([^"]+)")?(?: \(Tier: (\d+)\))?/;

export function parseItem(text, bases) {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.trim());
  const item = {
    itemClass: null, rarity: null, base: null, baseClass: null, ilvl: 0,
    corrupted: false, sanctified: false, mirrored: false, quality: 0, qualityType: null, unidentified: false, fractured: false, sockets: 0, mods: [], unrevealed: { p: 0, s: 0 }, corruptLines: [], implicits: [], slotDelta: null, grantedSkills: [],
  };
  const head = [];
  let section = 0;
  for (const l of lines) {
    if (l.startsWith("--------")) { section++; continue; }
    if (section === 0 && l) head.push(l);
  }
  for (const l of head) {
    if (l.startsWith("Item Class:")) item.itemClass = l.slice(11).trim();
    else if (l.startsWith("Rarity:")) item.rarity = l.slice(7).trim();
  }
  // Base: longest known base name found in the name lines (magic items carry affixes in the name).
  const nameLines = head.filter((l) => !l.includes(":"));
  let best = "";
  for (const l of nameLines.slice().reverse()) {
    if (bases[l]) { best = l; break; }
    for (const b of Object.keys(bases)) if (b.length > best.length && l.includes(b)) best = b;
    if (best) break;
  }
  item.base = best || nameLines[nameLines.length - 1] || null;
  if (bases[item.base]) item.baseClass = bases[item.base].c;
  item.name = nameLines.length >= 2 && nameLines[0] !== item.base ? nameLines[0] : null;

  let cur = null, inCorrupt = false, m;
  const addCorrupt = (l) => { const x = l.replace(/ \(enchant\)$/, ""); if (x && !item.corruptLines.includes(x)) item.corruptLines.push(x); };
  // a tablet's uses stand in its implicit's text; null when the line is missing
  const uses = text.match(/(\d+) uses? remaining/i);
  item.uses = uses ? +uses[1] : null;
  for (const l of lines) {
    if (l.startsWith("Item Level:")) item.ilvl = parseInt(l.slice(11), 10) || 0;
    else if (l === "Corrupted" || l === "Twice Corrupted") item.corrupted = true;
    else if ((m = l.match(/^Quality(?: \(([^)]+?)(?: Modifiers)?\))?: \+?(\d+)%/))) { item.quality = +m[2]; item.qualityType = m[1] || null; }
    else if (l === "Sanctified") item.sanctified = true;
    else if (l === "Mirrored") item.mirrored = true;
    else if (l === "Unidentified") item.unidentified = true;
    else if (l.startsWith("Sockets:")) item.sockets = (l.slice(8).match(/S/g) || []).length;
    else if (l === "Fractured Item") item.fractured = true;
    else if ((m = l.match(/^([+-]\d+) (Prefix|Suffix) Modifiers? allowed$/))) {
      item.slotDelta = item.slotDelta || [0, 0];
      item.slotDelta[m[2] === "Prefix" ? 0 : 1] += parseInt(m[1], 10);
    } else if ((m = l.match(/^Grants Skill: (?:Level (\d+) )?(.+)$/))) item.grantedSkills.push({ level: m[1] ? +m[1] : null, name: m[2] });
    // Corrupted implicit (Vaal Orb): "{ Corruption Enhancement ... }" block (advanced copy) or a "... (enchant)" line
    if (l.startsWith("{")) inCorrupt = /Corruption|Corrupted/.test(l);
    else if (!l || l.startsWith("--------")) inCorrupt = false;
    else if (inCorrupt && !/^\(.*\)$/.test(l)) addCorrupt(l);
    else if (l.endsWith(" (enchant)")) addCorrupt(l);
    if (l.startsWith("{")) {
      const m = l.match(MOD_HEADER);
      cur = null;
      if (!m) { if (/^\{\s*Implicit Modifier/.test(l)) cur = { lines: [], into: item.implicits }, item.implicits.push(cur); continue; } // enchant / other blocks
      const flag = new Set((m[1] || "").trim().split(" ")); // several can stand together, e.g. "Fractured Crafted" (Essence of the Breach)
      const gen = m[2] === "Prefix" ? "p" : "s";
      if (flag.has("Unrevealed")) { item.unrevealed[gen]++; continue; }
      cur = {
        gen, name: m[3] || "", tier: m[4] ? parseInt(m[4], 10) : null,
        fractured: flag.has("Fractured"), desecrated: flag.has("Desecrated"), crafted: flag.has("Crafted"),
        lines: [],
      };
      item.mods.push(cur);
      continue;
    }
    if (!cur) continue;
    if (!l || l.startsWith("--------")) { cur = null; continue; }
    if (/^\(.*\)$/.test(l)) continue; // reminder text
    cur.lines.push(l.replace(/\s+[\u2014\u2013-]\s+Unscalable Value$/i, "")); // fixed-value mods (e.g. Bloodmarks) end in " \u2014 Unscalable Value"
  }
  // A desecrated slot that is not revealed yet is shown as a mod called "Desecrated Prefix/Suffix" (no real text):
  // it is an unrevealed slot, not a mod.
  item.mods = item.mods.filter((m) => {
    const hidden = (m.desecrated && !m.lines.length) || (m.lines.length > 0 && !/\d/.test(m.lines.join(" ")) && /desecrated\s+(prefix|suffix)/i.test(m.lines.join(" ")));
    if (hidden) item.unrevealed[m.gen]++;
    return !hidden;
  });
  for (const m of item.mods) m.roll = rollPosition(m.lines);
  return item;
}

// Average position (0..1) of every "value(min-max)" pair in the mod lines; 0.5 when unknown.
function rollPosition(lines) {
  const re = /(-?\d+(?:\.\d+)?)\((-?[\d.]+)-(-?[\d.]+)\)/g;
  const pos = [];
  for (const l of lines) {
    let m;
    while ((m = re.exec(l))) {
      const v = parseFloat(m[1]), a = parseFloat(m[2]), b = parseFloat(m[3]);
      if (b !== a) pos.push(Math.min(1, Math.max(0, (v - a) / (b - a))));
    }
  }
  return pos.length ? pos.reduce((x, y) => x + y, 0) / pos.length : 0.5;
}

// "169(155-169)% increased Physical Damage" and "(155-169)% increased [Physical] Damage"
// both become "#% increased physical damage".
export function normLine(s) {
  return s
    .replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2")
    .replace(/-?\d+(?:\.\d+)?\(-?[\d.]+-(-?[\d.]+)\)/g, "#")
    .replace(/\(-?[\d.]+-(-?[\d.]+)\)/g, "#")
    .replace(/-?\d+(?:\.\d+)?/g, "#")
    .replace(/\+#/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
