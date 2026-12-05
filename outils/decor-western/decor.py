"""Décor Far West des parties en ligne de la saison western (salle Wanted) : rue d'une ville au crépuscule, en pixel art.
Mêmes couleurs que le duel de la présentation (wanted.js, scene()). Dessiné sur 300 × 200 cases, agrandi 4 fois.
Le téléphone montre la bande du milieu (x 60 à 160 environ, image cadrée à 30 %), l'ordinateur toute la largeur.
Lancer : python3 outils/decor-western/decor.py  (écrit story/western_stage.png)"""
import random
from PIL import Image

W, H, S = 300, 200, 4
img = Image.new("RGB", (W, H))
P = img.load()
R = random.Random(7)
K = (26, 13, 6)

def hx(c): c = c.lstrip("#"); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
def px(x, y, c):
    if 0 <= x < W and 0 <= y < H: P[x, y] = hx(c) if isinstance(c, str) else c
def rect(x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): px(x, y, c)
def box(x0, y0, x1, y1, c):  # rectangle plein avec contour sombre
    rect(x0, y0, x1, y1, K); rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, c)

# ---------- ciel : bandes du crépuscule, tramées entre elles ----------
SKY = ["#1C0E24", "#2B1238", "#4A1C3E", "#7A2A3A", "#B4442F", "#E0702E", "#F2A13B"]
HZ = 122  # horizon
bh = HZ / len(SKY)
for y in range(HZ):
    i = int(y / bh); f = y / bh - i
    for x in range(W):
        c = SKY[i]
        if i + 1 < len(SKY) and f > .72 and (x + y) % 2 == 0: c = SKY[i + 1]
        if i + 1 < len(SKY) and f > .88 and (x + y) % 2 == 1: c = SKY[i + 1]
        px(x, y, c)
for _ in range(70):  # étoiles dans le haut du ciel
    x, y = R.randrange(W), R.randrange(0, 44)
    px(x, y, "#F6E7C8" if R.random() < .3 else "#B58FB0")

# ---------- soleil couchant, coupé de bandes ----------
SX, SR = 112, 24
for y in range(HZ - SR, HZ):
    dy = HZ - y
    if dy in (4, 5, 9, 10, 15): continue  # bandes de chaleur
    w = int((SR * SR - (dy - .5) ** 2) ** .5)
    rect(SX - w, y, SX + w, y, "#FFE07A" if dy > 12 else "#FFC24A")

# ---------- mesas : lointaines puis proches ----------
def mesa(x, w, h, c, base=HZ):
    top = base - h
    rect(x, top, x + w, base, c); rect(x - 3, top + 4, x + w + 3, base, c); rect(x - 7, top + 10, x + w + 7, base, c)
    rect(x - 12, top + 17, x + w + 12, base, c)
for m in [(10, 30, 30), (60, 14, 18), (170, 40, 34), (235, 22, 24), (282, 30, 28)]: mesa(*m, "#5A2333")
for m in [(-6, 22, 14), (140, 18, 12), (205, 26, 16), (268, 16, 10)]: mesa(*m, "#6B2A35")

# ---------- sol : sable, terre battue de la rue ----------
rect(0, HZ, W - 1, H - 1, "#C7843F")
rect(0, HZ, W - 1, HZ + 2, "#8E3B2A"); rect(0, HZ + 3, W - 1, HZ + 4, "#A86B32")
for y in range(HZ + 5, H):  # la rue s'ouvre vers le bas
    t = (y - HZ) / (H - HZ)
    l, r = int(112 - 30 - t * 110), int(112 + 30 + t * 110)
    for x in range(max(0, l), min(W, r)):
        if (x + y) % 2 == 0 or t > .15: px(x, y, "#B7763A")
for _ in range(140):  # cailloux et ornières
    x, y = R.randrange(W), R.randrange(HZ + 8, H)
    rect(x, y, x + R.randrange(2, 6), y, "#9A5E2C" if R.random() < .7 else "#E0A35A")

# ---------- petite police 3 × 5 pour les enseignes ----------
FONT = {"S": "111100111001111", "A": "010101111101101", "L": "100100100100111", "O": "111101101101111", "N": "110101101101101",
        "H": "101101111101101", "E": "111100110100111", "R": "110101110101101", "I": "111010010010111", "F": "111100110100100",
        "B": "110101110101110", "K": "101110100110101", "T": "111010010010010", "W": "101101111111101", "D": "110101101101110"}
def text(s, x, y, c):
    for ch in s:
        g = FONT[ch]
        for j in range(5):
            for i in range(3):
                if g[j * 3 + i] == "1": px(x + i, y + j, c)
        x += 4

# ---------- façades ----------
WOOD, WOOD2, WOODL, LIT = "#6E4219", "#4A2A12", "#8A5A2B", "#FFD27A"
def planks(x0, y0, x1, y1):
    for x in range(x0, x1 + 1, 4): rect(x, y0, x, y1, WOOD2)
def window(x, y, w=8, h=10, lit=True):
    box(x, y, x + w, y + h, LIT if lit else "#2A1626")
    rect(x + w // 2, y + 1, x + w // 2, y + h - 1, K); rect(x + 1, y + h // 2, x + w - 1, y + h // 2, K)
def porch(x0, x1, y):  # trottoir de planches, auvent et poteaux
    rect(x0, y, x1, y + 4, WOOD2); rect(x0, y, x1, y, K); rect(x0, y + 5, x1, y + 5, K)
    for x in range(x0 + 2, x1, 6): px(x, y + 2, WOODL)

# saloon (à gauche)
box(2, 82, 74, 156, WOOD); planks(4, 83, 72, 155)
box(8, 74, 68, 90, WOODL); text("SALOON", 26, 79, K)
rect(0, 104, 76, 106, K); rect(0, 105, 76, 105, "#8E3B2A")  # auvent
for x in (4, 38, 72): rect(x, 107, x + 1, 152, K)
window(12, 93, 8, 9); window(30, 93, 8, 9); window(48, 93, 8, 9); window(60, 93, 8, 9)
box(30, 120, 46, 152, "#2A1626")  # porte battante
rect(31, 126, 45, 140, WOODL); rect(38, 126, 38, 140, K)
window(10, 122, 12, 14); window(54, 122, 12, 14)
porch(0, 78, 152)
# baril et chevalet devant le saloon
box(80, 142, 88, 156, "#7A4A22"); rect(80, 146, 88, 146, K); rect(80, 152, 88, 152, K)

# shérif et banque (à droite)
box(218, 86, 298, 156, "#8A5A2B"); planks(220, 87, 296, 155)
box(224, 76, 292, 92, WOOD); text("SHERIFF", 244, 81, LIT)
# étoile du shérif
for (dx, dy) in [(0, -3), (-1, -2), (0, -2), (1, -2), (-3, -1), (-2, -1), (-1, -1), (0, -1), (1, -1), (2, -1), (3, -1),
                 (-1, 0), (0, 0), (1, 0), (-2, 1), (-1, 1), (1, 1), (2, 1), (-2, 2), (2, 2)]:
    px(234 + dx, 84 + dy, "#FFD23F")
rect(214, 106, 300, 108, K); rect(214, 107, 300, 107, "#5A2333")
for x in (220, 256, 296): rect(x, 109, x + 1, 152, K)
window(226, 95, 10, 9); window(246, 95, 10, 9, False); window(266, 95, 10, 9); window(284, 95, 8, 9, False)
box(250, 120, 264, 152, WOOD2)
window(228, 122, 14, 14); window(272, 122, 14, 14, False)
porch(212, 299, 152)
# avis de recherche sur la façade
box(276, 120, 290, 138, "#EBD2A0"); text("W", 282, 122, K); rect(279, 129, 287, 135, "#B58F5A"); rect(281, 130, 285, 133, K)

# bâtisse lointaine derrière la rue (banque), petite
box(178, 104, 206, 124, "#5A2E2A"); box(176, 98, 208, 106, "#6B3A2E"); text("BANK", 185, 100, LIT)
window(182, 110, 6, 8); window(196, 110, 6, 8, False)

# éolienne / château d'eau au loin (dans la bande du téléphone)
def tower(x, y):  # château d'eau : cuve sur quatre pieds, entretoises
    rect(x - 1, y - 2, x + 15, y - 1, K); box(x, y, x + 14, y + 10, "#5A2E2A"); rect(x + 1, y + 4, x + 13, y + 4, K)
    for lx in (x + 1, x + 13): rect(lx, y + 11, lx, HZ, K)
    for lx in (x + 5, x + 9): rect(lx, y + 11, lx, HZ, "#3A1A1E")
    for by in range(y + 15, HZ, 6): rect(x + 1, by, x + 13, by, K)
tower(146, 94)

# ---------- cactus et virevoltant ----------
def cactus(x, y, h, arms=True):
    rect(x - 1, y - h, x + 3, y, K); rect(x, y - h + 1, x + 2, y, "#3E6B2E"); px(x, y - h + 1, "#5C8C3E")
    if arms:
        rect(x - 5, y - h + 6, x - 1, y - h + 9, K); rect(x - 5, y - h + 2, x - 3, y - h + 9, K)
        rect(x - 4, y - h + 3, x - 4, y - h + 8, "#3E6B2E"); rect(x - 3, y - h + 7, x - 1, y - h + 8, "#3E6B2E")
        rect(x + 3, y - h + 9, x + 7, y - h + 12, K); rect(x + 5, y - h + 4, x + 7, y - h + 12, K)
        rect(x + 6, y - h + 5, x + 6, y - h + 11, "#3E6B2E"); rect(x + 3, y - h + 10, x + 5, y - h + 11, "#3E6B2E")
cactus(178, 146, 22); cactus(96, 132, 12); cactus(202, 140, 16)
def weed(x, y):
    for (dx, dy) in [(1, 0), (2, 0), (3, 0), (0, 1), (2, 1), (4, 1), (0, 2), (1, 2), (3, 2), (4, 2), (0, 3), (2, 3), (4, 3), (1, 4), (2, 4), (3, 4)]:
        px(x + dx, y + dy, "#7A5226")
weed(132, 170); weed(70, 186)

out = img.resize((W * S, H * S), Image.NEAREST)
out.save("story/western_stage.png", optimize=True)
print("story/western_stage.png", out.size)
