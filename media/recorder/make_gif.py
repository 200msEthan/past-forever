"""Turn the frames from rec.js into media/playground.gif (needs Pillow).

One shared palette for every frame keeps the colors steady, and unchanged
frames are merged so the file stays small. The finished screen (code typed,
answer showing) goes first, so a still preview or the first second of a page
load shows the payoff instead of an empty box. The GIF loops, so the order
of everything after it is unchanged.
"""
import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
FRAMES = HERE / "frames"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "playground.gif"


def finished_screen_first(frames, times):
    """Rotate the loop so it opens on its last (finished) frame."""
    return frames[-1:] + frames[:-1], times[-1:] + times[:-1]


def main():
    plan = json.loads((FRAMES / "frames.json").read_text(encoding="utf-8"))
    imgs = [Image.open(FRAMES / name).convert("RGB") for name, _ in plan]
    # palette from a strip of sample frames so every color on screen gets a slot
    sample = Image.new("RGB", (imgs[0].width, imgs[0].height * 4))
    for i, k in enumerate((0, len(imgs) // 3, 2 * len(imgs) // 3, -1)):
        sample.paste(imgs[k], (0, i * imgs[0].height))
    pal = sample.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    frames, times = [], []
    for img, (_, ms) in zip(imgs, plan):
        q = img.quantize(palette=pal, dither=Image.Dither.NONE)
        if frames and q.tobytes() == frames[-1].tobytes():
            times[-1] += ms
            continue
        frames.append(q)
        times.append(ms)
    frames, times = finished_screen_first(frames, times)
    frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=times, loop=0, optimize=True, disposal=1)
    print(f"{OUT}: {len(frames)} frames, {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
