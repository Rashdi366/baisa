"""Draws the app's icons and start-up pictures. Needs Pillow.   python tools/icons.py"""
import math
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "icons")
DARK_TOP, DARK_LOW = (27, 42, 55), (10, 17, 24)
BLUE, VIOLET = (51, 140, 237), (152, 135, 239)
DAY = {"dark": (12, 21, 29), "light": (243, 245, 247)}


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def mark(size, track, back=None):
    """The ring of the day with a star in it, on a transparent ground, drawn four times too large and scaled down."""
    n = size * 4
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c, r, w = n / 2, n * 0.40, n * 0.115
    box = [c - r, c - r, c + r, c + r]
    d.arc(box, 0, 360, fill=track + (255,), width=round(w))
    start, end = -90, 178
    d.arc(box, start, end, fill=BLUE + (255,), width=round(w))
    for a in (start, end):                                     # round ends
        x, y = c + (r - w / 2) * math.cos(math.radians(a)), c + (r - w / 2) * math.sin(math.radians(a))
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=BLUE + (255,))
    pts, big, small = [], n * 0.205, n * 0.098
    for i in range(10):
        a, q = math.radians(-90 + 36 * i), big if i % 2 == 0 else small
        pts.append((c + q * math.cos(a), c + n * 0.008 + q * math.sin(a)))
    d.polygon(pts, fill=VIOLET + (255,))
    d.line(pts + pts[:2], fill=VIOLET + (255,), width=round(n * 0.028), joint="curve")      # softens the points
    return img.resize((size, size), Image.LANCZOS)


def ground(size):
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        d.line([(0, y), (size, y)], fill=mix(DARK_TOP, DARK_LOW, y / (size - 1)))
    return img


def icon(size, share):
    """share: how much of the square the mark takes. Maskable icons need more air around it."""
    img, m = ground(size), round(size * share)
    pic = mark(m, (36, 58, 80))
    img.paste(pic, ((size - m) // 2, (size - m) // 2), pic)
    return img


def startup(w, h, scale, theme):
    img, m = Image.new("RGB", (w, h), DAY[theme]), 132 * scale
    pic = mark(m, (30, 48, 66) if theme == "dark" else (205, 221, 240))
    img.paste(pic, ((w - m) // 2, (h - m) // 2), pic)
    return img


def save(img, name):
    path = os.path.join(OUT, name)
    img = img.convert("RGB").quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE) if name.startswith("start") else img
    img.save(path, optimize=True)
    print(name, img.size, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    save(icon(180, 0.78), "apple-touch-icon.png")
    save(icon(192, 0.78), "icon-192.png")
    save(icon(512, 0.78), "icon-512.png")
    save(icon(512, 0.62), "icon-maskable-512.png")
    for w, h, k in ((440, 956, 3), (430, 932, 3), (420, 912, 3), (402, 874, 3), (393, 852, 3), (390, 844, 3), (375, 812, 3), (375, 667, 2)):
        for theme in DAY:
            save(startup(w * k, h * k, k, theme), "start-%dx%d-%s.png" % (w, h, theme))
