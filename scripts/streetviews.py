"""Street views and exact pins for the route steps in PLAN (below).

Makes, for every PLAN step: a positions.json entry (pos = where it starts, spots = other exact places, link) and a
streetviews.json entry (8:5 crops of the game's own map with pin/spot marks, street names, place labels), plus the crops
as public/maps/<key>.webp. Same pipeline as the Mac guide's crops one level up:
  imagery  GTAVIMap tiles (the game's map, tiled by Jean Ropke) from vice-city.app's PMTiles mirror. (c) Rockstar Games
  streets  gtadb.org (CC BY 4.0) via vice-city.app/assets/leonida-streets.json; place labels: vice-city.app pins
  render   800x500 CSS px at 1 m/px, one crop per place, drawn at 1.5x = 1200x750 by headless
           Chromium, encoded by `cwebp -q 72 -m 6`
  name     public/maps/<sha1("round(cx)|round(cy)|mpp with 2 decimals")[:10]>.webp, cx/cy = crop centre in world units
Coordinates: world = GTA Boss marker units (x east, y north); vice-city.app pins map to it by VCA_TO_WORLD; gtadb
landmarks are vice-city.app units x10; world -> poster by world_to_poster() (route.json calibration frame).

Add a step: put `"<step id>": (start, [(spot, label), ...], start label, link or None)` in PLAN, where start and spot are
'vca:<pin id>' (vice-city.app/assets/leonida-map.json), 'boss:<GTA Boss map slug>', 'gtadb:<landmark id>'
(map.gtadb.org/data/6/landmarks.json) or 'xy:<x>,<y>' (vice-city.app pin units, read off a walkthrough's pause-map
screenshot when no map lists the place) or 'about:<x>,<y>' (the same, read off a zoomed-out screenshot: the app says it is
approximate); start may be None (spots only). When the lines under Where and the places don't match one to one, say in
STOPS which places each line sends you to (test/model.js checks it). Then:
  python3 scripts/streetviews.py --plan     # print the entries, change nothing
  python3 scripts/streetviews.py            # render missing crops, upsert PLAN's entries into the two JSON files
  python3 scripts/streetviews.py --verify   # JSON and crops match a fresh run; three crops re-render byte-for-byte
Needs: Python 3.10+ (standard library only), cwebp (brew install webp), and headless Chromium: Google Chrome, or
Playwright's chrome-headless-shell (npm run test:install; ~/Library/Caches/ms-playwright or /opt/pw-browsers), or set
STREETVIEWS_CHROME. Downloads are cached in node_modules/.cache/streetviews/ (delete it to refresh the pin data).
The maps' pins move a little over time, so a run also shifts steps you did not touch (and --verify reports them): keep
only the lines and crops of the steps you meant to change.
"""
import glob, gzip, hashlib, json, math, os, pathlib, struct, subprocess, sys, time, urllib.request

APP = pathlib.Path(__file__).resolve().parent.parent
DATA, MAPS = APP / "src/model/data", APP / "public/maps"
CACHE = APP / "node_modules/.cache/streetviews"
CSS_W, CSS_H, DEVICE_SCALE, DEFAULT_MPP, WEBP_QUALITY = 800, 500, 1.5, 1.0, 72
TILES_URL = "https://vc-tiles.gss-lang.dev/gtavimap/day.pmtiles"
USER_AGENT = "Mozilla/5.0 (Leonida Route street views)"
# vice-city.app pin units -> world, affine fitted on 178 places named the same on GTA Boss (median residual 5.5 units)
VCA_TO_WORLD = [[9.995620262266055, -0.029345027977168085], [-0.013318419977471529, 10.026543626751163], [0.2808110975185412, -0.9436082888534134]]

def vca_to_world(x, y):
    (a, b), (c, d), (e, f) = VCA_TO_WORLD
    return (x * a + y * c + e, x * b + y * d + f)

def world_to_poster(x, y):
    """World -> poster px (0.1825/unit; markers sit 350 units south of the imagery) -> route.json's normalised frame."""
    scale, frame = 0.1825, 0.953 * 3840
    left, top = 2805 / 2 - frame / 2, 0.022 * 3840
    return [round((scale * x + 2061.6 - left) / frame, 4), round((-scale * y + 2131.2 - scale * 350 - top) / frame, 4)]
assert world_to_poster(-684.3, 1200.1) == [0.646, 0.482]  # wtvc's Jack of Hearts in positions.json

# ── downloads (cached) ──
def http_get(url, headers=None, byte_range=None):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    if byte_range: request.add_header("Range", f"bytes={byte_range[0]}-{byte_range[0] + byte_range[1] - 1}")
    with urllib.request.urlopen(request, timeout=60) as response: body = response.read()
    time.sleep(0.15)  # polite to the free hosts
    return body

def cached_json(name, url, headers=None):
    path = CACHE / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(http_get(url, headers))
    return json.loads(path.read_text())

def devalue_unflatten(array):
    """SvelteKit's __data.json encoding: values reference each other by index."""
    memo = {}
    def hydrate(index):
        if index == -1: return None
        if index in memo: return memo[index]
        value = array[index]
        if isinstance(value, list) and not (value and isinstance(value[0], str) and value[0] in ("Date", "Set", "Map", "BigInt", "RegExp")):
            value = [hydrate(each) for each in value]
        elif isinstance(value, dict): value = {key: hydrate(each) for key, each in value.items()}
        memo[index] = value
        return value
    return hydrate(0)

VCA_PINS = {pin["id"]: pin for pin in cached_json("vca-pins.json", "https://vice-city.app/assets/leonida-map.json")["pins"]}
STREETS = cached_json("vca-streets.json", "https://vice-city.app/assets/leonida-streets.json")["s"]
_gtadb = None
def gtadb_landmark(landmark_id):
    global _gtadb
    _gtadb = _gtadb or cached_json("gtadb-landmarks.json", "https://map.gtadb.org/data/6/landmarks.json", {"Referer": "https://map.gtadb.org/"})
    return _gtadb[landmark_id]

def boss_marker(slug):
    raw = cached_json(f"boss/{slug}.json", f"https://www.gtaboss.gg/gta-6/map/{slug}/__data.json")
    node = next(n for n in raw["nodes"] if n and n.get("type") == "data" and isinstance(n["data"][0], dict) and "marker" in n["data"][0])
    return devalue_unflatten(node["data"])["marker"]

def resolve(reference):
    """'vca:<id>' | 'gtadb:<id>' | 'boss:<slug>' | 'xy:<x>,<y>' | 'about:<x>,<y>' -> (world xy, the source's own name, page link or None)."""
    kind, key = reference.split(":", 1)
    if kind == "vca":
        pin = VCA_PINS[key]; page = pin.get("pg")
        return vca_to_world(pin["x"], pin["y"]), pin["n"], page and f"https://vice-city.app/map/places/{page}"
    if kind == "gtadb":
        landmark = gtadb_landmark(key)
        return vca_to_world(landmark[1][0] / 10, landmark[1][1] / 10), landmark[0].split(",")[0], None
    if kind == "boss":
        marker = boss_marker(key)
        return tuple(marker["at"]), marker["title"], "https://www.gtaboss.gg/gta-6/map/" + key
    if kind in ("xy", "about"):
        return vca_to_world(*map(float, key.split(","))), None, None
    raise SystemExit(f"streetviews.py: unknown reference {reference!r}")

# ── PLAN: step id -> (start, [(spot, label)], start label, link override (shows every spot of a kind)) ──
JASON, RUSTY, STARLET, DELIGHTS = "vca:pl266", "vca:pl325", "vca:bsafehouse00Y", "vca:g1089608"
RAUL, DUNK, KENTON = "gtadb:L4656", "vca:g1090288", "vca:g1090289"
CAL, MOSES = ("vca:pl848", "Cal's house"), ("vca:g1090285", "Moses' garage")
ANTIQUES, PENTHOUSE = "xy:-685,16.5", "vca:bgym015"
JACK, BAYSIDE = "gtadb:L172", "vca:bsafehouse002"
AUTO_WORLD, TYRONE, YASMANI = "vca:g1090284", "vca:g1090287", "vca:g1090286"
SPEEDSHOP, AJAX = "vca:pl2402", "vca:pl1869"
KOLT_LOOP = [("vca:g1091955", "Brooks Boatworks"), ("vca:g1091959", "June Warehouse"), ("vca:g1091958", "Stash House"), ("vca:g1091957", "La Cascara Motel"),
             ("vca:g1091956", "Kingpin Bowling")]
SAN4SAN_LOOP = [("vca:g1091970", "Sound4Sound Studio"), ("vca:g1091968", "La Perle Trap House"), ("vca:g1091972", "Sneaker Trade"),
                ("vca:g1091969", "JanJak's Garage"), ("vca:g1091971", "Parlor Apartments")]
PLAN = {
    "ch1-gear-up": ("vca:g1090009", [], "Chuck's Tackle & Shot (Ammu-Nation)", None),
    "just-a-scratch": ("vca:pl3492", [], "Coastal Auto Care (Joey)", None),
    "pipework": ("vca:pl1018", [], "Mandy's house", None),
    "feng-shui": (JASON, [], "Jason's house", None),
    "homecoming-errands": (JASON, [("vca:pl762", "Mini Mart (groceries)"), ("xy:-293.9,-634.9", "Flower stand"), ("vca:g1090176", "The Siren's Chest"), ("vca:pl334", "Barnacle Beauties"),
                                    ("vca:g1091526", "Manatee's Rest (Andy)")], "Jason's house", None),
    "coming-home": ("vca:blandmark006", [(RUSTY, "The Rusty Anchor")], "Hamlet Correctional Facility", None),
    "buck-me": ("vca:pl3267", [], "Fleeca, Key Lento", None),
    "balcony-meditation": (JASON, [], "Jason's house", None),
    "ring-the-bell": (RUSTY, [CAL], "The Rusty Anchor", None),
    "building-a-life": (JASON, [], "Jason's house", None),
    "shirley": ("vca:pl3044", [("vca:g1090282", "Three Sheets Liquor"), ("vca:pl505", "Peggy's house")], "Shirley's house", None),
    "exotic-parrot": ("vca:bsafe061", [], "Stash behind Three Sheets Liquor", None),
    "lookout-tower": ("vca:g1091637", [], "Badger R&D tower (rifle + parachute)", None),
    "spy-boat": ("vca:owaink-curiosity-036", [("vca:g1099355", "Smaller wreck (Smuggler Gorse 425)")], "Spy-boat wreck", None),
    "kirk-1": ("vca:beasteregg162", [("vca:vskeeters", "Kirk's flyer (Skeeter's)"), ("xy:-383.3,-340.8", "Kirk's truck"), ("vca:brandomevent059", "First effigy"),
                                         ("vca:brandomevent056", "Second effigy"), ("vca:brandomevent055", "Third effigy")], "Kirk's flyer (Rusty Anchor)", None),
    "kenton-early": (KENTON, [("vca:g1098975", "Ética Laxa wreck"), ("vca:g1098976", "de la Noche wreck"), ("vca:g1098978", "Lujuriosa wreck")], "Kenton's beach shop", None),
    "kingfisher-ops-ch1": (None, [("vca:g1091954", "Fishing Shacks"), ("vca:bgangoperation00Y", "Manatee Motel"),
                                  ("vca:g1091952", "Sunrise RV Park")], None, None),
    "jason-house-reads": (JASON, [], "Jason's house", None),
    "don-gone": ("vca:g1090295", [], "Donnie's trailer", None),
    "donnies-lost-drugs": (None, [("vca:bhiddenpackage114", "Donnie's sunken boat"), ("vca:pl4395", "Brian's lockup")], None, None),
    "tourist-trap": ("xy:-341.8,-683.4", [("vca:pl625", "Grassrivers Visitor Center"), ("about:-259.8,-466.4", "Dock"), CAL], "Lucia, south end of Key Lento", None),
    "home-sweet-home": (JASON, [], "Jason's house", None),
    "discharge-time": ("vca:bhospital00Y", [], "Vice City Hospital, Rockridge", None),
    "whats-in-the-bag": (STARLET, [], "Starlet Motel", None),
    "overnight-charges": (STARLET, [], "Starlet Motel reception", None),
    "just-moved-in": ("vca:g1090182", [], "Alpha convenience store", None),
    "play-nurse": (STARLET, [], "Starlet Motel", None),
    "lucia-errands-ch2": (None, [("vca:g1091299", "Pearl House salon"), ("vca:g1091265", "Bargain World"), ("vca:pl2413", "Gellhorn Outfitters")], None, None),
    "moses-intro": ("vca:g1090285", [], "Moses' garage", None),
    "daily-driver": ("vca:pl968", [MOSES], "Old Traders Union building", None),
    "alvan-start": ("vca:bsidemission032", [("vca:brandomevent722", "Abandoned warehouse (north of Moses)"), ("vca:beasteregg2Y1", "Junkyard (pink car)"),
                                                ("vca:brandomevent462", "Trailer by the water tower"), ("vca:brandomevent716", "Sunken car")], "Missing-person posters, Starlet reception", None),
    "behind-on-payments": (STARLET, [], "Starlet Motel reception", None),
    "coffee-break": (STARLET, [], "Starlet Motel", None),
    "impounded-vehicle": ("vca:bpolicestation014", [], "Port Gellhorn impound lot", None),
    "avery-pawn": ("vca:g1090175", [(DUNK, "Dunk's trailer")], "Avery Pawn", None),
    "kingpin-ch2": ("vca:g1091956", [("vca:g1091955", "Brooks Boatworks (Kolt loop)")], "Kingpin Bowling", None),
    "bret-intro": ("vca:g1090291", [], "Killtelligence Provisions (Bret)", None),
    "wyman-dominator": (STARLET, [], "Starlet Motel parking lot", None),
    "motel-sweep": (STARLET, [], "Starlet Motel", None),
    "afternoon-delight": (DELIGHTS, [], "Delights Cabaret", None),
    "checking-out": (STARLET, [], "Starlet Motel", None),
    "car-service": ("vca:g1091979", [("vca:g1090284", "Leonida Auto World (Randy)")], "Slator Towing (chop shop)", None),
    "pre-heist": (RAUL, [], "Raul's planning room", None),
    "photo-shoot": ("vca:pl245", [("about:-92.3,88.8", "Under the highway, by Lock'N'Store")], "The Borough Condominiums (roof)", None),
    "ocean-beach": (BAYSIDE, [("vca:bsafehouse003", "Y Hotel, Room 701")], "Bayside Apartments 201", None),
    "pool-day": ("vca:bsafehouse003", [], "Y Hotel", None),
    "company-cars": ("vca:pl702", [("vca:bsafehouse003", "Y Hotel")], "Status Auto Imports", None),
    "bad-driver": ("vca:pl3398", [("vca:blandmark093", "Lost Haven Cemetery")], "Jacob's Tavern", None),
    "sunset-prep": ("vca:pl16", [], "Y Hotel front desk", None),
    "eddie": ("gtadb:L150", [], "Heathcliff Heights", None),
    "power-play": ("gtadb:L1707", [], "Vice-Dale Water & Sewer (Kordell)", None),
    "vaults": ("vca:pl1141", [(YASMANI, "Yasmani's smoke shop"), ("vca:g1090134", "Lombank, Downtown"), ("vca:g1090137", "Lombank, Ocean Beach (1)"), ("vca:g1090138", "Lombank, Ocean Beach (2)")], "Café Orquídea", None),
    "randy-late": ("vca:bvehiclerequest022", [("vca:g1091082", "Waxman Island ferry"), ("vca:g1091083", "Dalton Island ferry dock"), (AUTO_WORLD, "Leonida Auto World")], "Dalton Island Club (SPA SPLENDIDO arch)", None),
    # xy: starts below are read off the pause maps in PowerPyx's walkthroughs
    "lost-drugs": (None, [("vca:ohidden-package-252", "Recreation Area (package in the tree)"), ("xy:-378.3,-493.7", "Burned Houses"), ("about:-325.7,-412.2", "Pelican Valley"),
                          ("vca:pl5225", "Thorpe Adventures"), ("vca:g1090295", "Donnie's trailer")], None, None),
    "ch1-checklist": (JASON, [("vca:g1089982", "Cash machine"), ("vca:g1090009", "Chuck's Tackle & Shot"), ("vca:brandomevent044", "Yard sale")], "Jason's house", None),
    "dubious-1": ("vca:bsafehouse002", [(ANTIQUES, "Evelyn Andrews Antiques")], "Bayside Apartments 201 (closet)", None),
    "andy": ("vca:bhiddenpackage221", [], "Andy's house", None),
    "gang-starter": (None, KOLT_LOOP + SAN4SAN_LOOP, None, None),
    "babysitting": ("xy:66.4,36.5", [("vca:bnightclub005", "The Vault"), ("vca:g1090337", "Vice Civic Center")], "Andrés' mansion, Starfish Island", None),
    "bird": (PENTHOUSE, [("vca:bhelipad007", "Coast Guard base"), ("xy:1.7,52.1", "Admiral Causeway Bridge"), ("vca:blandmark014", "Mile Zero Air Station")], "Penthouse, Pegassi Residences", None),
    # every place a quest sends you to that a map lists, in the order you go there
    "wtvc": (JACK, [(BAYSIDE, "Bayside Apartments 201")], "Jack of Hearts", None),
    "bayside-sweep": (BAYSIDE, [("vca:g1096677", "Del Rio Boulevard Garage")], "Bayside Apartments 201", None),
    "caught-slipping": (BAYSIDE, [("vca:pl1540", "Big House Storage")], "Bayside Apartments 201", None),
    "clonin-keys": ("vca:pl54", [("vca:g1091163", "Granforma Zorrusso"), (AUTO_WORLD, "Leonida Auto World (Randy)")], "Hathaway Apartments", None),
    "randy": (AUTO_WORLD, [
        ("vca:bvehiclerequest002", "Pegassi Tempesta"),
        ("vca:bvehiclerequest006", "Pegassi Vitello"),
        ("vca:bvehiclerequest004", "Ascot Paragon"),
        ("vca:bvehiclerequest011", "Pegassi '96 Infernus"),
        ("vca:bvehiclerequest012", "Invetero Coquette D10"),
        ("vca:bvehiclerequest01Y", "Granforma Zorrusso"),
        ("vca:bvehiclerequest013", "Bravado Banshee"),
        ("vca:bvehiclerequest015", "Piccia Furia"),
        ("vca:bvehiclerequest016", "Bravado Gauntlet Hellfire"),
        ("vca:bvehiclerequest019", "Benefactor Dubsta"),
        ("vca:bvehiclerequest022", "Truffade Thrax"),
        ("vca:bvehiclerequest02Y", "Declasse Mamba GT"),
        ("vca:bvehiclerequest020", "Grotti Itali RSX"),
        ("vca:bvehiclerequest021", "Pfister Growler"),
        ("vca:bvehiclerequest023", "Buckingham Windsor Drop"),
        ("vca:bvehiclerequest025", "Buckingham Jubilee"),
        ("vca:bvehiclerequest026", "Pegassi Toros"),
        ("vca:bvehiclerequest029", "Ocelot Jugular"),
        ("vca:bvehiclerequest024", "Gallivanter Baller ST-D"),
    ], "Leonida Auto World (Randy)", None),
    "ride-or-die": (JACK, [("vca:g1091222", "Eris flagship store"), ("vca:pl187", "Arena lot"), (SPEEDSHOP, "Stockyard Speedshop")], "Jack of Hearts", None),
    "security-expert": ("vca:pl1235", [(RAUL, "Raul's planning room")], "Lake Bonner, Waning Sands", None),
    "company-property": ("vca:pl4719", [("vca:bpublictransport016", "Southpoint Airfield")], "Skeeter's bar", None),
    "safe-word": (RAUL, [("vca:pl2018", "Gil's mansion")], "Raul's planning room", None),
    "bricked-up": ("vca:pl193", [(JACK, "Jack of Hearts")], "Venture Apartments", None),
    "final-flush": (None, [("vca:brandomevent603", "#NOFLUSHERS QR code"), ("vca:brandomevent1Y9", "#NOFLUSHERS QR code"), ("vca:g1090263", "Frank's Waffles"), ("vca:byellowlootboxY36", "Sewage plant, Gloriana Key")], None, None),
    "retro-portal": ("vca:vtower", [
        ("vca:v01", "Substation L, Downtown"),
        ("vca:v02", "Substation IF, Balsero"),
        ("vca:v03", "Substation EI, Key Lento"),
        ("vca:v04", "Substation S, Vice Beach"),
        ("vca:v05", "Substation P, North Vice City"),
        ("vca:v06", "Substation A, Port Gellhorn"),
        ("vca:v07", "Substation SS, Hamlet"),
        ("vca:v08", "Substation IN, Gloriana Key"),
        ("vca:v09", "Substation G, Hamlet"),
        ("vca:v10", "Substation ME, Port Gellhorn"),
        ("vca:v11", "Substation B, Hamlet"),
        ("vca:v12", "Substation Y, Breakwater Quarry"),
        ("vca:vreactor", "Reactor 2, Turtle Head"),
    ], "Badger R&D radio tower", None),
    "russo": ("vca:bstrangers012", [("gtadb:L2300", "José's apartment"), ("vca:beasteregg151", "Bunker 1, Sharktooth Island"), ("vca:vpine", "Bunker 2, west of Big Pine")], "José Bermúdez", None),
    "sinfrontera": ("gtadb:L3211", [], "Sinfrontera National Bank", None),
    "making-gainz": (RAUL, [(AJAX, "Ajax Gym")], "Raul's planning room", None),
    "end-of-road": ("vca:strailer2005", [(PENTHOUSE, "Penthouse, Pegassi Residences"), CAL, ("about:-364.8,-696.6", "Bridge towards Fleming Key")], "Brian's Hangar", None),
    "hyde": ("vca:brandomevent047", [("vca:brandomevent202", "Hyde Island, east shore")], "Hyde Island", None),
    # every other stop under Where: xy:/about: read off the pause maps in PowerPyx's walkthroughs
    "prologue": ("vca:blandmark006", [("gtadb:L6315", "Payday Loans, Little Cuba (flashback)")], "Hamlet Correctional Facility", None),
    "gone-fishing": (None, [("vca:bsafe103", "Kingfishers camp (Sunrise RV Park)"), ("vca:pl326", "Brian's Marina")], None, None),
    "lab-fees": ("xy:-296,-635.5", [("vca:pl4395", "Brian's lockup")], "Gift shop, Key Lento", None),
    "unwanted-attention": ("xy:-150,-476", [("gtadb:L5248", "Police impound"), ("vca:g1090611", "Pay 'n' Spray, Hamlet"), ("xy:-235.7,-339.3", "Brian's garage")], "Cal, beach north of Key Lento", None),
    "hey-arnold": ("vca:g1091530", [("xy:-311.1,-650.2", "Liquor store (Cal)"), ("about:-448.4,-691.5", "Maroon Key")], "Crastenburg Hotel poolside bar", None),
    "island-dreams": (KENTON, [("about:-52.8,-537.7", "Shipwreck dive")], "Kenton's beach shop", None),
    "clean-up-donnie": ("xy:-329.7,-360.2", [("xy:-327.6,-383.2", "Downriver shack"), ("vca:g1090295", "Donnie's trailer")], "Fishing spot, southwest of Hamlet", None),
    "down-to-earth": ("vca:pl326", [("about:-790,-176", "Bobcat Bay"), ("about:-616.1,-185.4", "First drop"), ("about:-475.2,-284.2", "Second drop"), ("about:-457.9,-426", "Third drop"),
                                    (JASON, "Jason's house (shed)")], "Brian's Marina", None),
    "day-release": (RUSTY, [("vca:beasteregg29Y", "Mattia's yacht"), ("vca:pl223", "Rico Huxley Hotels"), ("vca:pl190", "NINE1NINE nightclub")], "The Rusty Anchor", None),
    "clock-out": ("vca:pl761", [(JASON, "Home (Jason's house)")], "Key Lento Community Center", None),
    "clear-skies": ("vca:bpublictransport034", [("vca:bbar014", "Chicky's Tiki Bar (Brian)"), ("vca:bpublictransport016", "Southpoint Airfield (swamp airstrip)"), ("vca:pl1561", "Henry J Edwards Airport (NW airstrip)"), ("about:-434.3,-325.3", "Shore east of Watson Bay")], "Sherwin Boatworks seaplane, Southwind", None),
    "swamped": ("vca:pl326", [("xy:-494.1,-175.3", "Kingfishers camp")], "Brian's Marina", None),
    "recalibration": (JASON, [("xy:-311.1,-649.4", "Liquor store (six-pack)"), ("about:-191.6,-600.2", "Fishing spot"), CAL], "Jason's house", None),
    "ambulance-chaser": (STARLET, [("xy:-505.5,363.2", "Barn"), ("xy:-384.8,217.3", "Ambulance crash")], "Starlet Motel", None),
    "girls-trip": (STARLET, [(DELIGHTS, "Delights Cabaret"), (DUNK, "Dunk's trailer"), ("xy:-639,447.2", "Boatyard"), ("xy:-622.6,428", "Car wash")], "Starlet Motel", None),
    "kyle-farm": (STARLET, [("xy:-403.7,404.5", "Airstrip, McKittrick Farm"), ("vca:g1091966", "Gang compound (Farm Fix)")], "'Pilot Wanted' flyer, Starlet Motel", None),
    "slam-dunk": (DUNK, [("xy:-658.1,420.3", "Kolts compound at the docks"), ("xy:-748,327.4", "Wild Hog airstrip")], "Dunk's trailer", None),
    "breakfast-run": (STARLET, [("vca:pl310", "Hank's Waffles (the diner)"), ("vca:g1090271", "Uncle Jack's Liquor"), ("vca:g1090270", "Ambrosia Liquors (last robbery)")], "Starlet Motel", None),
    "billy-ch2": ("vca:pl512", [("xy:-640.1,390.2", "Armored-truck job (meet Billy)")], "Thrillbilly Mud Club", None),
    "dealers-choice": (JACK, [(TYRONE, "Tyrone's complex"), ("xy:-77.4,117.2", "Deal"), ("xy:-166.8,-208.4", "Pawn shop, Southside")], "Jack of Hearts", None),
    "mami": ("vca:g1091405", [("xy:-289.1,-332.9", "Run-down house, Hamlet"), ("vca:pl5101", "Mia's office, Hamlet")], "Los Bollos, Peacock Bay", None),
    "boobie-time": (JACK, [("xy:-80.5,97.1", "First pickup"), ("xy:-107.8,77.4", "Second pickup"), ("xy:-151.8,24.8", "River club"), (YASMANI, "Tropik Haze (Yasmani)")], "Jack of Hearts", None),
    "kitty": (TYRONE, [("xy:-126.5,83.1", "Charles's apartment"), ("xy:-111.3,146.2", "Homeless camp")], "Tyrone's complex", None),
    "heders": (BAYSIDE, [("xy:151.5,134.2", "Rooftop bar"), ("vca:bstandoutvehicle276", "SCOOP container, Port Vice City"), ("xy:-130.3,124.5", "Northern lockup")], "Bayside Apartments 201", None),
    "bumper": ("vca:bbar026", [("vca:g1090622", "Euroform Automotive"), ("xy:-132.8,-42.6", "Race start")], "El Rincon Notorio (Yago)", None),
    "slre": ("vca:pl5101", [("gtadb:L365", "Hamlet Homewares"), ("xy:-248,-318.9", "First property"), ("xy:-278.7,-354.8", "Second property"), ("xy:-267,-319.6", "Last property")], "Mia's office (Caminos Associates)", None),
    "dubious-23": (ANTIQUES, [("xy:-734.6,65.8", "Maryam's house (the chase)")], "Evelyn Andrews Antiques", None),
    "top-billing": (JACK, [("vca:pl3002", "Peewees"), ("xy:-135.6,-72", "House party")], "Jack of Hearts", None),
    "first-impressions": ("about:43,20.5", [("vca:g1090139", "Fleeca, south Ocean Beach"), ("xy:26.2,119.1", "Rialto Islands"), (BAYSIDE, "Bayside Apartments 201")], "Garage, Waxman Island", None),
    "crosstown-traffic": ("vca:g1091426", [("xy:-104.2,163", "Boatyard (Jason)"), ("xy:-57.3,75.3", "Metro station")], "Courtyard Bar (Lucia)", None),
    "credit-check": (None, [("vca:pl1781", "Vice Vinyl (gate intercom nearby)"), ("vca:bbank001", "Fleeca, Washington Beach"), ("vca:bbank015", "Fleeca, Ocean Beach (North)"),
                            ("vca:g1090139", "Fleeca, Ocean Beach (South)"), (BAYSIDE, "Bayside Apartments 201")], None, None),
    "audacity": ("vca:brandomevent071", [("xy:-107.2,149.6", "La Perle garage"), ("vca:pl442", "Peacock Bay condos"), ("vca:pl461", "Neo Paloma Apartments (launch party)")], "Papa Audacity's tent", None),
    "missing-link": ("vca:pl4585", [("about:-529,-292", "Cockfight warehouse"), ("xy:42.1,143.9", "Alligator pool")], "Sloppy Molly's", None),
    "brother": ("vca:bbar026", [("xy:-277.4,66", "Market deal")], "El Rincon Notorio", None),
    "cooties": ("xy:-62.6,96.7", [("vca:g1091970", "Sound4Sound Studio")], "Music video shoot, Crosstown", None),
    "hidden-charges": (RAUL, [("xy:-71.9,-12.6", "Alley garage (east tower above it)"), ("xy:-74.2,-39.8", "South tower (Banner Hotel)"), ("xy:-84.3,-12.3", "West tower")], "Raul's planning room", None),
    "kenton": (KENTON, [("vca:g1098975", "Ética Laxa wreck"), ("vca:g1098976", "de la Noche wreck"), ("vca:g1098978", "Lujuriosa wreck"), ("vca:g1098977", "Cinco Torres wreck"),
                        ("vca:g1098979", "Santa Sierra wreck"), ("vca:g1098980", "del Ocio wreck"), ("vca:g1098981", "Belpoint Strait wreck"), ("about:-189.2,-501", "Cargo ship")], "Kenton's shop", None),
    "leftovers": ("vca:g1090285", [("vca:g1090291", "Killtelligence Provisions"), ("vca:pl3748", "Cottonmouth Lake"), (STARLET, "Starlet Motel")], "Moses' garage", None),
    "cartel-heist": (RAUL, [("xy:-80.8,9.9", "Detonation spot, Downtown"), ("gtadb:L3211", "Sinfrontera National Bank")], "Raul's planning room", None),
    "heavy-lifting": ("vca:pl1540", [("xy:59.5,368.6", "Raul's houseboat"), (AJAX, "Ajax Gym"), ("vca:pl240", "Grand Majestic Aparthotel")], "Big House Storage", None),
    "party-hard": (None, [("about:-276,5.7", "Private terminal, VCIA"), ("xy:-117.4,-0.2", "Little Cuba store"), ("vca:pl208", "Megamundo HQ")], None, None),
    "pilot-pete": ("vca:pl1566", [("vca:pl1554", "Wild Hog Airfield"), ("vca:bpublictransport016", "Southpoint Airfield"), ("about:-398.5,157.6", "First seaplane drop"),
                                  ("about:-550.7,-197.7", "Second seaplane drop"), ("about:-844.1,101.1", "Third seaplane drop"), ("vca:pl4798", "Avery Allen & Co.")], "Sundown Private Airfield", None),
    "shayna": ("vca:blandmark006", [("xy:-186.8,-207.9", "Raph's house, Southside")], "Hamlet Correctional Facility", None),
    "too-much-baggage": ("xy:-190.2,-55.2", [("xy:-210.9,-123.9", "Andrea's office"), ("xy:-235.2,-82.9", "Baggage tug drop-off")], "VCIA guard gate", None),
    "watch-it": ("vca:pl5238", [("vca:g1089764", "Cruda garage"), ("vca:pl4838", "Nola, Ocean Beach"), ("vca:g1096694", "Doight d'Or hotel (VYB)")], "Caliber Watches & Jewelry", None),
    "amateur-hour": (AJAX, [("xy:152.8,207.4", "Washington Island"), ("vca:pl1015", "Muscle Sands gym"), ("about:195,74", "Shore Court alley"), ("about:180.2,4.5", "Lot behind ¡Superprecios!"),
                            ("vca:pl2189", "Lickety Split ice cream")], "Ajax Gym", None),
    "dirty-work": (RAUL, [("vca:pl3057", "Velvet Palm Executive Motel"), ("xy:146.3,175.1", "Ajax rooftop pool"), (JACK, "Jack of Hearts"), ("vca:beasteregg036", "Dante Fresh's mansion")], "Raul's planning room", None),
    "childs-play": ("vca:pl208", [("xy:-342.4,-125.7", "Quarry")], "Megamundo HQ", None),
    "prep-missions": (None, [("vca:bparkinggarage007", "Fig St garage (Close Surveillance)"), ("vca:pl3075", "The Calique (Close Surveillance)"), (AJAX, "Alley by Ajax Gym"), (RAUL, "Raul's planning room"), ("xy:-174.3,-91.7", "VCIA security gate (Delivery Method)"), ("xy:-115.8,120.1", "Cage fight (Team Building)"),
                             ("vca:pl3081", "Riverbank bar, Little Cuba"), ("xy:-329,4.8", "Catering lot (Fully Catered)"), ("about:-125,90", "Truck drop-off, Rockridge")], None, None),
    "vcia-takedown": (RAUL, [("xy:-236,-93.3", "VCIA terminal"), ("xy:-202.6,-122.6", "Cargo plane"), ("about:55.6,-14", "Catalan Bay")], "Raul's planning room", None),
    "sunset": ("vca:pl16", [("vca:pl120", "Marina (Raul's houseboat)"), ("vca:pl2451", "Cash For Scrap, Southside"), ("vca:bhiddenpackage030", "Aqua Stadium"), ("vca:pl1540", "Big House Storage"), (PENTHOUSE, "Penthouse, Pegassi Residences")], "Y Vice City (front desk)", None),
    "doggie": (PENTHOUSE, [("vca:bhelipad05Y", "Cruise ship"), ("vca:g1091094", "Penthouse garage"), ("vca:pl96", "St. Vitus Medical Center")], "Penthouse, Pegassi Residences", None),
    "savage-glory": (PENTHOUSE, [("xy:1.7,52.1", "Admiral Causeway Bridge"), ("vca:bhelipad007", "Coast Guard base")], "Penthouse, Pegassi Residences", None),
    "protective-custody": ("vca:pl1652", [(PENTHOUSE, "Penthouse, Pegassi Residences"), ("vca:pl486", "Panos Plaza"), ("vca:pl3252", "Hamlet Police Department"), ("xy:-263.9,-345.9", "Yards and warehouse, Hamlet")], "Abe's office (Lucretia Law Group)", None),
    "go-fishing-shacks": ("vca:g1091954", [], "Fishing Shacks", None),
    "go-manatee": ("vca:bgangoperation00Y", [], "Manatee Motel", None),
    "go-sunrise-rv": ("vca:g1091952", [], "Sunrise RV Park", None),
    "go-brooks": ("vca:g1091955", [], "Brooks Boatworks", None),
    "go-june": ("vca:g1091959", [], "June Warehouse", None),
    "go-kolt-stash": ("vca:g1091958", [], "Kolt Stash House", None),
    "go-la-cascara": ("vca:g1091957", [], "La Cascara Motel", None),
    "go-kingpin-gang": ("vca:g1091956", [], "Kingpin Bowling", None),
    "go-nova": ("vca:g1091960", [], "Nova Auto Junkyard", None),
    "go-m7-weed": ("vca:g1091961", [], "M7 Weed Grow", None),
    "go-palmer": ("vca:g1091962", [], "Palmer Fishing Warehouse", None),
    "go-watson-safehouse": ("vca:g1091963", [], "Watson Bay Safehouse", None),
    "go-irons": ("vca:g1091965", [], "Irons Building Supply", None),
    "go-hog-stars": ("vca:g1091964", [], "Hog Stars Garage", None),
    "go-thirsty-wolf": ("vca:g1091967", [], "Biker Hideout", None),
    "go-farm-fix": ("vca:g1091966", [], "Farm Fix Meth Lab", None),
    "go-sound4sound": ("vca:g1091970", [], "Sound4Sound Studio", None),
    "go-laperle-trap": ("vca:g1091968", [], "La Perle trap house", None),
    "go-sneaker": ("vca:g1091972", [], "Illegal Sneaker Trade", None),
    "go-janjak": ("vca:g1091969", [], "JanJak’s Garage", None),
    "go-parlor": ("vca:g1091971", [], "Parlor Apartments", None),
    "go-kamar": ("vca:g1091973", [], "Kamar Devon Community Center", None),
    "go-southside-trap": ("vca:g1091974", [], "Southside trap house", None),
    "go-saber-facility": ("vca:g1091977", [], "Saber Shipping Facility", None),
    "go-saber-yard": ("vca:g1091976", [], "Saber Shipping Yard", None),
    "go-casa-guardia": ("vca:g1091978", [], "Casa Guardia", None),
    "go-exotic": ("vca:g1091987", [], "Exotic Animals Front", None),
    "go-mill-station": ("vca:g1091986", [], "Mill Station Radar Base", None),
    "go-industrial-weed": ("vca:g1091981", [], "Industrial Weed Grow", None),
    "go-slator": ("vca:g1091979", [], "Slator Towing Inc", None),
    "go-leonida-carrier": ("vca:g1091982", [], "Leonida Carrier Warehouse", None),
    "go-cigar": ("vca:g1091990", [], "Cigar Import Front", None),
    "go-chatfield": ("vca:g1091985", [], "Chatfield Storage & Logistics", None),
    "go-ocean-lab": ("vca:g1091991", [], "Ocean Beach Lab", None),
    "go-vespucci": ("vca:g1091980", [], "Vespucci Mansion", None),
    "go-gas-meth": ("vca:g1091984", [], "Gas Station Meth Front", None),
    "go-walker-farm": ("vca:g1091989", [], "Walker Farm", None),
    "go-backroom-weed": ("vca:g1091983", [], "Backroom Weed Front", None),
    "go-carter": ("vca:g1091988", [], "Carter Mining Boathouse", None),
    "apollo": ("vca:pl2453", [], "Apollo Aggregates", None),
    "dunk-tips": (STARLET, [("xy:-641.6,274.5", "Scattered Pines"), ("xy:-677,378", "Lost Vista"), (DUNK, "Dunk's trailer (sell here)")], "Starlet Motel", None),
    "playlists": (None, [("vca:g1091345", "Aunt Zola's"), ("vca:g1091305", "Twa Ponya Tattoo"), ("vca:oclothing-012", "Drip Drops"), (JACK, "Jack of Hearts"), ("vca:bnightclub005", "The Vault")], None, None),
}

# ── STOPS: step id -> the places each line under Where sends you to, line by line: 0 = the start, n = the nth spot, a name = its
# exact spot isn't known yet, [] = not a place. Only where the lines and the places don't match one to one ──
STOPS = {
    "gone-fishing": [[], [1], [2]], "down-to-earth": [[0], [1], [2, 3, 4], [5]], "prologue": [[0], [1], ["Coffee shop"]], "recalibration": [[0], [1], [3], [2], [3]], "kirk-1": [[0], [1], [2], [3, 4, 5]],
    "swamped": [[0], [1], []], "don-gone": [[0], [], []], "home-sweet-home": [[0], []], "discharge-time": [[0], []],
    "girls-trip": [[0], [1], [2], [3], [4], [2]], "kyle-farm": [[0], [1], [2], [1]], "slam-dunk": [[0], [1], [2], [0]], "checking-out": [[0], [0], []],
    "street-race": [[0], []], "boobie-time": [[0], [1, 2], [3], [4]], "heders": [[], [0], [1], [2], [3]], "bumper": [[0], [1], [2], []], "jewelry": [[0], [1, 2, 3]],
    "slre": [[0], [1], [2, 3, 4]], "dubious-23": [[0], ["Motel next door"], [1]], "caught-slipping": [[0], [], [1]], "crosstown-traffic": [[0], [1], [], [2], []],
    "credit-check": [[1], [2, 3, 4], [5]], "race-yago": [[0], [], []], "audacity": [[0], [1], [2], [], [3]], "company-property": [[0], [1], [], []],
    "safe-word": [[0], [], [1], ["Cemetery"], [0]], "mall-rats": [[0], ["Mall jewelry store"]], "cooties": [[0], [], [], [1]], "hidden-charges": [[0], [], [1], [1, 2, 3]],
    "bricked-up": [[0], [], [1]], "gear-up": [[], [1, 2, 3, 4, 5, 6]], "final-flush": [[1, 2], [3], [4]], "ufo": [[0, 1, 2, 3, 4, 5, 6, 7], ["Radio-tower compound"]],
    "no-paws": [[0, 1, 2, 3], ["Mansion, north Starfish Island"]], "kenton": [[0], [1, 2, 3, 4, 5, 6, 7], [8]], "party-hard": [[1], [2], [3], [3]],
    "photo-shoot": [[0], [], [1]], "pilot-pete": [[0], [3, 4, 5], [1], [2], [6]], "company-cars": [[1], [0], [1]], "shayna": [[], [0], [1]],
    "childs-play": [[0], [1], [], []],
    "power-play": [[0], [], []], "vcia-takedown": [[0], [1, 2], [], [3]], "vaults": [[0], [], [], [1], [2], [3, 4]], "randy-late": [[1], [0], [2], [3]],
    "sunset": [[0], [1], [], [2], [3], [4], [5]],
    "savage-glory": [[0], [1], [], [1], [2]], "abe-150": [[0], []],
    "playlists": [[1, 2, 3, 4], [5]],
}

# ── overlays ──
LABEL_KINDS = {"place", "landmark", "gov", "leisure", "hotel", "store", "bar", "nightclub", "hospital", "police", "fire", "metro", "transport", "bank", "bigbank",
               "guns", "gym", "supermarket", "liquor", "pawn", "jewel", "jewelhi", "modshop", "spray", "airport", "golf", "marina", "safehouse", "dealer", "payday", "cafe", "food"}
GENERIC_NAMES = {"Bridge", "Mural", "Lifeguard Tower", "Welcome Sign", "Parking", "Beacon"}
KIND_RANK = {"landmark": 0, "place": 1, "gov": 1, "leisure": 1, "hotel": 1, "transport": 2, "nightclub": 2, "airport": 0, "golf": 1, "marina": 2}
PLACES = [(vca_to_world(p["x"], p["y"]), p["n"], p["k"]) for p in VCA_PINS.values()
          if p.get("k") in LABEL_KINDS and p.get("n") and p["n"] not in GENERIC_NAMES and len(p["n"]) <= 30 and "x" in p]
STREET_LINES = {name: [[vca_to_world(line[i], line[i + 1]) for i in range(0, len(line), 2)] for line in lines] for name, lines in STREETS.items()}

def fraction(cx, cy, mpp, wx, wy): return (0.5 + (wx - cx) / (CSS_W * mpp), 0.5 - (wy - cy) / (CSS_H * mpp))
def inside(f, margin=0.04): return margin <= f[0] <= 1 - margin and margin <= f[1] <= 1 - margin

def street_labels(cx, cy, mpp, avoid):
    candidates = {}
    for name, lines in STREET_LINES.items():
        base = name.replace(" North", "").replace(" South", "").replace(" East", "").replace(" West", "")
        for line in lines:
            for a, b in zip(line, line[1:]):
                fa, fb = fraction(cx, cy, mpp, *a), fraction(cx, cy, mpp, *b)
                if not (inside(fa, 0.07) and inside(fb, 0.07)): continue
                dx, dy = (fb[0] - fa[0]) * CSS_W, (fb[1] - fa[1]) * CSS_H
                length = math.hypot(dx, dy)
                if length < max(70, len(base) * 6.5) or length <= candidates.get(base, (0,))[0]: continue
                angle = math.degrees(math.atan2(dy, dx))
                if angle > 90: angle -= 180
                if angle <= -90: angle += 180
                candidates[base] = (length, ((fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2), angle)
    chosen = []
    for base, (length, middle, angle) in sorted(candidates.items(), key=lambda item: -item[1][0]):
        point = (middle[0] * CSS_W, middle[1] * CSS_H)
        if any(math.hypot(point[0] - q[0], point[1] - q[1]) < 90 for q in avoid + [c[3] for c in chosen]): continue
        chosen.append((middle, angle, base, point))
        if len(chosen) == 6: break
    return [[round(m[0], 4), round(m[1], 4), round(a, 1), n] for m, a, n, _ in chosen], [c[3] for c in chosen]

def place_labels(cx, cy, mpp, avoid, excluded_names):
    found = []
    for (wx, wy), name, kind in PLACES:
        f = fraction(cx, cy, mpp, wx, wy)
        if not inside(f, 0.06) or name in excluded_names: continue
        point = (f[0] * CSS_W, f[1] * CSS_H)
        found.append((KIND_RANK.get(kind, 3), math.hypot(point[0] - CSS_W / 2, point[1] - CSS_H / 2), f, name, point))
    chosen = []
    for rank, distance, f, name, point in sorted(found):
        if any(math.hypot(point[0] - q[0], point[1] - q[1]) < 70 for q in avoid + [c[2] for c in chosen]): continue
        if any(c[1] == name for c in chosen): continue
        chosen.append((f, name, point))
        if len(chosen) == 5: break
    # labels run right of their dot; "r" flips one left when its text would leave the image
    return [[round(f[0], 4), round(f[1], 4), n] + (["r"] if f[0] * CSS_W + 14 + len(n) * 6.9 > CSS_W - 6 else []) for f, n, _ in chosen]

def nearest_road(wx, wy, limit=70):
    best = None
    for name, lines in STREET_LINES.items():
        for line in lines:
            for (ax, ay), (bx, by) in zip(line, line[1:]):
                vx, vy = bx - ax, by - ay
                t = max(0, min(1, ((wx - ax) * vx + (wy - ay) * vy) / (vx * vx + vy * vy or 1)))
                distance = math.hypot(wx - ax - t * vx, wy - ay - t * vy)
                if distance < limit and (best is None or distance < best[0]): best = (distance, name)
    return best and best[1]

def view_for(cx, cy, mpp, focus, points, excluded_names):
    key = hashlib.sha1(f"{round(cx)}|{round(cy)}|{mpp:.2f}".encode()).hexdigest()[:10]
    marks = [[round(f[0], 4), round(f[1], 4), kind] for kind, f in ((kind, fraction(cx, cy, mpp, *xy)) for kind, xy in points) if inside(f, 0.02)]
    avoid = [(m[0] * CSS_W, m[1] * CSS_H) for m in marks]
    streets, street_points = street_labels(cx, cy, mpp, avoid)
    view = {"img": f"maps/{key}.webp", "focus": focus, "marks": marks, "streets": streets,
            "places": place_labels(cx, cy, mpp, avoid + street_points, excluded_names), "scaleM": round(CSS_W * mpp)}
    road = nearest_road(*dict(points)[focus])
    if road: view["road"] = road
    return key, (cx, cy, mpp), view

def views_for(start_xy, spots_xy, excluded_names):
    """One crop per place, centred on it; the others that fall inside it are marked too."""
    points = ([("pin", start_xy)] if start_xy else []) + [(i + 1, xy) for i, xy in enumerate(spots_xy)]
    return [view_for(xy[0], xy[1], DEFAULT_MPP, kind, points, excluded_names) for kind, xy in points]

def build(start, spots, start_label, link, stops=None):
    """-> (positions.json entry, [(crop key, crop, view)])"""
    entry, names, links, spots_xy = {}, set(filter(None, [start_label])), [], []
    start_xy = None
    if start:
        start_xy, name, start_link = resolve(start); names |= {name} - {None}; links.append(start_link)
        entry["pos"], entry["label"] = world_to_poster(*start_xy), start_label
    for reference, label in spots:
        xy, name, spot_link = resolve(reference); names |= {name, label} - {None}; links.append(spot_link); spots_xy.append(xy)
        entry.setdefault("spots", []).append(world_to_poster(*xy) + [label])
    if link or links[0]: entry["link"] = link or links[0]
    if link: entry["linkAll"] = True
    if stops: entry["stops"] = stops
    references = [start or ""] + [reference for reference, _ in spots]
    approximate = [place for place, reference in enumerate(references) if reference.startswith("about:")]
    if approximate: entry["approx"] = approximate
    return entry, views_for(start_xy, spots_xy, names)

# ── tiles: a minimal PMTiles v3 reader over HTTP ranges, each tile cached as a file ──
class Tiles:
    def __init__(self):
        (CACHE / "tiles").mkdir(parents=True, exist_ok=True)
        header = self._cached_bytes("tiles/head.bin", 0, 16384)
        fields = struct.unpack_from("<QQQQQQQQ", header, 8)
        self.root = self._directory(header[fields[0]:fields[0] + fields[1]])
        self.leaves = self._cached_bytes("tiles/leaves.bin", fields[4], fields[5])
        self.data_offset, self.leaf_cache = fields[6], {}

    def _cached_bytes(self, name, start, length):
        path = CACHE / name
        if not path.exists(): path.write_bytes(http_get(TILES_URL, byte_range=(start, length)))
        return path.read_bytes()

    @staticmethod
    def _directory(raw):
        data, i = gzip.decompress(raw), 0
        def varint():
            nonlocal i
            result = shift = 0
            while True:
                byte = data[i]; i += 1; result |= (byte & 0x7F) << shift; shift += 7
                if byte < 0x80: return result
        count, ids, last = varint(), [], 0
        for _ in range(count): last += varint(); ids.append(last)
        runs = [varint() for _ in range(count)]; lengths = [varint() for _ in range(count)]; offsets = []
        for k in range(count):
            value = varint()
            offsets.append(offsets[k - 1] + lengths[k - 1] if value == 0 and k > 0 else value - 1)
        return list(zip(ids, runs, lengths, offsets))

    @staticmethod
    def _tile_id(z, x, y):
        tile_id, size = sum(4 ** t for t in range(z)), 2 ** z // 2
        while size > 0:
            rx, ry = int(x & size > 0), int(y & size > 0)
            tile_id += size * size * ((3 * rx) ^ ry)
            if ry == 0:
                if rx == 1: x, y = size - 1 - x, size - 1 - y
                x, y = y, x
            size //= 2
        return tile_id

    def _locate(self, z, x, y):
        tile_id, entries = self._tile_id(z, x, y), self.root
        for _ in range(4):
            low, high, best = 0, len(entries) - 1, None
            while low <= high:
                middle = (low + high) // 2
                if entries[middle][0] <= tile_id: best, low = entries[middle], middle + 1
                else: high = middle - 1
            if not best: return None
            first_id, run, length, offset = best
            if run == 0:
                if offset not in self.leaf_cache: self.leaf_cache[offset] = self._directory(self.leaves[offset:offset + length])
                entries = self.leaf_cache[offset]; continue
            return (offset, length) if tile_id < first_id + run else None
        return None

    def path(self, z, x, y): return CACHE / f"tiles/t_{z}_{x}_{y}.jpg"

    def prefetch(self, tiles, max_gap=48_000, max_span=3_000_000):
        """Fetch missing tiles in few merged range requests; an empty file marks a tile that doesn't exist (sea)."""
        wanted = []
        for z, x, y in set(tiles):
            if self.path(z, x, y).exists(): continue
            located = self._locate(z, x, y)
            if located is None: self.path(z, x, y).write_bytes(b""); continue
            wanted.append((*located, self.path(z, x, y)))
        groups = []
        for item in sorted(wanted):
            if groups and item[0] - sum(groups[-1][-1][:2]) <= max_gap and item[0] + item[1] - groups[-1][0][0] <= max_span: groups[-1].append(item)
            else: groups.append([item])
        for group in groups:
            start = group[0][0]; blob = http_get(TILES_URL, byte_range=(self.data_offset + start, max(o + l for o, l, _ in group) - start))
            for offset, length, path in group: path.write_bytes(blob[offset - start:offset - start + length])

def tiles_for(cx, cy, mpp):
    zoom, metres_per_device_px = 8, mpp / DEVICE_SCALE
    while zoom < 17 and 96 / 2 ** (zoom - 8) > metres_per_device_px * 1.15: zoom += 1  # tile native m/px = 96 / 2^(z-8)
    n = 2 ** (zoom - 8)
    tx, ty = (127 + (cx + 15872) / 24576) * n, (127 + (13312 - cy) / 24576) * n
    tile_m = 24576 / n; half_x, half_y = CSS_W * mpp / 2 / tile_m, CSS_H * mpp / 2 / tile_m
    return zoom, tx, ty, [(zoom, x, y) for y in range(int(ty - half_y), int(ty + half_y) + 1) for x in range(int(tx - half_x), int(tx + half_x) + 1)]

def chromium():
    candidates = [os.environ.get("STREETVIEWS_CHROME"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    for root in (os.environ.get("PLAYWRIGHT_BROWSERS_PATH"), os.path.expanduser("~/Library/Caches/ms-playwright"), os.path.expanduser("~/.cache/ms-playwright"), "/opt/pw-browsers"):
        if root: candidates += sorted(glob.glob(f"{root}/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell"), reverse=True)
    found = next((c for c in candidates if c and os.access(c, os.X_OK)), None)
    if not found: raise SystemExit("streetviews.py: no headless Chromium; install Google Chrome, run `npm run test:install`, or set STREETVIEWS_CHROME")
    return found

def render(crops, out_dir):
    """Draw each crop's tiles at 1200x750 in headless Chromium, then cwebp it to out_dir/<key>.webp (skips existing)."""
    todo = {key: crop for key, crop in crops.items() if not (out_dir / f"{key}.webp").exists()}
    if not todo: return
    tiles, browser, work = Tiles(), chromium(), CACHE / "render"
    work.mkdir(parents=True, exist_ok=True)
    tiles.prefetch([tile for crop in todo.values() for tile in tiles_for(*crop)[3]])
    width, height = int(CSS_W * DEVICE_SCALE), int(CSS_H * DEVICE_SCALE)
    for key, (cx, cy, mpp) in todo.items():
        zoom, tx, ty, needed = tiles_for(cx, cy, mpp)
        k = (24576 / 2 ** (zoom - 8) / 256) / (mpp / DEVICE_SCALE)  # device px per tile px
        images = "".join(f'<img src="file://{tiles.path(z, x, y)}" style="position:absolute;left:{(x - tx) * 256 * k + width / 2:.2f}px;top:{(y - ty) * 256 * k + height / 2:.2f}px;'
                         f'width:{256 * k + 0.7:.2f}px;height:{256 * k + 0.7:.2f}px">' for z, x, y in needed if tiles.path(z, x, y).stat().st_size)
        page, png = work / "crop.html", work / f"{key}.png"
        page.write_text(f'<html><body style="margin:0;background:#3f8fae;overflow:hidden"><div style="position:relative;width:{width}px;height:{height}px;overflow:hidden">{images}</div></body></html>')
        png.unlink(missing_ok=True)
        subprocess.run([browser, "--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1",
                        f"--user-data-dir={work / 'profile'}", f"--screenshot={png}", f"--window-size={width},{height}", "file://" + str(page)], capture_output=True, check=False)
        if not png.exists() or png.stat().st_size < 10_000: raise SystemExit(f"streetviews.py: {browser} rendered no screenshot for {key}")
        subprocess.run(["cwebp", "-quiet", "-q", str(WEBP_QUALITY), "-m", "6", str(png), "-o", str(out_dir / f"{key}.webp")], check=True)

# ── the data files: one entry per line ──
def plain_numbers(value):
    if isinstance(value, float) and value.is_integer(): return int(value)
    if isinstance(value, list): return [plain_numbers(each) for each in value]
    if isinstance(value, dict): return {key: plain_numbers(each) for key, each in value.items()}
    return value

def upsert(file_name, top_key, entries):
    """Replace or append PLAN's lines in a data file; every other line stays as it is."""
    path = DATA / file_name
    lines = path.read_text().rstrip("\n").split("\n")
    if lines[:2] != ["{", f'"{top_key}": {{'] or lines[-2:] != ["}", "}"]: raise SystemExit(f"streetviews.py: unexpected layout in {file_name}")
    before = json.loads("\n".join(lines))[top_key]
    rows = {json.loads("{" + line.rstrip(",") + "}").popitem()[0]: line.rstrip(",") for line in lines[2:-2]}
    for key, value in entries.items():
        rows[key] = f'"{key}": {json.dumps(plain_numbers(value), ensure_ascii=False, separators=(",", ":"))}'
    path.write_text("\n".join(lines[:2] + [",\n".join(rows.values()), "}", "}"]) + "\n")
    after = json.loads(path.read_text())[top_key]
    assert all(after[key] == value for key, value in before.items() if key not in entries) and all(after[key] == plain_numbers(v) for key, v in entries.items())

def main():
    positions, street_views, crops = {}, {}, {}
    for step_id, plan in PLAN.items():
        positions[step_id], views = build(*plan, STOPS.get(step_id))
        street_views[step_id] = [view for _, _, view in views]
        crops.update({key: crop for key, crop, _ in views})
    kept = json.loads((DATA / "positions.json").read_text())["positions"]  # pins from the Mac guide: only their stops come from here
    positions.update({step_id: {**kept[step_id], "stops": stops} for step_id, stops in STOPS.items() if step_id not in PLAN})
    if "--plan" in sys.argv:
        for step_id in positions: print(step_id, json.dumps(positions[step_id], ensure_ascii=False), [v["img"] for v in street_views.get(step_id, [])])
        return
    if "--verify" in sys.argv:
        problems = []
        saved_positions = json.loads((DATA / "positions.json").read_text())["positions"]
        saved_views = json.loads((DATA / "streetviews.json").read_text())["streetViews"]
        for step_id in PLAN:
            if saved_positions.get(step_id) != plain_numbers(positions[step_id]): problems.append(f"positions.json {step_id} differs from a fresh run")
            if saved_views.get(step_id) != plain_numbers(street_views[step_id]): problems.append(f"streetviews.json {step_id} differs from a fresh run")
        problems += [f"missing public/maps/{key}.webp" for key in crops if not (MAPS / f"{key}.webp").exists()]
        sample = dict(list(crops.items())[:3])
        check_dir = CACHE / "verify"; check_dir.mkdir(parents=True, exist_ok=True)
        for old in check_dir.glob("*.webp"): old.unlink()
        render(sample, check_dir)
        problems += [f"{key}.webp re-renders differently" for key in sample if (check_dir / f"{key}.webp").read_bytes() != (MAPS / f"{key}.webp").read_bytes()]
        print("\n".join(problems) or f"verify: {len(PLAN)} steps, {len(crops)} crops match a fresh run; {', '.join(sample)} re-render byte-identical")
        sys.exit(1 if problems else 0)
    render(crops, MAPS)
    upsert("positions.json", "positions", positions)
    upsert("streetviews.json", "streetViews", street_views)
    print(f"{len(PLAN)} steps, {len(crops)} crops; data files updated")

if __name__ == "__main__":
    main()
