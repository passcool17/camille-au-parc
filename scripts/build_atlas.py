#!/usr/bin/env python3
"""Pack the original Camille au parc sprites into one atlas (Phaser JSON hash).
Each family is cropped to the union box of its frames (stable anchor), then scaled.
Usage: python3 scripts/build_atlas.py <src_sprites_dir> assets/img
"""
import json, sys, glob, os
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
FAMILIES = [  # (atlas prefix, glob, scale)
    ('camille', 'camille/[a-z]*-[0-9].png', 0.75),
    ('portrait', 'camille/portrait.png', 0.75),
    ('goose', 'goose/walk-*.png', 0.6),
    ('hedgehog', 'hedgehog/walk-*.png', 0.75),
    ('squirrel', 'squirrel/walk-*.png', 0.75),
    ('frog', 'frog/walk-*.png', 0.75),
    ('bee', 'bee/hover-*.png', 0.75),
    ('cat-orange', 'cat/orange/sit-*.png', 0.6),
    ('cat-tux', 'cat/tux/sit-*.png', 0.6),
    ('dog', 'dog/sit-*.png', 0.6),
    ('fx', 'fx/fx-*.png', 0.5),
    ('skate', 'powerups/skate.png', 0.8),
    ('acorn', 'powerups/acorn.png', 0.4),
    ('clover', 'powerups/clover.png', 0.4),
    ('feather', 'powerups/feather.png', 0.4),
    ('slice', 'watermelon/slice.png', 0.42),
    ('whole', 'watermelon/whole.png', 0.55),
    ('soccer', 'soccer.png', 0.3),
]
frames = []
for prefix, pat, scale in FAMILIES:
    files = sorted(glob.glob(os.path.join(SRC, pat)))
    assert files, pat
    ims = [Image.open(f).convert('RGBA') for f in files]
    bb = None
    for im in ims:
        b = im.getbbox()
        bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
    for f, im in zip(files, ims):
        c = im.crop(bb)
        c = c.resize((max(1, round(c.width * scale)), max(1, round(c.height * scale))), Image.LANCZOS)
        base = os.path.basename(f)[:-4]
        name = prefix if len(files) == 1 else f"{prefix}/{base}"
        frames.append((name, c))
# shelf pack, tallest first
frames.sort(key=lambda t: -t[1].height)
W, PAD = 1024, 2
x = y = row_h = 0
pos = {}
for name, im in frames:
    if x + im.width + PAD > W:
        x, y, row_h = 0, y + row_h + PAD, 0
    pos[name] = (x, y)
    x += im.width + PAD
    row_h = max(row_h, im.height)
H = y + row_h
H = 1 << (H - 1).bit_length()
sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
data = {'frames': {}, 'meta': {'image': 'atlas.webp', 'size': {'w': W, 'h': H}, 'scale': '1',
        'source': 'Camille au parc (Grok app creator project of passcool17), repacked by scripts/build_atlas.py'}}
for name, im in frames:
    px, py = pos[name]
    sheet.alpha_composite(im, (px, py))
    data['frames'][name] = {'frame': {'x': px, 'y': py, 'w': im.width, 'h': im.height}, 'rotated': False,
                            'trimmed': False, 'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height},
                            'sourceSize': {'w': im.width, 'h': im.height}}
sheet.save(os.path.join(OUT, 'atlas.webp'), 'WEBP', quality=90, method=6, alpha_quality=100)
json.dump(data, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'))
print(W, H, len(frames), {k: v['frame']['w'] for k, v in data['frames'].items() if '/' not in k or k.endswith('-1')})
