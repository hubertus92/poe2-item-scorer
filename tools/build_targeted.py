"""Build data/targeted.json: Perfect Essences and Alloys (random mod is removed, a guaranteed mod is added).

Usage: python tools/build_targeted.py <craft_pages_dir> <mods.min.json> <mods_slim.json> <out_dir>
craft_pages_dir holds the poe2db pages Perfect_Essence_of_*.html and *_Alloy.html (class / modifier tables).
Each row becomes {name, kind, id, cls[], lv}: id is the mod in mods_slim.json (matched by text and roll range).
"""
import glob, html, json, os, re, sys

PLURAL = {"Staves": "Staff", "Quarterstaves": "Warstaff", "Foci": "Focus", "Crest Shields": "CrestShield",
          "Tower Shields": "TowerShield", "Traps": "TrapTool", "Body Armours": "Body Armour"}


def txt(path):
    h = open(path, encoding="utf-8", errors="ignore").read()
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)))


def norm(s):
    s = re.sub(r"\[([^\]|]*\|)?([^\]]*)\]", r"\2", s)
    s = re.sub(r"\(\s*(-?[\d.]+)\s*[—-]\s*(-?[\d.]+)\s*\)", lambda m: f"({m.group(1)}-{m.group(2)})", s)
    s = re.sub(r"\s+", " ", s.replace("+", "")).strip().lower().replace(" %", "%").replace(" ,", ",")
    pat = r"\(-?[\d.]+--?[\d.]+\)|-?\d+(?:\.\d+)?"
    return re.sub(pat, "#", s), ",".join(re.findall(pat, s))


def main(pages, mods_p, slim_p, out_dir):
    mods = json.load(open(mods_p, encoding="utf-8"))
    slim = json.load(open(slim_p, encoding="utf-8"))
    classes = {b["c"] for b in slim["bases"].values()}
    cand = {k: v for k, v in mods.items() if k.startswith(("Essence", "Alloy")) and k in slim["mods"]}
    index = {}
    for k, v in cand.items():
        n, sig = norm(v["text"])
        index.setdefault((n, v["generation_type"][0]), []).append((sig, k))
    index_all = {}
    for k, v in slim["mods"].items():
        if v["d"] in ("misc", "item") and (k.startswith("Jewel") or v["d"] == "misc"):
            n, sg = norm(v["tx"])
            index_all.setdefault((n, v["g"]), []).append((sg, k))
    out, bad = [], []
    for f in sorted(glob.glob(pages + "/*.html")):
        base = os.path.basename(f)[:-5]
        if not (base.startswith("Perfect_Essence_of_") or base.endswith("Alloy")):
            continue
        t = txt(f)
        title = re.search(r"Stackable Currency Stack Size.*?(?:Right click)", t)
        name = re.search(r"CurrencyVerisium\w+ \"?>? ?|", t)
        name = base.replace("_", " ").replace("Runebinders", "Runebinder's").replace("Runefathers", "Runefather's")
        i = t.find("Class Modifier Pre/Suf Required Level")
        if i < 0:
            bad.append((name, "no table")); continue
        body = t[i + len("Class Modifier Pre/Suf Required Level"):]
        body = body.split("Currency Exchange")[0]
        for m in re.finditer(r"(.+?) (Prefix|Suffix) (\d+)(?= |$)", body):
            row = m.group(1).strip()
            cm = None
            for plural in sorted(set(PLURAL) | {c + "s" for c in classes} | {c for c in classes}, key=len, reverse=True):
                if row.startswith(plural + " "):
                    cm, text = plural, row[len(plural) + 1:]
                    break
            if not cm:
                bad.append((name, row[:50])); continue
            cls = PLURAL.get(cm) or (cm[:-1] if cm[:-1] in classes else cm)
            if cls not in classes:
                bad.append((name, "class " + cm)); continue
            n, sig = norm(text)
            lst = index.get((n, m.group(2)[0].lower()), [])
            hit = [k for s, k in lst if s == sig] or [k for s, k in lst]
            if not hit:
                bad.append((name, "mod " + text[:50])); continue
            out.append({"name": name, "kind": "alloy" if base.endswith("Alloy") else "essence", "id": hit[0], "cls": cls, "lv": int(m.group(3))})
    # Liquid Emotions: rare basic jewels, one guaranteed crafted mod per jewel type (Ruby / Sapphire / Emerald)
    lq = os.path.join(pages, "Liquid_Emotions.html")
    if os.path.exists(lq):
        t = txt(lq)
        for e in re.split(r"(?<!Ancient )(?<!Concentrated )(?<!Diluted )(?=(?:Ancient |Concentrated |Diluted )?Liquid \w+ Stack Size)", t[re.search(r"(?:Diluted )?Liquid \w+ Stack Size", t).start():]):
            nm = re.match(r"((?:Ancient |Concentrated |Diluted )?Liquid \w+) Stack Size", e)
            if not nm or "Rare Basic Jewel" not in e:
                continue
            body = re.split(r"(?:Ancient |Concentrated |Diluted )?Liquid \w+ Stack Size", e.split("Rare Basic Jewel with a new guaranteed Crafted modifier")[-1])[0]
            for r in re.finditer(r"(Ruby|Sapphire|Emerald) (Prefix|Suffix): (.+?)(?= (?:Ruby|Sapphire|Emerald|Diamond|Ancient|Diluted) |$)", body):
                n, sig = norm(r.group(3))
                lst = index_all.get((n, r.group(2)[0].lower()), [])
                hit = [k for sg, k in lst if sg == sig] or [k for sg, k in lst]
                if not hit:
                    bad.append((nm.group(1), r.group(1) + " " + r.group(3)[:40])); continue
                out.append({"name": nm.group(1), "kind": "liquid", "id": hit[0], "cls": "Jewel", "base": r.group(1), "lv": 0})
    # one entry per (name, id): classes merged
    merged = {}
    for e in out:
        k = (e["name"], e["id"], e.get("base"))
        if k not in merged:
            merged[k] = {"name": e["name"], "kind": e["kind"], "id": e["id"], "cls": [], "lv": e["lv"]}
            if e.get("base"):
                merged[k]["base"] = e["base"]
        merged[k]["cls"].append(e["cls"])
    res = sorted(merged.values(), key=lambda e: (e["kind"], e["name"], e["id"]))
    json.dump(res, open(out_dir + "/targeted.json", "w", encoding="utf-8"), separators=(",", ":"))
    print("entries:", len(res), "unmatched:", len(bad))
    for b in bad[:30]:
        print("  ?", b)


if __name__ == "__main__":
    main(*sys.argv[1:5])
