"""Paints the README's safety sign as a PNG: an old enamel steel sign bolted to a block wall, with tin number cards
in its slots and an embossed label-tape name, in the "Black sun" colors of the playground and the GitHub profile
(green-black enamel, mint ink, glowing mint digits on black tin). Everything is drawn from seeded noise, so the plate looks the same
every day and only the cards and the label change.

    python3 media/sign/draw_sign.py stats.json out.png

stats.json comes from make_sign.js --json: {"days", "record", "count", "last"}. Needs numpy and Pillow."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
W, H = 1600, 1190                 # drawn at this size, saved at 1200 x 892
SX, SY, SW, SH = 150, 110, 1300, 970  # the sign plate
# The README shows it 480 wide on a computer and about 358 on a phone (0.22 of this canvas), so every word is
# at least 56 px here: 12 px or more on a phone (CH 12-11: "no one should have to squint").
SMALL = 56


def font(name, size):
    return ImageFont.truetype(str(HERE / "fonts" / name), size)


OSWALD = "Oswald.ttf"
STENCIL = "BigShouldersStencilDisplay.ttf"


def noise(h, w, cell, seed, octaves=4):
    """Smooth fractal noise in 0..1."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        c = max(1, int(cell / 2 ** o))
        g = rng.random((h // c + 2, w // c + 2)).astype(np.float32)
        img = Image.fromarray((g * 255).astype(np.uint8)).resize((w + c * 2, h + c * 2), Image.BICUBIC)
        out += amp * (np.asarray(img, np.float32)[c:c + h, c:c + w] / 255.0)
        total += amp
        amp *= 0.5
    out /= total
    return (out - out.min()) / (np.ptp(out) + 1e-6)


def blur(a, r):
    img = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255.0


def mask_from(draw_fn, size=(W, H)):
    m = Image.new("L", size, 0)
    draw_fn(ImageDraw.Draw(m))
    return np.asarray(m, np.float32) / 255.0


def lay(img, m, color, alpha=1.0):
    """Paint color over img through mask m."""
    m = (m * alpha)[..., None]
    img[:] = img * (1 - m) + np.asarray(color, np.float32) * m


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]


def text_mask(txt, f, xy, anchor="mm", spacing=0, size=(W, H)):
    def d(dr):
        if not spacing:
            dr.text(xy, txt, font=f, fill=255, anchor=anchor)
            return
        widths = [dr.textlength(ch, font=f) for ch in txt]
        total = sum(widths) + spacing * (len(txt) - 1)
        x = xy[0] - total / 2 if anchor[0] == "m" else xy[0]
        for ch, cw in zip(txt, widths):
            dr.text((x, xy[1]), ch, font=f, fill=255, anchor="l" + anchor[1])
            x += cw + spacing
    return mask_from(d, size)


def wall():
    """Painted cinder block, green-black, lit from the upper left."""
    img = np.zeros((H, W, 3), np.float32)
    base = rgb("#1c3329")
    n = noise(H, W, 60, 1) * 0.6 + noise(H, W, 6, 2, 2) * 0.4
    for c in range(3):
        img[..., c] = base[c] * (0.78 + 0.35 * n)
    bw, bh = 400, 200
    def joints(d):
        for row in range(-1, H // bh + 2):
            y = row * bh + 40
            d.line([(0, y), (W, y)], fill=255, width=9)
            off = (row % 2) * bw // 2
            for x in range(-bw + off, W + bw, bw):
                d.line([(x, y), (x, y + bh)], fill=255, width=9)
    j = blur(mask_from(joints), 2.5)
    img *= (1 - 0.35 * j)[..., None]
    img *= (1 + 0.10 * blur(mask_from(joints), 6) - 0.10 * j)[..., None] * 0 + 1
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    light = np.exp(-(((xx - 420) / 1150) ** 2 + ((yy - 120) / 900) ** 2))
    img *= (0.30 + 0.85 * light)[..., None]
    return img, light


def plate_mask(inset=0, r=26):
    return mask_from(lambda d: d.rounded_rectangle(
        [SX + inset, SY + inset, SX + SW - inset, SY + SH - inset], r, fill=255))


def card(img, x, y, w, h, digit, seed, size=None):
    """One tin number card sitting in a slot: black tin, slightly crooked, digit painted in glowing mint."""
    rng = np.random.default_rng(seed)
    ang = rng.uniform(-0.9, 0.9)
    dx, dy = rng.uniform(-3, 3), rng.uniform(-2, 4)
    tile = Image.new("L", (w, h), 0)
    ImageDraw.Draw(tile).rounded_rectangle([0, 0, w - 1, h - 1], 7, fill=255)
    f = font(OSWALD, int(h * 0.92))
    g = Image.new("L", (w * 2, h * 2), 0)
    ImageDraw.Draw(g).text((w, h), digit, font=f, fill=255, anchor="mm")
    box = g.getbbox() or (0, 0, 1, 1)
    g = g.crop(box)
    k = min(w * 0.74 / g.width, h * 0.80 / g.height)
    gw, gh = int(g.width * k), int(g.height * k)
    g = g.resize((gw, gh), Image.LANCZOS)
    ink = Image.new("L", (w, h), 0)
    ink.paste(g, ((w - gw) // 2, (h - gh) // 2))
    big = Image.new("L", (W, H), 0)
    bigi = Image.new("L", (W, H), 0)
    big.paste(tile.rotate(ang, Image.BICUBIC, expand=True), (int(x + dx), int(y + dy)))
    bigi.paste(ink.rotate(ang, Image.BICUBIC, expand=True), (int(x + dx), int(y + dy)))
    m = np.asarray(big, np.float32) / 255
    mi = np.asarray(bigi, np.float32) / 255
    sh = np.roll(np.roll(blur(m, 7), 7, 0), 4, 1)
    img *= (1 - 0.55 * sh * (1 - m))[..., None]
    wear = noise(H, W, 9, seed + 10, 3)
    tin = np.stack([rgb("#0b1712")[c] * (0.86 + 0.16 * wear) for c in range(3)], -1)
    lay(img, m, [0, 0, 0], 0)
    img[:] = img * (1 - m[..., None]) + tin * m[..., None]
    chips = (noise(H, W, 7, seed + 20, 3) > 0.84) * 0.8
    lay(img, mi * (1 - chips), rgb("#dcfbe9"))
    glow = blur(mi, 9) * m
    img[:] = img + (glow * 0.35)[..., None] * np.asarray(rgb("#8af0c4"), np.float32)
    edge = np.clip(blur(m, 1.5) - blur(m, 4), 0, 1)
    img *= (1 - 0.35 * edge)[..., None]


def slot(img, x, y, w, h):
    """The rolled steel channel the cards slide into."""
    m = mask_from(lambda d: d.rounded_rectangle([x, y, x + w, y + h], 6, fill=255))
    lay(img, m, rgb("#0d1813"))
    inner = blur(mask_from(lambda d: d.rectangle([x + 6, y + 10, x + w - 6, y + h - 4], fill=255)), 6)
    img *= (1 - 0.35 * inner * m)[..., None]
    lip = mask_from(lambda d: (d.rectangle([x - 6, y - 4, x + w + 6, y + 12], fill=255),
                               d.rectangle([x - 6, y + h - 12, x + w + 6, y + h + 4], fill=255)))
    lay(img, lip, rgb("#4d6b5e"))
    hl = mask_from(lambda d: (d.line([(x - 4, y - 3), (x + w + 4, y - 3)], fill=255, width=2),
                              d.line([(x - 4, y + h - 11), (x + w + 4, y + h - 11)], fill=255, width=2)))
    lay(img, blur(hl, 0.8), rgb("#a9d6c2"), 0.8)


def cards(img, txt, x, y, w, h, cw, seed):
    slot(img, x, y, w, h)
    n = len(txt)
    gap = 10
    total = n * cw + (n - 1) * gap
    cx = x + (w - total) / 2
    for i, ch in enumerate(txt):
        card(img, cx + i * (cw + gap), y + 14, cw, h - 28, ch, seed + i * 7 + ord(ch))


def dymo(img, txt, x, y, max_w, seed):
    """Embossed label tape: black plastic, raised letters gone mint, stuck on a little crooked."""
    f = font(OSWALD, SMALL)  # never smaller than the floor: a name too long for the tape is cut short instead
    width = lambda t: f.getlength(t) + len(t) * 4 + 44
    while len(txt) > 4 and width(txt) > max_w:
        txt = txt[:-2].rstrip() + "…"
    tw = int(width(txt))
    th = int(f.size * 1.5)
    tape = Image.new("L", (tw, th), 0)
    ImageDraw.Draw(tape).rectangle([0, 0, tw - 1, th - 1], fill=255)
    letters = Image.new("L", (tw, th), 0)
    d = ImageDraw.Draw(letters)
    xx = 22
    for ch in txt:
        d.text((xx, th / 2 + 1), ch, font=f, fill=255, anchor="lm")
        xx += f.getlength(ch) + 4
    ang = np.random.default_rng(seed).uniform(-1.6, -0.4)
    T, L = Image.new("L", (W, H), 0), Image.new("L", (W, H), 0)
    T.paste(tape.rotate(ang, Image.BICUBIC, expand=True), (x, y))
    L.paste(letters.rotate(ang, Image.BICUBIC, expand=True), (x, y))
    t = np.asarray(T, np.float32) / 255
    l = np.asarray(L, np.float32) / 255
    img *= (1 - 0.45 * np.roll(blur(t, 4), 4, 0) * (1 - t))[..., None]
    gloss = noise(H, W, 14, seed + 5, 2)
    lay(img, t, [0.06 + 0.04 * gloss.mean()] * 3)
    img[:] = img + (t * 0.05 * gloss)[..., None]
    lay(img, l, rgb("#c4eed6"), 0.92)
    lit = np.clip(l - np.roll(np.roll(l, 2, 0), 2, 1), 0, 1)
    lay(img, lit, [1, 1, 1], 0.35)


def bolt(img, x, y, seed):
    m = mask_from(lambda d: d.ellipse([x - 22, y - 22, x + 22, y + 22], fill=255))
    sh = np.roll(np.roll(blur(m, 5), 5, 0), 4, 1)
    img *= (1 - 0.6 * sh * (1 - m))[..., None]
    lay(img, m, rgb("#3d5a4e"))
    hexm = mask_from(lambda d: d.regular_polygon((x, y, 15), 6, rotation=np.random.default_rng(seed).uniform(0, 60), fill=255))
    lay(img, hexm, rgb("#6f8f80"))
    hl = mask_from(lambda d: d.ellipse([x - 12, y - 14, x + 2, y - 4], fill=255))
    lay(img, blur(hl, 3) * hexm, [1, 1, 1], 0.4)
    rust = noise(H, W, 7, seed, 3)
    ring = blur(mask_from(lambda d: d.ellipse([x - 34, y - 32, x + 34, y + 36], fill=255)), 6)
    lay(img, ring * (1 - m) * (rust > 0.45), rgb("#6b3a1c"), 0.55)


def paint(stats):
    days, record, count, last = stats["days"], stats["record"], stats["count"], stats["last"]
    img, light = wall()

    # sign shadow on the wall, then the steel plate
    pm = plate_mask()
    sh = np.roll(np.roll(blur(pm, 22), 26, 0), 18, 1)
    img *= (1 - 0.75 * sh * (1 - pm))[..., None]
    steel = noise(H, W, 30, 3) * 0.5 + noise(H, W, 3, 4, 2) * 0.5
    lay(img, pm, [0, 0, 0], 0)
    for c, v in enumerate(rgb("#26392f")):
        img[..., c] = img[..., c] * (1 - pm) + v * (0.8 + 0.4 * steel) * pm

    # green-black enamel body, aged
    em = plate_mask(10, 20)
    age = noise(H, W, 120, 5)
    body = np.stack([rgb("#123326")[c] * (0.9 + 0.1 * age) for c in range(3)], -1)
    dust = np.asarray(rgb("#2c5244"), np.float32)
    body = body * (1 - 0.35 * age[..., None]) + dust * 0.35 * age[..., None]
    img[:] = img * (1 - em[..., None]) + body * em[..., None]

    # black header band
    band = em * mask_from(lambda d: d.rectangle([0, 0, W, SY + 190], fill=255))
    green = np.stack([rgb("#06120d")[c] * (0.85 + 0.25 * noise(H, W, 40, 6)) for c in range(3)], -1)
    img[:] = img * (1 - band[..., None]) + green * band[..., None]

    # border stripe, screen printed
    stripe = mask_from(lambda d: d.rounded_rectangle([SX + 30, SY + 30, SX + SW - 30, SY + SH - 30], 14, outline=255, width=6))
    stripe *= 1 - band
    lay(img, stripe, rgb("#6fae94"), 0.95)
    stripe2 = mask_from(lambda d: d.rounded_rectangle([SX + 30, SY + 30, SX + SW - 30, SY + SH - 30], 14, outline=255, width=6)) * band
    lay(img, stripe2, rgb("#6fae94"), 0.9)

    ink_wear = noise(H, W, 4, 7, 2)
    def ink(m, color, wear=0.86):
        lay(img, m * (ink_wear < wear), color)

    ink(text_mask("PAST FOREVER", font(OSWALD, 104), (W / 2, SY + 103), spacing=14), rgb("#d6f6e4"))
    ink(text_mask("THIS ENGINE HAS GONE", font(OSWALD, 62), (W / 2, SY + 240), spacing=6), rgb("#a9dcc4"))

    n = "-" if days is None else str(days)
    cw, ch = 132, 210
    sw = len(n) * cw + (len(n) - 1) * 10 + 60
    cards(img, n, (W - sw) / 2, SY + 290, sw, ch, cw, 100)
    ink(text_mask("DAYS WITHOUT BEING BROKEN", font(OSWALD, 62), (W / 2, SY + 552), spacing=6), rgb("#a9dcc4"))

    # bottom: ruled boxes, like the old plant signs. Two boxes of tin cards, then the name on its own line
    y0, mid, y1 = SY + 604, SY + 808, SY + SH - 40
    small = font(OSWALD, SMALL)
    col = int(SX + 96 + small.getlength("BEST PREVIOUS RECORD") + 3 * 20 + 44)  # the divider clears the longest label
    rule = mask_from(lambda d: (d.line([(SX + 30, y0), (SX + SW - 30, y0)], fill=255, width=4),
                                d.line([(col, y0), (col, mid)], fill=255, width=4),
                                d.line([(SX + 30, mid), (SX + SW - 30, mid)], fill=255, width=4)))
    ink(rule, rgb("#6fae94"))
    ink(text_mask("BEST PREVIOUS RECORD", small, (SX + 96, y0 + 46), anchor="lm", spacing=3), rgb("#a9dcc4"))
    ink(text_mask("TIMES BROKEN", small, (col + 34, y0 + 46), anchor="lm", spacing=3), rgb("#a9dcc4"))
    cw, chh = 70, 112
    rec = "-" if record is None else str(record)
    rw = len(rec) * cw + (len(rec) - 1) * 10 + 34
    cards(img, rec, SX + 96, y0 + 82, rw, chh, cw, 300)
    ink(text_mask("DAYS", small, (SX + 96 + rw + 24, y0 + 82 + chh / 2), anchor="lm", spacing=3), rgb("#a9dcc4"))
    cnt = str(count)
    cards(img, cnt, col + 34, y0 + 82, len(cnt) * cw + (len(cnt) - 1) * 10 + 34, chh, cw, 400)
    label = "LAST BROKEN BY"
    ink(text_mask(label, small, (SX + 96, (mid + y1) / 2), anchor="lm", spacing=3), rgb("#a9dcc4"))
    lx = int(SX + 96 + small.getlength(label) + 3 * len(label) + 40)
    dymo(img, last or "NOBODY YET", lx, int((mid + y1) / 2 - SMALL * 0.85), SX + SW - 70 - lx, 500)

    # wear: chipped enamel at the edges and around the bolts, grime, rust runs
    edge_d = blur(em, 14)
    chip = (noise(H, W, 22, 8, 4) * 0.8 + (1 - edge_d) * 0.75) > 0.88
    spots = (noise(H, W, 16, 9, 4) > 0.90) & (noise(H, W, 80, 19) > 0.6)
    chipm = blur(((chip | spots) * em).astype(np.float32), 0.7)
    lay(img, chipm, rgb("#1b211e"))
    rim = np.clip(blur(chipm, 2) - chipm, 0, 1)
    lay(img, rim * em, rgb("#5b3518"), 0.6)
    for (bx, by, s) in [(SX + 62, SY + 62, 11), (SX + SW - 62, SY + 62, 12), (SX + 62, SY + SH - 62, 13), (SX + SW - 62, SY + SH - 62, 14)]:
        bolt(img, bx, by, s)
        run = mask_from(lambda d: d.polygon([(bx - 10, by + 20), (bx + 10, by + 20), (bx + 6, by + 220), (bx - 4, by + 200)], fill=255))
        run = blur(run, 7) * noise(H, W, 12, s + 40, 3) * em
        lay(img, run, rgb("#7a4420"), 0.3)
    grime = noise(H, W, 200, 10) * 0.5 + np.linspace(0, 0.5, H, dtype=np.float32)[:, None]
    img *= (1 - 0.22 * grime * pm)[..., None]
    streaks = blur(noise(H, W, 3, 11, 1) * (noise(H, W, 90, 12) > 0.55), 1)
    streaks = np.asarray(Image.fromarray((streaks * 255).astype(np.uint8)).resize((W, H // 18)).resize((W, H)), np.float32) / 255
    img *= (1 - 0.08 * streaks * pm)[..., None]
    rng = np.random.default_rng(13)
    scr = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(scr)
    for _ in range(140):
        x, y = rng.uniform(SX, SX + SW), rng.uniform(SY, SY + SH)
        a, ln = rng.uniform(-0.5, 0.5) + (np.pi / 2 if rng.random() < 0.3 else 0), rng.uniform(20, 140)
        d.line([(x, y), (x + np.cos(a) * ln, y + np.sin(a) * ln)], fill=int(rng.uniform(60, 200)), width=1)
    scr = np.asarray(scr, np.float32) / 255 * pm
    lay(img, scr, [1, 1, 1], 0.18)

    # light: the same lamp as the wall, plus a soft sheen on the enamel
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    lamp = np.exp(-(((xx - 520) / 1300) ** 2 + ((yy - 160) / 1000) ** 2))
    img *= (0.48 + 0.62 * lamp)[..., None]
    sheen = np.exp(-(((xx - 560) / 340) ** 2 + ((yy - 300) / 220) ** 2))
    img += (0.06 * sheen * em)[..., None]

    # camera: cool green grade, grain, a touch of vignette
    img = img ** 1.05
    img *= np.asarray([0.95, 1.0, 0.98], np.float32)
    img += (np.random.default_rng(14).normal(0, 0.012, (H, W)).astype(np.float32))[..., None]
    out = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))
    return out.resize((1200, round(1200 * H / W)), Image.LANCZOS)


def main():
    stats = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    out = sys.argv[2]
    if out.lower().endswith((".jpg", ".jpeg")):
        paint(stats).save(out, quality=86, optimize=True, progressive=True)
    else:
        paint(stats).save(out, optimize=True)


if __name__ == "__main__":
    main()
