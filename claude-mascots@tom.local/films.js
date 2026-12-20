// SPDX-License-Identifier: GPL-3.0-or-later

/* Films: small animations that were not drawn by hand but made from a sprite
 * sheet, by dev/make-film.py. They are in the folder "films", one file each
 * (dev/make-films.sh lists what was cut out of which sheet).
 *
 * A film is written with letters too, like the rest of the pixel art: every
 * picture is a list of rows, every letter is one pixel, a space is nothing.
 * But a film has many more colours than a prop, so its letters do not stand
 * for something. They only count through its palette: the first letter of
 * LETTERS is the first colour, and so on.
 *
 * Every picture is there twice: for a 100 % screen (one letter is one pixel
 * of that screen), and twice as fine for a 200 % screen, where the pixels
 * are half as big. (A film that is painted bigger than it is has no fine
 * pictures: its pixels are big on any screen.)
 *
 * A film that is "tinted" takes the colour it is given (the colour of the
 * chat, for a prop). Its palette keeps for every colour how far its hue is
 * from that main colour, so a film keeps its shades in any colour. Without
 * a colour it has the one it was drawn in.
 *
 * A film also says how fast it runs (fps), whether it goes round and round
 * (loop), and where its "anchor" is: the spot it is put by, for example
 * where it stands on the ground.
 *
 * There are two ways to paint one:
 *   filmParts   as a list of squares, for a prop of a mascot (sprites.js)
 *   paintFilm   as a picture that is made once and kept, for everything
 *               else
 */
import Cairo from 'cairo';

// The letters a film is written with. (The same as in dev/make-film.py:
// all that can be typed, but for the quote and the backslash.)
const LETTERS = Array.from({length: 94}, (_, i) => String.fromCharCode(33 + i))
    .filter(letter => letter !== '\'' && letter !== '\\').join('');

// A colour as [hue in degrees, saturation, value], each of the last two 0 to 1.
function toHsv([r, g, b]) {
    const most = Math.max(r, g, b);
    const span = most - Math.min(r, g, b);
    let hue = 0;
    if (span > 0) {
        if (most === r)
            hue = ((g - b) / span) % 6;
        else if (most === g)
            hue = (b - r) / span + 2;
        else
            hue = (r - g) / span + 4;
    }
    return [hue * 60, most > 0 ? span / most : 0, most];
}

// And back, as [r, g, b].
function fromHsv(hue, saturation, value) {
    const colour = n => {
        const k = (n + hue / 60 + 6000) % 6;
        return value * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1)));
    };
    return [colour(5), colour(3), colour(1)];
}

// The colours of a film when it is turned into `accent`: for every letter
// [[r, g, b], alpha]. They are worked out once for every colour.
const palettes = new Map();

function paletteFor(film, accent) {
    const key = `${film.name}/${film.tinted ? accent : ''}`;
    let palette = palettes.get(key);
    if (palette)
        return palette;

    // A pale colour makes a pale film.
    let [hue, saturation] = [0, 1];
    if (film.tinted)
        [hue, saturation] = accent ? toHsv(accent) : [film.hue ?? 0, 1];
    const strength = Math.min(1, saturation * 1.35);
    palette = new Map();
    film.palette.forEach(([off, s, v, alpha], i) =>
        palette.set(LETTERS[i], [fromHsv(hue + off, s * strength, v), alpha]));
    palettes.set(key, palette);
    return palette;
}

// One picture as runs of pixels of the same colour, sorted by colour, so
// that each colour is painted in one go: [[letter, [x, y, length, ...]], ...]
const runsOf = new WeakMap();

function runs(rows) {
    let found = runsOf.get(rows);
    if (found)
        return found;

    const byLetter = new Map();
    rows.forEach((row, y) => {
        let start = 0;
        for (let x = 1; x <= row.length; x++) {
            if (row[x] === row[start])
                continue;
            if (row[start] !== ' ') {
                if (!byLetter.has(row[start]))
                    byLetter.set(row[start], []);
                byLetter.get(row[start]).push(start, y, x - start);
            }
            start = x;
        }
    });
    found = [...byLetter];
    runsOf.set(rows, found);
    return found;
}

// Does a film have the fine pictures, for a screen with small pixels?
const hasFine = film => Boolean(film.sizes[2]);

// How many pictures a film has.
export function filmLength(film) {
    return film.sizes[1].frames.length;
}

// How big a film is, in pixels of a 100 % screen: [width, height].
export function filmSize(film) {
    return [film.sizes[1].width, film.sizes[1].height];
}

/* Works out one picture of a film as a list of squares.
 *   add       add(x, y, width, height, colour, alpha): takes one of them
 *             (see spriteParts in sprites.js)
 *   x0, y0    where its top left corner goes, in pixels of a 100 % screen
 *   n         which picture. After the last one comes the first again.
 *   accent    [r, g, b]: the colour it is turned into, if it is tinted
 *   fine      true: the fine pictures, for a screen with small pixels
 */
export function filmParts(add, film, x0, y0, n, accent, fine = false) {
    fine &&= hasFine(film);
    const size = film.sizes[fine ? 2 : 1];
    const cell = fine ? 0.5 : 1;
    const count = size.frames.length;
    const rows = size.frames[((Math.floor(n) % count) + count) % count];
    const palette = paletteFor(film, accent);

    for (const [letter, list] of runs(rows)) {
        const [colour, alpha] = palette.get(letter) ?? [];
        if (!colour)
            continue;
        for (let i = 0; i < list.length; i += 3) {
            add(x0 + list[i] * cell, y0 + list[i + 1] * cell, list[i + 2] * cell, cell,
                colour, alpha);
        }
    }
}

// How long a film runs once, in seconds.
export function filmSeconds(film) {
    return filmLength(film) / (film.fps ?? 10);
}

// Which picture of a film is seen after so many seconds. For a film that
// is played once: null before it begins and when it is over.
export function filmFrame(film, seconds) {
    const n = Math.floor(seconds * (film.fps ?? 10));
    if (film.loop === false && (n < 0 || n >= filmLength(film)))
        return null;
    return n;
}

// Has the screen that is painted on pixels small enough for the fine
// pictures? `px` is how big a pixel of a 100 % screen is painted. (Some
// screens of 200 % are painted with px = 2, others with px = 1 on a surface
// that is twice as fine by itself.)
export function isFine(cr, px) {
    return px * cr.getTarget().getDeviceScale()[0] >= 2;
}

// The pictures that were painted already, each on a small surface of its
// own: one for every picture of a film in every colour and size it was
// asked for.
const tiles = new Map();
const TILES_MOST = 1200;

function tileFor(film, n, accent, fine) {
    const size = film.sizes[fine ? 2 : 1];
    const count = size.frames.length;
    n = ((Math.floor(n) % count) + count) % count;
    const key = `${film.name}/${fine}/${n}/${film.tinted ? accent : ''}`;
    let tile = tiles.get(key);
    if (tile)
        return tile;
    if (tiles.size >= TILES_MOST)
        forgetFilms();

    tile = new Cairo.ImageSurface(Cairo.Format.ARGB32, size.width, size.height);
    const cr = new Cairo.Context(tile);
    cr.setAntialias(Cairo.Antialias.NONE);
    const palette = paletteFor(film, accent);
    for (const [letter, list] of runs(size.frames[n])) {
        const [colour, alpha] = palette.get(letter) ?? [];
        if (!colour)
            continue;
        for (let i = 0; i < list.length; i += 3)
            cr.rectangle(list[i], list[i + 1], list[i + 2], 1);
        cr.setSourceRGBA(...colour, alpha);
        cr.fill();
    }
    cr.$dispose();
    tiles.set(key, tile);
    return tile;
}

// Throw the kept pictures away (when the extension is switched off).
export function forgetFilms() {
    for (const tile of tiles.values())
        tile.finish();
    tiles.clear();
}

/* Paints one picture of a film.
 *   n          which picture (see filmFrame). After the last one comes the
 *              first again.
 *   x, y       where its anchor goes, in real pixels
 *   px         how many real pixels one pixel of a 100 % screen is
 *   how        accent   [r, g, b]: the colour it is turned into, if it is
 *                       tinted (null: the one it was drawn in)
 *              alpha    how well it can be seen, 0 to 1
 *              flip     true: mirrored, for what flies to the left
 *              grow     how big it is (1: as big as it is)
 *              squash   the same for its width alone, on top of that
 *              corner   true: x, y is where its top left corner goes
 */
export function paintFilm(cr, film, n, x, y, px, how = {}) {
    const {accent = null, alpha = 1, flip = false, grow = 1, squash = 1, corner = false} = how;
    if (alpha <= 0 || grow <= 0 || squash <= 0)
        return;
    const fine = isFine(cr, px) && hasFine(film);
    const tile = tileFor(film, n, accent, fine);
    // How big one pixel of the picture is painted, and its anchor in it.
    const cell = (fine ? px / 2 : px) * grow;
    const [ax, ay] = (corner ? [0, 0] : film.anchor ?? [0, 0])
        .map(v => Math.round(v * (fine ? 2 : 1)));

    cr.save();
    cr.translate(Math.round(x), Math.round(y));
    cr.scale((flip ? -cell : cell) * squash, cell);
    cr.setSourceSurface(tile, -ax, -ay);
    cr.getSource().setFilter(Cairo.Filter.NEAREST);
    cr.paintWithAlpha(Math.min(1, alpha));
    cr.restore();
}
