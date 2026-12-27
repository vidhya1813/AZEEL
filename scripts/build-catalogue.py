"""Writes data/motorcycles.json.

Figures were read from the official Royal Enfield India product pages on CAPTURED.
`None` means the official page did not list the figure: the site says so, it never guesses.
Colour names are official. Hex values are AZEEL's on-screen approximations.
"""
import json, os
CAPTURED = "2026-12-27"
RE = "https://www.royalenfield.com/in/en/motorcycles/"

def c(name, tank, panel=None, stripe="#C6A15B", matte=False, engine="silver"):
    return dict(id=name.lower().replace(" ", "-"), name=name, tank=tank, panel=panel or tank, stripe=stripe, matte=matte, engine=engine)

J = dict(engine="Single cylinder, 4-stroke, air-oil cooled", cc=349, power="20.2 bhp @ 6,100 rpm", powerBhp=20.2, torque="27 Nm @ 4,000 rpm", torqueNm=27, cylinders=1)
T = dict(engine="Parallel twin, 4-stroke, SOHC, air-oil cooled", cc=648, cylinders=2, torqueNm=52.3)
S = dict(engine="Liquid-cooled single, DOHC, 4 valves", cc=452, power="40.02 PS @ 8,000 rpm", powerBhp=39.5, torque="40 Nm @ 5,500 rpm", torqueNm=40, cylinders=1, gearbox="6-speed")
L = dict(engine="Single cylinder, 4-stroke, SOHC, air-cooled", cc=443, power="25.4 bhp @ 6,250 rpm", powerBhp=25.4, torque="34 Nm @ 4,000 rpm", torqueNm=34, cylinders=1, gearbox="6-speed", compression="9.5:1")

B = []
def bike(slug, page, name, family, year_line, tagline, story, price, note, specs, colours, tyres, uses, featured=False):
    B.append(dict(slug=slug, name=name, family=family, headline=year_line, tagline=tagline, story=story,
        price=dict(low=price[0], high=price[1], basis="Ex-showroom Chennai", sourceUrl=RE + page + "/", capturedAt=CAPTURED, note=note),
        specs=specs, colours=colours, tyres=tyres, tyresListed=slug not in ('super-meteor-650', 'bullet-650'), uses=uses, featured=featured))

bike("classic-350", "classic-350", "Classic 350", "Heritage", "The shape everyone draws from memory", "A long-stroke single in its Sunday best.",
  "Teardrop tank, nacelle headlamp, deep mudguards. The Classic 350 is the outline most people picture when they hear the word motorcycle, carried by a long-stroke 349 cc single that does its best work early in the rev range.",
  (188934, 226069), None,
  dict(J, gearbox="5-speed", compression="9.5:1", bore="72 x 85.8 mm", wheelbase=1390, clearance=170, seat=805, kerb=195, fuel=13, front="300 mm disc", rear="270 mm disc", abs="Dual channel", suspF="41 mm telescopic, 130 mm travel", suspR="Twin shocks, 6-step preload"),
  [c("Redditch Red", "#7E1518", "#7E1518"), c("Madras Red", "#6D1A1E", "#141414"), c("Medallion Bronze", "#6A4527", "#1A1715"), c("Emerald", "#14392C", "#14392C"), c("Gorkha Green", "#3E4632", "#3E4632", "#8D8461", True), c("Commando Sand", "#9A835D", "#9A835D", "#3B3225", True), c("Signature White", "#DDD6C4", "#DDD6C4", "#7E1518"), c("Gun Grey", "#4A4D50", "#1B1C1E", matte=True, engine="black"), c("Stealth Black", "#101113", "#101113", "#5A4A2B", True, "black")],
  ((100, 90, 19), (120, 80, 18)), ["city", "heritage", "weekend", "touring"], True)

bike("bullet-350", "bullet-350", "Bullet 350", "Heritage", "One bench, one beat, no fuss", "The plain-spoken original.",
  "The Bullet name goes back to 1932. This one keeps the single-piece bench seat, squared side boxes and tank stripes, and pairs them with the same 349 cc long-stroke engine as its Classic sibling.",
  (166981, 211250), None,
  dict(J, gearbox=None, compression=None, wheelbase=1390, clearance=None, seat=805, kerb=None, fuel=13, front="300 mm disc", rear="270 mm disc", abs="Single or dual channel by variant", suspF="41 mm telescopic, 130 mm travel", suspR=None),
  [c("Black Gold", "#0E0E0F", "#0E0E0F", "#C79A3F", engine="black"), c("Standard Black", "#121213", "#121213", "#C9A35A"), c("Standard Maroon", "#4B1216", "#4B1216", "#C9A35A"), c("Military Black", "#17181A", "#17181A", "#17181A"), c("Battalion Black", "#1A1C1B", "#1A1C1B", "#8C7A4A")],
  ((100, 90, 19), (120, 80, 18)), ["city", "heritage", "value", "touring"])

bike("goan-classic-350", "goan-classic-350", "Goan Classic 350", "Bobber", "A Classic that stayed at the beach", "Whitewalls, ape bars and one good seat.",
  "Take the Classic 350, cut the mudguards short, drop the saddle to 750 mm and raise the bars. The result is a factory bobber with whitewall tubeless tyres and very little interest in being on time.",
  (227114, 230012), None,
  dict(J, gearbox="5-speed", compression="9.5:1", wheelbase=1400, clearance=170, seat=750, kerb=197, fuel=13, front="300 mm disc", rear="270 mm disc", abs="Dual channel", suspF="41 mm telescopic, 130 mm travel", suspR=None),
  [c("Trip Teal", "#1C6A6E", "#1C6A6E", "#E2C98F"), c("Purple Haze", "#43265A", "#43265A", "#D8B56A", engine="black"), c("Rave Red", "#8C1B22", "#8C1B22", "#E2C98F"), c("Shack Black", "#111214", "#111214", "#B08A45", engine="black")],
  ((100, 90, 19), (130, 90, 16)), ["city", "style", "weekend"])

bike("classic-650", "classic-650", "Classic 650", "Heritage", "The Classic, with a second cylinder", "Same silhouette. Twice the pulse.",
  "The familiar nacelle and teardrop, built around the 648 cc parallel twin. Two peashooters, a wider engine and highway pace that the 350 was never meant to hold.",
  (364856, 379252), "The official page headline also quotes from ₹3.67 lakh.",
  dict(T, power="34.6 kW @ 7,250 rpm", powerBhp=46.4, torque="52.3 Nm @ 5,650 rpm", gearbox="6-speed", compression="9.5:1", wheelbase=1475, clearance=154, seat=800, kerb=243, fuel=14.8, front="320 mm disc", rear="300 mm disc", abs="Dual channel", suspF=None, suspR=None),
  [c("Vallam Red", "#7A171B", "#E0D7C2", "#D2AC63"), c("Bruntingthorpe Blue", "#6F8FA3", "#E0D7C2", "#D2AC63"), c("Teal", "#1F5A5C", "#1F5A5C", "#D2AC63"), c("Black Chrome", "#1A1A1C", "#0E0E0F", "#C9A35A")],
  ((100, 90, 19), (140, 70, 18)), ["highway", "heritage", "touring"], True)

bike("bullet-650", "bullet-650", "Bullet 650", "Heritage", "The old name, the big twin", "A Bullet that eats state highways.",
  "Bench seat, stripes and a nacelle headlamp, now with the 648 cc parallel twin underneath. It is the Bullet for riders whose Sunday loop crosses a district border.",
  (364856, 364856), "The page's own FAQ gives seat height as 795 mm; its specification table says 800 mm.",
  dict(T, power="34.6 kW @ 7,250 rpm", powerBhp=46.4, torque="52.3 Nm @ 5,650 rpm", gearbox="6-speed", compression="9.5:1", bore="78 x 67.8 mm", wheelbase=1480, clearance=154, seat=800, kerb=243, fuel=14.8, front="320 mm disc", rear="300 mm disc", abs="Dual channel", suspF=None, suspR=None),
  [c("Cannon Black", "#0F1011", "#0F1011", "#C99F4C"), c("Battleship Blue", "#2E4152", "#2E4152", "#D2AC63")],
  ((100, 90, 19), (140, 70, 18)), ["highway", "heritage", "touring"])

bike("hunter-350", "hunter-350", "Hunter 350", "Roadster", "Shorter, lighter, quicker on its feet", "The city one.",
  "Seventeen-inch alloys, the shortest wheelbase in the 350 family and 181 kg at the kerb. Same engine note, much smaller turning circle. The easiest way into the range.",
  (137640, 169804), None,
  dict(J, gearbox="5-speed", compression="9.5:1", wheelbase=1370, clearance=160, seat=790, kerb=181, fuel=13, front="300 mm disc", rear="270 mm disc", abs="Dual channel (base variant differs)", suspF=None, suspR=None),
  [c("Rebel Blue", "#1D3F73", "#E3DED2", "#E3DED2", engine="black"), c("London Red", "#8E1D1F", "#141416", "#E3DED2", engine="black"), c("Rio White", "#DEDAD0", "#1A1B1D", "#8E1D1F", engine="black"), c("Dapper Grey", "#6A6E72", "#1A1B1D", "#C8B27A", engine="black"), c("Moonshot White", "#E2E0DA", "#22252A", "#2C5C8E", engine="black"), c("Mumbai Yellow", "#C9971E", "#141416", "#141416", engine="black"), c("Graphite Grey", "#3E4144", "#17181A", "#C9971E", True, "black"), c("Tokyo Black", "#131416", "#131416", "#8E1D1F", engine="black"), c("Tarmac Black", "#18191B", "#18191B", "#5C5F63", True, "black"), c("Factory Black", "#111112", "#111112", "#6A6E72", True, "black")],
  ((110, 70, 17), (140, 70, 17)), ["city", "beginner", "value"], True)

bike("meteor-350", "meteor", "Meteor 350", "Cruiser", "Feet forward, horizon ahead", "A small cruiser with a long day in it.",
  "A 765 mm seat, forward-set pegs and a 15-litre tank. The Meteor 350 uses the 349 cc single for unhurried distance: Chennai to Puducherry down the coast road, and home the long way.",
  (201590, 223077), None,
  dict(J, gearbox="5-speed", compression="9.5:1", bore="72 x 85.8 mm", wheelbase=1400, clearance=170, seat=765, kerb=191, fuel=15, front="300 mm disc", rear="270 mm disc", abs="Dual channel", suspF=None, suspR=None),
  [c("Aurora Retro Green", "#4F6B57", "#4F6B57", "#E3DED2"), c("Aurora Red", "#7E1C1E", "#7E1C1E", "#E3DED2"), c("Stellar Marine Blue", "#1C3557", "#1C3557", "#C8B27A", engine="black"), c("Stellar Matt Grey", "#55585B", "#55585B", "#C8B27A", True, "black"), c("Supernova Black", "#121315", "#121315", "#B9914A", engine="black"), c("Fireball Orange", "#B5521D", "#17181A", "#B5521D", engine="black"), c("Fireball Grey", "#5D6063", "#17181A", "#B5521D", engine="black"), c("Rave Red", "#8C1B22", "#17181A", "#8C1B22", engine="black")],
  ((100, 90, 19), (140, 70, 17)), ["touring", "beginner", "highway", "short-rider"])

bike("super-meteor-650", "super-meteor-650", "Super Meteor 650", "Cruiser", "The long, low flagship", "Fifteen hundred millimetres of calm.",
  "The longest road wheelbase in the family, a 740 mm seat and the 648 cc twin with two low-slung silencers. Made for four-lane mornings.",
  (405988, 439960), "Structured data on the same page also lists ₹4,02,965 to ₹4,36,685. AZEEL shows the price printed on the page.",
  dict(T, power="47 PS @ 7,250 rpm", powerBhp=46.4, torque="52.3 Nm @ 5,650 rpm", gearbox=None, compression=None, wheelbase=1500, clearance=None, seat=740, kerb=241, fuel=15.7, front="320 mm disc", rear="300 mm disc", abs="Dual channel, switchable", suspF="43 mm upside-down, 120 mm travel", suspR="Twin shocks, 101 mm travel"),
  [c("Celestial Red", "#6F1419", "#6F1419", "#D9C08A"), c("Celestial Blue", "#29475F", "#29475F", "#D9C08A"), c("Interstellar Green", "#24453A", "#101112", "#B99A5B"), c("Interstellar Grey", "#5C6064", "#101112", "#B99A5B"), c("Astral Black", "#0F1012", "#0F1012", "#B9914A", engine="black"), c("Astral Green", "#1F3A30", "#1F3A30", "#B9914A", engine="black")],
  ((100, 90, 19), (150, 80, 16)), ["highway", "touring", "short-rider", "pillion"], True)

bike("shotgun-650", "shotgun-650", "Shotgun 650", "Bobber", "Custom-shop attitude, factory bolts", "Floating seat. Blacked-out twin.",
  "A bobber that can swap its solo saddle for a pillion seat or a rack. The 648 cc twin is finished dark and the stance is all shoulders.",
  (401002, 416139), "Structured data on the same page also lists ₹3,98,017 to ₹4,13,042. AZEEL shows the price printed on the page.",
  dict(T, power="34.6 kW @ 7,250 rpm", powerBhp=46.4, torque="52.3 Nm @ 5,650 rpm", gearbox=None, compression=None, wheelbase=1465, clearance=140, seat=795, kerb=240, fuel=13.8, front="320 mm disc", rear="300 mm disc", abs="Dual channel", suspF="Upside-down big-piston fork, 120 mm travel", suspR="Twin shocks, 90 mm travel"),
  [c("Plasma Blue", "#23568C", "#111214", "#D9DCE0", engine="black"), c("Drill Green", "#45503F", "#111214", "#B99A5B", engine="black"), c("Stencil White", "#D9D6CD", "#111214", "#B5521D", engine="black"), c("Sheet Metal Grey", "#6A6E72", "#111214", "#B99A5B", engine="black")],
  ((100, 90, 18), (150, 70, 17)), ["style", "city", "highway"])

bike("interceptor-650", "interceptor", "Interceptor 650", "Roadster", "The sixties roadster, rewound", "Wide bars, flat bench, two pipes.",
  "A quilted bench, a teardrop tank and a parallel twin with a silencer on each side. The Interceptor 650 rides like a photograph from 1965 that happens to start every morning.",
  (337909, 369137), "Structured data on the same page also lists ₹3,44,254 to ₹3,66,390. AZEEL shows the price printed on the page.",
  dict(T, power="34.9 kW @ 7,250 rpm", powerBhp=46.8, torque="52.3 Nm @ 5,150 rpm", gearbox=None, compression=None, wheelbase=1398, clearance=None, seat=None, kerb=218, fuel=13.7, front="320 mm disc", rear="240 mm disc", abs="Dual channel", suspF="41 mm telescopic, 130 mm travel", suspR=None),
  [c("Sunset Strip", "#8A1E1E", "#111112", "#D9B25F"), c("Canyon Red", "#7C191B", "#7C191B", "#E3DED2"), c("Cali Green", "#2D4A35", "#2D4A35", "#D9B25F"), c("Barcelona Blue", "#23486E", "#111112", "#E3DED2", engine="black"), c("Black Ray", "#101113", "#101113", "#B9914A", engine="black"), c("Mark 2", "#B9BABC", "#B9BABC", "#8A1E1E")],
  ((100, 90, 18), (130, 70, 18)), ["highway", "weekend", "heritage", "sport"], True)

bike("continental-gt-650", "continental-gt", "Continental GT 650", "Cafe Racer", "From one cafe to the next, promptly", "Clip-ons and a long tank.",
  "The cafe racer of the family: low bars, rear-set pegs, a sculpted long tank and the same parallel twin tuned by geometry for bends.",
  (358427, 387667), None,
  dict(T, power="34.9 kW @ 7,150 rpm", powerBhp=46.8, torque="52.3 Nm @ 5,150 rpm", gearbox="6-speed", compression=None, wheelbase=1398, clearance=174, seat=804, kerb=214, fuel=12.5, front="320 mm disc", rear="240 mm disc", abs="Dual channel", suspF=None, suspR=None),
  [c("British Racing Green", "#12372A", "#12372A", "#D9B25F"), c("Rocker Red", "#93191C", "#93191C", "#E3DED2"), c("Mr Clean", "#BFC1C4", "#BFC1C4", "#8A1E1E"), c("Apex Grey", "#5A5E62", "#17181A", "#B5521D", engine="black")],
  ((100, 90, 18), (130, 70, 18)), ["sport", "weekend", "style"])

bike("bear-650", "bear-650", "Bear 650", "Scrambler", "A desert plate and a two-into-one", "Race-number scrambler.",
  "Side number boards, a 19-inch front wheel, block-pattern tyres and a two-into-one exhaust. The Bear 650 brings the twin to roads that stop pretending to be roads.",
  (375393, 397538), "The official page headline also quotes from ₹3.78 lakh.",
  dict(T, power="47.4 PS @ 7,150 rpm", powerBhp=46.8, torque="56.5 Nm @ 5,150 rpm", torqueNm=56.5, gearbox="6-speed", compression="9.5:1", wheelbase=1460, clearance=184, seat=None, kerb=216, fuel=None, front="320 mm disc", rear="270 mm disc", abs="Dual channel, switchable", suspF="43 mm upside-down", suspR=None),
  [c("Two Four Nine", "#D8D2C2", "#1E5C45", "#C24A1E", engine="black"), c("Petrol Green", "#22504D", "#22504D", "#D9B25F", engine="black"), c("Wild Honey", "#B97C1E", "#B97C1E", "#141416", engine="black"), c("Golden Shadow", "#1B1A18", "#1B1A18", "#C79A3F", engine="black"), c("Boardwalk White", "#DDD8CB", "#DDD8CB", "#23486E", engine="black")],
  ((100, 90, 19), (140, 80, 17)), ["trail", "weekend", "style", "highway"])

bike("scram-440", "scram-440", "Scram 440", "Scrambler", "Half town, half trail", "The adventure bike's younger cousin.",
  "Himalayan bones with the screen and racks removed. A 443 cc long-stroke single, 200 mm of clearance and a 19-inch front wheel for potholes, shortcuts and bad ideas.",
  (223131, 230641), "The official page headline also quotes from ₹2.24 lakh.",
  dict(L, bore="81 x 86 mm", wheelbase=1460, clearance=200, seat=795, kerb=196, fuel=15, front="300 mm disc", rear="240 mm disc", abs="Dual channel, switchable at rear", suspF=None, suspR=None),
  [c("Force Teal", "#1E5F63", "#17181A", "#D98E2B", engine="black"), c("Force Blue", "#24507F", "#17181A", "#D9DCE0", engine="black"), c("Force Grey", "#66696C", "#17181A", "#D98E2B", engine="black"), c("Trail Green", "#465441", "#17181A", "#B9A06A", True, "black"), c("Trail Blue", "#2C4660", "#17181A", "#B9A06A", True, "black")],
  ((100, 90, 19), (120, 90, 17)), ["city", "trail", "beginner"])

bike("himalayan-440", "himalayan-440", "Himalayan 440", "Adventure", "The simple mountain goat", "Air-cooled, 21-inch, unbothered.",
  "The straightforward Himalayan: air-cooled 443 cc single, 220 mm of clearance and 34 Nm that arrives where first-gear climbs need it. From the Nilgiris upward.",
  (229000, 229000), None,
  dict(L, wheelbase=1460, clearance=220, seat=800, kerb=199, fuel=15, front="300 mm disc", rear="240 mm disc", abs="Dual channel, switchable at rear", suspF=None, suspR=None),
  [c("Mustang Brown", "#5A4030", "#5A4030", "#C9A35A", True, "black"), c("Nelong White", "#D9D7D0", "#D9D7D0", "#5A5E62", engine="black"), c("Sela Black", "#17181A", "#17181A", "#6A6E72", True, "black")],
  ((90, 90, 21), (120, 90, 17)), ["trail", "touring", "mountain", "value"])

bike("himalayan-450", "new-himalayan", "Himalayan 450", "Adventure", "Built where the road gives up", "Forty horses and a long view.",
  "The liquid-cooled 452 cc single brings four valves, six gears and 40 Nm to an adventure chassis with 230 mm of clearance and a 17-litre tank.",
  (305736, 337036), "The official page headline also quotes from ₹3.08 lakh.",
  dict(S, compression="11.5:1", wheelbase=1510, clearance=230, seat=825, kerb=196, fuel=17, front="320 mm ventilated disc", rear="270 mm ventilated disc", abs="Dual channel, switchable", suspF=None, suspR=None),
  [c("Kamet White", "#DDDBD4", "#DDDBD4", "#2B2D30", engine="black"), c("Hanle Black", "#141517", "#141517", "#C79A3F", engine="black"), c("Kaza Brown", "#6B4C35", "#6B4C35", "#D9C08A", True, "black"), c("Slate Himalayan Salt", "#55595D", "#55595D", "#C98A7A", True, "black"), c("Slate Poppy Blue", "#55595D", "#55595D", "#3C76B0", True, "black"), c("Mana Black", "#0F1011", "#0F1011", "#3A3C3F", True, "black")],
  ((90, 90, 21), (140, 80, 17)), ["mountain", "trail", "touring", "highway"], True)

bike("guerrilla-450", "guerrilla-450", "Guerrilla 450", "Roadster", "The 452 cc street fight", "Fat tyres, short temper.",
  "The liquid-cooled 452 cc single in a compact roadster on fat 17-inch rubber. At 185 kg it is the quick-witted one in the family.",
  (259498, 284498), None,
  dict(S, compression="11.5:1", wheelbase=1440, clearance=169, seat=780, kerb=185, fuel=11, front="310 mm ventilated disc", rear="270 mm ventilated disc", abs="Dual channel", suspF=None, suspR=None),
  [c("Brava Blue", "#1F4E9A", "#17181A", "#E3DED2", engine="black"), c("Apex Red", "#9A1A1E", "#17181A", "#D9DCE0", engine="black"), c("Apex Green", "#2F4D38", "#17181A", "#D9B25F", engine="black"), c("Apex Black", "#131416", "#131416", "#9A1A1E", engine="black"), c("Peix Bronze", "#6F4F36", "#17181A", "#D9C08A", True, "black"), c("Smoke Silver", "#8C8F93", "#17181A", "#C24A1E", True, "black"), c("Shadow Ash", "#4B4F4C", "#17181A", "#B9A06A", True, "black"), c("Twilight Blue", "#22314A", "#22314A", "#B5521D", engine="black")],
  ((120, 70, 17), (160, 60, 17)), ["city", "sport", "weekend"])

bike("himalayan-750", "himalayan-750", "Himalayan 750", "Adventure", "The big twin goes over the pass", "743 cc and a proper fairing.",
  "The newest and largest Himalayan: a 743 cc air-oil cooled twin with 63 Nm, twin front discs, a half fairing and a 17.8-litre tank for crossing states in a sitting.",
  (489490, 629000), None,
  dict(engine="Parallel twin, 4-stroke, SOHC, air-oil cooled", cc=743, cylinders=2, power="55 PS @ 7,000 rpm", powerBhp=54.2, torque="63 Nm @ 5,000 rpm", torqueNm=63, gearbox="6-speed", compression="9.5:1", wheelbase=1522, clearance=205, seat=815, kerb=224, fuel=17.8, front="Twin 280 mm floating discs", rear="255 mm disc", abs="Dual channel, switchable at rear", suspF=None, suspR=None),
  [c("Aztec Green", "#33473A", "#33473A", "#D9B25F", engine="black"), c("Antarctic Silver", "#A9ACAF", "#A9ACAF", "#2B2D30", engine="black"), c("Siberia White", "#DFDED9", "#DFDED9", "#2B2D30", engine="black"), c("Viking Bronze", "#70502F", "#70502F", "#E3DED2", True, "black"), c("Tectonic Black", "#131416", "#131416", "#5A5E62", True, "black")],
  ((110, 80, 19), (150, 70, 17)), ["mountain", "touring", "highway", "pillion"], True)

out = dict(capturedAt=CAPTURED, publisher="Royal Enfield India (royalenfield.com)", motorcycles=B)
p = os.path.join(os.path.dirname(__file__), "..", "data", "motorcycles.json")
json.dump(out, open(p, "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(len(B), "motorcycles,", sum(len(b["colours"]) for b in B), "colours")
