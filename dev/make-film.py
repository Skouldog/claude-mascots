#!/usr/bin/env python3
"""Turns an animation from pixelfx (https://pixelfx.io, MIT) into a "film" for
the mascots: a small JavaScript file with every picture written in letters,
like the rest of the pixel art (see films.js for how it is drawn).

    python3 -I dev/make-film.py NAME SHEET.png SHEET.json [options]

    NAME          what the film is called: it is written to
                  claude-mascots@tom.local/films/NAME.js
    SHEET.png     the sprite sheet ("Download PNG" on the page of the effect)
    SHEET.json    its frame map ("Download JSON")

    --window X Y W H   the part of every picture to keep (default: all of it)
    --frames A B       only the pictures A to B of the sheet (counted from 0).
                       A move can be cut into its parts like this: the charge,
                       what flies, the hit
    --every N          keep every Nth picture (default 3: the mascots move
                       9 times a second, the animations 30 times)
    --shrink N         one pixel of a 200 % screen is N x N pixels of the
                       sheet (default 2; 1.5 works too). On a 100 % screen it
                       is twice that.
    --stretch F        make it F times as wide as that (a portal that is
                       too narrow for a mascot)
    --hue DEGREES      the main hue the animation was drawn in, so the
                       mascots can turn it into any colour (default 270)
    --keep-hue         leave the colours as they are: the film is never
                       turned into the colour of the chat
    --fade N           fade out the outer N pixels of the window (default 0)
    --fade-x N         the same, but only at the left and the right edge
    --fade-y N         the same, but only at the top and the bottom edge
                       (all three: of the picture as it is in the end)
    --haze A           take away what is fainter than A (0 to 1), and make
                       the rest as much fainter. A wide, faint glow would
                       else fill the whole window, like a box (default 0)
    --drop-dark V      take away what is darker than V (0 to 1): the dark
                       sky some sheets are painted on (default 0)
    --squeeze Y N      squeeze all rows of the window from row Y on into N
                       rows (the light that lies on the ground under the
                       rays: the top bar is too low for all of it)
    --soft             for a wide, soft light: more steps from faint to
                       clear, and what is faint is smoothed a little first,
                       so the steps do not get ragged
    --plain            only the pictures for a 100 % screen: a fine screen
                       gets the same ones (for a film that is painted
                       bigger than it is, see RAYS in weather.js)
    --anchor X Y       a spot of the sheet's picture that the mascots need
                       to know: where the thing stands on the ground, or
                       where it hits (default: the middle of the bottom edge)
    --turn             turn every picture on its side, so that what comes
                       down from the top comes from the left instead (the
                       top bar is low and wide: a bolt of lightning from
                       the sky has no room there, one from the side has)
    --repeat N         the first N pixels of every picture, from the left
                       (after turning), can be put side by side again and
                       again, every other one mirrored: the beam, without
                       where it hits. That makes it as long as needed.
    --track W H AHEAD  for something that flies to the right through the
                       picture: keep a window of W x H around it in every
                       picture, with AHEAD pixels in front of its head. The
                       anchor is its head then.
    --once             it is played once, not round and round
    --preview FILE     also draw all pictures into FILE (a PNG), to look at

A film holds every picture twice (but see --plain): once for a 100 % screen
(one letter is one pixel there) and once twice as fine, for a 200 % screen.
Each letter stands
for one of a few colours (the "palette"), kept as hue, saturation, value and
how see-through it is. The hue is kept as the distance from the main hue.

Needs Pillow (sudo apt install python3-pil).
"""
import argparse
import collections
import colorsys
import json
import math
import os
import sys

from PIL import Image, ImageFilter

# The letters a film is written with. A space is an empty pixel. (Without
# the quote and the backslash, so the lines need no escaping.)
LETTERS = ''.join(chr(c) for c in range(33, 127) if chr(c) not in '\'\\')

# How coarse the colours are made: so few different ones are left that one
# letter is enough for each.
HUE_STEP = 15           # degrees
SATURATIONS = 4         # steps from grey to full colour
VALUES = 4              # steps from dark to bright
ALPHAS = [0.14, 0.26, 0.42, 0.62, 0.82, 1.0]
ALPHAS_SOFT = [0.08, 0.13, 0.18, 0.24, 0.30, 0.37, 0.45, 0.54, 0.64, 0.76, 0.88, 1.0]
FAINTEST = 0.09         # what can be seen less than this is left out
FAINTEST_PLAIN = 0.30   # the same for a 100 % screen: there, faint pixels
                        # around the thing only make it look ragged
FAINTEST_SOFT = 0.06    # and for a soft light, which is faint all over


def parse():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('name')
    p.add_argument('sheet')
    p.add_argument('map')
    p.add_argument('--window', type=int, nargs=4, metavar=('X', 'Y', 'W', 'H'))
    p.add_argument('--frames', type=int, nargs=2, metavar=('A', 'B'))
    p.add_argument('--every', type=int, default=3)
    p.add_argument('--shrink', type=float, default=2)
    p.add_argument('--stretch', type=float, default=1)
    p.add_argument('--hue', type=float, default=270)
    p.add_argument('--keep-hue', action='store_true')
    p.add_argument('--fade', type=int, default=0)
    p.add_argument('--fade-x', type=int, default=0)
    p.add_argument('--fade-y', type=int, default=0)
    p.add_argument('--haze', type=float, default=0)
    p.add_argument('--drop-dark', type=float, default=0)
    p.add_argument('--squeeze', type=int, nargs=2, metavar=('Y', 'N'))
    p.add_argument('--soft', action='store_true')
    p.add_argument('--plain', action='store_true')
    p.add_argument('--anchor', type=float, nargs=2, metavar=('X', 'Y'))
    p.add_argument('--turn', action='store_true')
    p.add_argument('--repeat', type=int, default=0)
    p.add_argument('--track', type=int, nargs=3, metavar=('W', 'H', 'AHEAD'))
    p.add_argument('--once', action='store_true')
    p.add_argument('--preview')
    return p.parse_args()


def head_of(frame):
    """Where the head of something that flies to the right is: (x, y), or
    None if the picture is empty."""
    px = frame.load()
    solid = [(x, y) for y in range(frame.height) for x in range(frame.width)
             if px[x, y][3] >= 128]
    if not solid:
        return None
    front = max(x for x, _ in solid)
    near = [y for x, y in solid if x >= front - 8]
    return front, round(sum(near) / len(near))


def load_frames(args):
    """The pictures to keep, each cut to its window, and where the anchor is
    in that window (in pixels of the sheet)."""
    sheet = Image.open(args.sheet).convert('RGBA')
    with open(args.map, encoding='utf-8') as f:
        info = json.load(f)
    entries = info['frames']
    if args.frames:
        entries = entries[args.frames[0]:args.frames[1] + 1]
    frames = []
    anchor = None
    for entry in entries[::args.every]:
        r = entry['frame']
        frame = sheet.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
        if args.track:
            w, h, ahead = args.track
            head = head_of(frame)
            if not head:
                continue
            left, top = head[0] + ahead - w, head[1] - h // 2
            frame = frame.crop((left, top, left + w, top + h))
            anchor = (w - ahead, h // 2)
        elif args.window:
            x, y, w, h = args.window
            frame = frame.crop((x, y, x + w, y + h))
        frames.append(frame)
    if not frames:
        sys.exit('no pictures left')
    if not anchor:
        x, y = args.window[:2] if args.window else (0, 0)
        anchor = (args.anchor[0] - x, args.anchor[1] - y) if args.anchor \
            else (frames[0].width / 2, frames[0].height)
    if args.turn:
        # (The top edge becomes the left one.)
        anchor = (anchor[1], frames[0].width - anchor[0])
        frames = [frame.transpose(Image.ROTATE_90) for frame in frames]
    return frames, info, anchor


def fade_edges(frame, width, only=None):
    """Lets the picture fade out towards its edges (`only`: 'x' only
    towards the left and the right one, 'y' only towards the top and the
    bottom one)."""
    if width <= 0:
        return frame
    w, h = frame.size
    px = frame.load()
    for y in range(h):
        for x in range(w):
            across, down = min(x, w - 1 - x), min(y, h - 1 - y)
            edge = {None: min(across, down), 'x': across, 'y': down}[only]
            if edge < width:
                r, g, b, a = px[x, y]
                px[x, y] = (r, g, b, int(a * (edge + 0.5) / width))
    return frame


def drop_dark(frame, darkest):
    """Takes away the dark sky behind the thing."""
    if darkest <= 0:
        return frame
    px = frame.load()
    for y in range(frame.height):
        for x in range(frame.width):
            r, g, b, a = px[x, y]
            if max(r, g, b) < darkest * 255:
                px[x, y] = (r, g, b, 0)
    return frame


def clear_haze(frame, haze):
    """Takes away what can hardly be seen."""
    if haze <= 0:
        return frame
    px = frame.load()
    for y in range(frame.height):
        for x in range(frame.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, int(max(0, a / 255 - haze) / (1 - haze) * 255))
    return frame


def squeeze(frame, rows):
    """Squeezes all rows from row `rows[0]` on into `rows[1]` rows."""
    if not rows:
        return frame
    y, n = rows
    low = frame.convert('RGBa').resize((frame.width, n), Image.BOX,
                                       box=(0, y, frame.width, frame.height))
    out = Image.new('RGBA', (frame.width, y + n), (0, 0, 0, 0))
    out.paste(frame.crop((0, 0, frame.width, y)), (0, 0))
    out.paste(low.convert('RGBA'), (0, y))
    return out


def soften(frame):
    """Smooths what is faint a little. What is clear stays as sharp as it
    is: the specks of dust in a ray of light."""
    smooth = frame.convert('RGBa').filter(ImageFilter.GaussianBlur(0.6)).convert('RGBA')
    px, soft = frame.load(), smooth.load()
    for y in range(frame.height):
        for x in range(frame.width):
            if px[x, y][3] < 150:
                px[x, y] = soft[x, y]
    return frame


def shrink(frame, n, size, even=True):
    """Makes the picture n times smaller: `size` wide and high. Thin lines
    stay: a small pixel is nearly as easy to see as the best of the pixels
    it is made of, not only as their average. (Less so the smaller it gets,
    or all of it runs together.)"""
    lines = min(1, 1.1 / n) if n < 4 else 0.12
    # (`even`: it is made as much narrower as lower.)
    whole = even and n == int(n)
    if whole:
        n = int(n)
        # (This may add an empty edge.)
        frame = frame.crop((0, 0, size[0] * n, size[1] * n))
        if n == 1:
            return frame
    # The colour: the average, weighted by how well each pixel can be seen.
    small = frame.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
    out = small.load()
    if whole:
        src = frame.load()
        best = lambda x, y: max(src[x * n + i, y * n + j][3]
                                for i in range(n) for j in range(n))
    else:
        # (Not cut into whole pixels: the best one near every spot.)
        near = frame.getchannel('A')
        if n > 1:
            near = near.filter(ImageFilter.MaxFilter(math.ceil(n) | 1))
        near = near.resize(size, Image.BOX).load()
        best = lambda x, y: near[x, y]
    for y in range(size[1]):
        for x in range(size[0]):
            r, g, b, mean = out[x, y]
            out[x, y] = (r, g, b, int(round((1 - lines) * mean + lines * best(x, y))))
    return small


def coarse(pixel, args, faintest):
    """One pixel as a palette entry: (hue off the main hue, saturation,
    value, alpha), all in coarse steps. None: it is empty."""
    r, g, b, a = pixel
    alpha = a / 255
    if alpha < faintest:
        return None
    alpha = min(ALPHAS_SOFT if args.soft else ALPHAS, key=lambda step: abs(step - alpha))
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    s = round(s * SATURATIONS) / SATURATIONS
    v = max(1, round(v * VALUES)) / VALUES
    if s == 0:
        off = 0             # grey has no hue
    elif args.keep_hue:
        off = round(h * 360 / HUE_STEP) * HUE_STEP % 360
    else:
        off = (h * 360 - args.hue + 180) % 360 - 180
        off = round(off / HUE_STEP) * HUE_STEP
    return (off, s, v, alpha)


def entries_of(frame, args, faintest):
    """The picture as rows of palette entries (None: empty)."""
    px = frame.load()
    return [[coarse(px[x, y], args, faintest) for x in range(frame.width)]
            for y in range(frame.height)]


def few_colours(pictures):
    """The palette for all pictures: entry -> its number. If they have more
    colours than there are letters, the rarest ones are painted in the
    colour most like them. Returns the palette and what stands for what."""
    used = collections.Counter(entry for rows in pictures for row in rows
                               for entry in row if entry is not None)
    kept = [entry for entry, _ in used.most_common(len(LETTERS))]
    palette = {entry: i for i, entry in enumerate(kept)}

    def unlike(a, b):
        hue = min(abs(a[0] - b[0]), 360 - abs(a[0] - b[0])) / 180
        # (The hue of something grey or dark is hard to see.)
        return (hue * min(a[1], b[1]) * 1.5) ** 2 + (a[1] - b[1]) ** 2 + \
            (a[2] - b[2]) ** 2 + (2 * (a[3] - b[3])) ** 2

    stands = {entry: entry for entry in kept}
    for entry in used:
        if entry not in stands:
            stands[entry] = min(kept, key=lambda other: unlike(entry, other))
    return palette, stands, len(used)


def write_rows(rows, palette, stands):
    return [''.join(' ' if entry is None else LETTERS[palette[stands[entry]]]
                    for entry in row) for row in rows]


def colour_of(entry, args, hue=None):
    off, s, v, alpha = entry
    base = 0 if args.keep_hue else (args.hue if hue is None else hue)
    r, g, b = colorsys.hsv_to_rgb(((base + off) % 360) / 360, s, v)
    return (int(r * 255), int(g * 255), int(b * 255), int(alpha * 255))


def draw_preview(films, palette, args):
    """All pictures, as they are on a 200 % screen (four times as big), in
    the main hue and in blue, and below them those for a 100 % screen."""
    entries = sorted(palette, key=palette.get)
    zoom = 4
    bar = (19, 19, 19, 255)
    plain = films[1]
    fine = films.get(2, plain)
    w, h = len(fine[0][0]), len(fine[0])
    per_row = 12 if w <= 160 else 2
    lines = -(-len(fine) // per_row)
    out = Image.new('RGBA', (per_row * (w * zoom + 4), 3 * lines * (h * zoom + 4)), bar)

    def paint(rows, cell, left, top, hue):
        tile = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0))
        px = tile.load()
        for y, row in enumerate(rows):
            for x, letter in enumerate(row):
                if letter != ' ':
                    px[x, y] = colour_of(entries[LETTERS.index(letter)], args, hue)
        tile = tile.resize((tile.width * cell, tile.height * cell), Image.NEAREST)
        out.alpha_composite(tile, (left, top))

    for i in range(len(fine)):
        left = (i % per_row) * (w * zoom + 4)
        top = (i // per_row) * (h * zoom + 4)
        paint(fine[i], zoom, left, top, None)
        paint(fine[i], zoom, left, top + lines * (h * zoom + 4), 218)
        paint(plain[i], zoom * 2, left, top + 2 * lines * (h * zoom + 4), 218)
    out.convert('RGB').save(args.preview)


def main():
    args = parse()
    frames, info, anchor = load_frames(args)
    frames = [fade_edges(frame, args.fade) for frame in frames]
    frames = [fade_edges(frame, args.fade_x, 'x') for frame in frames]
    frames = [fade_edges(frame, args.fade_y, 'y') for frame in frames]
    frames = [clear_haze(drop_dark(frame, args.drop_dark), args.haze) for frame in frames]
    if args.squeeze:
        # (The anchor goes along, if it is in what is squeezed.)
        y, n = args.squeeze
        if anchor[1] > y:
            anchor = (anchor[0], y + (anchor[1] - y) * n / (frames[0].height - y))
        frames = [squeeze(frame, args.squeeze) for frame in frames]
    if args.soft:
        frames = [soften(frame) for frame in frames]

    # The picture for a 200 % screen is exactly twice as big as the other.
    w, h = frames[0].size
    plain = (max(1, round(w * args.stretch / (2 * args.shrink))),
             max(1, round(h / (2 * args.shrink))))
    sizes = {1: plain, 2: (2 * plain[0], 2 * plain[1])}

    scales = (1,) if args.plain else (1, 2)
    pictures = {}
    for scale in scales:
        n = args.shrink * (2 if scale == 1 else 1)
        faintest = FAINTEST_SOFT if args.soft else FAINTEST_PLAIN if scale == 1 else FAINTEST
        pictures[scale] = [entries_of(shrink(frame, n, sizes[scale], args.stretch == 1),
                                      args, faintest) for frame in frames]
    palette, stands, colours = few_colours([rows for scale in scales for rows in pictures[scale]])
    films = {scale: [write_rows(rows, palette, stands) for rows in pictures[scale]]
             for scale in scales}

    effect = info.get('meta', {}).get('pixelfx', {})
    here = os.path.dirname(os.path.realpath(__file__))
    path = os.path.join(here, '..', 'claude-mascots@tom.local', 'films', f'{args.name}.js')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    entries = sorted(palette, key=palette.get)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('// SPDX-License-Identifier: MIT\n\n')
        f.write(f'/* The film "{args.name}": made by dev/make-film.py, do not change it by hand.\n')
        f.write(' *\n')
        f.write(f' * It is the effect "{effect.get("name", args.name)}" ({effect.get("id", "?")}) from pixelfx,\n')
        f.write(' * https://pixelfx.io, made smaller and with fewer colours. pixelfx is\n')
        f.write(' * Copyright (c) 2026 Patch and Copyright (c) 2026 Hugo Duprez, under the MIT\n')
        f.write(' * license: see pixelfx-LICENSE in this folder. How a film is drawn is in\n')
        f.write(' * ../films.js.\n')
        f.write(' */\n')
        f.write('export default {\n')
        f.write(f'    name: {json.dumps(args.name)},\n')
        f.write('    // Is it turned into the colour of the chat? If it is and gets no\n')
        f.write('    // colour, it has the hue it was drawn in.\n')
        f.write(f'    tinted: {json.dumps(not args.keep_hue)},\n')
        f.write(f'    hue: {0 if args.keep_hue else args.hue:g},\n')
        f.write('    // How many pictures a second, and whether it goes round and round.\n')
        f.write(f'    fps: {30 / args.every:g},\n')
        f.write(f'    loop: {json.dumps(not args.once)},\n')
        f.write('    // The spot the mascots put it by (where it stands, or where it\n')
        f.write('    // hits), in pixels of a 100 % screen from its top left corner.\n')
        f.write(f'    anchor: [{anchor[0] * args.stretch / (2 * args.shrink):g}, '
                f'{anchor[1] / (2 * args.shrink):g}],\n')
        if args.repeat:
            f.write('    // So many pixels of it, from the left, are its beam: they can be\n')
            f.write('    // put side by side again and again to make it longer.\n')
            f.write(f'    repeat: {args.repeat * args.stretch / (2 * args.shrink):g},\n')
        f.write('    // The colours: [hue, saturation, value, alpha] for each letter, in\n')
        f.write('    // the order of LETTERS in films.js. The hue is in degrees: off the\n')
        f.write('    // hue of the chat if the film is tinted, else as it is.\n')
        f.write('    palette: [\n')
        for entry in entries:
            f.write(f'        [{entry[0]:g}, {entry[1]:g}, {entry[2]:g}, {entry[3]:g}],\n')
        f.write('    ],\n')
        if args.plain:
            f.write('    // The pictures, for a 100 % screen (1). There are no finer ones.\n')
        else:
            f.write('    // The pictures, for a 100 % screen (1) and twice as fine (2).\n')
        f.write('    sizes: {\n')
        for scale in scales:
            rows = films[scale]
            f.write(f'        {scale}: {{\n')
            f.write(f'            width: {len(rows[0][0])},\n')
            f.write(f'            height: {len(rows[0])},\n')
            # (Without the empty end of every row, and hardly indented:
            # a film is long.)
            f.write('            frames: [\n')
            for frame in rows:
                f.write('[\n')
                for row in frame:
                    f.write(f"'{row.rstrip()}',\n")
                f.write('],\n')
            f.write('            ],\n')
            f.write('        },\n')
        f.write('    },\n')
        f.write('};\n')

    size = os.path.getsize(path)
    print(f'{os.path.realpath(path)}: {len(frames)} pictures, {len(palette)} colours'
          f'{f" (of {colours})" if colours > len(palette) else ""}, '
          f'{" and ".join(f"{len(films[n][0][0])}x{len(films[n][0])}" for n in scales)}, '
          f'{size // 1024} kB')
    if args.preview:
        draw_preview(films, palette, args)
        print(args.preview)


main()
