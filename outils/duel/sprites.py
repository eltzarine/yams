"""Sprites du duel de la saison western (présentation, wanted.js) — dans le style de Nico et du Père Bruno :
grille de 32 cases, gros contour sombre, ombres. Le Pistolero reprend la tête de son avatar (avatars.js, pistolero:3,
la tenue de Jasminou) ; le Gringo, le perdant, a un chapeau noir (dessiné à part, il s'envole quand il tombe).
Lancer : python3 outils/duel/sprites.py > outils/duel/sprites.js, puis recopier le bloc dans wanted.js (CB_*)."""
import json

W, H = 32, 46
K = "#1a0d06"  # contour

class Grid:
    def __init__(s): s.g = [[None] * W for _ in range(H)]
    def px(s, x, y, c):
        if 0 <= x < W and 0 <= y < H: s.g[y][x] = c
    def rect(s, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): s.px(x, y, c)
    def rows(s, text, x0, y0, pal):
        for j, r in enumerate(text):
            for i, ch in enumerate(r):
                if ch in pal: s.px(x0 + i, y0 + j, pal[ch])
    def outline(s):
        add = []
        for y in range(H):
            for x in range(W):
                if s.g[y][x] is None and any(0 <= x + dx < W and 0 <= y + dy < H and s.g[y + dy][x + dx] not in (None, K)
                                             for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    add.append((x, y))
        for x, y in add: s.g[y][x] = K
        return s
    def shift(s, dy):
        n = Grid(); n.g = [[None] * W for _ in range(dy)] + [r[:] for r in s.g[:H - dy]]; return n

# ---------- le Pistolero : tête de l'avatar pistolero:3 (22 cases, lignes 2 à 18) ----------
PIST_HEAD = """.....AAAAAAAAAAAA.....
....ACCCCCCCCCCCCA....
..AACCCECCLLCCECCCAA..
.ACCCCECCCLLCCCECCCCA.
.ACCCCCCCLLLLCCCCCCCA.
.ACCCCCLLLLLLLLCCCCCA.
ACCCBBBBBLLLLBBBBBCCCA
ACCCLLLLLLLLLLLLLLCCCA
ACJLAAAALLLLLLAAAALJCA
ACJLLLDLALLLLALDLLLJCA
ACJLLJJJLLJJLLJJJLLJCA
ACCLLLLLLLJJLLLLLLLCCA
.ACLLLLLAAAAAALLLLLCA.
..ALLLLLANNNNALLLLLA..
...ALLLLLAAAALLLLLA...
....ALLLLLLLLLLLLA....
.......JLLLLLLJ.......""".split("\n")
PH = {"A": K, "B": "#1b130f", "C": "#261b15", "D": "#2b1a10", "E": "#33241c", "J": "#c8946a", "L": "#ecc196", "N": "#ffffff"}
SKIN, SKIN2 = "#ecc196", "#c8946a"
JACK, JACK2, FROG = "#d39a1f", "#a8770f", "#efe6cf"       # veste chinoise moutarde (tenue de Jasminou), brandebourgs crème
VEST, VEST2 = "#6e4219", "#8a5a2c"
PANT, PANT2, BOOT, BELT, GOLD, GUN, GUN2 = "#2e3550", "#454e72", "#3b2412", "#2b1a10", "#e8c25a", "#9aa0a8", "#5b6068"

def torso(g, jack, jack2, trim, vest, vest2, arms="down"):
    """buste (lignes 18 à 30) : veste, gilet ouvert, ceinture, étui ; arms : down (mains près de l'étui), shoot (bras droit tendu)"""
    y = 18
    g.rect(9, y, 22, y + 11, jack)                               # buste
    g.rect(13, y, 18, y, jack2); g.px(13, y, trim); g.px(18, y, trim)   # col
    g.rect(8, y + 1, 11, y + 11, vest); g.rect(20, y + 1, 23, y + 11, vest)   # gilet ouvert
    g.rect(9, y + 2, 9, y + 10, vest2); g.rect(22, y + 2, 22, y + 10, vest2)
    for k in range(3):                                           # brandebourgs
        yy = y + 3 + k * 3; g.rect(13, yy, 18, yy, trim); g.px(15, yy, jack2); g.px(16, yy, jack2)
    g.rect(15, y + 1, 16, y + 11, jack2)                         # fermeture
    g.rect(8, y + 12, 23, y + 13, BELT); g.rect(15, y + 12, 16, y + 13, GOLD)   # ceinture, boucle
    # bras gauche (côté gauche de l'écran) : le long du corps
    g.rect(5, y + 1, 7, y + 10, jack); g.rect(5, y + 1, 5, y + 10, jack2); g.rect(5, y + 11, 7, y + 13, SKIN); g.px(7, y + 13, SKIN2)
    if arms == "down":
        g.rect(24, y + 1, 26, y + 10, jack); g.rect(26, y + 1, 26, y + 10, jack2); g.rect(24, y + 11, 26, y + 13, SKIN)
        g.rect(23, y + 14, 25, y + 17, "#4a2a14"); g.rect(24, y + 13, 25, y + 14, GUN2)            # étui, crosse
    else:
        g.rect(23, y - 1, 24, y + 3, jack); g.rect(23, y + 3, 24, y + 3, jack2)                    # bras levé vers l'avant
        g.rect(23, y + 14, 25, y + 17, "#4a2a14")                                                   # étui vide

def gun(g, skin):
    """pistolet tenu à bout de bras : la main serre la crosse, le canon long part vers l'adversaire (à droite)"""
    g.rect(26, 17, 27, 21, "#7a4a22"); g.px(27, 21, "#4a2a14")   # crosse en bois, qui descend sous la main
    g.rect(25, 13, 27, 17, GUN2); g.px(26, 14, GUN)               # barillet
    g.px(24, 13, GUN2)                                             # chien
    g.rect(28, 14, 31, 14, GUN); g.rect(28, 15, 31, 15, GUN2)      # canon
    g.px(31, 13, GUN2)                                             # guidon
    g.px(28, 17, GUN2); g.px(28, 16, GUN2)                         # pontet
    g.rect(23, 16, 25, 20, skin); g.px(23, 20, SKIN2)              # la main sur la crosse

def legs(g, mode, y=32):
    if mode == "stand":
        g.rect(10, y, 15, y + 9, PANT); g.rect(17, y, 22, y + 9, PANT)
        g.rect(11, y, 11, y + 9, PANT2); g.rect(18, y, 18, y + 9, PANT2)
        g.rect(9, y + 10, 15, y + 12, BOOT); g.rect(17, y + 10, 23, y + 12, BOOT)
    elif mode == "walk":
        g.rect(10, y, 22, y + 2, PANT)
        g.rect(8, y + 3, 13, y + 9, PANT); g.rect(19, y + 3, 24, y + 9, PANT); g.rect(9, y + 3, 9, y + 9, PANT2); g.rect(20, y + 3, 20, y + 9, PANT2)
        g.rect(6, y + 10, 13, y + 12, BOOT); g.rect(19, y + 10, 26, y + 12, BOOT)
    elif mode == "squat":
        g.rect(8, y, 23, y + 3, PANT); g.rect(6, y + 4, 12, y + 6, PANT); g.rect(19, y + 4, 25, y + 6, PANT)
        g.rect(5, y + 7, 12, y + 8, BOOT); g.rect(19, y + 7, 26, y + 8, BOOT)

def pistolero(frame):
    g = Grid()
    g.rows(PIST_HEAD, 5, 1, PH)
    torso(g, JACK, JACK2, FROG, VEST, VEST2, "shoot" if frame == "sh" else "down")
    if frame == "sh":
        gun(g, SKIN)
    legs(g, {"st": "stand", "sh": "stand", "wk": "walk", "cr": "squat"}[frame])
    g.outline()
    return g.shift(4) if frame == "cr" else g

# ---------- le Gringo : chapeau noir à ruban rouge, moustache, foulard ----------
GR_HAT = """........KKKKKKKKKKKKKK..........
.......KHHHHHHHHHHHHHHK.........
......KHHHHHhHHHHHHHHHHK........
......KHHHHHHHHHHHHHHHHK........
......KRRRRRRRRRRRRRRRRK........
.KKKKKKHHHHHHHHHHHHHHHHKKKKKK...
KHHHHHHHHHHHHHHHHHHHHHHHHHHHHK..
.KKKKKKKKKKKKKKKKKKKKKKKKKKKK...""".split("\n")
GR_FACE = """.....KSSSSSSSSSSSSSSSSK.....
.....KSSSSSSSSSSSSSSSSK.....
....KTSBBBBSSSSSSBBBBSTK....
....KTSSSSSSSSSSSSSSSSTK....
....KTSSKEKSSSSSSKEKSSTK....
....KSSSSSSSSTTSSSSSSSSK....
.....KSSSSSSSTTSSSSSSSK.....
.....KSSMMMMMMMMMMMMSSK.....
.....KSMMSSSSSSSSSSMMSK.....
......KSDSDSDSDSDSDSK.......
.......KSSSSSSSSSSSK........
.........KSSSSSSSK..........""".split("\n")
GH = {"K": K, "H": "#2a2226", "h": "#4a4046", "R": "#8a1c1c"}
GF = {"K": K, "S": "#d9a27a", "T": "#b07a52", "B": "#2a1a10", "E": "#ffffff", "M": "#3a2210", "D": "#9a6a48"}

def gringo(frame, with_hat=True):
    g = Grid()
    if with_hat: g.rows(GR_HAT, 0, 0, GH)
    g.rows(GR_FACE, 2, 8, GF)
    g.rect(10, 18, 21, 19, "#2a2226"); g.rect(13, 20, 18, 21, "#2a2226")      # foulard noir noué
    torso(g, "#8a3a2a", "#6a2a1e", "#d9b26a", "#1e1a1c", "#3a3438", "shoot" if frame == "sh" else "down")
    for y in range(19, 32): g.px(15, y, "#6a2a1e"); g.px(16, y, "#6a2a1e")
    if frame == "sh":
        gun(g, "#d9a27a")
    global PANT, PANT2, BOOT
    p = (PANT, PANT2, BOOT); PANT, PANT2, BOOT = "#5a4a3a", "#74624e", "#2a1a10"
    legs(g, {"st": "stand", "sh": "stand", "wk": "walk", "cr": "squat"}[frame])
    PANT, PANT2, BOOT = p
    g.outline()
    return g

def hat_only():
    g = Grid(); g.rows(GR_HAT, 0, 0, GH); g.g = g.g[:8]; return g

def encode(g):
    """grille → lignes + palette (une lettre par couleur)"""
    cols = []
    for r in g.g:
        for c in r:
            if c and c not in cols: cols.append(c)
    keys = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    pal = {keys[i]: c for i, c in enumerate(cols)}
    inv = {c: k for k, c in pal.items()}
    return ["".join(inv[c] if c else "." for c in r) for r in g.g], pal

out = {}
for name, fn in (("p", pistolero), ("g", lambda f: gringo(f, False))):
    for f in ("st", "wk", "sh", "cr"):
        out[name + f] = encode(fn(f))
out["ghat"] = encode(hat_only())
print("const CB=" + json.dumps(out, separators=(",", ":")) + ";")
