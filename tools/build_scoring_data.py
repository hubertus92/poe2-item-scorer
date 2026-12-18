"""Build data/scoring_data.json and data/mods_slim.json.

Usage: python tools/build_scoring_data.py <poe2_chars_all.json> <mods.min.json> <base_items.min.json> <out_dir>

scoring_data.json groups rare items by (build, item class) and (ALL, item class):
  n, base{name:share}, stat{stat_id:desire-weighted share}, fam{mod_type:share}, pairs, triples
mods_slim.json: affix mods the scorer needs (parse + replacement suggestions) and bases.
"""
import json, sys, itertools, collections

SKIP_CLASSES = {"AssassinCoin", "Claw", "Flail", "One Hand Axe", "Two Hand Axe"}
MIN_BUILD_N = 10          # smaller build groups are ignored by the scorer
PAIR_MIN, TRIPLE_MIN = 0.20, 0.12
AFFIX_DOMAINS = {"item", "desecrated", "crafted", "misc"}
# Interchangeable stats are counted as one (Hubi: which elemental res is on the item rarely matters, only its tier).
ALIAS = {
    "base_fire_damage_resistance_%": "pseudo_elemental_resistance",
    "base_cold_damage_resistance_%": "pseudo_elemental_resistance",
    "base_lightning_damage_resistance_%": "pseudo_elemental_resistance",
    "base_resist_all_elements_%": "pseudo_elemental_resistance",
    "base_maximum_fire_damage_resistance_%": "pseudo_max_elemental_resistance",
    "base_maximum_cold_damage_resistance_%": "pseudo_max_elemental_resistance",
    "base_maximum_lightning_damage_resistance_%": "pseudo_max_elemental_resistance",
}
DELIBERATE = {"crafted": 1.5, "desecrated": 1.5}   # mods somebody chose on purpose count more


def spawnable(md, tags):
    for w in md.get("spawn_weights", []):
        if w["tag"] in tags:
            return w["weight"] > 0
    return False


def main(chars_p, mods_p, bases_p, out_dir):
    chars = json.load(open(chars_p, encoding="utf-8"))
    league, chars = chars.get("league"), chars["chars"]
    mods = json.load(open(mods_p, encoding="utf-8"))
    bases_raw = json.load(open(bases_p, encoding="utf-8"))
    base_by_name = {}
    for v in bases_raw.values():
        if v.get("domain") == "item" and v.get("name") and v.get("release_state") != "unreleased":
            base_by_name.setdefault(v["name"], v)

    # Tier ladder per (base, mod type): relative tier 1.0 = best tier, 0.0 = worst.
    ladder_cache = {}

    def rel_tier(base, md):
        key = (base["name"], md["type"])
        if key not in ladder_cache:
            tags = set(base.get("tags", []))
            lv = sorted({m["required_level"] for m in mods.values()
                         if m.get("type") == md["type"] and m.get("domain") == "item" and spawnable(m, tags)}, reverse=True)
            ladder_cache[key] = lv
        lv = ladder_cache[key]
        if len(lv) < 2 or md["required_level"] not in lv:
            return 1.0 if not lv or md["required_level"] >= lv[0] else 0.5
        return 1 - lv.index(md["required_level"]) / (len(lv) - 1)

    groups = collections.defaultdict(lambda: {"n": 0, "base": collections.Counter(), "stat": collections.defaultdict(float),
                                              "fam": collections.Counter(), "pairs": collections.Counter(),
                                              "triples": collections.Counter()})
    for ch in chars:
        for it in ch["items"]:
            if it.get("rarity") != "Rare":
                continue
            b = base_by_name.get(it.get("base"))
            if not b or b["item_class"] in SKIP_CLASSES:
                continue
            cls = b["item_class"]
            # stat -> desire weight: low-tier filler counts 0.5, a max tier 1.0, deliberate (craft/desecrated) x1.5
            stats, fams = {}, set()
            for kind, lst in it.get("mods", {}).items():
                if kind in ("implicit", "enchant"):
                    continue
                for x in lst:
                    md = mods.get(x["id"])
                    if not md:
                        continue
                    fams.add(md["type"])
                    wgt = (0.5 + 0.5 * rel_tier(b, md)) * DELIBERATE.get(kind, 1.0)
                    for st in md.get("stats", []):
                        sid = ALIAS.get(st["id"], st["id"])
                        stats[sid] = max(stats.get(sid, 0), wgt)
            for key in (ch["build"] + "|" + cls, "ALL|" + cls):
                g = groups[key]
                g["n"] += 1
                g["base"][it["base"]] += 1
                for k, v in stats.items():
                    g["stat"][k] += v
                g["fam"].update(fams)
                fl = sorted(fams)
                g["pairs"].update(itertools.combinations(fl, 2))
                g["triples"].update(itertools.combinations(fl, 3))

    out = {"alias": ALIAS, "league": league, "chars": len(chars), "minBuildN": MIN_BUILD_N, "groups": {}}
    for key, g in groups.items():
        n = g["n"]
        if n < MIN_BUILD_N and not key.startswith("ALL|"):
            continue
        sh = lambda c: {k: round(v / n, 4) for k, v in c.most_common()}
        out["groups"][key] = {
            "n": n, "base": sh(g["base"]), "fam": sh(g["fam"]),
            "stat": {k: round(v / n, 4) for k, v in sorted(g["stat"].items(), key=lambda x: -x[1])},
            "pairs": [[*k, round(v / n, 3)] for k, v in g["pairs"].most_common() if v / n >= PAIR_MIN],
            "triples": [[*k, round(v / n, 3)] for k, v in g["triples"].most_common() if v / n >= TRIPLE_MIN],
        }
    json.dump(out, open(out_dir + "/scoring_data.json", "w", encoding="utf-8"), separators=(",", ":"))

    slim_mods = {}
    for k, v in mods.items():
        if v.get("domain") in AFFIX_DOMAINS and v.get("generation_type") in ("prefix", "suffix") and v.get("text"):
            slim_mods[k] = {"n": v["name"], "g": v["generation_type"][0], "t": v["type"], "gr": v.get("groups", []),
                            "lv": v.get("required_level", 1), "d": v["domain"], "tx": v["text"],
                            "s": [[s["id"], s["min"], s["max"]] for s in v.get("stats", [])],
                            "sw": [[w["tag"], w["weight"]] for w in v.get("spawn_weights", [])]}
    slim_bases = {name: {"c": v["item_class"], "t": v.get("tags", []), "p": v.get("properties", {})} for name, v in base_by_name.items()}
    json.dump({"mods": slim_mods, "bases": slim_bases}, open(out_dir + "/mods_slim.json", "w", encoding="utf-8"),
              separators=(",", ":"))
    print("groups:", len(out["groups"]), "mods:", len(slim_mods), "bases:", len(slim_bases))
    for key in sorted(k for k in out["groups"] if k.startswith("ALL|")):
        print(f"  {key[4:]:20s} n={out['groups'][key]['n']}")


if __name__ == "__main__":
    main(*sys.argv[1:5])
