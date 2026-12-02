"""Render the promo video frame by frame.
Usage: python3 render.py raw.mp4 cover.jpg mix.wav out.mp4 [preview_times...]"""
import sys, math, subprocess, functools, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from timeline import *

HERE = __file__.rsplit('/', 1)[0]
FD = HERE + '/fonts/'
W, H, FPS = 1080, 1920, 30
NAVY = (11, 35, 80); NAVY_D = (5, 18, 48); YEL = (255, 204, 21); WHITE = (255, 255, 255)
RED = (225, 45, 45); GREEN = (46, 175, 90); INK = (12, 20, 40)

@functools.lru_cache(None)
def F(name, size): return ImageFont.truetype(FD + name, size)
ANTON = 'Anton-Regular.ttf'; PB = 'Poppins-Black.ttf'; PXB = 'Poppins-ExtraBold.ttf'
PBO = 'Poppins-Bold.ttf'; PSB = 'Poppins-SemiBold.ttf'; PM = 'Poppins-Medium.ttf'

# ---------------- easing ----------------
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease_out_cubic(x): x = clamp(x); return 1 - (1 - x) ** 3
def ease_in_cubic(x): x = clamp(x); return x ** 3
def ease_out_back(x, s=1.9):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def lerp(a, b, t): return a + (b - a) * t

# ---------------- sprite helpers ----------------
def text_sprite(text, font, fill=WHITE, stroke=0, stroke_fill=(0, 0, 0)):
    bb = font.getbbox(text, stroke_width=stroke)
    w, h = bb[2] - bb[0] + 4, bb[3] - bb[1] + 4
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((-bb[0] + 2, -bb[1] + 2), text, font=font, fill=fill,
                            stroke_width=stroke, stroke_fill=stroke_fill)
    return im

def shadow(sp, blur=16, off=(0, 10), op=0.55, pad=40):
    w, h = sp.size
    out = Image.new('RGBA', (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    a = sp.getchannel('A').point(lambda v: int(v * op))
    sh = Image.new('RGBA', sp.size, (0, 0, 0, 255)); sh.putalpha(a)
    out.alpha_composite(sh, (pad + off[0], pad + off[1]))
    out = out.filter(ImageFilter.GaussianBlur(blur))
    out.alpha_composite(sp, (pad, pad))
    return out

def paste(base, sp, cx, cy, scale=1.0, alpha=1.0, rot=0.0):
    """Composite sprite centred at (cx, cy) with scale / alpha / rotation; clips safely."""
    if alpha <= 0.003 or scale <= 0.01: return
    if abs(scale - 1) > 1e-3:
        sp = sp.resize((max(1, int(sp.width * scale)), max(1, int(sp.height * scale))), Image.BICUBIC)
    if abs(rot) > 0.05:
        sp = sp.rotate(rot, Image.BICUBIC, expand=True)
    if alpha < 0.999:
        sp = sp.copy(); sp.putalpha(sp.getchannel('A').point(lambda v: int(v * alpha)))
    x0, y0 = int(round(cx - sp.width / 2)), int(round(cy - sp.height / 2))
    sx0, sy0 = max(0, -x0), max(0, -y0)
    sx1, sy1 = min(sp.width, base.width - x0), min(sp.height, base.height - y0)
    if sx1 <= sx0 or sy1 <= sy0: return
    if (sx0, sy0, sx1, sy1) != (0, 0, sp.width, sp.height): sp = sp.crop((sx0, sy0, sx1, sy1))
    base.alpha_composite(sp, (x0 + sx0, y0 + sy0))

def rrect(w, h, r, fill, outline=None, ow=0):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=fill, outline=outline, width=ow)
    return im

def pill(text, font, fg, bg, padx=34, pady=16, outline=None, ow=0):
    t = text_sprite(text, font, fg)
    p = rrect(t.width + 2 * padx, t.height + 2 * pady, (t.height + 2 * pady) // 2, bg, outline, ow)
    p.alpha_composite(t, (padx, pady)); return p

def rich_sprite(segs, font):
    parts = [text_sprite(t, font, c) for t, c in segs]
    asc = max(font.getbbox(t)[1] for t, _ in segs)
    sp_w = font.getlength(' ') * 0
    w = sum(p.width for p in parts) - 4 * (len(parts) - 1)
    h = max(p.height for p in parts) + 10
    im = Image.new('RGBA', (int(w), h), (0, 0, 0, 0)); x = 0
    for (t, c), p in zip(segs, parts):
        top = font.getbbox(t)[1] - asc
        im.alpha_composite(p, (int(x), int(top))); x += p.width - 4
    return im

def starburst(d, fill=YEL, n=22, inner=0.84):
    S = d * 2
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); c = S / 2
    pts = []
    for i in range(n * 2):
        a = math.pi * i / n; r = c * (1 if i % 2 == 0 else inner)
        pts.append((c + r * math.cos(a), c + r * math.sin(a)))
    ImageDraw.Draw(im).polygon(pts, fill=fill)
    return im.resize((d, d), Image.LANCZOS)

def price_badge(d):
    b = starburst(d)
    ImageDraw.Draw(b).ellipse((d * 0.13, d * 0.13, d * 0.87, d * 0.87), outline=NAVY, width=max(3, d // 90))
    t1 = text_sprite('₹299', F(ANTON, int(d * 0.33)), NAVY)
    t2 = text_sprite('ONLY', F(PB, int(d * 0.12)), RED)
    b.alpha_composite(t1, ((d - t1.width) // 2, int(d * 0.25)))
    b.alpha_composite(t2, ((d - t2.width) // 2, int(d * 0.25) + t1.height - 2))
    return b

def check_badge(d):
    im = Image.new('RGBA', (d * 2, d * 2), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
    dr.ellipse((0, 0, d * 2 - 1, d * 2 - 1), fill=GREEN, outline=WHITE, width=d // 6)
    dr.line([(d * 0.55, d * 1.02), (d * 0.88, d * 1.36), (d * 1.48, d * 0.66)], fill=WHITE, width=d // 4, joint='curve')
    return im.resize((d, d), Image.LANCZOS)

def envelope(w):
    h = int(w * 0.68); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
    dr.rounded_rectangle((0, 0, w - 1, h - 1), 14, fill=WHITE)
    lw = max(4, w // 30)
    dr.line([(8, 10), (w / 2, h * 0.58), (w - 8, 10)], fill=NAVY, width=lw, joint='curve')
    dr.line([(8, h - 10), (w * 0.38, h * 0.46)], fill=(150, 160, 185), width=lw // 2)
    dr.line([(w - 8, h - 10), (w * 0.62, h * 0.46)], fill=(150, 160, 185), width=lw // 2)
    return im

def lock_icon(s):
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
    dr.rounded_rectangle((s * 0.15, s * 0.45, s * 0.85, s * 0.95), s // 10, fill=GREEN)
    dr.arc((s * 0.27, s * 0.08, s * 0.73, s * 0.75), 180, 360, fill=GREEN, width=max(3, s // 9))
    return im

def card(w, h, fill=NAVY + (238,), border=YEL, bw=5, r=36):
    return rrect(w, h, r, fill, border, bw)

def shine(sp, p, width=0.18, strength=0.65):
    """Diagonal light sweep across a sprite; p in 0..1 is sweep position."""
    if p <= 0 or p >= 1: return sp
    w, h = sp.size
    band = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(band)
    x = lerp(-w * 0.6, w * 1.4, p); bw = w * width
    dr.polygon([(x, 0), (x + bw, 0), (x + bw - h * 0.5, h), (x - h * 0.5, h)], fill=int(255 * strength))
    band = band.filter(ImageFilter.GaussianBlur(bw * 0.25))
    band = ImageChops.multiply(band, sp.getchannel('A'))
    white = Image.new('RGBA', (w, h), (255, 255, 255, 0)); white.putalpha(band)
    out = sp.copy(); out.alpha_composite(white); return out

# ---------------- assets ----------------
def make_book(cover, width):
    h = int(width * cover.height / cover.width)
    c = cover.resize((width, h), Image.LANCZOS).convert('RGBA')
    sw = int(width * 0.06)  # spine shading
    grad = Image.new('L', (sw, 1)); grad.putdata([int(120 * (1 - i / sw) ** 1.6) for i in range(sw)])
    dark = Image.new('RGBA', (sw, h), (0, 0, 0, 0)); dark.putalpha(grad.resize((sw, h)))
    c.alpha_composite(dark, (0, 0))
    hl = Image.new('RGBA', (3, h), (255, 255, 255, 90)); c.alpha_composite(hl, (sw, 0))
    pe = max(4, width // 45)  # page edges on the right
    book = Image.new('RGBA', (width + pe, h + pe // 2), (0, 0, 0, 0))
    pages = rrect(width, h, 4, (236, 233, 225, 255))
    dp = ImageDraw.Draw(pages)
    for i in range(0, h, 3): dp.line([(width - pe * 2, i), (width, i)], fill=(210, 205, 195, 255))
    book.alpha_composite(pages, (pe, pe // 2)); book.alpha_composite(c, (0, 0))
    ImageDraw.Draw(book).rectangle((0, 0, width - 1, h - 1), outline=(30, 30, 30, 120), width=2)
    return book

def load_cover(path):
    # white book page inside the supplied mock-up (measured edges)
    return Image.open(path).convert('RGB').crop((106, 113, 919, 1271))

def radial_bg(c_in, c_out, cx=0.5, cy=0.4):
    y, x = np.mgrid[0:H, 0:W]
    d = np.sqrt(((x - W * cx) / W) ** 2 + ((y - H * cy) / H * 0.75) ** 2)
    t = np.clip(d / 0.75, 0, 1)[..., None]
    a = np.array(c_in) * (1 - t) + np.array(c_out) * t
    return Image.fromarray(a.astype(np.uint8), 'RGB').convert('RGBA')

def rays_sprite(n=14, size=1100):
    im = Image.new('L', (size, size), 0); dr = ImageDraw.Draw(im); c = size / 2
    for i in range(n):
        a0 = 2 * math.pi * i / n; a1 = a0 + math.pi / n * 0.55
        dr.polygon([(c, c), (c + size * math.cos(a0), c + size * math.sin(a0)),
                    (c + size * math.cos(a1), c + size * math.sin(a1))], fill=255)
    yy, xx = np.mgrid[0:size, 0:size]; fall = np.clip(1 - np.hypot(xx - c, yy - c) / c, 0, 1) ** 1.3
    m = (np.asarray(im) * fall * 0.10).astype(np.uint8)
    sp = Image.new('RGBA', (size, size), YEL + (0,)); sp.putalpha(Image.fromarray(m))
    return sp

class Particles:
    def __init__(s, n=46, seed=3):
        r = np.random.default_rng(seed)
        s.x = r.uniform(0, W, n); s.y0 = r.uniform(0, H, n); s.v = r.uniform(40, 140, n)
        s.sz = r.uniform(3, 9, n); s.ph = r.uniform(0, 6.28, n); s.a = r.uniform(60, 170, n)
    def draw(s, base, t):
        layer = Image.new('RGBA', base.size, (0, 0, 0, 0)); dr = ImageDraw.Draw(layer)
        for i in range(len(s.x)):
            y = (s.y0[i] - s.v[i] * t) % (H + 40) - 20
            x = s.x[i] + 18 * math.sin(t * 1.3 + s.ph[i]); r = s.sz[i]
            dr.ellipse((x - r, y - r, x + r, y + r), fill=YEL + (int(s.a[i]),))
        base.alpha_composite(layer.filter(ImageFilter.GaussianBlur(1.2)))

def bg_frame(t, BG, RAYS, PARTS, cx=540, cy=760):
    f = BG.copy()
    r = RAYS.rotate(t * 9, Image.BILINEAR).resize((2200, 2200), Image.BILINEAR)
    paste(f, r, cx, cy)
    PARTS.draw(f, t)
    return f

# ---------------- captions ----------------
CAP_FONT = (PXB, 76)
@functools.lru_cache(None)
def caption_sprite(ci, active):
    words = CAPTIONS[ci]; font = F(*CAP_FONT); stroke = 8
    sp = font.getlength(' ')
    sizes = [font.getbbox(w[0], stroke_width=stroke) for w in words]
    widths = [b[2] - b[0] for b in sizes]
    lines, cur, cw = [], [], 0
    for i, w in enumerate(widths):
        if cur and cw + sp + w > 940: lines.append(cur); cur, cw = [], 0
        cw += (sp if cur else 0) + w; cur.append(i)
    lines.append(cur)
    asc, desc = font.getmetrics(); lh = asc + desc + 6
    im = Image.new('RGBA', (1040, lh * len(lines) + 40), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    for li, ln in enumerate(lines):
        tw = sum(widths[i] for i in ln) + sp * (len(ln) - 1); x = (1040 - tw) / 2; y = 20 + li * lh
        for i in ln:
            text, _, _, hi = words[i]; b = sizes[i]
            if i == active:
                pad = 14
                dr.rounded_rectangle((x - pad, y + 12, x + widths[i] + pad, y + lh - 4), 18, fill=YEL)
                dr.text((x - b[0], y), text, font=font, fill=NAVY)
            else:
                dr.text((x - b[0], y), text, font=font, fill=YEL if hi else WHITE,
                        stroke_width=stroke, stroke_fill=(0, 0, 0))
            x += widths[i] + sp
    return shadow(im, blur=10, off=(0, 6), op=0.6, pad=20)

def draw_captions(f, r):
    for ci, words in enumerate(CAPTIONS):
        s, e = words[0][1], words[-1][2]
        nxt = CAPTIONS[ci + 1][0][1] if ci + 1 < len(CAPTIONS) else e + 0.3
        end = min(nxt, e + 0.45)
        if s - 0.04 <= r < end:
            active = -1
            for i, w in enumerate(words):
                if w[1] - 0.04 <= r: active = i
            lt = r - s
            sc = lerp(0.72, 1.0, ease_out_back(lt / 0.16, 2.4))
            paste(f, caption_sprite(ci, active), 540, 1395, sc, clamp(lt / 0.06))
            return

# ---------------- callouts ----------------
CW, CH, CY = 980, 320, 300
def callout_assets(book_small):
    A = {}
    # cover
    c = card(CW, CH)
    t1 = text_sprite('THE SERVICE CODE', F(ANTON, 76), YEL)
    t2 = text_sprite('Food & Beverage Service Guide', F(PSB, 32), WHITE)
    p = pill('E-BOOK  •  PDF', F(PB, 32), NAVY, YEL, 26, 10)
    x0 = 300; c.alpha_composite(t1, (x0, 52)); c.alpha_composite(t2, (x0 + 2, 52 + t1.height + 12))
    c.alpha_composite(p, (x0, 52 + t1.height + t2.height + 34))
    A['cover_card'] = shadow(c); A['cover_book'] = shadow(book_small, 12, (6, 10), 0.6, 30)
    # price
    c = card(CW, CH)
    t = text_sprite('Food & Beverage Service', F(PSB, 30), (220, 228, 245))
    c.alpha_composite(t, (430, 60))
    t = text_sprite('in Hindi + English', F(PSB, 30), (220, 228, 245))
    c.alpha_composite(t, (430, 100))
    A['price_card'] = shadow(c); A['price_badge'] = shadow(price_badge(330), 12, (0, 10), 0.5, 30)
    A['buy'] = shadow(pill('BUY NOW  →', F(ANTON, 64), WHITE, RED, 46, 14), 10, (0, 8), 0.5, 26)
    st = pill('MUST-READ', F(PB, 38), RED, (255, 255, 255, 235), 22, 6, RED, 5)
    A['stamp'] = st
    # lang
    c = card(CW, CH)
    t = text_sprite('1 E-BOOK  •  2 LANGUAGES', F(PBO, 40), YEL); c.alpha_composite(t, ((CW - t.width) // 2, 40))
    A['lang_card'] = shadow(c)
    A['hindi'] = shadow(pill('हिंदी', F(PB, 76), NAVY, WHITE, 52, 2), 10, (0, 8), 0.45, 24)
    A['english'] = shadow(pill('ENGLISH', F(ANTON, 78), NAVY, YEL, 48, 12), 10, (0, 8), 0.45, 24)
    A['plus'] = text_sprite('+', F(PB, 90), WHITE)
    # url
    c = card(CW, CH)
    t = text_sprite('VISIT OUR WEBSITE', F(PBO, 40), YEL); c.alpha_composite(t, ((CW - t.width) // 2, 42))
    A['url_card'] = shadow(c)
    A['urlbar'] = rrect(900, 120, 60, WHITE); A['lock'] = lock_icon(54)
    # pay
    c = card(CW, CH)
    t = text_sprite('PAY EASILY WITH', F(PBO, 40), YEL); c.alpha_composite(t, ((CW - t.width) // 2, 42))
    t = text_sprite('Instant & secure UPI payment', F(PM, 28), (205, 215, 235)); c.alpha_composite(t, ((CW - t.width) // 2, 252))
    A['pay_card'] = shadow(c)
    A['gpay'] = shadow(pill('GPay', F(PB, 64), NAVY, WHITE, 54, 10), 10, (0, 8), 0.45, 24)
    A['phonepe'] = shadow(pill('PhonePe', F(PB, 64), WHITE, (95, 37, 159), 54, 10), 10, (0, 8), 0.45, 24)
    # email
    c = card(CW, CH)
    t1 = text_sprite('E-BOOK DELIVERED', F(ANTON, 72), WHITE)
    t2 = text_sprite('straight to your Email ID', F(PSB, 36), YEL)
    t3 = text_sprite('right after payment', F(PM, 30), (205, 215, 235))
    c.alpha_composite(t1, (330, 58)); c.alpha_composite(t2, (332, 58 + t1.height + 14))
    c.alpha_composite(t3, (332, 58 + t1.height + t2.height + 26))
    A['email_card'] = shadow(c); A['env'] = shadow(envelope(220), 10, (0, 8), 0.5, 24); A['check'] = check_badge(86)
    # audience
    c = card(CW, CH)
    t = text_sprite('PERFECT FOR', F(ANTON, 58), YEL); c.alpha_composite(t, ((CW - t.width) // 2, 26))
    A['aud_card'] = shadow(c)
    A['chips'] = [pill(s, F(PB, 42), NAVY, WHITE, 30, 8) for s in ('WAITERS', 'CAPTAINS', 'F&B STUDENTS', 'PROFESSIONALS')]
    # hurry
    c = card(CW, CH, RED + (245,), YEL, 6)
    t1 = text_sprite('DER MAT KIJIYE!', F(ANTON, 104), WHITE)
    t2 = text_sprite('ORDER TODAY  @  ₹299 ONLY', F(PB, 46), YEL)
    c.alpha_composite(t1, ((CW - t1.width) // 2, 48)); c.alpha_composite(t2, ((CW - t2.width) // 2, 70 + t1.height))
    A['hurry_card'] = shadow(c)
    return A

URL = 'www.theservicenexus.com'

def draw_callout(f, kind, r, s, e, A):
    lt = r - s; dur = e - s
    ein = ease_out_back(lt / 0.32, 1.6)
    out = clamp((e - r) / 0.18)
    sc = lerp(0.55, 1.0, ein) * lerp(0.85, 1.0, out); al = clamp(lt / 0.12) * out
    cy = CY + (1 - ease_out_cubic(lt / 0.3)) * -60
    def sub(sp, x, y, t0, s0=0.2, extra=1.0, rot=0.0):
        k = lt - t0
        if k < 0: return
        ss = lerp(s0, 1, ease_out_back(k / 0.28, 2.2)) * sc * extra
        paste(f, sp, 540 + (x - 540) * sc, cy + (y - CY) * sc, ss, al * clamp(k / 0.08), rot)
    key = {'cover': 'cover_card', 'price': 'price_card', 'lang': 'lang_card', 'url': 'url_card',
           'pay': 'pay_card', 'email': 'email_card', 'audience': 'aud_card', 'hurry': 'hurry_card'}[kind]
    if kind == 'hurry':
        sh = 10 * math.sin(lt * 45) * math.exp(-lt * 4)
        paste(f, A[key], 540 + sh, cy, sc * (1 + 0.03 * math.sin(lt * 9)), al)
        return
    paste(f, A[key], 540, cy, sc, al)
    if kind == 'cover':
        bk = shine(A['cover_book'], (lt - 0.55) / 0.6)
        sub(bk, 190, CY + 4, 0.08, 0.3, 1.0, 6 * (1 - ease_out_cubic(lt / 0.6)) - 4)
    elif kind == 'price':
        sub(A['price_badge'], 215, CY + 6, 0.30, 0.1, 1 + 0.04 * math.sin(lt * 6), 8 * math.sin(lt * 2.2))
        sub(A['buy'], 705, CY + 50, 0.55, 0.3, 1 + 0.05 * max(0, math.sin(lt * 8)))
        if lt > 2.3:
            k = lt - 2.3; sc2 = lerp(2.2, 1, ease_out_cubic(k / 0.18))
            paste(f, A['stamp'], 540 - 325 * sc, cy + 158 * sc, sc * sc2, al * clamp(k / 0.1), -8)
    elif kind == 'lang':
        sub(A['hindi'], 290, CY + 40, 0.10)
        sub(A['plus'], 540, CY + 38, 0.45)
        sub(A['english'], 770, CY + 40, 0.70)
    elif kind == 'url':
        sub(A['urlbar'], 540, CY + 50, 0.05, 0.6)
        if lt > 0.1:
            n = int(clamp((lt - 0.25) / (0.045 * len(URL))) * len(URL))
            txt = URL[:n] + ('|' if (lt * 2.5) % 1 < 0.6 or n < len(URL) else ' ')
            ts = text_sprite(txt, F(PSB, 50), NAVY)
            ls = A['lock']; bar_l = 540 - 450 * sc
            paste(f, ls, bar_l + 60 * sc, cy + 50 * sc, sc, al)
            paste(f, ts, bar_l + 110 * sc + ts.width * sc / 2, cy + 50 * sc, sc, al)
    elif kind == 'pay':
        sub(A['gpay'], 330, CY + 45, 0.08)
        sub(A['phonepe'], 735, CY + 45, 0.25)
    elif kind == 'email':
        k = lt - 0.05
        if k > 0:
            x = lerp(-200, 175, ease_out_back(k / 0.45, 1.4))
            paste(f, A['env'], 540 + (x - 540) * sc, cy + 5 * sc, sc, al, -6 * (1 - ease_out_cubic(k / 0.5)))
        sub(A['check'], 265, CY - 60, 1.05, 0.1, 1.0)
    elif kind == 'audience':
        pos = [(300, CY - 20), (700, CY - 20), (300, CY + 90), (700, CY + 90)]
        for i, (sp, (x, y)) in enumerate(zip(A['chips'], pos)):
            sub(sp, x, y, 0.25 + 0.3 * i)

def zoom_at(r):
    idx = max(i for i, (s, _) in enumerate(ZOOMS) if s <= r + 1e-6)
    s0, z = ZOOMS[idx]; zp = ZOOMS[idx - 1][1] if idx else z
    k = r - s0
    return lerp(zp, z, ease_out_cubic(k / 0.14)) * (1 + 0.012 * k)

def speaker_frame(raw, r):
    z = zoom_at(r); cx, cy = 540, 820
    w, h = W / z, H / z
    x0 = clamp(cx - w / 2, 0, W - w); y0 = clamp(cy - h / 2, 0, H - h)
    return raw.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + w, y0 + h)).convert('RGBA')

# ---------------- main ----------------
def main():
    raw_path, cover_path, mix, out = sys.argv[1:5]
    previews = [float(x) for x in sys.argv[5:]]
    cover = load_cover(cover_path)
    BG = radial_bg((28, 64, 138), (4, 14, 40)); RAYS = rays_sprite(); PARTS = Particles()
    BOOK_BIG = shadow(make_book(cover, 600), 26, (14, 24), 0.7, 60)
    BOOK_OUT = shadow(make_book(cover, 340), 18, (10, 16), 0.65, 44)
    A = callout_assets(make_book(cover, 200))
    url_pill = shadow(pill('www.theservicenexus.com', F(PSB, 36), WHITE, NAVY + (215,), 34, 10, YEL, 3), 8, (0, 5), 0.5, 18)
    # intro sprites
    I_words = [text_sprite(w, F(ANTON, 96), c, 4, NAVY_D) for w, c in (('WAITER?', WHITE), ('CAPTAIN?', WHITE), ('F&B STUDENT?', YEL))]
    I_tag = shadow(pill('YE BOOK AAPKE LIYE HAI!', F(ANTON, 70), NAVY, YEL, 44, 14), 12, (0, 10), 0.6, 30)
    # outro sprites
    O_title = shadow(text_sprite('HOW TO BUY', F(ANTON, 140), YEL, 5, NAVY_D), 12, (0, 10), 0.6, 30)
    O_name = text_sprite('THE SERVICE CODE', F(ANTON, 70), WHITE)
    O_sub = text_sprite('A compact guide to F&B Service', F(PM, 28), (205, 215, 235))
    O_lang = pill('PDF  •  ENGLISH + हिंदी', F(PBO, 30), NAVY, WHITE, 26, 8)
    O_badge = shadow(price_badge(270), 12, (0, 10), 0.5, 30)
    steps = [[('Visit ', WHITE), (URL, YEL)], [('Click on ', WHITE), ('"E-Book"', YEL)],
             [('Fill ', WHITE), ('Name, Mobile & Email', YEL)], [('Pay via ', WHITE), ('GPay / PhonePe', YEL)],
             [('E-Book arrives in your ', WHITE), ('Email!', YEL)]]
    O_rows = []
    for i, segs in enumerate(steps):
        row = rrect(980, 112, 56, (255, 255, 255, 26), (255, 255, 255, 60), 2)
        num = Image.new('RGBA', (88, 88), (0, 0, 0, 0)); ImageDraw.Draw(num).ellipse((0, 0, 87, 87), fill=YEL)
        nt = text_sprite(str(i + 1), F(ANTON, 54), NAVY); num.alpha_composite(nt, ((88 - nt.width) // 2, (88 - nt.height) // 2))
        row.alpha_composite(num, (12, 12))
        rt = rich_sprite(segs, F(PSB, 40)); row.alpha_composite(rt, (124, (112 - rt.height) // 2 + 4))
        O_rows.append(row)
    O_cta = pill('ORDER NOW  →  THESERVICENEXUS.COM', F(ANTON, 58), NAVY, YEL, 44, 20)

    def intro(t):
        f = bg_frame(t, BG, RAYS, PARTS, 540, 900)
        k = (t - 0.05) / 0.6
        y = lerp(1500, 930, ease_out_back(k, 1.3)); sc = lerp(0.5, 1.0, ease_out_cubic(k))
        rot = lerp(-14, 0, ease_out_cubic(k)) + 1.5 * math.sin(t * 2.4)
        bk = shine(BOOK_BIG, (t - 1.15) / 0.7)
        paste(f, bk, 540, y + 8 * math.sin(t * 3), sc, clamp(k * 3), rot)
        for i, (sp, t0) in enumerate(zip(I_words, (0.55, 0.8, 1.05))):
            kk = (t - t0) / 0.22
            if kk > 0:
                yy = 150 + i * 0  # placed on one row each below
                pos = [(540, 120), (540, 235), (540, 350)][i]
                paste(f, sp, pos[0], pos[1], lerp(1.8, 1, ease_out_cubic(kk)), clamp(kk * 2))
        kk = (t - 1.35) / 0.3
        if kk > 0: paste(f, I_tag, 540, 1640, lerp(0.3, 1, ease_out_back(kk, 2.2)), clamp(kk * 3), -2)
        # zoom-out transition into speaker
        tz = (t - (INTRO - 0.25)) / 0.25
        if tz > 0:
            z = 1 + 0.8 * ease_in_cubic(tz)
            f = f.resize((W, H), Image.BICUBIC, box=(W / 2 - W / 2 / z, H / 2 - H / 2 / z, W / 2 + W / 2 / z, H / 2 + H / 2 / z))
            f = Image.blend(f, Image.new('RGBA', (W, H), (255, 255, 255, 255)), ease_in_cubic(tz) * 0.9)
        return f

    def outro_scene(t):
        lt = t - SPK_END
        f = bg_frame(t, BG, RAYS, PARTS, 540, 600)
        k = (lt - 0.1) / 0.25
        if k > 0: paste(f, O_title, 540, 150, lerp(1.9, 1, ease_out_cubic(k)), clamp(k * 2))
        k = (lt - 0.2) / 0.5
        if k > 0:
            x = lerp(-300, 245, ease_out_back(k, 1.3))
            bk = shine(BOOK_OUT, (lt - 1.0) / 0.6)
            paste(f, bk, x, 530 + 6 * math.sin(lt * 2.5), 1, 1, -4 + 1.2 * math.sin(lt * 2))
        k = (lt - 0.3) / 0.3
        if k > 0:
            dx = (1 - ease_out_cubic(k)) * 200
            sc = min(1, 560 / O_name.width)
            paste(f, O_name, 455 + O_name.width * sc / 2 + dx, 335, sc, clamp(k * 2))
            paste(f, O_sub, 458 + O_sub.width / 2 + dx, 400, 1, clamp(k * 2))
            paste(f, O_lang, 458 + O_lang.width / 2 + dx, 712, 1, clamp(k * 2))
        k = (lt - 0.55) / 0.3
        if k > 0: paste(f, O_badge, 735, 560, lerp(0.1, 1, ease_out_back(k, 2.2)) * (1 + 0.035 * math.sin(lt * 6)), 1, 10 * math.sin(lt * 1.8))
        for i, row in enumerate(O_rows):
            k = (t - (OUT_STEPS_T0 + i * OUT_STEP_GAP)) / 0.32
            if k > 0:
                x = lerp(1400, 540, ease_out_back(k, 1.2))
                paste(f, row, x, 880 + i * 130, 1, clamp(k * 3))
        k = (t - (OUT_STEPS_T0 + 5 * OUT_STEP_GAP + 0.2)) / 0.35
        if k > 0:
            cta = shine(O_cta, ((lt * 0.7) % 1.4) / 1.0)
            cta = shadow(cta, 12, (0, 10), 0.55, 30)
            paste(f, cta, 540, 1560, lerp(0.3, 1, ease_out_back(k, 2)) * (1 + 0.03 * math.sin(lt * 7)), clamp(k * 3))
        return f

    # ---- video I/O ----
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', raw_path, '-t', str(VOICE_END + 0.2),
                            '-vf', 'fps=30,scale=1080:1920,eq=contrast=1.06:saturation=1.18:gamma=0.97,'
                                   'colorbalance=rs=0.03:gs=0.0:bs=-0.03,vignette=PI/5',
                            '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    if not previews:
        enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                                '-r', str(FPS), '-i', '-', '-i', mix,
                                '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                                '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k',
                                '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000',
                                '-movflags', '+faststart', '-shortest', out], stdin=subprocess.PIPE)
    raw_frames = []; raw_idx = -1; last_raw = None
    def get_raw(r):
        nonlocal raw_idx, last_raw
        want = int(round(r * FPS))
        while raw_idx < want:
            b = dec.stdout.read(W * H * 3)
            if len(b) < W * H * 3: break
            last_raw = Image.frombuffer('RGB', (W, H), b); raw_idx += 1
        return last_raw

    nframes = int(round(TOTAL * FPS))
    pv = sorted(int(round(p * FPS)) for p in previews)
    for fi in range(nframes):
        if previews and fi > pv[-1]: break
        t = fi / FPS
        if previews and fi not in pv and (t < INTRO or t >= SPK_END + 0.4): continue
        if t < INTRO:
            f = intro(t)
        elif t < SPK_END + 0.4:
            r = min(t - INTRO, VOICE_END - 1 / FPS)
            rawf = get_raw(r)
            if previews and fi not in pv: continue
            f = speaker_frame(rawf, r)
            if t < SPK_END:
                k = (t - INTRO) / 0.22
                if k < 1: f = Image.blend(Image.new('RGBA', (W, H), (255, 255, 255, 255)), f, ease_out_cubic(k))
                draw_captions(f, r)
                for kind, s, e in CALLOUTS:
                    if s <= r < e: draw_callout(f, kind, r, s, e, A)
                ku = (r - 0.5) / 0.3
                if ku > 0: paste(f, url_pill, 540 + (1 - ease_out_cubic(ku)) * 600, 1588, 1, 1)
            # outro wipe: diagonal reveal with yellow edge
            wp = (t - (SPK_END - 0.05)) / 0.4
            if wp > 0:
                o = outro_scene(max(t, SPK_END))
                p = ease_in_cubic(wp) if wp < 1 else 1
                yl = lerp(H + 400, -400, ease_out_cubic(wp))
                mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask)
                dr.polygon([(0, yl + 250), (W, yl - 250), (W, H + 500), (0, H + 500)], fill=255)
                f.paste(o, (0, 0), mask)
                ImageDraw.Draw(f).line([(0, yl + 250), (W, yl - 250)], fill=YEL, width=26)
        else:
            f = outro_scene(t)
        if previews:
            if fi in pv: f.convert('RGB').save(f'{out}_{fi / FPS:05.2f}.jpg', quality=88)
            continue
        enc.stdin.write(f.convert('RGB').tobytes())
        if fi % 60 == 0: print(f'frame {fi}/{nframes}', flush=True)
    dec.stdout.close(); dec.wait()
    if not previews:
        enc.stdin.close(); enc.wait(); print('done', out)

if __name__ == '__main__':
    main()
