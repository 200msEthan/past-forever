"""Draws the step-by-step pictures in the README and the guides, in the playground's "Black sun" colors
(dark green grid, mint, thin magenta and cyan fringes, JetBrains Mono):

    python3 media/recorder/steps_gif.py      writes media/hero.gif (5 squared forever, and hero-phone.gif laid out for a phone), media/tower.gif (a tower
                                             of 3s) and media/seventh.png (1/7 both ways)

Every number is worked out here with plain Python integers, not typed in: the mint digits are the ones that already
match the final ending, so they never change again. Needs numpy and Pillow."""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

MEDIA = Path(__file__).resolve().parent.parent
FONTS = MEDIA / "fonts"
S = 2  # drawn at twice the size, then shrunk, for smooth edges

BASE, GRID = np.array([12, 44, 31], np.float32), np.array([62, 124, 100], np.float32)
MINT, HI, CODE, DIM, FAINT = (196, 238, 214), (236, 255, 244), (150, 214, 184), (120, 178, 152), (106, 162, 138)  # FAINT: 5.4:1 on the brightest ground, AA
CYAN, MAG = (40, 214, 226), (222, 40, 120)
LIT = (130, 246, 192)  # a frozen digit: the wheels' glowing mint


def font(bold, size):
    return ImageFont.truetype(str(FONTS / ("JetBrainsMono-Bold.ttf" if bold else "JetBrainsMono-Medium.ttf")), size * S)


def ground(w, h, seed=21):
    """The profile's green screen, set well back: soft grid, scanlines, darker corners."""
    rng = np.random.default_rng(seed)
    small = rng.random((max(2, h // 60), max(2, w // 60))).astype(np.float32)
    n = np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    yy, xx = np.mgrid[0:h, 0:w]
    img = np.zeros((h, w, 3), np.float32) + BASE
    img *= (0.92 + 0.16 * n)[..., None]
    cell = 40 * S
    major = ((xx % cell) < S) | ((yy % cell) < S)
    img[major] = img[major] * 0.7 + GRID * 0.3
    img[(yy % (3 * S)) < S] *= 0.85
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    img *= np.clip(1.0 - 0.35 * r ** 2, 0.45, 1.1)[..., None]
    return Image.fromarray(np.clip(img * 0.62, 0, 255).astype(np.uint8)).convert("RGBA")


def panel(base, box, r=14):
    """A dark steel slab with a soft mint edge."""
    x0, y0, x1, y1 = [v * S for v in box]
    sh = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([x0, y0 + 8 * S, x1, y1 + 8 * S], r * S, fill=(0, 0, 0, 150))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10 * S)))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([x0, y0, x1, y1], r * S, fill=(5, 16, 12, 235), outline=MINT + (70,), width=S)


def runs(d, glow, x, y, parts, f, fb, right=False):
    """Text in pieces: (text, color, bold, glows). With right=True, x is the right edge."""
    if right:
        x -= sum((fb if b else f).getlength(t) for t, _, b, _ in parts)
    for t, col, b, g in parts:
        ff = fb if b else f
        if g:
            glow.text((x, y), t, font=ff, fill=col + (200,))
        d.text((x, y), t, font=ff, fill=col + (255,))
        x += ff.getlength(t)


def finish(img, glow):
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(7 * S)))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(2 * S)))
    return img


def frozen(shown, ending):
    """How many digits on the right of a step already match the ending, so never change again."""
    k = 0
    while k < len(shown) and k < len(ending) and shown[-1 - k] == ending[-1 - k]:
        k += 1
    return k


def steps_frames(code, caption, rows, ending, last_line, width=560, height=495, hold=4200, step_ms=800, numx=450,
                 phone=False):
    """One frame per new row, a short flash on the digits that just froze, then the ending and a long hold.
    phone=True lays it out 358 wide, shown 1:1 on a phone, so no text is under 12 px there."""
    if phone:
        return phone_frames(code, caption, rows, ending, last_line, hold, step_ms)
    W, H = width * S, height * S
    bg = ground(W, H)
    panel(bg, (24, 22, width - 24, 84))
    fc, fs, fsb, fl, fbig = font(False, 17), font(False, 12), font(True, 15), font(True, 17), font(True, 17)
    frames = []

    def draw(n_rows, flash, show_end):
        img = bg.copy()
        glow = Image.new("RGBA", img.size, (0, 0, 0, 0))
        d, g = ImageDraw.Draw(img), ImageDraw.Draw(glow)
        runs(d, g, 40 * S, 32 * S, [(code[0], HI, True, False)], fc, font(True, 17))
        runs(d, g, 40 * S, 56 * S, [("forever:", CYAN, True, False), (" " + code[1], HI, True, False)], fc, font(True, 17))
        runs(d, g, 24 * S, 98 * S, [(caption[0], DIM, False, False), (caption[1], LIT, True, True), (caption[2], DIM, False, False)], font(False, 14), font(True, 14))
        top, gap = 130, 27.5
        for i, (label, shown, size) in enumerate(rows[:n_rows]):
            y = (top + i * gap) * S
            d.text((24 * S, y + 3 * S), label, font=fs, fill=FAINT + (255,))
            k = frozen(shown.lstrip("…"), ending)
            head, tail = shown[:len(shown) - k], shown[len(shown) - k:]
            lit = LIT if not (flash and i == n_rows - 1) else HI
            runs(d, g, numx * S, y, [(head, FAINT, False, False), (tail, lit, True, True)], font(False, 15), fsb, right=True)
            d.text(((numx + 14) * S, y + 3 * S), size, font=fs, fill=FAINT + (255,))
        if show_end:
            y = (top + len(rows) * gap + 6) * S
            d.line([24 * S, y, (width - 24) * S, y], fill=MINT + (50,), width=S)
            runs(d, g, (width - 24) * S, y + 14 * S, [("after forever:  ", DIM, False, False), ("…" + ending[-12:], LIT, True, True)], font(False, 14), fbig, right=True)
            d.text((24 * S, y + 46 * S), last_line, font=font(True, 15), fill=HI + (255,))
        return finish(img, glow).resize((width, height), Image.LANCZOS).convert("RGB")

    frames.append((draw(0, False, False), 900))
    for n in range(1, len(rows) + 1):
        frames.append((draw(n, True, False), 160))
        frames.append((draw(n, False, False), step_ms))
    frames.append((draw(len(rows), False, True), hold))
    return frames


PHONE_W = 358  # GitHub's README column on a phone


def wrap(text, f, width):
    """Breaks text at spaces so each line fits width (in drawn pixels)."""
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if cur and f.getlength(t) > width:
            lines.append(cur)
            cur = w
        else:
            cur = t
    return lines + [cur] if cur else lines


def phone_frames(code, caption, rows, ending, last_line, hold, step_ms):
    """The same steps, laid out for a phone: every font 12 px or more at 1:1, long lines wrapped."""
    width, pad = PHONE_W, 14
    fc, fcb, fs, fn, fnb = font(False, 14), font(True, 14), font(False, 12), font(False, 13), font(True, 13)
    fcap, fcapb, fend = font(False, 13), font(True, 13), font(True, 15)
    top, gap = 128, 24
    end_y = top + len(rows) * gap + 6
    last = wrap(last_line, fcapb, (width - 2 * pad) * S)
    height = end_y + 46 + 19 * len(last) + 12
    W, H = width * S, height * S
    bg = ground(W, H)
    panel(bg, (pad, 14, width - pad, 70), 12)
    size_w = max(fs.getlength(sz) for _l, _s, sz in rows) / S
    numx = width - pad - size_w - 10
    frames = []

    def draw(n_rows, flash, show_end):
        img = bg.copy()
        glow = Image.new("RGBA", img.size, (0, 0, 0, 0))
        d, g = ImageDraw.Draw(img), ImageDraw.Draw(glow)
        runs(d, g, (pad + 14) * S, 23 * S, [(code[0], HI, True, False)], fc, fcb)
        runs(d, g, (pad + 14) * S, 43 * S, [("forever:", CYAN, True, False), (" " + code[1], HI, True, False)], fc, fcb)
        runs(d, g, pad * S, 82 * S, [(caption[0].strip(), DIM, False, False)], fcap, fcapb)
        runs(d, g, pad * S, 101 * S, [(caption[1], LIT, True, True), (caption[2], DIM, False, False)], fcap, fcapb)
        for i, (label, shown, size) in enumerate(rows[:n_rows]):
            y = (top + i * gap) * S
            d.text((pad * S, y + 1 * S), label, font=fs, fill=FAINT + (255,))
            k = frozen(shown.lstrip("…"), ending)
            head, tail = shown[:len(shown) - k], shown[len(shown) - k:]
            lit = LIT if not (flash and i == n_rows - 1) else HI
            runs(d, g, numx * S, y, [(head, FAINT, False, False), (tail, lit, True, True)], fn, fnb, right=True)
            d.text(((numx + 10) * S, y + 1 * S), size, font=fs, fill=FAINT + (255,))
        if show_end:
            y = end_y * S
            d.line([pad * S, y, (width - pad) * S, y], fill=MINT + (50,), width=S)
            runs(d, g, (width - pad) * S, y + 12 * S, [("after forever:  ", DIM, False, False),
                                                      ("…" + ending[-12:], LIT, True, True)], fcap, fend, right=True)
            for j, line in enumerate(last):
                d.text((pad * S, y + (44 + 19 * j) * S), line, font=fcapb, fill=HI + (255,))
        return finish(img, glow).resize((width, height), Image.LANCZOS).convert("RGB")

    frames.append((draw(0, False, False), 900))
    for n in range(1, len(rows) + 1):
        frames.append((draw(n, True, False), 160))
        frames.append((draw(n, False, False), step_ms))
    frames.append((draw(len(rows), False, True), hold))
    return frames


def save_gif(frames, out):
    sample = Image.new("RGB", (frames[0][0].width, frames[0][0].height * 3))
    for i, k in enumerate((0, len(frames) // 2, -1)):
        sample.paste(frames[k][0], (0, i * frames[0][0].height))
    pal = sample.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f, _ in frames]
    q[0].save(out, save_all=True, append_images=q[1:], duration=[ms for _, ms in frames], loop=0, optimize=True, disposal=1)
    print("wrote", out)


def short(s, n=21):
    return s if len(s) <= n else "…" + s[-(n - 1):]


def hero(phone=False):
    K = 200
    x, rows = 5, []
    labels = ["start"] + [f"step {i}" for i in range(1, 9)]
    for i, lab in enumerate(labels):
        rows.append((lab, short(str(x)), f"{len(str(x))} digit{'s' if len(str(x)) > 1 else ''}"))
        x = x * x
    e = 5
    while True:  # the ending: square 5 until the last K digits stop moving
        y = e * e % 10 ** K
        if y == e:
            break
        e = y
    ending = str(e)
    return steps_frames(("x = 5", "x = x × x"), ("Square it forever. ", "Mint digits", " never change again."), rows, ending,
                        "Past Forever tells you the ending without waiting forever.", phone=phone)


def tower():
    K = 60
    rows, t = [], 3
    rows.append(("1 floor", "3", "1 digit"))
    t2 = 27
    rows.append(("2 floors", "27", "2 digits"))
    t3 = 3 ** 27
    rows.append(("3 floors", str(t3), f"{len(str(t3))} digits"))
    tail = pow(3, t3, 10 ** K)                      # 4 floors: 3^(3^27), its last K digits exactly
    d4 = math.floor(t3 * math.log10(3)) + 1          # and how many digits it has
    rows.append(("4 floors", short(str(tail).zfill(K)), f"{d4 / 1e12:.1f} trillion digits"))
    for n in range(5, 10):                           # 3^a mod 10^K only needs a mod 10^K (λ(10^K) divides 10^K)
        tail = pow(3, tail, 10 ** K)
        rows.append((f"{n} floors", short(str(tail).zfill(K)), "too many to write down"))
    e = 3
    while True:
        y = pow(3, e, 10 ** K)
        if y == e:
            break
        e = y
    fr = steps_frames(("x = 3", "x = 3 ^ x"), ("Stack 3s forever. ", "Mint digits", " never change again."), rows, str(e).zfill(K),
                      "Graham's number is a tower of 3s, so it ends like this.", step_ms=800, numx=380)
    return fr


def seventh(out):
    """1/7 = 0.142857... running right, and 1000000000000001/7 = 142857142857143 growing left."""
    width, height = 1200, 700
    W, H = width * S, height * S
    img = ground(W, H)
    q = 10 ** 15 + 1
    assert q % 7 == 0
    left = str(q // 7)
    for (y0, y1) in ((48, 276), (300, 528)):
        panel(img, (56, y0, width - 56, y1), 22)
    glow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d, g = ImageDraw.Draw(img), ImageDraw.Draw(glow)
    fm, fb, fsm = font(False, 32), font(True, 56), font(False, 30)
    R = (width - 98) * S
    runs(d, g, R, 80 * S, [("1 ÷ 7 =", DIM, False, False)], fm, fm, right=True)
    rep = "142857142857"
    runs(d, g, R, 124 * S, [("0.", HI, True, False), (rep, LIT, True, True), ("…", FAINT, True, False)], fb, fb, right=True)
    runs(d, g, R, 204 * S, [("the digits run off to the right, forever →", DIM, False, False)], fsm, fsm, right=True)
    runs(d, g, R, 332 * S, [(f"{q} ÷ 7 =", DIM, False, False)], fm, fm, right=True)
    runs(d, g, R, 376 * S, [(left[:-3], LIT, True, True), (left[-3:], HI, True, False)], fb, fb, right=True)
    runs(d, g, R, 456 * S, [("← the same digits, growing to the left", DIM, False, False)], fsm, fsm, right=True)
    fl = font(True, 32)
    d.text((56 * S, 556 * S), "Add more zeros and it keeps growing left. Carried on", font=fl, fill=HI + (255,))
    d.text((56 * S, 604 * S), "forever, it is another way to write a seventh.", font=fl, fill=HI + (255,))
    finish(img, glow).resize((width, height), Image.LANCZOS).convert("RGB").save(out, optimize=True)
    print("wrote", out)


if __name__ == "__main__":
    save_gif(hero(), MEDIA / "hero.gif")
    save_gif(hero(phone=True), MEDIA / "hero-phone.gif")
    save_gif(tower(), MEDIA / "tower.gif")
    seventh(MEDIA / "seventh.png")
