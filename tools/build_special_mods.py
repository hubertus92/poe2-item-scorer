"""Build data/special_mods.json: mods that only come from special, non-targetable sources.

Usage: python tools/build_special_mods.py <poe2db_pages_dir> <out_dir>
The pages are poe2db item class pages (e.g. Rings.html, Body_Armours_str.html, Jewels.html).
Sources kept: Genesis Tree (Caster / Minion / Otherworldly), Bloodmarks, and the jewel desecrated
("Lightless") mods. The Amanamu / Kurgal / Ulaman desecrated mods are omen-targetable, so they stay normal.
Output: {class: [[gen "p"/"s", mod name, text with "(a-b)" ranges and "\n" between lines, kind], ...]}.
The scorer drops an entry when the same mod also rolls normally on the base.
"""
import glob, html, json, os, re, sys

CLASS = {"Amulets": "Amulet", "Belts": "Belt", "Body_Armours": "Body Armour", "Boots": "Boots", "Gloves": "Gloves",
         "Helmets": "Helmet", "Bows": "Bow", "Bucklers": "Buckler", "Crossbows": "Crossbow", "Daggers": "Dagger",
         "Foci": "Focus", "Jewels": "Jewel", "One_Hand_Maces": "One Hand Mace", "One_Hand_Swords": "One Hand Sword",
         "Quarterstaves": "Warstaff", "Quivers": "Quiver", "Rings": "Ring", "Spears": "Spear", "Staves": "Staff",
         "Talismans": "Talisman", "Tower_Shields": "TowerShield", "Traps": "TrapTool", "Two_Hand_Maces": "Two Hand Mace",
         "Two_Hand_Swords": "Two Hand Sword", "Wands": "Wand", "Crest_Shields": "CrestShield", "Sceptres": "Sceptre",
         "Targes": "Targe"}
KINDS = {"breach_caster": "genesis", "breach_minion": "genesis", "breach_otherworldly": "genesis", "bloodmark": "bloodmark"}


def clean(s):
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r'<span class="badge.*?</span>', "", s)
    s = html.unescape(re.sub(r"<[^>]+>", "", s)).replace("\u2014", "-").replace("\u2013", "-")
    return "\n".join(re.sub(r"\s+", " ", l).strip() for l in s.split("\n") if l.strip())


def mods_view(text):
    m = re.search(r"ModsView\(", text)
    if not m:
        return None
    obj, _ = json.JSONDecoder().raw_decode(text[text.find("{", m.start()):])
    return obj


def main(pages, out_dir):
    out = {}
    for f in sorted(glob.glob(os.path.join(pages, "*.html"))):
        stem = os.path.basename(f)[:-5]
        key = next((k for k in sorted(CLASS, key=len, reverse=True) if stem == k or stem.startswith(k + "_")), None)
        if not key or os.path.getsize(f) == 0:
            continue
        cls, text = CLASS[key], open(f, encoding="utf-8", errors="ignore").read()
        rows = out.setdefault(cls, {})
        obj = mods_view(text)
        if obj:
            for cat, kind in KINDS.items():
                for x in obj.get(cat, []):
                    g = {"1": "p", "2": "s"}.get(str(x.get("ModGenerationTypeID")))
                    if g:
                        e = [g, x.get("Name", ""), clean(x["str"]), kind]
                        rows[tuple(e)] = e
        if cls == "Jewel":  # no ModsView on the jewel page: read the "Desecrated Mods" table
            i = text.find('id="DesecratedMods"')
            if i < 0:
                i = text.find('DesecratedMods" class')
            body = text[i:text.find("</tbody>", i)] if i >= 0 else ""
            for tr in re.findall(r"<tr>(.*?)</tr>", body, flags=re.S):
                td = re.findall(r"<td>(.*?)</td>", tr, flags=re.S)
                if len(td) >= 4 and td[2] in ("Prefix", "Suffix"):
                    e = ["p" if td[2] == "Prefix" else "s", clean(td[0]), clean(td[3]), "desecrated"]
                    rows[tuple(e)] = e
    res = {c: sorted(r.values()) for c, r in sorted(out.items()) if r}
    with open(os.path.join(out_dir, "special_mods.json"), "w", encoding="utf-8") as fh:
        json.dump(res, fh, ensure_ascii=False, separators=(",", ":"))
    for c, r in res.items():
        print(c, len(r))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
