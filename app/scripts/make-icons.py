#!/usr/bin/env python3
"""Generate room app icons from scratch (no rsvg-convert needed)."""
from PIL import Image, ImageDraw
import io, struct

COLOR_BG = (0x16, 0x16, 0x19)
COLOR_STROKE = (244, 242, 237)
COLOR_ACCENT = (230, 181, 140)
COLOR_BORDER = (80, 80, 90)

def make_svg(size=24):
    # Reproduce the landing site favicon at any size.
    r = size * 0.276
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">\n'
        f'  <rect x="0.75" y="0.75" width="{size-1.5}" height="{size-1.5}" rx="{r}" fill="#161619"/>\n'
        f'  <rect x="0.75" y="0.75" width="{size-1.5}" height="{size-1.5}" rx="{r}" fill="none" '
        f'stroke="rgba(255,255,255,0.16)" stroke-width="1"/>\n'
        f'  <path d="M{size*0.304} {size*0.717}V{size*0.408}c0-{size*0.104} {size*0.104}-{size*0.208} '
        f'{size*0.208}-{size*0.208}h{size*0.292}" fill="none" stroke="#f4f2ed" stroke-width="1.75" '
        f'stroke-linecap="round"/>\n'
        f'  <circle cx="{size*0.667}" cy="{size*0.667}" r="{size*0.071}" fill="#e6b58c"/>\n'
        f'</svg>\n'
    )

def make_png(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Rounded rect background
    radius = size * 0.12
    draw.rounded_rectangle(
        [(2, 2), (size - 3, size - 3)],
        radius=radius,
        fill=COLOR_BG,
        outline=COLOR_BORDER,
        width=1,
    )
    # Bracket path
    x0 = int(size * 0.28)
    y0 = int(size * 0.38)
    x1 = int(size * 0.55)
    y1 = int(size * 0.73)
    corner = int(size * 0.08)
    # Bottom-left arc + vertical
    draw.arc([x0, y0, x0 + corner, y0 + corner], 180, 270, fill=COLOR_STROKE, width=2)
    draw.line([(x0, y0), (x0, y1)], fill=COLOR_STROKE, width=2)
    # Bottom-right arc
    draw.arc([x1 - corner, y1 - corner, x1, y1], 90, 180, fill=COLOR_STROKE, width=2)
    # Dot
    cx = int(size * 0.68)
    cy = int(size * 0.68)
    dr = int(size * 0.06)
    draw.ellipse([cx - dr, cy - dr, cx + dr, cy + dr], fill=COLOR_ACCENT)
    return img

sizes = [16, 24, 32, 48, 64, 128, 256]
out = "build-icons"

# PNGs
for s in sizes:
    make_png(s).save(f"{out}/icon{s}x{s}.png")

# Windows .ico (multi-size)
def png_to_ico(png_data, width, height):
    icon_w = min(width, height)
    buf = io.BytesIO(png_data)
    img = Image.open(buf)
    img = img.resize((icon_w, icon_w), Image.LANCZOS)
    out = io.BytesIO()
    img.save(out, format="ICO", sizes=[(icon_w, icon_w)])
    return out.getvalue()

ico_data = b""
# Header: reserved=0, type=1(ico), count=len
sizes_list = [(s, s) for s in [16, 24, 32, 48, 64, 128]]
# We'll use Pillow's ICO which is easier
ico_img = make_png(256)
ico_img.save(f"{out}/favicon.ico")

print("Icons generated ✓")
