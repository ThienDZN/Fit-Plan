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
BH_X, BH_Y = 0.5, 0.318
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

# ---- Điểm kiểm soát cho hình gymmer khoe cơ (hệ toạ độ 0..1) ----
# Tỉ lệ theo người thật ~7,5 đầu. Đầu nhỏ, vai rộng, eo thon, tay gập khoe bắp.

def _seg(x, y, ax, ay, bx, by):
    """Khoảng cách từ điểm (x,y) tới đoạn thẳng AB, kèm tham số t trên đoạn."""
    ux, uy = bx - ax, by - ay
    L2 = ux * ux + uy * uy
    if L2 <= 1e-12:
        return math.hypot(x - ax, y - ay), 0.0
    t = clamp01(((x - ax) * ux + (y - ay) * uy) / L2)
    return math.hypot(x - (ax + ux * t), y - (ay + uy * t)), t


def _limb(x, y, ax, ay, bx, by, r0, r1, bulge=0.0):
    """Chi thể dạng ống thuôn, có thể phình giữa (cơ bắp)."""
    d, t = _seg(x, y, ax, ay, bx, by)
    r = lerp(r0, r1, t) * (1.0 + bulge * math.sin(math.pi * t))
    return d < r


def in_figure(px, py):
    """
    Bóng gymmer khoe cơ, dạng BÁN THÂN (không chân) như logo kinh điển:
    vai rất rộng, đầu nhỏ, thân thuôn dần xuống thành mũi V nhọn.
    Dạng này đọc được cả ở 32px vì mảng đen lớn, tương phản mạnh.
    """
    x = px / W
    y = py / W
    cx = 0.5

    # ---------- đầu (nhỏ, nằm thấp giữa hai vai)
    if ((x - cx) / 0.056) ** 2 + ((y - 0.302) / 0.062) ** 2 <= 1:
        return True
    # cổ nối đầu vào thân
    if abs(x - cx) < 0.040 and 0.340 < y < 0.392:
        return True

    # ---------- thân: vai cực rộng rồi thuôn xuống mũi V
    if 0.368 < y < 0.876:
        t = (y - 0.368) / (0.876 - 0.368)
        if t < 0.13:
            half = lerp(0.150, 0.300, t / 0.13)          # dốc vai nở rất nhanh
        elif t < 0.34:
            k = (t - 0.13) / 0.21
            half = lerp(0.300, 0.268, k)                 # ngực
        elif t < 0.68:
            k = (t - 0.34) / 0.34
            half = lerp(0.268, 0.168, k * k * (3 - 2 * k))   # eo thu vào
        else:
            k = (t - 0.68) / 0.32
            # xuống mũi V nhưng bo tròn ở đáy
            half = lerp(0.168, 0.020, k ** 0.82)
            if t > 0.955:
                # bo góc đáy: thu nhanh để thành cung tròn
                e = (t - 0.955) / 0.045
                half *= math.sqrt(max(0.0, 1.0 - e * e))
        if abs(x - cx) < half:
            return True

    # ---------- hai tay gập khoe bắp
    for side in (-1, 1):
        # vai -> khuỷu: bắp tay to, phình giữa
        sx, sy = cx + side * 0.245, 0.430
        ex, ey = cx + side * 0.392, 0.318
        if _limb(x, y, sx, sy, ex, ey, 0.062, 0.048, bulge=0.42):
            return True
        # khuỷu -> nắm tay: cẳng tay thuôn
        fx, fy = cx + side * 0.330, 0.196
        if _limb(x, y, ex, ey, fx, fy, 0.047, 0.033, bulge=0.14):
            return True
        # nắm tay
        if ((x - fx) / 0.044) ** 2 + ((y - fy) / 0.048) ** 2 <= 1:
            return True
        # vai (deltoid) tròn nối thân với tay
        if ((x - (cx + side * 0.212)) / 0.108) ** 2 + ((y - 0.404) / 0.072) ** 2 <= 1:
            return True

    return False


# ---------------------------------------------------------------- render

def _rim_light(sx, sy):
    """Độ sáng viền quanh bóng: càng sát mép càng sáng."""
    x, y = sx / W, sy / W
    for r in (0.006, 0.011, 0.017):
        # lấy 8 hướng, nếu có hướng ra ngoài bóng thì đây là mép
        for k in range(8):
            a = k * math.pi / 4.0
            if not in_figure((x + math.cos(a) * r) * W, (y + math.sin(a) * r) * W):
                return clamp01(1.0 - r / 0.020)
    return 0.0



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
                # Thu nhỏ hoạ tiết quanh tâm (vùng an toàn 80%).
                # Ngoài vùng đó KHÔNG lấp bằng một màu phẳng (thành khung
                # tím) và cũng KHÔNG kẹp về rìa (thành vệt kéo). Thay vào
                # đó phóng toạ độ ra xa tâm, tức là kéo dài vũ trụ ra sát
                # mép như một nền liền mạch.
                nx = (sx / W - 0.5) / zoom + 0.5
                ny = (sy / W - 0.5) / zoom + 0.5
                span = 1.0 - 2 * 0.22
                nx = 0.5 + (nx - 0.5) * span
                ny = 0.5 + (ny - 0.5) * span
                sx, sy = nx * W, ny * W

            col = background(sx, sy)
            fig = in_figure(sx, sy)

            if fig:
                # bóng gymmer đứng TRƯỚC hố đen: che kín chân trời sự kiện
                # Bóng không còn đen tuyền: pha một chút tím sáng để hình
                # nổi khối trên nền tối, viền dày và rõ hơn.
                col = (30, 16, 58)
                rim = _rim_light(sx, sy)
                if rim > 0:
                    col = mix(col, (196, 168, 255), rim * 1.0)
            else:
                # vòng photon chỉ vẽ phần lộ ra ngoài bóng
                col = draw_disk_highlight(sx, sy, col)
                # sao chỉ nằm trên nền, không rắc lên thân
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
            if in_figure(px, py):
                # Cùng tông với icon chính (tím đậm + viền sáng) để người
                # dùng thấy một hình duy nhất, không phải hai phong cách.
                col = (30, 16, 58)
                rim = _rim_light(px, py)
                if rim > 0:
                    col = mix(col, (210, 190, 255), rim)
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


def _round_rgba(size, rgb):
    """Cắt bản sao hình vuông thành hình tròn, cạnh mượt (khử răng cưa)."""
    rgba = bytearray(size * size * 4)
    r = size / 2.0
    # bề dày vùng chuyển tiếp để cạnh không lởm chởm
    edge = max(0.75, size / 160.0)
    for j in range(size):
        for i in range(size):
            d = math.hypot(i + 0.5 - r, j + 0.5 - r)
            a = clamp01((r - d) / edge) * 255
            o = (j * size + i) * 4
            k = (j * size + i) * 3
            rgba[o] = rgb[k]
            rgba[o + 1] = rgb[k + 1]
            rgba[o + 2] = rgb[k + 2]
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
        # Bản tròn: dùng bố cục maskable (logo thu vào vùng an toàn) rồi cắt
        # mặt nạ tròn, nên hình không bị xén ở đỉnh và cạnh không răng cưa.
        rgb_round = render(size, maskable=True)
        write_png_rgba(
            os.path.join(d, 'ic_launcher_round.png'), size, _round_rgba(size, rgb_round)
        )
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
