"""Regenerates the launcher icon and splash images (needs Pillow). Run from the project root."""
from PIL import Image, ImageDraw, ImageFont
import glob

BG, INK, TIE, BAR, DARK = '#123543', '#E8F4F3', '#E5A04B', '#4FD1C0', '#101D26'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

def mark(size):
    """Column cross-section with links and eight bars above the code number."""
    s = 1024
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([232, 110, 792, 670], 46, fill='#1D5663', outline=INK, width=30)
    d.rounded_rectangle([306, 184, 718, 596], 60, outline=TIE, width=30)
    for x in (368, 512, 656):
        for y in (246, 390, 534):
            if (x, y) != (512, 390):
                d.ellipse([x - 38, y - 38, x + 38, y + 38], fill=BAR)
    f = ImageFont.truetype(FONT, 190)
    d.text((512, 820), '8110', font=f, fill=INK, anchor='mm')
    return im.resize((size, size), Image.LANCZOS)

def centred(size, inner, background=None, shape=None):
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    box = [0, 0, size[0] - 1, size[1] - 1]
    if shape == 'round':
        d.ellipse(box, fill=background)
    elif shape == 'square':
        d.rounded_rectangle(box, int(size[0] * .18), fill=background)
    elif background:
        d.rectangle(box, fill=background)
    art = mark(inner)
    canvas.alpha_composite(art, ((size[0] - inner) // 2, (size[1] - inner) // 2))
    return canvas

res = 'android/app/src/main/res'
for path in glob.glob(res + '/mipmap-*/*.png'):
    size = Image.open(path).size
    if path.endswith('foreground.png'):
        centred(size, round(size[0] * .66)).save(path)
    else:
        centred(size, round(size[0] * (.74 if 'round' in path else .86)), BG, 'round' if 'round' in path else 'square').save(path)
for path in glob.glob(res + '/drawable*/splash.png'):
    size = Image.open(path).size
    centred(size, round(min(size) * .46), DARK).convert('RGB').save(path)
centred((512, 512), 440, BG).convert('RGB').save('scripts/icon-512.png')
