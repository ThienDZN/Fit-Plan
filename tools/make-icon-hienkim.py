#!/usr/bin/env python3
"""
Icon "Hiện kim + mắt" (bản 4.5): khối vuông vàng trong suốt xoay 45° (hiện kim
không gian) với con mắt đỏ của Nhãn Thần ở giữa, nền tối ánh vàng.
Bản vẽ gốc: design/icon-hien-kim.svg (hệ toạ độ 256×256). Script này vẽ lại
bằng Pillow (máy không có trình render SVG), siêu lấy mẫu 4× cho mịn; dùng lại
các hàm gradient của tools/make-icon-tamnhan.py.

Chạy:   python3 tools/make-icon-hienkim.py
Xuất:   public/icon-192.png, icon-512.png, icon-maskable-512.png, favicon.svg
        android mipmap-*/ic_launcher{,_round,_bg,_foreground}.png
        android drawable*/splash.png (giữ nguyên kích thước sẵn có)
"""
import importlib.util
import os
import shutil

from PIL import Image, ImageChops, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('tamnhan', os.path.join(HERE, 'make-icon-tamnhan.py'))
T = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(T)
hexc, radial, linear_y, paint, Pen, save = T.hexc, T.radial, T.linear_y, T.paint, T.Pen, T.save

ROOT = T.ROOT
PUBLIC = T.PUBLIC
RES = T.RES
SVG = os.path.join(ROOT, 'design', 'icon-hien-kim.svg')
SS = T.SS


def cubic(p0, p1, p2, p3, n=40):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append((
            u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
            u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
        ))
    return out


# Mắt: M70 128 C88 98 108 86 128 86 S168 98 186 128 C168 158 148 170 128 170 S88 158 70 128
EYE = (
    cubic((70, 128), (88, 98), (108, 86), (128, 86))
    + cubic((128, 86), (148, 86), (168, 98), (186, 128))[1:]
    + cubic((186, 128), (168, 158), (148, 170), (128, 170))[1:]
    + cubic((128, 170), (108, 170), (88, 158), (70, 128))[1:]
)


def draw_background(img):
    px = img.size[0]
    full = Pen(px)
    bg = radial(px, *full.p(128, 128), 192 * full.k, [
        (0, hexc('#2a1a05')), (0.75, hexc('#07050a')), (1, hexc('#000000')),
    ])
    img.alpha_composite(bg)


def draw_mark(img, pen):
    px = img.size[0]
    k = pen.k

    # Khối vuông vàng trong suốt: vẽ thẳng rồi xoay 45° quanh tâm.
    cube = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    x0, y0 = pen.p(58, 58)
    x1, y1 = pen.p(198, 198)
    m = Image.new('L', (px, px), 0)
    ImageDraw.Draw(m).rounded_rectangle((x0, y0, x1, y1), radius=18 * k, fill=255)
    fill = linear_y(px, y0, y1, [
        (0, hexc('#fff3b0', 0.55)), (0.5, hexc('#ffd23f', 0.3)), (1, hexc('#b8860b', 0.45)),
    ])
    paint(cube, fill, m)
    d = ImageDraw.Draw(cube)
    d.rounded_rectangle((x0, y0, x1, y1), radius=18 * k, outline=hexc('#ffd23f'), width=max(1, round(5 * k)))
    ix0, iy0 = pen.p(78, 78)
    ix1, iy1 = pen.p(178, 178)
    d.rounded_rectangle((ix0, iy0, ix1, iy1), radius=12 * k, outline=hexc('#fff3b0', 0.6), width=max(1, round(2 * k)))
    cx, cy = pen.p(128, 128)
    cube = cube.rotate(45, resample=Image.BICUBIC, center=(cx, cy))
    img.alpha_composite(cube)

    d = ImageDraw.Draw(img)
    # Vệt phản quang trên mặt khối.
    a, b = pen.p(60, 80), pen.p(96, 44)
    w = max(1, round(4 * k))
    d.line([a, b], fill=hexc('#fffbe6', 0.7), width=w)
    for X, Y in (a, b):
        d.ellipse((X - w / 2, Y - w / 2, X + w / 2, Y + w / 2), fill=hexc('#fffbe6', 0.7))

    # Mắt: lòng mắt tối, viền vàng.
    eye = pen.pts(EYE)
    d.polygon(eye, fill=hexc('#14060c'))
    d.line(eye + [eye[0]], fill=hexc('#ffd23f'), width=max(1, round(4 * k)), joint='curve')

    # Mống mắt đỏ phát sáng.
    ex, ey = pen.p(128, 128)
    r = 30 * k
    iris = radial(px, ex, ey, r, [(0, hexc('#ffe3e3')), (0.3, hexc('#ff2d55')), (1, hexc('#5a0016'))])
    im = Image.new('L', (px, px), 0)
    ImageDraw.Draw(im).ellipse((ex - r, ey - r, ex + r, ey + r), fill=255)
    paint(img, iris, im)

    # Đồng tử dọc + đốm sáng.
    d = ImageDraw.Draw(img)
    p0, p1 = pen.p(123, 104), pen.p(133, 152)
    d.rounded_rectangle((p0[0], p0[1], p1[0], p1[1]), radius=5 * k, fill=hexc('#120006'))
    hx, hy = pen.p(139, 116)
    hr = 5 * k
    d.ellipse((hx - hr, hy - hr, hx + hr, hy + hr), fill=hexc('#ffffff'))


def render(size, *, bg=True, mark=True, scale=1.0, shape='square'):
    px = size * SS
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    if bg:
        draw_background(img)
    if mark:
        draw_mark(img, Pen(px, scale))
    if shape != 'square':
        m = Image.new('L', (px, px), 0)
        dd = ImageDraw.Draw(m)
        if shape == 'circle':
            dd.ellipse((0, 0, px - 1, px - 1), fill=255)
        else:
            dd.rounded_rectangle((0, 0, px - 1, px - 1), radius=56 / 256 * px, fill=255)
        img.putalpha(ImageChops.multiply(img.getchannel('A'), m))
    return img.resize((size, size), Image.LANCZOS)


# Adaptive icon: khung 108dp, vùng an toàn tròn bán kính 33dp. Khối xoay 45° có
# bán kính ngoại tiếp ~100 đơn vị → thu vào ~30dp.
FG_SCALE = (30 / 54) * (128 / 100)
ROUND_SCALE = 0.92
MASKABLE_SCALE = 0.8


def splash(path, w, h):
    px = max(w, h) * 2
    img = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    draw_background(img)
    side = round(min(w, h) * 2 * 0.62)
    mark = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    draw_mark(mark, Pen(side))
    img.alpha_composite(mark, ((px - side) // 2, (px - side) // 2))
    left, top = (px - w * 2) // 2, (px - h * 2) // 2
    out = img.crop((left, top, left + w * 2, top + h * 2)).resize((w, h), Image.LANCZOS)
    save(out, path, rgb=True)


def main():
    print('Web:')
    save(render(512, shape='rounded'), os.path.join(PUBLIC, 'icon-512.png'))
    save(render(192, shape='rounded'), os.path.join(PUBLIC, 'icon-192.png'))
    save(render(512, scale=MASKABLE_SCALE), os.path.join(PUBLIC, 'icon-maskable-512.png'), rgb=True)
    shutil.copyfile(SVG, os.path.join(PUBLIC, 'favicon.svg'))
    print('   public/favicon.svg (chép từ design/icon-hien-kim.svg)')
    print('Android:')
    for dpi, (legacy, adaptive) in T.MIPMAPS.items():
        dd = os.path.join(RES, f'mipmap-{dpi}')
        save(render(legacy, shape='rounded'), os.path.join(dd, 'ic_launcher.png'))
        save(render(legacy, scale=ROUND_SCALE, shape='circle'), os.path.join(dd, 'ic_launcher_round.png'))
        save(render(adaptive, mark=False), os.path.join(dd, 'ic_launcher_bg.png'), rgb=True)
        save(render(adaptive, bg=False, scale=FG_SCALE), os.path.join(dd, 'ic_launcher_foreground.png'))
    for name in sorted(os.listdir(RES)):
        p = os.path.join(RES, name, 'splash.png')
        if name.startswith('drawable') and os.path.isfile(p):
            w, h = Image.open(p).size
            splash(p, w, h)


if __name__ == '__main__':
    main()
