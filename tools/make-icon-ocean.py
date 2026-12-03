#!/usr/bin/env python3
"""
Icon "Nhãn Thần Đại Dương" (bản 4.7): một con mắt teal phát sáng trong vòng bồi tụ của hố đen,
nền đại dương vũ trụ tối, vài bọt nước nổi lên. Cùng tông với nền app (hố đen teal) và skin Nhãn Thần mới nhất.

Dùng lại bộ vẽ của tools/make-icon-tamnhan.py (Pillow, siêu lấy mẫu 4×).

Chạy:   python3 tools/make-icon-ocean.py
Xuất:   public/icon-192.png, icon-512.png, icon-maskable-512.png, favicon.svg
        android mipmap-*/ic_launcher{,_round,_bg,_foreground}.png, drawable*/splash.png
"""
import importlib.util
import math
import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('tn', os.path.join(HERE, 'make-icon-tamnhan.py'))
tn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tn)
hexc, radial, linear_x, paint, almond, Pen, save = tn.hexc, tn.radial, tn.linear_x, tn.paint, tn.almond, tn.Pen, tn.save
ROOT, PUBLIC, RES, SS = tn.ROOT, tn.PUBLIC, tn.RES, tn.SS

TILT = -0.42  # đĩa bồi tụ nghiêng
STARS = [(42, 50, 1.5, 0.7), (214, 44, 1.2, 0.6), (222, 200, 1.5, 0.5), (34, 206, 1.2, 0.6), (184, 228, 1.0, 0.5), (74, 28, 1.0, 0.5)]
BUBBLES = [(186, 78, 5.0), (200, 58, 3.2), (172, 52, 2.4)]
RING_R = 66  # bán kính vòng mắt (đơn vị 256)


def draw_background(img, pen, stars=True):
    px = img.size[0]
    full = Pen(px)
    img.alpha_composite(radial(px, *full.p(128, 128), 190 * full.k, [
        (0, hexc('#073a46')), (0.55, hexc('#03141b')), (1, hexc('#000203')),
    ]))
    # Đĩa bồi tụ: nhiều vòng elip mảnh, nghiêng, sáng dần về lõi.
    layer = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = full.p(128, 128)
    for i in range(14):
        t = i / 13
        rx = (86 + 42 * t) * full.k
        ry = (30 + 16 * t) * full.k
        a = round(255 * (0.62 - 0.5 * t))
        col = (159, 243, 245, a) if i < 5 else (47, 190, 205, a)
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=col, width=max(1, round(1.6 * full.k)))
    layer = layer.rotate(math.degrees(-TILT), center=(cx, cy), resample=Image.BICUBIC)
    glow = layer.filter(ImageFilter.GaussianBlur(5 * full.k))
    img.alpha_composite(glow)
    img.alpha_composite(layer)
    if stars:
        dd = ImageDraw.Draw(img)
        for x, y, r, a in STARS:
            X, Y = full.p(x, y)
            R = r * full.k
            dd.ellipse((X - R, Y - R, X + R, Y + R), fill=(255, 255, 255, round(a * 255)))


def draw_mark(img, pen, aura=True):
    px = img.size[0]
    k = pen.k
    cx, cy = pen.p(128, 128)
    if aura:
        img.alpha_composite(radial(px, cx, cy, 104 * k, [
            (0, hexc('#5fe6e0', 0.45)), (1, hexc('#5fe6e0', 0)),
        ]))
    # Lõi đen của hố đen sau con mắt.
    d = ImageDraw.Draw(img)
    r = RING_R * k
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(1, 6, 9, 255))
    # Vòng viền: gradient aqua sáng → teal.
    m = pen.mask()
    w = max(1, round(5 * k))
    ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), outline=255, width=w)
    paint(img, tn.linear_y(px, cy - r, cy + r, [(0, hexc('#d9fdff')), (1, hexc('#1aa3b3'))]), m)

    # Con mắt hạnh nhân.
    es = 1.5
    shape = pen.pts(almond(128, 128, es))
    clip = pen.mask()
    ImageDraw.Draw(clip).polygon(shape, fill=255)
    paint(img, Image.new('RGBA', (px, px), hexc('#001015')), clip)
    iris = radial(px, cx, cy, 15 * es * k, [
        (0, hexc('#e8ffff')), (0.4, hexc('#5fe6e0')), (0.999, hexc('#04505c')), (1, hexc('#04505c', 0)),
    ])
    paint(img, iris, clip)
    sw, sh = 4.6 * es * k, 20 * es * k
    d.rounded_rectangle((cx - sw / 2, cy - sh / 2, cx + sw / 2, cy + sh / 2), radius=2 * es * k, fill=(0, 6, 9, 255))
    hx, hy = pen.p(128 + 4.5 * es, 128 - 5.5 * es)
    hr = 2.3 * es * k
    d.ellipse((hx - hr, hy - hr, hx + hr, hy + hr), fill=(255, 255, 255, 235))
    # Viền mi: aqua – trắng – aqua.
    m = pen.mask()
    ImageDraw.Draw(m).line(shape + [shape[1]], fill=255, width=max(1, round(3.4 * es * k)), joint='curve')
    paint(img, linear_x(px, pen.p(128 - 30 * es, 0)[0], pen.p(128 + 30 * es, 0)[0], [
        (0, hexc('#2fc7d3')), (0.5, hexc('#eaffff')), (1, hexc('#2fc7d3')),
    ]), m)
    # Bọt nước nổi lên.
    for bx, by, br in BUBBLES:
        X, Y = pen.p(bx, by)
        R = br * k
        d.ellipse((X - R, Y - R, X + R, Y + R), outline=(190, 250, 252, 220), width=max(1, round(1.4 * k)))
        d.ellipse((X - R * 0.45, Y - R * 0.55, X - R * 0.1, Y - R * 0.2), fill=(255, 255, 255, 200))


def render(size, *, bg=True, mark=True, scale=1.0, shape='square', stars=True, aura=True):
    px = size * SS
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    pen = Pen(px, scale, 128, 128)
    if bg:
        draw_background(img, pen, stars)
    if mark:
        draw_mark(img, pen, aura)
    if shape != 'square':
        m = Image.new('L', (px, px), 0)
        dm = ImageDraw.Draw(m)
        if shape == 'circle':
            dm.ellipse((0, 0, px - 1, px - 1), fill=255)
        else:
            dm.rounded_rectangle((0, 0, px - 1, px - 1), radius=56 / 256 * px, fill=255)
        img.putalpha(ImageChops.multiply(img.getchannel('A'), m))
    return img.resize((size, size), Image.LANCZOS)


# Adaptive icon: vòng mắt (bán kính ~74 gồm bọt) thu vào bán kính 28dp trong khung 108dp.
FG_SCALE = (28 / 54) * (128 / 74)
SAFE_SCALE = 0.86
MIPMAPS = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}

FAVICON = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="75%"><stop offset="0" stop-color="#073a46"/><stop offset=".55" stop-color="#03141b"/><stop offset="1" stop-color="#000203"/></radialGradient>
    <radialGradient id="ir"><stop offset="0" stop-color="#e8ffff"/><stop offset=".4" stop-color="#5fe6e0"/><stop offset="1" stop-color="#04505c"/></radialGradient>
    <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9fdff"/><stop offset="1" stop-color="#1aa3b3"/></linearGradient>
  </defs>
  <rect width="256" height="256" rx="56" fill="url(#bg)"/>
  <g transform="rotate(-24 128 128)" fill="none" stroke="#7fe3ea" stroke-width="1.6">
    <ellipse cx="128" cy="128" rx="92" ry="34" opacity=".6"/><ellipse cx="128" cy="128" rx="112" ry="42" opacity=".35"/><ellipse cx="128" cy="128" rx="126" ry="48" opacity=".2"/>
  </g>
  <circle cx="128" cy="128" r="66" fill="#010609" stroke="url(#rg)" stroke-width="5"/>
  <path d="M83 128 Q128 92 173 128 Q128 164 83 128Z" fill="#001015" stroke="#bff6f8" stroke-width="3.4" stroke-linejoin="round"/>
  <circle cx="128" cy="128" r="22" fill="url(#ir)" clip-path="inset(0)"/>
  <rect x="125.5" y="114" width="5" height="28" rx="2.5" fill="#00060a"/>
  <circle cx="136" cy="120" r="3.4" fill="#fff"/>
  <g fill="none" stroke="#bffafc" stroke-width="1.4"><circle cx="186" cy="78" r="5"/><circle cx="200" cy="58" r="3.2"/><circle cx="172" cy="52" r="2.4"/></g>
</svg>
'''


def splash(path, w, h):
    px = max(w, h) * 2
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    draw_background(img, Pen(px), stars=True)
    side = round(min(w, h) * 2 * 0.62)
    mark = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    draw_mark(mark, Pen(side, 1.0, 128, 128))
    img.alpha_composite(mark, (round((px - side) / 2), round((px - side) / 2)))
    left, top = (px - w * 2) // 2, (px - h * 2) // 2
    save(img.crop((left, top, left + w * 2, top + h * 2)).resize((w, h), Image.LANCZOS), path, rgb=True)


def main():
    print('Web:')
    save(render(512, shape='rounded'), os.path.join(PUBLIC, 'icon-512.png'))
    save(render(192, shape='rounded'), os.path.join(PUBLIC, 'icon-192.png'))
    save(render(512, scale=0.8), os.path.join(PUBLIC, 'icon-maskable-512.png'), rgb=True)
    os.makedirs(os.path.join(ROOT, 'design'), exist_ok=True)
    for p in (os.path.join(PUBLIC, 'favicon.svg'), os.path.join(ROOT, 'design', 'icon-ocean.svg')):
        with open(p, 'w') as f:
            f.write(FAVICON)
    print('   public/favicon.svg, design/icon-ocean.svg')
    if not os.path.isdir(RES):
        return
    print('Android:')
    for dpi, (legacy, adaptive) in MIPMAPS.items():
        d = os.path.join(RES, f'mipmap-{dpi}')
        save(render(legacy, shape='rounded'), os.path.join(d, 'ic_launcher.png'))
        save(render(legacy, scale=SAFE_SCALE, shape='circle'), os.path.join(d, 'ic_launcher_round.png'))
        save(render(adaptive, mark=False), os.path.join(d, 'ic_launcher_bg.png'), rgb=True)
        save(render(adaptive, bg=False, scale=FG_SCALE), os.path.join(d, 'ic_launcher_foreground.png'))
    for name in sorted(os.listdir(RES)):
        p = os.path.join(RES, name, 'splash.png')
        if name.startswith('drawable') and os.path.isfile(p):
            w, h = Image.open(p).size
            splash(p, w, h)


if __name__ == '__main__':
    main()
