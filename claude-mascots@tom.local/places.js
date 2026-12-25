// SPDX-License-Identifier: GPL-3.0-or-later

/* The places: where a mascot lives in the title bar of its window (see
 * titlebar.js). A castle, a tree or a camp, and for the legendary looks and the
 * kings one of their own (ownplaces.js, kingplaces.js). The more of your usage
 * limit is used up, the more the place falls apart, and the mascot loses its
 * colour. After a reset all of it is as good as new.
 *
 * Every place is drawn for five ages, 0 (new) to 4 (nearly all is used up).
 * It is worked out as a list of pixels of a 100 % screen:
 *     [x, y, [r, g, b], alpha]
 * measured from the top left corner of its room (WIDTH x HEIGHT). What moves
 * (fire, smoke, falling leaves) is a list of its own, so that the rest has
 * to be painted only once.
 */
import Cairo from 'cairo';

import {KING_PLACES} from './kingplaces.js';
import {OWN_PLACES as LOOK_PLACES} from './ownplaces.js';
import {within} from './painter.js';
import {Brush, GROUND, HEIGHT, Sheet, chance, mix, shade} from './placekit.js';
import {levelOf} from './levels.js';
import {BODY, MASCOT_COLORS, bodyLeft, canvasSize, drawSprite} from './sprites.js';

export {HEIGHT};

// From how much of the limit on (in percent) a place looks how old.
const AGES = [25, 50, 75, 90];

export function ageFor(percent) {
    return AGES.filter(from => percent >= from).length;
}

// The mascot itself, from young to old.
const BODIES = [
    MASCOT_COLORS.body,
    [0.82, 0.48, 0.37],
    [0.75, 0.49, 0.41],
    [0.66, 0.50, 0.45],
    [0.57, 0.51, 0.49],
];

// ---- what several places have ------------------------------------------------

// The ground: grass, what is under it, and earth (`colours`).
function ground(put, width, colours) {
    for (let x = 0; x < width; x++) {
        const edge = Math.min(x, width - 1 - x);
        const deep = edge < 2 ? 2 : edge < 5 ? 3 : 4;
        for (let y = 0; y < deep; y++) {
            const colour = y >= 2 ? colours[2]
                : y === 0 || chance(x, 1) < 0.5 ? colours[0] : colours[1];
            put(x, GROUND + y, shade(colour, 0.9 + 0.2 * chance(x, y, 3)));
        }
    }
}

const FIRE = [[1, 0.95, 0.6], [1, 0.75, 0.25], [0.95, 0.42, 0.15]];

// A flame that stands on (x, y). It flickers with `step`.
function flame(put, x, y, height, step) {
    if (height <= 0)
        return;
    const tall = height + (height > 3 ? Math.round(2 * chance(step, height)) - 1 : 0);
    for (let j = 0; j < tall; j++) {
        const half = Math.round((tall - j) / 3 * (j > tall * 0.6 ? 0.7 : 1));
        const lean = j > tall / 2 && chance(j, tall, step) < 0.5 ? 1 : 0;
        for (let i = -half; i <= half; i++) {
            put(x + i + lean, y - j,
                Math.abs(i) === half ? FIRE[2] : j < tall / 2 ? FIRE[0] : FIRE[1]);
        }
    }
}

// ---- the castle ---------------------------------------------------------------

const STONE = [0.50, 0.52, 0.60];
const CASTLE_WIDTH = 56;

// The top row of the wall in column x: less and less of it is left.
function wallTop(x, age) {
    if (age >= 4) {
        if (x < 9)
            return 25 + x % 3;
        if (x < 20)
            return 17 + Math.floor(Math.abs(x - 14) * 0.9);
        return 27 + Math.floor(chance(x >> 1, 7) * 5);
    }
    let top = x % 9 < 5 ? 7 : 11;
    if (age >= 1 && x >= 36 && x < 41)
        top = 11 + x % 2;
    if (age >= 2 && x > 40)
        top = Math.max(top, 13 + Math.floor((x - 40) * 0.5) + (chance(x, 2) < 0.4 ? 1 : 0));
    if (age >= 2 && x < 5)
        top = 12;
    if (age >= 3 && x > 30)
        top = Math.max(top, 17 + Math.floor((x - 30) * 0.55) + (chance(x, 5) < 0.5 ? 1 : 0));
    if (age >= 3 && x < 12)
        top = Math.max(top, 20 - x + x % 2);
    return top;
}

function castle(put, age, accent) {
    for (let x = 0; x < CASTLE_WIDTH; x++) {
        for (let y = wallTop(x, age); y < GROUND; y++) {
            const row = Math.floor((y + 1) / 4);
            const along = x + (row % 2) * 4;
            let colour;
            if ((y + 1) % 4 === 0 || along % 8 === 0)
                colour = shade(STONE, 0.55);        // between the stones
            else
                colour = shade(STONE, (0.80 + 0.22 * chance(Math.floor(along / 8), row)) *
                    ((y + 1) % 4 === 1 ? 1.14 : 1));
            if (y === wallTop(x, age))
                colour = shade(STONE, 1.25);
            colour = mix(colour, [0.33, 0.32, 0.33], age * 0.11);
            if (age >= 2 && chance(x >> 1, y >> 1, 9) < (age - 1) * 0.07)
                colour = [0.30, 0.42, 0.24];        // moss
            put(x, y, colour);
        }
    }

    const cracks = [[44, 14, 8, 1], [16, 10, 12, 2], [42, 20, 12, 2], [22, 14, 16, 3], [7, 22, 10, 3]];
    for (const [from, top, length, since] of cracks) {
        let x = from;
        for (let y = top; age >= since && y < Math.min(GROUND, top + length); y++) {
            if (y > wallTop(x, age))
                put(x, y, [0.13, 0.13, 0.16]);
            if (chance(x, y, 4) < 0.5)
                x++;
            else if (chance(y - top, x) < 0.4)
                x--;
        }
    }

    // The banner, in the colour of the chat. It frays, tears and falls.
    const long = [17, 17, 14, 8, 0][age];
    const top = age === 3 ? 22 : 13;
    for (let j = 0; j < long; j++) {
        for (let i = 0; i < 8; i++) {
            const notch = i > 2 && i < 5 && j > long - 3;
            if (age < 2 ? notch : j > long - 4 && chance(i, j, age) < 0.55)
                continue;
            if (age >= 2 && chance(i, j, 8) < 0.06 * age)
                continue;
            const colour = j === 0 ? [0.85, 0.68, 0.30]
                : shade(accent, i === 0 || i === 7 ? 0.7 : 1.05 - j * 0.015);
            put(4 + i, top + j, mix(colour, [0.35, 0.33, 0.33], age * 0.17));
        }
    }

    for (let j = 0; age < 3 && j < 6; j++)
        put(48, 24 + j, [0.45, 0.30, 0.20]);        // the torch

    ground(put, CASTLE_WIDTH, age < 2
        ? [[0.38, 0.60, 0.32], [0.30, 0.47, 0.27], [0.30, 0.24, 0.20]]
        : age < 3
            ? [[0.48, 0.50, 0.30], [0.38, 0.38, 0.26], [0.28, 0.23, 0.20]]
            : [[0.38, 0.35, 0.32], [0.30, 0.28, 0.27], [0.22, 0.20, 0.20]]);

    // Stones that fell out of the wall.
    for (let k = 0; k < [0, 0, 4, 8, 13][age]; k++) {
        const x = Math.floor(chance(k, age, 2) * 50) + 2;
        const size = 1 + Math.floor(chance(k, 3) * 3);
        for (let i = 0; i <= size; i++) {
            for (let j = 0; j < size; j++)
                put(x + i, GROUND - 1 - j, shade(STONE, j === size - 1 ? 0.95 : 0.6));
        }
    }
}

function castleMoves(put, age, _accent, step) {
    flame(put, 48, 23, [8, 7, 4, 0, 0][age], step);
}

// ---- the tree -----------------------------------------------------------------

const TREE_WIDTH = 58;
const LEAVES = [
    [[0.62, 0.86, 0.40], [0.38, 0.68, 0.32], [0.24, 0.49, 0.27]],
    [[0.82, 0.86, 0.38], [0.60, 0.70, 0.29], [0.40, 0.50, 0.25]],
    [[0.98, 0.74, 0.32], [0.90, 0.50, 0.20], [0.65, 0.32, 0.17]],
    [[0.78, 0.50, 0.30], [0.60, 0.36, 0.22], [0.43, 0.27, 0.20]],
    null,
];
const MEADOW = [
    [[0.42, 0.70, 0.32], [0.32, 0.54, 0.27], [0.33, 0.24, 0.18]],
    [[0.56, 0.68, 0.30], [0.42, 0.51, 0.26], [0.33, 0.24, 0.18]],
    [[0.70, 0.60, 0.29], [0.52, 0.43, 0.24], [0.32, 0.24, 0.19]],
    [[0.52, 0.43, 0.31], [0.40, 0.33, 0.26], [0.28, 0.22, 0.19]],
    [[0.40, 0.37, 0.36], [0.31, 0.29, 0.29], [0.22, 0.21, 0.21]],
];
const BLADES = [
    [0.50, 0.80, 0.38], [0.62, 0.72, 0.32], [0.74, 0.62, 0.30], [0.55, 0.46, 0.32],
    [0.42, 0.39, 0.37],
];
const BRANCHES = [
    [11, 34, 11, 17, 4], [9, 34, 11, 31, 1], [16, 34, 14, 31, 1],       // the trunk
    [12, 20, 4, 11, 2], [13, 19, 20, 10, 2], [12, 18, 12, 6, 2],
    [6, 13, 2, 12, 1], [18, 12, 22, 13, 1], [13, 10, 17, 5, 1], [12, 11, 8, 6, 1],
];
// The crown: round clouds of leaves, [x, y, how far out].
const CROWN = [[12, 9, 8], [6, 14, 6.5], [18, 14, 6.5], [12, 15, 7]];

function tree(put, age, accent) {
    ground(put, TREE_WIDTH, MEADOW[age]);
    for (let x = 1; x < TREE_WIDTH - 1; x += 2) {
        if (chance(x, age < 4 ? 1 : 2) < [0.8, 0.7, 0.5, 0.25, 0.06][age])
            put(x, GROUND - 1, BLADES[age]);
    }

    const bark = age < 4 ? [0.44, 0.30, 0.21] : [0.36, 0.32, 0.31];
    for (const [x0, y0, x1, y1, thick] of BRANCHES) {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let n = 0; n <= steps; n++) {
            for (let i = 0; i < thick; i++) {
                put(Math.round(x0 + (x1 - x0) * n / steps) + i,
                    Math.round(y0 + (y1 - y0) * n / steps),
                    shade(bark, i === 0 ? 1.25 : i === thick - 1 ? 0.75 : 1));
            }
        }
    }

    const leaves = LEAVES[age];
    const fine = age > 2 ? 0 : 1;       // the last leaves are single ones
    for (let y = 2; leaves && y < 24; y++) {
        for (let x = 0; x < 26; x++) {
            const inside = CROWN.some(([cx, cy, reach]) =>
                Math.hypot(x - cx, (y - cy) * 1.15) < reach - 0.8 * chance(x, y, 1));
            if (!inside || chance(x >> fine, y >> fine, 6) > [1.1, 0.96, 0.80, 0.34][age])
                continue;
            const dark = (x - 12) * 0.045 + (y - 11) * 0.075 + chance(x >> 1, y >> 1, 4) * 0.9 - 0.45;
            put(x, y, leaves[dark < -0.25 ? 0 : dark < 0.4 ? 1 : 2]);
        }
    }

    // Leaves on the ground, as long as there are some.
    for (let k = 0; leaves && k < [0, 3, 8, 11][age]; k++)
        put(1 + Math.floor(chance(k, 5) * 54), GROUND - 1, leaves[k % 2]);

    // Flowers, some of them in the colour of the chat.
    const flowers = [[22, accent], [52, [1, 0.92, 0.95]], [47, accent], [55, [1, 0.85, 0.4]]];
    for (const [x, colour] of flowers.slice(0, [4, 2, 0, 0, 0][age])) {
        put(x, GROUND - 2, [0.35, 0.60, 0.30]);
        put(x, GROUND - 3, [0.35, 0.60, 0.30]);
        put(x - 1, GROUND - 4, colour);
        put(x + 1, GROUND - 4, colour);
        put(x, GROUND - 5, colour);
        put(x, GROUND - 4, [1, 0.88, 0.40]);
    }
}

const CROW = [
    '.kk...',
    'rkk...',
    'ykkkk.',
    '..kkkk',
    '..k..k',
];
const CROW_COLORS = {k: [0.07, 0.07, 0.10], r: [0.90, 0.30, 0.25], y: [0.75, 0.62, 0.30]};

function treeMoves(put, age, _accent, step) {
    // Leaves that fall: each one has its own way down, again and again.
    const leaves = LEAVES[age];
    for (let k = 0; leaves && k < [0, 1, 3, 2][age]; k++) {
        const round = 60 + 17 * k;
        const t = (step + 23 * k) % round;
        const y = 16 + t;
        if (y < GROUND)
            put(Math.round(3 + 8 * k + t * 0.35 + 1.6 * Math.sin(t * 0.55 + k)), y, leaves[k % 2]);
    }
    // At the end a crow sits there. Now and then it looks the other way.
    if (age >= 4) {
        const turned = step % 40 > 31;
        CROW.forEach((row, y) => [...row].forEach((letter, x) => {
            if (CROW_COLORS[letter])
                put(17 + (turned ? 5 - x : x), 6 + y, CROW_COLORS[letter]);
        }));
    }
}

// ---- the camp -----------------------------------------------------------------

const CAMP_WIDTH = 60;
const POLE = [0.70, 0.52, 0.35];

function camp(put, age, accent) {
    ground(put, CAMP_WIDTH, age < 2
        ? [[0.38, 0.58, 0.32], [0.30, 0.46, 0.27], [0.29, 0.23, 0.19]]
        : age < 4
            ? [[0.46, 0.44, 0.30], [0.36, 0.34, 0.25], [0.27, 0.22, 0.19]]
            : [[0.36, 0.34, 0.34], [0.28, 0.27, 0.28], [0.21, 0.20, 0.21]]);

    // The tent, in the colour of the chat. It gets holes and falls down.
    const peak = [10, 10, 13, 19, 28][age];
    const middle = [13, 13, 13, 10, 8][age];
    for (let y = peak; y < GROUND; y++) {
        const down = (y - peak) / (GROUND - peak);
        const left = Math.round(middle * (1 - down));
        const right = Math.round(middle + (27 - middle) * down) - (age >= 3 && y < 26 ? 2 : 0);
        for (let x = left; x <= right; x++) {
            if (age >= 2 && Math.hypot(x - 19, y - 28) < age - 0.3)
                continue;
            if (age >= 3 && chance(x >> 1, y >> 1, 2) < 0.10 * (age - 2))
                continue;
            let colour = shade(accent, x < middle ? 1.05 : 0.72);
            if ((x + y) % 9 === 0)
                colour = shade(colour, 0.82);       // folds
            if (age < 4 && Math.abs(x - middle) < (y - peak - 7) * 0.28)
                colour = [0.14, 0.11, 0.12];        // the way in
            if (x === left || x === right)
                colour = shade(accent, x === left ? 1.25 : 0.5);
            put(x, y, mix(colour, [0.33, 0.31, 0.31], age * 0.19));
        }
    }
    if (age < 4) {
        put(middle, peak - 1, POLE);
        put(middle - 1, peak - 2, POLE);
        put(middle + 1, peak - 2, POLE);
    } else {
        for (let j = 0; j < 11; j++)
            put(9 + Math.floor(j / 3), GROUND - 4 - j, [0.50, 0.40, 0.32]);
    }

    // The wood of the fire.
    for (let i = 0; i < 9; i++) {
        put(49 + i, GROUND - 1, i % 2 ? [0.36, 0.24, 0.18] : [0.52, 0.35, 0.24]);
        if (i > 0 && i < 8)
            put(49 + i, GROUND - 2, [0.44, 0.29, 0.21]);
    }
}

function campMoves(put, age, _accent, step) {
    for (let k = 0; age < 4 && k < 4; k++)
        put(50 + k * 2, GROUND - 2, [0.95, 0.40 + 0.35 * chance(k, step), 0.15]);
    flame(put, 53, GROUND - 3, [15, 11, 7, 3, 0][age], step);

    // Smoke, when there is hardly a fire left.
    const high = [0, 0, 0, 10, 16][age];
    for (let j = 0; j < high; j++) {
        put(53 + Math.round(1.6 * Math.sin((j - step * 0.6) * 0.7)), GROUND - 6 - j,
            [0.55, 0.55, 0.60], 0.5 * (1 - j / (high + 2)));
    }
}

/* The places:
 *   name     what it is called in the menu
 *   width    how wide it is, in pixels
 *   at       where the body of the mascot begins in it
 *   still    draws all that stands still, moves what moves:
 *            (put, age, accent, step)
 *   lively   for every age: does anything move in it?
 */
export const PLACES = {
    castle: {name: 'Castle', width: CASTLE_WIDTH, at: 17, still: castle,
        moves: castleMoves,
        lively: [true, true, true, false, false]},
    tree: {name: 'Tree', width: TREE_WIDTH, at: 23, still: tree,
        moves: treeMoves,
        lively: [false, true, true, true, true]},
    camp: {name: 'Camp', width: CAMP_WIDTH, at: 24, still: camp,
        moves: campMoves,
        lively: [true, true, true, true, true]},
};

// The colour of the banner, the tent and the flowers of a chat without one.
const NO_ACCENT = [0.80, 0.30, 0.28];

// Those that come with what a mascot wears.
const OWN_PLACES = {...LOOK_PLACES, ...KING_PLACES};
const placeOf = name => PLACES[name] ?? OWN_PLACES[name];

// Where a mascot lives: a legendary look has a place of its own (see
// ownplaces.js), and so has a king for as long as he is one (kingplaces.js).
// All others live where they were put.
export function homeOf(design) {
    return OWN_PLACES[design.prop] ? design.prop : design.place;
}

// Is it the place of a king?
export const isRoyal = name => Boolean(KING_PLACES[name]);

// Is anybody at work there? While a king waits for his agents, his court is.
export const isBusy = (name, status) => status === 'working' || (status === 'watching' && isRoyal(name));

// How many steps what moves there does at once: a place of its own hurries
// while Claude works.
export const paceOf = (name, working) => working && OWN_PLACES[name] ? 2 : 1;

// Does anything move in it?
export const isLively = (name, age) => paintsAll(name) || isRoyal(name) || placeOf(name).lively[age];

// Does it paint its mascot itself, and go by the exact percentage?
export const paintsAll = name => Boolean(OWN_PLACES[name]?.life);

/* Which part of a place is seen, if there is only so much room: {from, width},
 * or null if it does not fit. The places of the legendary looks and of the kings
 * can be cut, as long as all of the mascot is in it, and a bit of the place.
 * (One that has grown with its kills, see levels.js, does not lose its place for
 * that: what reaches out furthest is cut then.) `used`: how much of the limit is
 * used up, in percent. */
const NARROWEST = 48;
export function cutOf(name, design, room = Infinity, used = 0) {
    const {width, at} = placeOf(name);
    if (paintsAll(name)) {
        // (Its mascot moves about in it, and stays in the middle.)
        const wide = Math.min(width, Math.floor(room));
        return wide < NARROWEST ? null
            : {from: within(Math.round(OWN_PLACES[name].middle(used) - wide / 2), 0, width - wide), width: wide};
    }
    const left = at - bodyLeft(design);
    const right = left + canvasSize(design).width;
    // (What it holds can reach out.)
    const all = Math.max(width, right);
    if (all <= room)
        return {from: 0, width: all};
    if (!OWN_PLACES[name] || Math.max(canvasSize({...design, felled: 0}).width, NARROWEST) > room)
        return null;
    // As much on both sides of it as there is in the whole place.
    const wide = Math.floor(room);
    return {from: Math.round((all - wide) * left / (all - right + left)), width: wide};
}

// How solid the last columns are where a place is cut.
const CUT = [0.2, 0.45, 0.75];

const sheet = new Sheet();

// `cut`: see cutOf(). (All of this is painted from its left edge on.)
function paint(cr, px, name, cut, draw) {
    const {width: all} = placeOf(name);
    const {from, width} = cut ?? {from: 0, width: all};
    cr.setAntialias(Cairo.Antialias.NONE);
    sheet.clear(width);
    const put = (x, y, colour, alpha = 1) => {
        const at = x - from;
        if (at < 0 || at >= width || y < 0 || y >= HEIGHT)
            return;
        if (from > 0)
            alpha *= CUT[at] ?? 1;
        if (from + width < all)
            alpha *= CUT[width - 1 - at] ?? 1;
        sheet.put(at, y, colour, alpha);
    };
    draw(OWN_PLACES[name] ? new Brush(put, all) : put);
    sheet.paint(cr, px);
}

// Paints what stands still in a place. `px`: how big one pixel is, `light`:
// on something bright. (There the dull sky of an old place would be a grey
// box: it has none then.) `used`: see cutOf().
export function drawPlace(cr, px, name, age, accent, {cut = null, light = false, used = 0} = {}) {
    paint(cr, px, name, cut, put => paintsAll(name) ? OWN_PLACES[name].sky(put, used)
        : OWN_PLACES[name] ? OWN_PLACES[name].still(put, age, !light || age < 3)
        : PLACES[name].still(put, age, accent ?? NO_ACCENT, 0));
}

// Paints what moves in it, by itself. `busy`: see kingplaces.js.
export function drawMoves(cr, px, name, age, accent, step, cut = null, busy = 0) {
    paint(cr, px, name, cut, put => OWN_PLACES[name] ? OWN_PLACES[name].moves(put, age, step, busy)
        : PLACES[name].moves(put, age, accent ?? NO_ACCENT, step));
}

// Paints what moves in it, and the mascot in front of that. `pose` and
// `design` are those of drawSprite(). `now`: {used, time, speed, way}. `speed`
// is how busy it is there, the others are for a place that paints all of it
// itself (see icarus.js).
export function drawLife(cr, px, name, age, accent, step, pose, design, cut = null, now = {}) {
    if (paintsAll(name)) {
        paint(cr, px, name, cut, b => OWN_PLACES[name].life(b,
            {...now, accent, level: levelOf(design), blood: design.kills ?? 0}));
        return;
    }
    drawMoves(cr, px, name, age, accent, step, cut, now.speed);
    const size = canvasSize(design);
    cr.save();
    cr.translate((placeOf(name).at - (cut?.from ?? 0) - bodyLeft(design)) * px, (GROUND - BODY.ground - (placeOf(name).up ?? 0)) * px);
    drawSprite(cr, size.width * px, size.height * px, pose,
        {...MASCOT_COLORS, body: BODIES[age]}, design);
    cr.restore();
}
