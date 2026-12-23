"""Which builds a character of the poe.ninja export belongs to (used by build_scoring_data.py and build_power_ref.mjs).

Usage: python tools/builds.py <chars.json> [out.json]   prints the builds, out.json = [[build, ...] per character] for build_power_ref.mjs

- Skills played by the same people are one build: the export's `meta` names the main skill of a variant (`variantOf`).
- A merged build is named after the skill that deals the most damage for most of its characters (see name_of).
- "<class> / other" characters play no listed build: they only count in the all-builds groups.
- Old exports without `meta` keep their one `build`.
"""
import collections, json, sys

NAME_TOP, NAME_PLAYED = 0.40, 0.65   # the naming skill is the strongest for this share of the build and played by this share
# damage that comes along with any build, or a basic attack: no name for a build
HELPERS = {"Raise Shield", "Sword Slash", "Mace Strike", "Bow Shot", "Crossbow Shot", "Spear Stab", "Spear Throw", "Dagger Stab",
           "Blood Pool", "Flesh Chunks", "Shroud"}


def is_helper(skill):
    return skill in HELPERS or skill.startswith(("Herald of", "Companion:", "Summon "))


def name_of(build, chars, taken):
    """`build` renamed after its highest DPS skill, if that is clear and the name is free."""
    top, played = collections.Counter(), collections.Counter()
    for c in chars:
        dps = {}
        for group in c.get("skills", []):
            for name, hit, dot in group["dps"]:
                if not is_helper(name):
                    dps[name] = max(dps.get(name, 0), (hit or 0) + (dot or 0))
        played.update(dps.keys())
        if dps and max(dps.values()) > 0:
            top[max(dps, key=dps.get)] += 1
    if not top:
        return build
    skill, n = top.most_common(1)[0]
    name = build.split(" / ")[0] + " / " + skill
    clear = n >= NAME_TOP * len(chars) and played[skill] >= NAME_PLAYED * len(chars)
    return name if clear and name not in taken else build


def load_builds(export):
    """-> ([builds of each character], [report lines])"""
    meta, chars = export.get("meta") or {}, export["chars"]

    def main_build(b):
        while meta.get(b, {}).get("variantOf"):
            b = meta[b]["variantOf"]
        return b

    own = [sorted({main_build(b) for b in (c["builds"] if "builds" in c else [c["build"]])}) for c in chars]
    members = collections.defaultdict(list)
    for c, bs in zip(chars, own):
        for b in bs:
            members[b].append(c)
    names, report = {}, []
    for b in sorted(members, key=lambda b: -len(members[b])):
        # a name is taken by another main build, not by a variant that was merged into this one
        names[b] = name_of(b, members[b], {x for x in members if x != b} | set(names.values()))
        report.append(f"  {len(members[b]):4d} characters  {names[b]}" + (f"  (was {b})" if names[b] != b else ""))
    return [[names[b] for b in bs] for bs in own], report


if __name__ == "__main__":
    builds, lines = load_builds(json.load(open(sys.argv[1], encoding="utf-8")))
    print("\n".join(lines))
    if len(sys.argv) > 2:
        json.dump(builds, open(sys.argv[2], "w", encoding="utf-8"))
