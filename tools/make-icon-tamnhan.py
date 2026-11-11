#!/usr/bin/env python3
"""
Icon "Tam Nhãn" (bản 4.2): tam giác đỏ thẫm với ba con mắt đỏ, nền vũ trụ tối.
Bản vẽ gốc: design/icon-tam-nhan.svg (hệ toạ độ 256×256). Script này vẽ lại
đúng bản đó bằng Pillow (không cần trình render SVG), siêu lấy mẫu 4× cho mịn.

Chạy:   python3 tools/make-icon-tamnhan.py
Xuất:   public/icon-192.png, icon-512.png, icon-maskable-512.png, favicon.svg
        android mipmap-*/ic_launcher{,_round,_bg,_foreground}.png
        android drawable*/splash.png (giữ nguyên kích thước sẵn có)
"""
import math
import os
import shutil

from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, 'public')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
SVG = os.path.join(ROOT, 'design', 'icon-tam-nhan.svg')
SS = 4  # siêu lấy mẫu

# ------------------------------------------------------------------ màu


def hexc(h, a=1.0):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), round(a * 255))


def palette(stops):
    """Bảng 256 màu RGBA nội suy từ các mốc [(t, (r,g,b,a)), ...]."""
    out = []
    for i in range(256):
        t = i / 255
        for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
            if t <= t1:
                k = 0 if t1 == t0 else (t - t0) / (t1 - t0)
                out.append(tuple(round(c0[j] + (c1[j] - c0[j]) * k) for j in range(4)))
                break
        else:
            out.append(stops[-1][1])
    return out


def colorize(gray, stops):
    """Ảnh 'L' (0..255 = vị trí gradient) → RGBA theo bảng màu."""
    pal = palette(stops)
    bands = [gray.point([pal[i][c] for i in range(256)]) for c in range(4)]
    return Image.merge('RGBA', bands)


# ------------------------------------------------------------------ gradient


_RADIAL = None


def _radial_base():
    """Ảnh 512×512 'L': 0 ở tâm → 255 đúng tại bán kính 256 và mọi điểm ngoài đó.
    (Image.radial_gradient của Pillow chưa chạm 255 ở mép khung nên lộ viền vuông.)"""
    global _RADIAL
    if _RADIAL is None:
        n = 512
        data = []
        for y in range(n):
            dy = y + 0.5 - n / 2
            for x in range(n):
                dx = x + 0.5 - n / 2
                data.append(min(255, round(math.hypot(dx, dy) / (n / 2) * 255)))
        _RADIAL = Image.new('L', (n, n))
        _RADIAL.putdata(data)
    return _RADIAL


def radial(size, cx, cy, r, stops):
    """Gradient tròn: tâm (cx,cy), bán kính r (pixel), trên ảnh size×size."""
    base = _radial_base()
    d = max(1, round(r * 2))
    g = base.resize((d, d), Image.BILINEAR)
    canvas = Image.new('L', (size, size), 255)
    canvas.paste(g, (round(cx - r), round(cy - r)))
    # Phần ngoài bán kính giữ 255 (mốc cuối).
    return colorize(canvas, stops)


def linear_y(size, y0, y1, stops):
    col = Image.new('L', (1, size))
    for y in range(size):
        t = 0 if y1 == y0 else (y - y0) / (y1 - y0)
        col.putpixel((0, y), max(0, min(255, round(t * 255))))
    return colorize(col.resize((size, size)), stops)


def linear_x(size, x0, x1, stops):
    row = Image.new('L', (size, 1))
    for x in range(size):
        t = 0 if x1 == x0 else (x - x0) / (x1 - x0)
        row.putpixel((x, 0), max(0, min(255, round(t * 255))))
    return colorize(row.resize((size, size)), stops)


def paint(dst, src, mask):
    """Phủ src lên dst qua mặt nạ (nhân alpha của src với mask)."""
    a = ImageChops.multiply(src.getchannel('A'), mask)
    layer = src.copy()
    layer.putalpha(a)
    dst.alpha_composite(layer)


# ------------------------------------------------------------------ hình


def quad(p0, p1, p2, n=48):
    return [
        ((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
         (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
        for t in (i / n for i in range(n + 1))
    ]


def almond(cx, cy, s):
    """M-30 0 Q0 -24 30 0 Q0 24 -30 0 Z (đơn vị thiết kế)."""
    P = lambda x, y: (cx + x * s, cy + y * s)  # noqa: E731
    return quad(P(-30, 0), P(0, -24), P(30, 0)) + quad(P(30, 0), P(0, 24), P(-30, 0))[1:]


TRI = [(128, 40), (214, 192), (42, 192)]
EYES = [(128, 104, 1.05), (90, 162, 0.95), (166, 162, 0.95)]
STARS = [(40, 52, 1.6, 0.7), (212, 46, 1.2, 0.6), (222, 196, 1.6, 0.5), (36, 204, 1.2, 0.6), (190, 226, 1.0, 0.5), (70, 30, 1.0, 0.5)]


class Pen:
    """Vẽ trong hệ 256 đơn vị lên ảnh px×px, có thể thu/phóng + dời tâm phần hình."""

    def __init__(self, px, scale=1.0, cx=128, cy=128):
        self.px = px
        self.k = px / 256 * scale
        self.ox = px / 2 - cx * self.k
        self.oy = px / 2 - cy * self.k

    def p(self, x, y):
        return (self.ox + x * self.k, self.oy + y * self.k)

    def pts(self, pts):
        return [self.p(x, y) for x, y in pts]

    def mask(self):
        return Image.new('L', (self.px, self.px), 0)


def draw_background(img, pen, stars=True):
    px = img.size[0]
    full = Pen(px)  # nền luôn tràn khung, không theo tỉ lệ phần hình
    bg = radial(px, *full.p(128, 115), 192 * full.k, [
        (0, hexc('#1c0620')), (0.6, hexc('#07020b')), (1, hexc('#000000')),
    ])
    img.alpha_composite(bg)
    if stars:
        d = ImageDraw.Draw(img)
        for x, y, r, a in STARS:
            X, Y = full.p(x, y)
            R = r * full.k
            d.ellipse((X - R, Y - R, X + R, Y + R), fill=(255, 255, 255, round(a * 255)))


def draw_mark(img, pen, aura=True):
    px = img.size[0]
    k = pen.k
    if aura:
        img.alpha_composite(radial(px, *pen.p(128, 140), 104 * k, [
            (0, hexc('#ff1f4b', 0.45)), (1, hexc('#ff1f4b', 0)),
        ]))
    tri = pen.pts(TRI)
    # Nền tam giác: đỏ thẫm mờ dần lên đỉnh.
    m = pen.mask()
    ImageDraw.Draw(m).polygon(tri, fill=255)
    paint(img, linear_y(px, pen.p(0, 40)[1], pen.p(0, 192)[1], [
        (0, hexc('#3a0012', 0.2)), (1, hexc('#3a0012', 0.85)),
    ]), m)
    # Viền tam giác: góc bo tròn.
    m = pen.mask()
    w = max(1, round(7 * k))
    dm = ImageDraw.Draw(m)
    dm.line(tri + [tri[0], tri[1]], fill=255, width=w, joint='curve')
    for x, y in tri:
        dm.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=255)
    paint(img, linear_y(px, pen.p(0, 40)[1], pen.p(0, 192)[1], [
        (0, hexc('#ff8aa6')), (1, hexc('#b0002f')),
    ]), m)

    for ex, ey, es in EYES:
        shape = pen.pts(almond(ex, ey, es))
        clip = pen.mask()
        ImageDraw.Draw(clip).polygon(shape, fill=255)
        paint(img, Image.new('RGBA', (px, px), hexc('#000000')), clip)
        # Mống mắt đỏ, cắt theo viền mắt.
        cx, cy = pen.p(ex, ey)
        iris = radial(px, cx, cy, 12 * es * k, [
            (0, hexc('#fff0f3')), (0.45, hexc('#ff1f4b')), (0.999, hexc('#3a0010')), (1, hexc('#3a0010', 0)),
        ])
        paint(img, iris, clip)
        d = ImageDraw.Draw(img)
        # Đồng tử khe dọc + đốm sáng.
        sw, sh = 4.4 * es * k, 20 * es * k
        d.rounded_rectangle((cx - sw / 2, cy - sh / 2, cx + sw / 2, cy + sh / 2), radius=2 * es * k, fill=(0, 0, 0, 255))
        hx, hy = pen.p(ex + 4 * es, ey - 5 * es)
        hr = 2.2 * es * k
        d.ellipse((hx - hr, hy - hr, hx + hr, hy + hr), fill=(255, 255, 255, 230))
        # Viền mi: đỏ – hồng nhạt – đỏ.
        m = pen.mask()
        lw = max(1, round(3.6 * es * k))
        ImageDraw.Draw(m).line(shape + [shape[1]], fill=255, width=lw, joint='curve')
        x0, x1 = pen.p(ex - 30 * es, 0)[0], pen.p(ex + 30 * es, 0)[0]
        paint(img, linear_x(px, x0, x1, [
            (0, hexc('#ff1f4b')), (0.5, hexc('#ffd0da')), (1, hexc('#ff1f4b')),
        ]), m)


# ------------------------------------------------------------------ xuất


def render(size, *, bg=True, mark=True, scale=1.0, shape='square', stars=True, aura=True):
    """shape: 'square' (tràn), 'rounded' (bo 56/256), 'circle'."""
    px = size * SS
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    # Tâm phần hình: trọng tâm tam giác (hơi thấp hơn tâm khung) khi thu nhỏ vào vùng an toàn.
    pen = Pen(px, scale, 128, 128 if scale == 1.0 else 134)
    if bg:
        draw_background(img, pen, stars)
    if mark:
        draw_mark(img, pen, aura)
    if shape != 'square':
        m = Image.new('L', (px, px), 0)
        d = ImageDraw.Draw(m)
        if shape == 'circle':
            d.ellipse((0, 0, px - 1, px - 1), fill=255)
        else:
            d.rounded_rectangle((0, 0, px - 1, px - 1), radius=56 / 256 * px, fill=255)
        img.putalpha(ImageChops.multiply(img.getchannel('A'), m))
    return img.resize((size, size), Image.LANCZOS)


def save(img, path, rgb=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    (img.convert('RGB') if rgb else img).save(path, optimize=True)
    print('  ', os.path.relpath(path, ROOT), f'{img.size[0]}×{img.size[1]}')


# Adaptive icon: khung 108dp, vùng an toàn tròn 66dp. Tam giác (bán kính ngoại
# tiếp ~101 đơn vị) thu vào bán kính 28dp (chừa lề trong vùng 33dp) → tỉ lệ so với cả khung 256 đơn vị.
FG_SCALE = (28 / 54) * (128 / 101)
# Bản tròn / maskable: thu nhẹ để đỉnh tam giác không chạm mép.
SAFE_SCALE = 0.86

MIPMAPS = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}


def splash(path, w, h):
    px = max(w, h) * 2
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    draw_background(img, Pen(px), stars=True)
    side = min(w, h) * 2 * 0.62
    mark = Image.new('RGBA', (round(side), round(side)), (0, 0, 0, 0))
    draw_mark(mark, Pen(round(side), 1.0, 128, 128))
    img.alpha_composite(mark, (round((px - side) / 2), round((px - side) / 2)))
    left, top = (px - w * 2) // 2, (px - h * 2) // 2
    out = img.crop((left, top, left + w * 2, top + h * 2)).resize((w, h), Image.LANCZOS)
    save(out, path, rgb=True)


def main():
    print('Web:')
    save(render(512, shape='rounded'), os.path.join(PUBLIC, 'icon-512.png'))
    save(render(192, shape='rounded'), os.path.join(PUBLIC, 'icon-192.png'))
    save(render(512, scale=0.8), os.path.join(PUBLIC, 'icon-maskable-512.png'), rgb=True)
    shutil.copyfile(SVG, os.path.join(PUBLIC, 'favicon.svg'))
    print('   public/favicon.svg (chép từ design/icon-tam-nhan.svg)')

    if not os.path.isdir(RES):
        print('Không thấy thư mục res Android, bỏ qua.')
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
