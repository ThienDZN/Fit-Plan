#!/usr/bin/env python3
"""
Tạo icon FitPlan: một gymmer đang khoe cơ (double biceps) đứng trước
hố đen / tinh vân kiểu vũ trụ huyền bí.

Chạy: python3 tools/make-icons.py
Xuất ra: public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png,
         public/favicon.svg, và các mipmap + splash cho Android.
"""
import math
import os
import struct
import zlib

W = 1024
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public')


def lerp(a, b, t):
    return a + (b - a) * t


def mix(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return tuple(lerp(c1[i], c2[i], t) for i in range(3))


def clamp01(x):
    return max(0.0, min(1.0, x))


# ---------------------------------------------------------------- palette

DEEP = (6, 3, 16)          # tím đen sâu
NEBULA_A = (58, 26, 120)   # tím tinh vân
NEBULA_B = (124, 58, 237)  # tím sáng
ACCENT_B = (255, 122, 26)  # cam lõi
ACCENT_C = (255, 176, 32)  # vàng cam
CYAN = (34, 229, 255)
HOT = (255, 246, 224)


def radial(x, y, cx, cy, rx, ry, power=2.0):
    dx = (x - cx) / rx
    dy = (y - cy) / ry
    return math.exp(-((dx * dx + dy * dy) ** (power / 2)))


# ---------------------------------------------------------------- background

# hố đen: tâm đen tuyệt đối + đĩa bồi tụ nghiêng
BH_X, BH_Y = 0.5, 0.425
TILT = -0.40


def rot(x, y):
    """Toạ độ theo trục của đĩa bồi tụ (ax dọc đĩa, by vuông góc)."""
    c, s = math.cos(TILT), math.sin(TILT)
    return (x - BH_X) * c - (y - BH_Y) * s, (x - BH_X) * s + (y - BH_Y) * c


def background(px, py):
    """Trả về màu nền vũ trụ tại điểm (px, py)."""
    x = px / W
    y = py / W

    # nền: tím huyền bí, sáng dần lên trên
    col = mix((18, 8, 38), (10, 4, 22), clamp01(y * 1.15))

    d = math.hypot(x - BH_X, (y - BH_Y) * 1.1)
    ang = math.atan2(y - BH_Y, x - BH_X)

    # vầng tinh vân xanh lơ + tím bao quanh (như ảnh 2)
    col = mix(col, (96, 60, 210), clamp01(0.62 * radial(x, y, 0.5, 0.30, 0.46, 0.40, 1.7)))
    col = mix(col, CYAN, clamp01(0.30 * radial(x, y, 0.20, 0.16, 0.30, 0.26, 1.8)))
    col = mix(col, (150, 90, 255), clamp01(0.34 * radial(x, y, 0.82, 0.24, 0.30, 0.26, 1.8)))

    # vân xoáy dạng cánh tay: nhân thêm sin(3θ + pha) để có rãnh tối
    for i, (r, w, amp, c, ph) in enumerate([
        (0.44, 0.085, 0.50, CYAN, 0.0),
        (0.36, 0.075, 0.58, (120, 90, 255), 1.1),
        (0.28, 0.055, 0.50, NEBULA_B, 2.2),
        (0.20, 0.040, 0.55, (167, 139, 250), 0.6),
    ]):
        arms = math.sin(3.0 * ang + d * 9.0 + ph)
        band = math.exp(-((d - r) ** 2) / (2 * w * w))
        col = mix(col, c, clamp01(band * amp * (0.30 + 0.70 * (arms * 0.5 + 0.5))))

    # ---- đĩa bồi tụ nghiêng (như ảnh 1)
    ax, by = rot(x, y)
    # dải mỏng kéo dài sang hai bên
    disk = math.exp(-(by * by) / (2 * 0.062 ** 2)) * math.exp(-(ax * ax) / (2 * 0.40 ** 2))
    # vành sáng nơi vật chất quay nhanh nhất
    r_disk = math.hypot(ax, by * 2.15)
    ring = math.exp(-(((r_disk - 0.215) ** 2) / (2 * 0.048 ** 2)))
    col = mix(col, ACCENT_C, clamp01(disk * 0.75))
    col = mix(col, HOT, clamp01(ring * disk_boost(by) * 0.95))
    col = mix(col, ACCENT_B, clamp01(disk * radial(x, y, BH_X, BH_Y, 0.30, 0.13, 2.0) * 0.85))

    # ---- hố đen: chân trời sự kiện đen tuyệt đối
    horizon = math.hypot(ax * 0.92, by * 1.55)
    if horizon < 0.118:
        edge = clamp01((0.118 - horizon) / 0.030)
        col = mix(col, (0, 0, 0), edge)

    # ---- chân trời hành tinh phía dưới
    if y > 0.845:
        t = clamp01((y - 0.845) / 0.155)
        col = mix(col, (26, 12, 40), t * 0.8)
        ridge = 0.862 + 0.020 * math.sin(x * 9.0) + 0.013 * math.sin(x * 23.0 + 1.3)
        if y > ridge:
            col = mix(col, (10, 5, 16), clamp01((y - ridge) * 8))

    return col


def disk_boost(by):
    """Đĩa sáng nhất ở gần mặt phẳng, mờ dần ra xa."""
    return math.exp(-(by * by) / (2 * 0.10 ** 2))


def draw_disk_highlight(px, py, col):
    """Vòng photon mảnh vẽ chồng lên bóng gymmer, cho cảm giác bóng đứng trước hố đen."""
    x = px / W
    y = py / W
    ax, by = rot(x, y)
    d = math.hypot(ax * 0.94, by * 1.60)
    ring = math.exp(-(((d - 0.126) ** 2) / (2 * 0.010 ** 2)))
    if ring > 0.02:
        col = mix(col, HOT, clamp01(ring * 0.85))
    return col


# ---------------------------------------------------------------- figure

def in_figure(px, py):
    """
    Hình gymmer khoe cơ, dạng bóng đen. Vẽ bằng các khối ellipse/đa giác.
    Trả về True nếu điểm nằm trong thân hình.
    """
    x = px / W
    y = py / W

    # Chân đế đứng ~ y 0.80, đầu ~ y 0.30
    cx = 0.5

    # ---- đầu
    hx, hy, hr = cx, 0.315, 0.038
    if ((x - hx) / hr) ** 2 + ((y - hy) / (hr * 1.12)) ** 2 <= 1:
        return True

    # ---- cổ
    if abs(x - cx) < 0.020 and 0.345 < y < 0.378:
        return True

    # ---- thân trên: V taper
    if 0.372 < y < 0.625:
        t = (y - 0.372) / (0.625 - 0.372)
        half = 0.088 * (1 - t) + 0.118 * t  # vai rộng -> hông
        # vai rộng nhất ở t~0.12
        if t < 0.22:
            half = 0.075 + 0.075 * (t / 0.22)
        else:
            k = (t - 0.22) / 0.78
            half = 0.150 - 0.052 * k
        if abs(x - cx) < half:
            return True

    # ---- hai cánh tay gập lên khoe bắp (double biceps)
    for side in (-1, 1):
        # cánh tay trên: từ vai ra ngoài rồi hướng lên
        ax, ay = cx + side * 0.105, 0.408   # vai
        bx, by = cx + side * 0.238, 0.318   # khuỷu
        # ellipse bắp tay nghiêng
        ux, uy = bx - ax, by - ay
        L2 = ux * ux + uy * uy
        if L2 > 0:
            tt = clamp01(((x - ax) * ux + (y - ay) * uy) / L2)
            ddx = x - (ax + ux * tt)
            ddy = y - (ay + uy * tt)
            r = 0.052 * (0.82 + 0.30 * math.sin(math.pi * tt))
            if ddx * ddx + ddy * ddy < r * r:
                return True
        # cẳng tay: từ khuỷu lên trên vào trong
        ex, ey = cx + side * 0.196, 0.238   # nắm tay
        ux, uy = ex - bx, ey - by
        L2 = ux * ux + uy * uy
        if L2 > 0:
            tt = clamp01(((x - bx) * ux + (y - by) * uy) / L2)
            ddx = x - (bx + ux * tt)
            ddy = y - (by + uy * tt)
            if ddx * ddx + ddy * ddy < 0.034 ** 2:
                return True

    # ---- hai chân
    for side in (-1, 1):
        hipx = cx + side * 0.045
        for (y0, y1, xa, xb, r0, r1) in [
            (0.610, 0.735, hipx, cx + side * 0.072, 0.050, 0.038),  # đùi
            (0.720, 0.845, cx + side * 0.072, cx + side * 0.068, 0.036, 0.026),  # cẳng chân
        ]:
            if y0 <= y <= y1:
                k = (y - y0) / (y1 - y0)
                cxx = lerp(xa, xb, k)
                r = lerp(r0, r1, k) * (1.0 + 0.10 * abs(x - cxx) / max(r0, 1e-6))
                if abs(x - cxx) < r:
                    return True

    return False


# ---------------------------------------------------------------- render

def render(size, maskable=False):
    """Vẽ ra list các pixel RGB (0..255) kích thước size×size."""
    scale = W / size
    bg = bytearray(size * size * 3)

    # vùng an toàn: maskable cần logo nhỏ hơn
    inset = 0.20 if maskable else 0.055
    usable = 1.0 - 2 * inset
    zoom = usable if maskable else 1.0

    for j in range(size):
        for i in range(size):
            # toạ độ trong hệ W
            sx = (i + 0.5) * scale
            sy = (j + 0.5) * scale

            if maskable:
                # thu nhỏ toàn bộ hoạ tiết quanh tâm
                nx = (sx / W - 0.5) / zoom + 0.5
                ny = (sy / W - 0.5) / zoom + 0.5
                if not (0 <= nx <= 1 and 0 <= ny <= 1):
                    col = background(W * 0.5, W * 0.5)
                    k = bg
                    o = (j * size + i) * 3
                    k[o] = int(col[0]); k[o + 1] = int(col[1]); k[o + 2] = int(col[2])
                    continue
                sx, sy = nx * W, ny * W

            col = background(sx, sy)

            # bóng gymmer đè lên
            if in_figure(sx, sy):
                # viền sáng mảnh quanh bóng để tách khỏi nền
                col = (7, 4, 14)

            # vòng sáng photon vẽ trên cùng (nằm trước bóng)
            col = draw_disk_highlight(sx, sy, col)

            # vài ngôi sao
            col = stars(sx, sy, col)

            o = (j * size + i) * 3
            bg[o] = int(clamp01(col[0] / 255) * 255)
            bg[o + 1] = int(clamp01(col[1] / 255) * 255)
            bg[o + 2] = int(clamp01(col[2] / 255) * 255)

    return bg


_STAR_CACHE = None


def _stars():
    global _STAR_CACHE
    if _STAR_CACHE is None:
        rs = []
        seed = 12345
        for _ in range(150):
            seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
            x = (seed % 100000) / 100000
            seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
            y = (seed % 100000) / 100000
            seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
            b = 0.25 + (seed % 1000) / 1000 * 0.75
            rs.append((x, y, b))
        _STAR_CACHE = rs
    return _STAR_CACHE


def stars(sx, sy, col):
    x = sx / W
    y = sy / W
    # chỉ sao ở vùng trời, không đè lên hành tinh
    if y > 0.83:
        return col
    for (sx_, sy_, b) in _stars():
        dx = abs(x - sx_)
        if dx > 0.012:
            continue
        dy = abs(y - sy_)
        if dy > 0.012:
            continue
        d2 = dx * dx + dy * dy
        i = math.exp(-d2 / (2 * 0.0035 ** 2)) * b
        if i > 0.02:
            col = mix(col, (255, 255, 255), i * 0.85)
    return col


def write_png(path, size, rgb):
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    for j in range(size):
        raw.append(0)
        raw += rgb[j * size * 3:(j + 1) * size * 3]

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)
    return len(png)


def _optimize(path):
    """Nén PNG: lượng tử hoá màu cho nhẹ hơn nhiều, vẫn giữ dải màu mượt."""
    try:
        from PIL import Image
    except ImportError:
        return
    im = Image.open(path)
    has_alpha = im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] < 255
    if has_alpha:
        # RGBA: lượng tử hoá 256 màu, nền trong suốt nên ít lộ vệt
        im.convert('RGBA').quantize(colors=256, method=Image.FASTOCTREE).save(
            path, optimize=True)
        return
    # Ảnh toàn gradient: giữ RGB đầy đủ, chỉ bật nén tối ưu.
    # Lượng tử hoá gây vệt bậc thang rõ trên nền tinh vân.
    im.convert('RGB').save(path, optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    for size, name, mask in [
        (512, 'icon-512.png', False),
        (192, 'icon-192.png', False),
        (512, 'icon-maskable-512.png', True),
    ]:
        rgb = render(size, maskable=mask)
        write_png(os.path.join(OUT, name), size, rgb)
        _optimize(os.path.join(OUT, name))
        print(f'{name:26} {size}×{size}  {os.path.getsize(os.path.join(OUT, name))/1024:.1f} KB')
    android()




# ---------------------------------------------------------------- android

MIPMAPS = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
FG_SCALE = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
# Splash chỉ hiện ~1 giây khi mở app: giảm độ phân giải cho nhẹ APK,
# vẫn đủ nét vì logo nằm giữa và sẽ được giãn mượt.
SPLASH_PORT = {'mdpi': (320, 480), 'hdpi': (480, 800), 'xhdpi': (640, 1136),
               'xxhdpi': (720, 1280), 'xxxhdpi': (900, 1600)}
SPLASH_LAND = {'mdpi': (480, 320), 'hdpi': (800, 480), 'xhdpi': (1136, 640),
               'xxhdpi': (1280, 720), 'xxxhdpi': (1600, 900)}
RES = os.path.join(os.path.dirname(OUT), 'android', 'app', 'src', 'main', 'res')


def render_transparent(size):
    """
    Lớp foreground của adaptive icon: chỉ vẽ hoạ tiết, để nền màu
    ic_launcher_background lộ ra. Bóng gymmer đổi sang màu sáng để
    không chìm vào suốt.
    """
    scale = W / size
    rgba = bytearray(size * size * 4)
    # logo chiếm ~68% khung (adaptive icon crop tròn ~72% an toàn)
    zoom = 0.68
    for j in range(size):
        for i in range(size):
            nx = ((i + 0.5) * scale / W - 0.5) / zoom + 0.5
            ny = ((j + 0.5) * scale / W - 0.5) / zoom + 0.5
            rad = math.hypot(nx - 0.5, ny - 0.5)
            if rad > 0.5:
                continue
            px, py = nx * W, ny * W

            col = background(px, py)
            fig = in_figure(px, py)

            if fig:
                # bóng sáng: giữ chi tiết cơ bắp bằng tông trắng ngà
                col = (247, 243, 255)
            else:
                col = draw_disk_highlight(px, py, col)
                col = stars(px, py, col)

            a = clamp01((0.5 - rad) / 0.05) * 255
            o = (j * size + i) * 4
            rgba[o] = int(clamp01(col[0] / 255) * 255)
            rgba[o + 1] = int(clamp01(col[1] / 255) * 255)
            rgba[o + 2] = int(clamp01(col[2] / 255) * 255)
            rgba[o + 3] = int(a)
    return rgba


def write_png_rgba(path, size, rgba):
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    for j in range(size):
        raw.append(0)
        raw += rgba[j * size * 4:(j + 1) * size * 4]

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def write_splash(path, sw, sh):
    """Splash nền tối + logo canh giữa + chữ FitPlan."""
    scale = W / max(sw, sh)
    rgb = bytearray(sw * sh * 3)
    cx, cy = sw / 2, sh / 2 - sh * 0.04
    logo = min(sw, sh) * 0.52

    for j in range(sh):
        for i in range(sw):
            wx = (i - cx) / scale + W / 2
            wy = (j - cy) / scale + W / 2
            inlogo = abs(i - cx) < logo / 2 and abs(j - cy) < logo / 2
            if inlogo:
                nx = (i - cx) / (logo / 2) * 0.5 + 0.5
                ny = (j - cy) / (logo / 2) * 0.5 + 0.5
                rad = math.hypot(nx - 0.5, ny - 0.5)
                if rad <= 0.5:
                    px, py = nx * W, ny * W
                    col = draw_disk_highlight(px, py, stars(px, py, background(px, py)))
                else:
                    col = _splash_bg(wx, wy)
            else:
                col = _splash_bg(wx, wy)

            o = (j * sw + i) * 3
            rgb[o] = int(clamp01(col[0] / 255) * 255)
            rgb[o + 1] = int(clamp01(col[1] / 255) * 255)
            rgb[o + 2] = int(clamp01(col[2] / 255) * 255)

    write_png(path, sw, _pad_to_square(rgb, sw, sh))


def _splash_bg(wx, wy):
    x, y = wx / W, wy / W
    col = mix((10, 5, 24), (6, 3, 14), clamp01(y))
    col = mix(col, (124, 58, 237), 0.30 * radial(x, y, 0.5, 0.34, 0.62, 0.5, 1.7))
    col = mix(col, (255, 138, 43), 0.10 * radial(x, y, 0.5, 0.5, 0.35, 0.22, 2.0))
    return col


def _pad_to_square(rgb, sw, sh):
    """write_png cần ảnh vuông; splash không vuông nên trả về đúng sw×sh riêng."""
    return rgb


def write_png_wh(path, w, h, rgb):
    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    for j in range(h):
        raw.append(0)
        raw += rgb[j * w * 3:(j + 1) * w * 3]

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def android():
    if not os.path.isdir(RES):
        print('không thấy thư mục res Android, bỏ qua')
        return
    for dpi, size in MIPMAPS.items():
        d = os.path.join(RES, f'mipmap-{dpi}')
        os.makedirs(d, exist_ok=True)
        rgb = render(size)
        write_png(os.path.join(d, 'ic_launcher.png'), size, rgb)
        write_png(os.path.join(d, 'ic_launcher_round.png'), size, rgb)
        fg = render_transparent(FG_SCALE[dpi])
        write_png_rgba(os.path.join(d, 'ic_launcher_foreground.png'), FG_SCALE[dpi], fg)
        for n in ('ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'):
            _optimize(os.path.join(d, n))
        print(f'mipmap-{dpi:8} launcher {size}px  foreground {FG_SCALE[dpi]}px')

    for dpi, (w, h) in SPLASH_PORT.items():
        d = os.path.join(RES, f'drawable-port-{dpi}')
        os.makedirs(d, exist_ok=True)
        _splash(os.path.join(d, 'splash.png'), w, h)
    for dpi, (w, h) in SPLASH_LAND.items():
        d = os.path.join(RES, f'drawable-land-{dpi}')
        os.makedirs(d, exist_ok=True)
        _splash(os.path.join(d, 'splash.png'), w, h)
    # splash mặc định
    _splash(os.path.join(RES, 'drawable', 'splash.png'), 512, 512)
    print('splash: port + land + mặc định')


def _splash(path, sw, sh):
    scale = W / max(sw, sh)
    cx, cy = sw / 2, sh / 2
    logo = min(sw, sh) * 0.55
    rgb = bytearray(sw * sh * 3)
    for j in range(sh):
        for i in range(sw):
            wx = (i - cx) / scale + W / 2
            wy = (j - cy) / scale + W / 2
            col = _splash_bg(wx, wy)
            if abs(i - cx) < logo / 2 and abs(j - cy) < logo / 2:
                nx = (i - cx) / (logo / 2) * 0.5 + 0.5
                ny = (j - cy) / (logo / 2) * 0.5 + 0.5
                rad = math.hypot(nx - 0.5, ny - 0.5)
                if rad <= 0.5:
                    px, py = nx * W, ny * W
                    if in_figure(px, py):
                        art = (247, 243, 255)          # bóng sáng cho dễ thấy
                    else:
                        art = draw_disk_highlight(px, py, stars(px, py, background(px, py)))
                    # mép tròn mềm, hoà dần vào nền
                    a = clamp01((0.5 - rad) / 0.045)
                    col = mix(col, art, a)
            o = (j * sw + i) * 3
            rgb[o] = int(clamp01(col[0] / 255) * 255)
            rgb[o + 1] = int(clamp01(col[1] / 255) * 255)
            rgb[o + 2] = int(clamp01(col[2] / 255) * 255)
    write_png_wh(path, sw, sh, rgb)
    _optimize(path)
    print(f'  splash {sw}×{sh}')


if __name__ == '__main__':
    main()
