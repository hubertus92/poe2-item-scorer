"""Extract real mod roll weights (DropChance) from saved poe2db.tw item-class pages.

Usage: python tools/extract_poe2db_weights.py <pages_dir> <mods.min.json> <out mod_weights.json>
Pages are saved by hand/updater from https://poe2db.tw/us/<Class>[_<attr>] (e.g. Gloves_str, Bows).
Output: {"<item class>|<attr tag or ->": {mod_id: weight}} for normal prefix/suffix mods.
"""
import json, sys, glob, os


def main(pages_dir, mods_p, out_p):
    mods = json.load(open(mods_p, encoding="utf-8"))
    index = {}
    for mid, m in mods.items():
        if m.get("domain") == "item" and m.get("generation_type") in ("prefix", "suffix"):
            index.setdefault(("1" if m["generation_type"] == "prefix" else "2", m["name"], str(m["required_level"])), []).append(mid)
    out, unmatched = {}, 0
    for f in sorted(glob.glob(os.path.join(pages_dir, "*.html"))):
        s = open(f, encoding="utf-8").read()
        i = s.find("ModsView(")
        if i < 0:
            continue
        o, _ = json.JSONDecoder().raw_decode(s[s.find("{", i):])
        opt = o.get("opt", {})
        key = f'{opt.get("ItemClassesCode")}|{opt.get("tags") or "-"}'
        w = {}
        for x in o.get("normal", []):
            ids = index.get((x["ModGenerationTypeID"], x["Name"], x["Level"]))
            if not ids:
                unmatched += 1
                continue
            for mid in ids:
                w[mid] = int(x["DropChance"])
        out[key] = w
        print(f"{os.path.basename(f):28s} {key:28s} {len(w)} mods")
    json.dump(out, open(out_p, "w", encoding="utf-8"), separators=(",", ":"))
    print("unmatched entries:", unmatched)


if __name__ == "__main__":
    main(*sys.argv[1:4])
