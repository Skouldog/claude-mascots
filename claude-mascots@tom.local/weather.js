// SPDX-License-Identifier: GPL-3.0-or-later

/* The weather over the graves (one of the extras, see extras.js).
 *
 *   - Fog gathers over a field with a few graves: banks of it drift along
 *     the ground, the far ones slowly, the near ones faster.
 *   - With more graves it rains as well, from dark clouds that hang in the
 *     top of the bar, and now and then lightning lights up the sky.
 *   - On a grave that has just risen, light falls from the sky for a while.
 *
 * It is one sky over the whole top bar. Over the fields where the graves
 * stand it is as thick as it gets. Over the rest of the bar (behind the
 * clock and the buttons) it goes on, but more see-through, as much as the
 * settings say, so that what is written there stays easy to read.
 *
 * All of it stays for as long as the graves do, so it must cost next to
 * nothing. That is why nothing here is painted again and again: the weather
 * is made of "pieces", small pictures that are painted once and then only
 * moved, and made see-through while they are not seen. extension.js keeps
 * one actor for every piece (the graphics card moves those), and
 * dev/preview-motion.js puts the same pieces together into a picture file.
 *
 * A piece is
 *   group      what it is part of: 'fog', 'rain', 'cloud', 'flash' or 'rays'
 *   width, height   how big its picture is
 *   frames     how many pictures it has, of which one is seen at a time.
 *              They are painted side by side, or below each other if
 *              `down` is true (for pictures that are very wide).
 *   paint(cr, px, n)   paints picture n, with its top left corner at 0, 0
 *   live       true: its picture is not kept. It is painted anew whenever
 *              another one of its pictures is seen: paint(cr, px, n, sky)
 *              (for the light on a new grave, which is as wide as the bar
 *              and only there for a moment)
 *   window     [x, y, width, height]: it is only seen through this window
 *              (a piece that is bigger than what is seen of it, and moves
 *              behind it). null: all of it is seen.
 *   place(t, sky)   where it is after t seconds: {x, y, alpha, frame}, or
 *              null while it is not seen at all. (One that is `live` can
 *              add `look`: it is also painted anew when that changes.)
 *
 * Every piece costs a little whenever the bar is painted, and a little
 * more when it moves. So there are few of them: what can stand still does,
 * and what is many (the streaks of the rain, its splashes) is one picture.
 *
 * All sizes and places are in pixels of a 100 % screen, measured from the
 * left end of the bar and from its top. `px` is how many real pixels that
 * is.
 */
import Cairo from 'cairo';

import {filmLength, filmSize, isFine, paintFilm} from './films.js';
import RAYS from './films/rays.js';

/* When there is which weather.
 *   fogFrom     with so many graves fog gathers, thin at first, and
 *   fogFull     with so many it is as thick as it gets
 *   rainFrom    with so many it begins to rain, and
 *   rainFull    with so many it pours
 *   turns       fog and rain come and go in so many seconds
 *   flashes     so many seconds lie between two flashes of lightning
 *               ([from, to]), and only when it pours they are that often
 *   rays        light falls on a new grave for so many seconds
 */
export const WEATHER = {
    fogFrom: 3,
    fogFull: 9,
    rainFrom: 5,
    rainFull: 11,
    turns: 5,
    flashes: [35, 90],
    rays: 9,
};

// The weather moves in steps this long, in seconds: the steps of the
// mascots (TICK_MS in extension.js), so the bar is painted once for both.
// With fog alone it moves with every other step.
export const STEP = 0.11;
export const FOG_EVERY = 2;

// How much fog and rain there is over so many graves, each 0 to 1.
export function weatherFor(graves) {
    const share = (from, full, least) => (graves < from ? 0
        : least + (1 - least) * Math.min(1, (graves - from) / (full - from)));
    return {
        fog: share(WEATHER.fogFrom, WEATHER.fogFull, 0.4),
        rain: share(WEATHER.rainFrom, WEATHER.rainFull, 0.45),
    };
}

const FADES = 30;               // pixels: the weather thins out at the ends of a field
const SHORTEST = 90;            // a field shorter than this has no weather of its own

// The light on a new grave is the film RAYS, painted so many times as big
// as it is: then one of it is as wide as half a bar of 1280 pixels.
const RAYS_GROW = 2;
const RAYS_DIMMER = 0.7;        // so bright are the ones that do not fall on the grave

const MIST = [0.63, 0.66, 0.79];
const MIST_LIT = [0.80, 0.83, 0.93];
const CLOUD = [0.17, 0.18, 0.27];
const CLOUD_LIT = [0.30, 0.32, 0.45];
const DROP = [0.72, 0.80, 0.97];
const LIGHTNING = [0.78, 0.84, 1];

// Numbers that look like chance but are the same every time: a new one
// from 0 to 1 with every call.
function dice(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));

/* A bank of fog, or a cloud: a heap of round puffs that run into each
 * other, small ones at its ends and big ones in the middle. It is given as
 * how thick it is in every pixel, 0 (nothing) to 3: every puff is thick in
 * its middle and thin at its edge.
 *   hangs    true: it hangs from the top edge (a cloud), else it lies on
 *            the bottom edge
 *   flat     how many times as wide as high a puff is
 */
function heap(width, height, random, hangs = false, flat = 1.5) {
    const puffs = [];
    for (let cx = 1; cx < width - 1;) {
        // (No puff reaches over the ends of the picture.)
        const room = Math.min(cx + 1, width - cx) / flat;
        const tall = Math.max(1.5, Math.min(height, room) * (0.5 + 0.5 * random()));
        puffs.push([cx, tall * flat, tall]);
        cx += tall * flat * (0.45 + 0.55 * random());
    }
    const thick = [];
    for (let y = 0; y < height; y++) {
        const row = [];
        const up = hangs ? y + 0.5 : height - y - 0.5;
        for (let x = 0; x < width; x++) {
            let nearest = Infinity;
            for (const [cx, rx, ry] of puffs)
                nearest = Math.min(nearest, Math.hypot((x + 0.5 - cx) / rx, up / ry));
            row.push(nearest < 0.5 ? 3 : nearest < 0.78 ? 2 : nearest < 1 ? 1 : 0);
        }
        thick.push(row);
    }
    return thick;
}

/* Paints such a heap: the thicker, the better it is seen. The edge of its
 * thick part that faces the light has a lighter line, like a drawn cloud.
 *   shades   how well each step is seen: [thin, middle, thick]
 *   lit      the colour of that line, and `from` which side the light comes:
 *            -1 from above, 1 from below
 */
function paintHeap(cr, px, thick, colour, shades, lit, from = -1) {
    const lists = [[], [], [], []];     // the three steps, and the lit edge
    thick.forEach((row, y) => {
        row.forEach((step, x) => {
            if (!step)
                return;
            const next = thick[y + from]?.[x] ?? (from < 0 ? 0 : 3);
            lists[step === 3 && next < 3 ? 3 : step - 1].push(x, y);
        });
    });
    lists.forEach((list, i) => {
        for (let k = 0; k < list.length; k += 2)
            cr.rectangle(list[k] * px, list[k + 1] * px, px, px);
        if (i === 3)
            cr.setSourceRGBA(...lit, shades[2]);
        else
            cr.setSourceRGBA(...colour, shades[i]);
        cr.fill();
    });
}

/* Paints all pictures of a piece, the first one at 0, 0: what its actor
 * shows (and moves behind a window, if it has more than one). Of a piece
 * that is `live` it paints only picture n, as the sky is right now.
 */
export function paintPiece(cr, piece, px, n = 0, sky = null) {
    cr.setAntialias(Cairo.Antialias.NONE);
    if (piece.live) {
        piece.paint(cr, px, n, sky);
        return;
    }
    for (n = 0; n < piece.frames; n++) {
        cr.save();
        if (piece.down)
            cr.translate(0, n * piece.height * px);
        else
            cr.translate(n * piece.width * px, 0);
        cr.rectangle(0, 0, piece.width * px, piece.height * px);
        cr.clip();
        piece.paint(cr, px, n);
        cr.restore();
    }
}

/* Makes the weather over the top bar.
 *   length    how long the bar is
 *   ground    where the graves stand, measured from the top of the bar
 *   fields    the stretches of the bar where the graves stand: [[from, to],
 *             ...], from left to right. Over them the weather is as thick
 *             as it gets.
 *   beyond    how well it is seen over the rest of the bar, 0 (not at all)
 *             to 1 (as well as over the fields)
 * Returns the list of its pieces (see above). What they need to know about
 * the sky is
 *   fog, rain   how much there is of each, 0 to 1 (see weatherFor)
 *   flash       how bright lightning makes the sky right now, 0 to 1
 *   rays        {x, alpha}: light falls on the spot x of the bar, so bright
 *               (0 to 1). null: nowhere
 */
export function makeWeather(length, ground, fields, beyond = 0) {
    const pieces = [];
    fields = fields.map(([from, to]) => [Math.round(from), Math.round(to)])
        .filter(([from, to]) => to - from >= SHORTEST);
    beyond = within(beyond);
    if (length < SHORTEST || (fields.length === 0 && beyond <= 0))
        return pieces;
    const random = dice(11);
    const pick = ([from, to]) => from + random() * (to - from);
    const fade = Math.min(FADES, length / 4);
    const height = ground + 1;      // from the top of the bar to under the graves

    // How much of the weather is seen at the spot x of the bar: all of it
    // over a field, less and less towards the ends of one, and `beyond` of
    // it over the rest.
    const fadeOf = ([from, to]) => Math.min(FADES, (to - from) / 4);
    const shareAt = x => {
        let most = 0;
        for (const field of fields)
            most = Math.max(most, within(Math.min(x - field[0], field[1] - x) / fadeOf(field)));
        return beyond + (1 - beyond) * most;
    };
    // (Between these spots it changes evenly.)
    const turns = [...new Set([0, length, ...fields.flatMap(field =>
        [field[0], field[0] + fadeOf(field), field[1] - fadeOf(field), field[1]])])]
        .filter(x => x >= 0 && x <= length).sort((a, b) => a - b);

    // Paints something that is as long as the bar so that as much of it is
    // seen everywhere as that says.
    const shared = (cr, px, paint) => {
        cr.pushGroup();
        paint();
        cr.popGroupToSource();
        const mask = new Cairo.LinearGradient(0, 0, length * px, 0);
        for (const x of turns)
            mask.addColorStopRGBA(x / length, 0, 0, 0, shareAt(x));
        cr.mask(mask);
    };

    // ---- light on a new grave -------------------------------------------
    // (First, so it is behind everything else.) The film is put so that its
    // widest ray falls on the grave, and again and again to the left and to
    // the right of that one, until the whole bar is in the light. Each of
    // them is somewhere else in the film, so they do not flicker as one.
    const [raysWidth, raysHeight] = filmSize(RAYS).map(v => v * RAYS_GROW);
    const raysFps = RAYS.fps ?? 5;
    const count = filmLength(RAYS);
    // (The next one begins under the last ray of this one, which fades.)
    const apart = raysWidth - 40 * RAYS_GROW;
    pieces.push({
        group: 'rays',
        width: length,
        height: raysHeight,
        frames: count,
        live: true,
        paint(cr, px, n, sky) {
            if (!sky?.rays)
                return;
            const first = Math.round(sky.rays.x - RAYS.anchor[0] * RAYS_GROW);
            shared(cr, px, () => {
                for (let k = Math.ceil((-raysWidth - first) / apart); first + k * apart < length; k++) {
                    paintFilm(cr, RAYS, n + k * 17, (first + k * apart) * px, 0, px,
                        {corner: true, grow: RAYS_GROW, alpha: k === 0 ? 1 : RAYS_DIMMER});
                }
            });
        },
        window: null,
        place(t, sky) {
            if (!sky.rays || sky.rays.alpha <= 0)
                return null;
            return {
                x: 0,
                // (The light that lies on the ground is around the foot
                // of the grave.)
                y: ground + 2 - raysHeight,
                alpha: 0.9 * sky.rays.alpha,
                frame: Math.floor(t * raysFps) % count,
                look: sky.rays.x,
            };
        },
    });

    // ---- clouds ---------------------------------------------------------
    // A band of them in the top of the bar that stands still, and a few in
    // front of it that drift.
    const band = [];
    for (let x = -10; x < length - 12; x += Math.round(pick([14, 26]))) {
        const width = Math.round(pick([32, 62]));
        band.push([x, heap(width, Math.round(pick([5, 9])), random, true, 1.4)]);
    }
    const CLOUD_SHADES = [0.4, 0.72, 0.92];
    pieces.push({
        group: 'cloud',
        width: length,
        height: 10,
        frames: 1,
        paint(cr, px) {
            shared(cr, px, () => {
                for (const [x, thick] of band) {
                    cr.save();
                    cr.translate(x * px, 0);
                    paintHeap(cr, px, thick, CLOUD, CLOUD_SHADES, CLOUD_LIT, 1);
                    cr.restore();
                }
            });
        },
        window: null,
        // (Light rain comes from thin clouds.)
        place: (_t, sky) => (sky.rain > 0 ? {x: 0, y: 0, alpha: 0.35 + 0.65 * sky.rain} : null),
    });
    const clouds = Math.max(2, Math.round(length / 190));
    for (let i = 0; i < clouds; i++) {
        const width = Math.round(pick([44, 76]));
        const thick = heap(width, Math.round(pick([7, 10])), random, true, 1.4);
        const room = Math.max(1, length - width);
        const start = (i + random() * 0.8) / clouds * room;
        const speed = pick([2.4, 4]);
        pieces.push({
            group: 'cloud',
            width,
            height: thick.length,
            frames: 1,
            paint: (cr, px) => paintHeap(cr, px, thick, CLOUD, CLOUD_SHADES, CLOUD_LIT, 1),
            window: null,
            place(t, sky) {
                const amount = within((sky.rain - 0.3) / 0.3);
                if (amount <= 0)
                    return null;
                // (It comes and goes at the ends of the bar, and is seen
                // as well as the weather is where it is right now.)
                const s = (start + speed * t) % room;
                return {
                    x: s,
                    y: 0,
                    alpha: amount * within(Math.min(s, room - s) / fade) * shareAt(s + width / 2),
                };
            },
        });
    }

    // ---- rain -----------------------------------------------------------
    // Three sheets of it, one behind the other. Each is a pattern of
    // streaks that slides down behind a window; the far ones are finer and
    // slower. A sheet has a window for every field, where all of it is
    // seen, and one for every stretch between them, where `beyond` of it
    // is. The windows of the near ones over the fields are shorter, so the
    // rain thins out towards the ends of a field.
    const sheets = [
        // streaks in a pattern, how long, how well seen, fine, pixels a
        // step to the right and down, from how much rain on
        {drops: 9, long: 3, alpha: 0.30, fine: true, move: [2, 7], from: 0},
        {drops: 6, long: 4, alpha: 0.44, fine: true, move: [3, 10], from: 0.2},
        {drops: 4, long: 5, alpha: 0.60, fine: false, move: [4, 13], from: 0.55},
    ];
    const tile = [48, 32];      // the pattern repeats after so many pixels
    sheets.forEach((sheet, k) => {
        // Where the streaks of one pattern are: [x, y] of their top ends.
        const spots = Array.from({length: sheet.drops}, () =>
            [Math.floor(random() * tile[0]), Math.floor(random() * tile[1])]);
        // Its windows: [from, to, how much of it is seen there].
        const windows = [];
        let end = 0;
        for (const field of fields) {
            const inset = Math.round(k * fadeOf(field) / 2);
            windows.push([end, field[0] + inset, beyond], [field[0] + inset, field[1] - inset, 1]);
            end = field[1] - inset;
        }
        windows.push([end, length, beyond]);

        for (const [from, to, share] of windows) {
            if (to <= from || share <= 0)
                continue;
            pieces.push({
                group: 'rain',
                width: to - from + tile[0],
                height: height + tile[1],
                frames: 1,
                paint(cr, px) {
                    // One pixel of a streak: half as big on a fine screen, for
                    // the sheets that are far away.
                    const dot = sheet.fine && isFine(cr, px) ? px / 2 : px;
                    // (The pattern lies so that it goes on from one window
                    // to the next.)
                    for (let left = -(from % tile[0]) - tile[0]; left < this.width; left += tile[0]) {
                        for (let top = -tile[1]; top < this.height; top += tile[1]) {
                            for (const [x, y] of spots) {
                                // It slants: one pixel to the right for
                                // every three it falls.
                                for (let i = 0; i < sheet.long * px / dot; i++) {
                                    cr.rectangle((left + x) * px + Math.floor(i / 3) * dot,
                                        (top + y) * px + i * dot, dot, dot);
                                }
                            }
                        }
                    }
                    cr.setSourceRGBA(...DROP, sheet.alpha);
                    cr.fill();
                },
                window: [from, 0, to - from, height],
                place(t, sky) {
                    const amount = share * within((sky.rain - sheet.from) / 0.3);
                    if (amount <= 0)
                        return null;
                    const n = Math.floor(t / STEP + 0.001);
                    return {
                        x: from - tile[0] + (n * sheet.move[0]) % tile[0],
                        y: -tile[1] + (n * sheet.move[1]) % tile[1],
                        alpha: amount,
                    };
                },
            });
        }
    });

    // Where the rain hits the ground among the graves: small splashes, here
    // and there. All of them in a field are one picture, with one row for
    // every moment of a round; and every round it is shifted a little, so
    // they are never in the same spots twice in a row. (Not over the rest
    // of the bar: specks that come and go under a text make it hard to read.)
    const SPLASH = [
        ['.....', '.....', '..a..'],
        ['.....', '.a.a.', '..b..'],
        ['a...a', '.....', '.b.b.'],
    ];
    const ROUND = 14;           // steps in a round
    const SHIFTS = [0, 23, 9, 31, 16, 4, 27, 12, 35, 20];
    for (const field of fields) {
        const [from, span] = [field[0], field[1] - field[0]];
        const inset = Math.round(fadeOf(field) / 2);
        const splashes = Array.from({length: Math.max(2, Math.round((span + 40) / 20))}, () =>
            [Math.floor(random() * (span + 36)), Math.floor(random() * ROUND)]);
        pieces.push({
            group: 'rain',
            width: span + 40,
            height: 3,
            frames: ROUND,
            down: true,
            paint(cr, px, n) {
                for (const [letter, alpha] of [['a', 0.75], ['b', 0.4]]) {
                    for (const [x, begins] of splashes) {
                        const rows = SPLASH[(n - begins + ROUND) % ROUND];
                        rows?.forEach((row, y) => {
                            for (let c = 0; c < row.length; c++) {
                                if (row[c] === letter)
                                    cr.rectangle((x + c) * px, y * px, px, px);
                            }
                        });
                    }
                    cr.setSourceRGBA(...DROP, alpha);
                    cr.fill();
                }
            },
            window: [from + inset, ground - 2, span - 2 * inset, 3],
            place(t, sky) {
                if (sky.rain <= 0)
                    return null;
                const n = Math.floor(t / STEP + 0.001);
                return {
                    x: from - SHIFTS[Math.floor(n / ROUND) % SHIFTS.length],
                    y: ground - 2,
                    alpha: sky.rain,
                    frame: n % ROUND,
                };
            },
        });
    }

    // ---- lightning ------------------------------------------------------
    pieces.push({
        group: 'flash',
        width: length,
        height,
        frames: 1,
        paint(cr, px) {
            shared(cr, px, () => {
                cr.rectangle(0, 0, length * px, height * px);
                cr.setSourceRGBA(...LIGHTNING, 0.24);
                cr.fill();
            });
        },
        window: null,
        place: (_t, sky) => (sky.flash > 0 ? {x: 0, y: 0, alpha: sky.flash} : null),
    });

    // ---- fog ------------------------------------------------------------
    // A thin haze that lies on the ground and does not move, and banks
    // that drift over it: big, pale, slow ones far away, and smaller ones
    // in front of them that are faster.
    const HAZE = [0.07, 0.13, 0.20, 0.27];
    pieces.push({
        group: 'fog',
        width: length,
        height: HAZE.length,
        frames: 1,
        paint(cr, px) {
            shared(cr, px, () => {
                HAZE.forEach((alpha, y) => {
                    cr.rectangle(0, y * px, length * px, px);
                    cr.setSourceRGBA(...MIST, alpha);
                    cr.fill();
                });
            });
        },
        window: null,
        place: (_t, sky) => (sky.fog > 0
            ? {x: 0, y: ground + 1 - HAZE.length, alpha: sky.fog} : null),
    });

    const layers = [
        // one bank for so many pixels, width, height, speed in pixels a
        // second, how flat its puffs are, how well each step is seen
        {every: 150, width: [76, 124], height: [8, 12], speed: [2.6, 3.8], flat: 2.2,
            shades: [0.11, 0.20, 0.30]},
        {every: 105, width: [42, 76], height: [5, 8], speed: [5.5, 8], flat: 1.9,
            shades: [0.15, 0.28, 0.42]},
    ];
    for (const layer of layers) {
        const banks = Math.max(2, Math.round(length / layer.every));
        for (let i = 0; i < banks; i++) {
            const width = Math.round(Math.min(pick(layer.width), length * 0.6));
            const thick = heap(width, Math.round(pick(layer.height)), random, false, layer.flat);
            const room = Math.max(1, length - width);
            const start = (i + random() * 0.7) / banks * room;
            const speed = pick(layer.speed);
            const rank = (i * 5 % banks) / banks;
            const phase = random() * 6.28;
            const sway = 0.25 + random() * 0.3;
            pieces.push({
                group: 'fog',
                width,
                height: thick.length,
                frames: 1,
                paint: (cr, px) => paintHeap(cr, px, thick, MIST, layer.shades, MIST_LIT),
                window: null,
                place(t, sky) {
                    // (With thin fog, only some of the banks are there.)
                    const amount = within((sky.fog - rank * 0.75) / 0.25);
                    if (amount <= 0)
                        return null;
                    const s = (start + speed * t) % room;
                    return {
                        x: s,
                        // It rises and sinks a little, and gets thinner
                        // and thicker.
                        y: ground + 1 - thick.length + 0.8 * Math.sin(t * sway + phase),
                        alpha: amount * within(Math.min(s, room - s) / fade) *
                            shareAt(s + width / 2) *
                            (0.84 + 0.16 * Math.sin(t * sway * 1.7 + phase * 2)),
                    };
                },
            });
        }
    }
    return pieces;
}
