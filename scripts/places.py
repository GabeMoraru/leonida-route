"""The Map tab's place layers: src/model/data/places.json from vice-city.app's pins (which merge GTA Boss, GTABase, IGN and
other community maps). Item ids carry the pin's own id, so found marks survive a re-run. Same pins and coordinates as
streetviews.py.
  python3 scripts/places.py    # rewrites places.json (delete node_modules/.cache/streetviews/ first to refresh the pins)
"""
import json, math, re
from streetviews import DATA, VCA_PINS, cached_json, plain_numbers, vca_to_world, world_to_poster

SECTIONS = cached_json("vca-pins.json", "")["sections"]
# id, group, label, one item's name, pin kinds; "once" layers are pickups or finds the player can mark found
LAYERS = [
    ("guns", "services", "Ammu-Nation & gun shops", "Ammu-Nation", ["guns"], False),
    ("fences", "services", "Fences", "Fence", ["fence"], False),
    ("garages", "services", "Garages", "Garage", ["garagebuy", "garage"], False),
    ("spray", "services", "Pay 'n' Spray", "Pay 'n' Spray", ["spray"], False),
    ("modshops", "services", "Mod shops", "Mod shop", ["modshop"], False),
    ("rentals", "services", "Vehicle rentals", "Vehicle rental", ["rental"], False),
    ("hospitals", "services", "Hospitals", "Hospital", ["hospital"], False),
    ("clothes", "services", "Clothes & shoes", "Clothes shop", ["clothes", "casual", "formal", "sportswear", "thrift", "footwear"], False),
    ("looks", "services", "Hair & tattoos", "Barber", ["hair", "tattoos"], False),
    ("gas", "services", "Gas stations", "Gas station", ["gas"], False),
    ("helipads", "services", "Helipads", "Helipad", ["helipad"], False),
    ("stores", "loot", "Stores to hold up", "Convenience store", ["conv", "liquor"], False),
    ("atms", "loot", "Towable ATMs", "Towable ATM", ["atmtow"], False),
    ("safes", "loot", "Safes", "Safe", ["safe"], True),
    ("stashes", "loot", "Cash & drug stashes", "Stash", ["hidpkg"], True),
    ("watches", "loot", "Luxury watches", "Luxury watch", ["luxwatch"], True),
    ("weapons", "loot", "Unique weapons", "Unique weapon", ["uniqweap"], True),
    ("cars", "loot", "Cars Moses & Randy want", "Requested car", ["vehreq"], True),
    ("meteorites", "finds", "Meteorites", "Meteorite", ["meteor"], True),
    ("treasure", "finds", "Sunken treasure & doubloons", "Treasure", ["treasure"], True),
    ("clothing", "finds", "Clothing pickups", "Clothing", ["style"], True),
    ("streetart", "finds", "Ahol street art", "Street art", ["ahol"], True),
    ("portals", "finds", "Vice City portals", "Portal", ["portal"], True),
    ("bottles", "finds", "Messages in a bottle", "Message in a bottle", ["msgbottle"], True),
    ("eggs", "finds", "Easter eggs & secrets", "Easter egg", ["easter"], True),
    ("fishing", "activities", "Fishing hotspots", "Fishing hotspot", ["fishing"], False),
    ("hunting", "activities", "Unique animals", "Unique animal", ["hunting"], True),
    ("races", "activities", "Races", "Race", ["raceambrosia", "raceanimal", "raceboone", "racegellhorn", "racehnr", "raceintro", "racemud", "racetrial"], False),
    ("hoops", "activities", "Basketball hoops", "Hoop", ["hoop"], False),
]
STORY_SPOILER = re.compile(r"^Raul's |Older Jason and Lucia|Dead Brother")  # names that would tell the story
LABEL_PREFIX = re.compile(r"^(?:Easter Egg|Luxury Watch): ")
SAME_PLACE_UNITS = 0.6  # 6 m: two maps' pins for one thing

def contains(polygon, x, y):
    inside = False
    for (ax, ay), (bx, by) in zip(polygon, polygon[1:] + polygon[:1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: inside = not inside
    return inside

def region_of(pin):
    """The game's own district under the pin (the pins' own district names are sometimes a county off)."""
    section = next((s for s in SECTIONS if contains(s["p"], pin["x"], pin["y"])), None)
    return (section["n"] or section["k"] + " County") if section else "Off the coast"

def main():
    items = []
    for layer_id, _, _, singular, kinds, _ in LAYERS:
        kept = []
        # pins several maps agree on first, so a lone map's duplicate is the one dropped
        for pin in sorted((p for p in VCA_PINS.values() if p["k"] in kinds and not STORY_SPOILER.search(p.get("n") or "")), key=lambda p: bool(p.get("single_source"))):
            if any(math.hypot(pin["x"] - k["x"], pin["y"] - k["y"]) < SAME_PLACE_UNITS for k in kept): continue
            kept.append(pin)
            item = {"id": "place-" + pin["id"], "set": "places-" + layer_id, "name": LABEL_PREFIX.sub("", pin.get("n") or singular),
                    "pos": world_to_poster(*vca_to_world(pin["x"], pin["y"])), "region": region_of(pin), "note": f"Code {pin['code']}." if pin.get("code") else ""}
            if pin.get("single_source"): item["unv"] = True
            items.append(item)
        print(f"{layer_id}: {len(kept)}")
    layers = [{"id": "places-" + i, "group": group, "label": label, "once": once} for i, group, label, _, _, once in LAYERS]
    rows = lambda entries: ",\n".join(json.dumps(plain_numbers(e), ensure_ascii=False, separators=(",", ":")) for e in entries)
    (DATA / "places.json").write_text(f'{{\n"layers": [\n{rows(layers)}\n],\n"items": [\n{rows(items)}\n]\n}}\n')

if __name__ == "__main__":
    main()
