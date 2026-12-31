"""Sprites PNG du combat de saison western (story.js, combat à trois) : le Pistolero et le Gringo debout,
tirés des mêmes dessins que le duel de présentation (sprites.py), au format des boss du mode histoire
(corps 256 × 368, tête 176 × 176, 8 pixels par case).
Lancer : python3 outils/duel/png.py (écrit story/pistolero_sprite.png, pistolero_head.png, gringo_sprite.png, gringo_head.png)."""
import contextlib, io, os, runpy
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
with contextlib.redirect_stdout(io.StringIO()):
    S = runpy.run_path(os.path.join(HERE, "sprites.py"))
OUT = os.path.join(HERE, "..", "..", "story")

def img(g, x0=0, y0=0, w=32, h=46, k=8):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for y in range(h):
        for x in range(w):
            c = g.g[y0 + y][x0 + x] if 0 <= y0 + y < len(g.g) and 0 <= x0 + x < 32 else None
            if c: im.putpixel((x, y), tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
    return im.resize((w * k, h * k), Image.NEAREST)

for name, g, head in (("pistolero", S["pistolero"]("st"), (5, 0)), ("gringo", S["gringo"]("st", True), (3, 0))):
    img(g).save(os.path.join(OUT, name + "_sprite.png"), optimize=True)
    img(g, head[0], head[1], 22, 22).save(os.path.join(OUT, name + "_head.png"), optimize=True)
