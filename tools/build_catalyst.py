#!/usr/bin/env python3
"""data/catalyst.json: catalyst -> modifier tag (from poe2db.tw/us/Catalysts) and the tags of every ring/amulet mod.
usage: build_catalyst.py <mods.min.json> <mods_slim.json> <out.json>"""
import json, sys
mods = json.load(open(sys.argv[1])); slim = json.load(open(sys.argv[2]))["mods"]
CAT = [("Flesh Catalyst", "life"), ("Neural Catalyst", "mana"), ("Carapace Catalyst", "defences"),
       ("Uul-Netol's Catalyst", "physical"), ("Xoph's Catalyst", "fire"), ("Tul's Catalyst", "cold"),
       ("Esh's Catalyst", "lightning"), ("Chayula's Catalyst", "chaos"), ("Reaver Catalyst", "attack"),
       ("Sibilant Catalyst", "caster"), ("Skittering Catalyst", "speed"), ("Adaptive Catalyst", "attribute"),
       ("Necrotic Catalyst", "minion")]
tags = {t for _, t in CAT}
mt = {}
for i, m in mods.items():
    if i not in slim: continue
    sw = {x["tag"]: x["weight"] for x in m["spawn_weights"]}
    if not (sw.get("ring", 0) > 0 or sw.get("amulet", 0) > 0): continue
    t = [x for x in m["implicit_tags"] if x in tags]
    if t: mt[i] = t
json.dump({"catalysts": [{"name": n, "tag": t} for n, t in CAT], "modTags": mt}, open(sys.argv[3], "w"), separators=(",", ":"))
print(len(mt), "tagged mods")
