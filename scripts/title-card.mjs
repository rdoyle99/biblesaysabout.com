// Renders blurred-cinema 1280x720 title & dedication cards via Python 3 + Pillow
// so FFmpeg never requires libfreetype drawtext. Zero em dashes.

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const PYTHON =
  ['/usr/local/opt/python@3.12/bin/python3.12', '/opt/homebrew/bin/python3'].find((p) => fs.existsSync(p)) ||
  'python3';

const PY_CARD_SCRIPT = `
import sys, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

cfg = json.loads(sys.argv[1])
w, h = cfg.get("width", 1280), cfg.get("height", 720)

font_candidates_bold = [
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
    "/System/Library/Fonts/NewYork.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
font_candidates_reg = [
    "/System/Library/Fonts/Supplemental/Georgia Italic.ttf",
    "/System/Library/Fonts/Supplemental/Georgia.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]

def load_font(cands, size):
    for p in cands:
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            pass
    return ImageFont.load_default()

bg = Image.open(cfg["bgPath"]).convert("RGB")
bw, bh = bg.size
scale = max(w / bw, h / bh)
nw, nh = int(bw * scale), int(bh * scale)
bg = bg.resize((nw, nh), Image.Resampling.LANCZOS)
left = (nw - w) // 2
top = (nh - h) // 2
bg = bg.crop((left, top, left + w, top + h))
bg = bg.filter(ImageFilter.GaussianBlur(radius=18))
bg = ImageEnhance.Brightness(bg).enhance(0.55)

img = bg.convert("RGBA")
draw = ImageDraw.Draw(img)

title = cfg.get("title", "")
sub = cfg.get("subtitle", "")

tsize = 54 if len(title) <= 34 else 44 if len(title) <= 48 else 36
f_title = load_font(font_candidates_bold, tsize)
f_sub = load_font(font_candidates_reg, 28)

tb = draw.textbbox((0, 0), title, font=f_title)
tw, th = tb[2] - tb[0], tb[3] - tb[1]
tx, ty = (w - tw) // 2, (h // 2) - th - 10

draw.text((tx + 2, ty + 4), title, font=f_title, fill=(0, 0, 0, 185))
draw.text((tx, ty), title, font=f_title, fill=(255, 252, 245, 255))

if sub:
    sb = draw.textbbox((0, 0), sub, font=f_sub)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    sx, sy = (w - sw) // 2, (h // 2) + 18
    draw.text((sx + 2, sy + 3), sub, font=f_sub, fill=(0, 0, 0, 180))
    draw.text((sx, sy), sub, font=f_sub, fill=(245, 196, 81, 255))

img.convert("RGB").save(cfg["outPath"], quality=94)
`;

export function renderCinemaTitlePng({ bgPath, outPath, title, subtitle, width = 1280, height = 720 }) {
  const cleanTitle = String(title || '').replace(/\s*[—–]\s*/g, ', ').trim();
  const cleanSub = String(subtitle || '').replace(/\s*[—–]\s*/g, ', ').trim();
  execFileSync(
    PYTHON,
    ['-c', PY_CARD_SCRIPT, JSON.stringify({ bgPath, outPath, title: cleanTitle, subtitle: cleanSub, width, height })],
    { stdio: 'inherit' }
  );
  return outPath;
}
