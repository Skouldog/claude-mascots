// SPDX-License-Identifier: GPL-3.0-or-later

/* What the ways of the kings (ways.js) are built with: him and how he goes to
 * pieces, fire, how something flies, and where they wait. (Blood: see gore.js.)
 *
 * All of it only depends on the time and on a number (`seed`): nothing is
 * remembered between two pictures, and the same moment always looks the same.
 *
 * All sizes are in pixels of a 100 % screen. In a scene x is measured from the
 * left edge of his body and y from the top of his picture: he stands from y = 8
 * to 25, and the bar ends at y = 31.
 */
import {isSeen} from './gore.js';
import {FLOOR, noise, palette, part, smooth, within} from './painter.js';
import {FRAMES, MASCOT_COLORS, bodyLeft, spriteParts} from './sprites.js';
import {cloud, mix, pick} from './strokes.js';

export const GROUND = FLOOR;

// ---- him -------------------------------------------------------------------------

/* What he looks like right now, square by square: [[x, y, colour], ...], x from
 * the left edge of his body.
 *   bare   true: only his body, without what holds him
 */
export function spotsOf(design, pose, bare = false) {
    const seen = new Map();
    const from = bodyLeft(design);
    const rows = FRAMES[pose.frame] ?? FRAMES.stand;
    // (Without what holds him he stands still.)
    const free = bare ? {...pose, held: false, freed: 99, bound: 0, grown: 0, lift: 0, busy: false, calls: false} : pose;
    for (const [px, py, w, h, colour, alpha = 1] of spriteParts(free, MASCOT_COLORS, {...design, raven: undefined})) {
        if (!isSeen(colour))
            continue;
        for (let y = Math.round(py); y < Math.round(py + h); y++) {
            for (let x = Math.round(px - from); x < Math.round(px - from + w); x++) {
                if (y < 0 || (bare && (rows[(y - 8) >> 1]?.[x >> 1] ?? '.') === '.'))
                    continue;
                const key = x * 100 + y;
                const was = seen.get(key);
                seen.set(key, [x, y, was ? mix(was[2], colour, Math.min(1, alpha)) : colour, was ? 1 : alpha]);
            }
        }
    }
    return [...seen.values()];
}
export const isBody = (frame, x, y) => (FRAMES[frame][(y - 8) >> 1]?.[x >> 1] ?? '.') !== '.';
export const isEye = (frame, x, y) => FRAMES[frame][(y - 8) >> 1]?.[x >> 1] === 'e';
// His body as a shape: every square of it.
const shapes = new Map();
export function shape(frame = 'stand') {
    if (!shapes.has(frame)) {
        const all = [];
        for (let y = 8; y < GROUND; y++) {
            for (let x = 0; x < 24; x++) {
                if (isBody(frame, x, y))
                    all.push([x, y, isEye(frame, x, y)]);
            }
        }
        shapes.set(frame, all);
    }
    return shapes.get(frame);
}

/* He goes to pieces. Plans it once: which square belongs to which piece, and
 * how that one flies.
 *   spots   of him, and of what goes to pieces with him: [x, y, colour]
 *   edge    the colour of an edge where it broke, or null
 */
export function pieces(spots, {count = 14, seed = 1, edge = null, up = 95, out = 5, wide = 24, y0 = 8, high = 18} = {}) {
    const list = Array.from({length: count}, (_, i) => {
        const x = 12 - wide / 2 + wide * ((i % 4 + 0.2 + noise(i, seed, 1) * 0.6) / 4);
        const y = y0 + high * ((Math.floor(i / 4) + noise(i, seed, 2)) / Math.ceil(count / 4));
        return {
            x, y, spots: [], turns: (noise(i, seed, 3) < 0.5 ? -1 : 1) * (3 + 7 * noise(i, seed, 4)),
            vx: (x - 12) * (out * 0.6 + out * noise(i, seed, 5)) + (noise(i, seed, 6) - 0.5) * 30,
            vy: -(25 + up * noise(i, seed, 7)) * (1.25 - (y - y0) / high * 0.6),
        };
    });
    for (const [x, y, colour, alpha = 1] of spots) {
        let [best, least, next] = [null, Infinity, Infinity];
        for (const p of list) {
            const far = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
            if (far < least)
                [best, next, least] = [p, least, far];
            else if (far < next)
                next = far;
        }
        best.spots.push([Math.round(x - best.x), Math.round(y - best.y), edge && next - least < 0.7 ? edge : colour, alpha]);
    }
    return list.filter(p => p.spots.length);
}
const FALLS = 430;              // how fast things fall
/* Draws them, `t` seconds after it broke.
 *   goes      from when to when what lies there vanishes
 *   change(colour, x, y)   another colour, or null: not there any more
 */
export function flyApart(dot, list, t, {goes = [1, 1.7], change = null, floor = GROUND - 1} = {}) {
    const gone = part(t, ...goes);
    list.forEach((p, i) => {
        const lands = (-p.vy + Math.sqrt(p.vy ** 2 + 2 * FALLS * Math.max(0, floor - 1 - p.y))) / FALLS;
        const s = Math.min(t, lands), hop = part(t, lands, lands + 0.16);
        const x = p.x + p.vx * s + p.vx * 0.05 * hop;
        const y = p.y + p.vy * s + FALLS * s * s / 2 - (hop > 0 && hop < 1 ? 2.5 * Math.sin(hop * Math.PI) : 0);
        const quarter = ((Math.floor(Math.min(t, lands + 0.16) * p.turns) % 4) + 4) % 4;
        const turn = ([a, b]) => (quarter === 0 ? [a, b] : quarter === 1 ? [-b, a] : quarter === 2 ? [-a, -b] : [b, -a]);
        const low = Math.max(0, ...p.spots.map(q => turn(q)[1]));
        const lift = Math.max(0, Math.round(y) + low - floor);
        p.spots.forEach(([a, b, colour, alpha], k) => {
            if (noise(k, i, 8) < gone)
                return;
            const [u, v] = turn([a, b]);
            const shade = change ? change(colour, u + x, v + y) : colour;
            if (shade)
                dot(shade, x + u, y + v - lift, 1, 1, alpha);
        });
    });
}

// ---- fire --------------------------------------------------------------------------

export const FIRE = palette({W: '#fff9d2', Y: '#ffe06a', G: '#ffbf3a', O: '#ff8f26', o: '#ee5a1c', r: '#b92f17',
    R: '#741b14', S: '#3f1013'});
const HEAT = [[0.86, 'W'], [0.72, 'Y'], [0.58, 'G'], [0.43, 'O'], [0.29, 'o'], [0.17, 'r'], [0.10, 'R']];
export function heatInk(v) {
    for (const [from, letter] of HEAT) {
        if (v > from)
            return FIRE[letter];
    }
    return null;
}
/* Flames over a width: `tall(x)` says how high they are at x (from -1 to 1),
 * in pixels. They burn upwards from `foot`. */
export function blaze(dot, cx, foot, half, tall, t, {seed = 1, heat = 1, fade = 1, over = null, blow = 0} = {}) {
    const most = Math.max(...[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map(tall)) * 1.3 + 2;
    for (let k = 0; k < most && foot - 1 - k >= 0; k++) {
        // (Each height sways by itself, so the sides are never straight.)
        const sway = (cloud(k * 0.16 - t * 5, 7, seed) - 0.5) * Math.min(5, k * 0.45) + blow * k;
        for (let x = Math.floor(cx - half); x < cx + half; x++) {
            const q = (x + 0.5 - cx - sway) / half;
            const high = tall(within(q, -1, 1));
            const u = k / Math.max(1, high);
            const v = (1.05 - u * 0.95) * heat * (1 - 0.3 * q * q) - 0.75 * Math.abs(q) ** 5
                + (cloud((x - blow * k) * 0.36 + 40, k * 0.2 - t * 7.5, seed) - 0.55) * (0.55 + u * 0.75);
            const ink = u > 1.25 ? null : heatInk(v);
            if (ink && (!over || over(x, foot - 1 - k)))
                dot(ink, x, foot - 1 - k, 1, 1, fade);
        }
    }
}
// Something that glows and flies off: embers, sparks. `tint`: from hot to cold.
export function sparks(dot, t,
    {seed = 1, count = 12, x = 12, y = 18, wide = 14, up = 60, out = 40, falls = 60, lasts = 0.8,
    tint = [FIRE.Y, FIRE.O, FIRE.r], late: spread = 0.2} = {}) {
    for (let i = 0; i < count; i++) {
        const age = t - noise(i, seed, 41) * spread;
        const own = lasts * (0.5 + 0.5 * noise(i, seed, 42));
        if (age < 0 || age >= own)
            continue;
        const vx = (noise(i, seed, 43) - 0.5) * 2 * out;
        const py = y + (noise(i, seed, 44) - 0.5) * 6 - up * (0.4 + 0.6 * noise(i, seed, 45)) * age + falls * age * age;
        if (py < GROUND)
            dot(pick(tint, age / own), x + (noise(i, seed, 46) - 0.5) * wide + vx * age, py, 1, 1,
                1 - part(age, own * 0.6, own) * 0.7);
    }
}
// Smoke or steam that rises.
export function fumes(dot, t, {seed = 1, count = 6, x = 12, y = 22, wide = 12, high = 16, lasts = 1.2,
    tint = [[0.42, 0.40, 0.42], [0.30, 0.28, 0.31]], from = 0, to = 9, alpha = 0.6} = {}) {
    for (let i = 0; i < count; i++) {
        const own = lasts * (0.7 + 0.6 * noise(i, seed, 51));
        const born = from + own * noise(i, seed, 52);
        const n = Math.floor((t - born) / own);
        const age = (t - born) / own - n;
        if (t < born || born + n * own > to)
            continue;
        const size = age < 0.25 ? 1 : age < 0.7 ? 2 : 1;
        dot(tint[i % tint.length], x + (noise(i, seed + n, 53) - 0.5) * wide + Math.sin(age * 5 + i) * 2.4 * age,
            y - high * age, size, size, alpha * (1 - age) * Math.min(1, age * 6));
    }
}

// ---- on the way ----------------------------------------------------------------------

/* A flight, or whatever way it takes from the king and back. Kinds:
 *   'sent'    from the king to where he will stand
 *   'moves'   from where he died to its place at the right end of the bar
 *   'back'    from there to where he will stand again
 *   'home'    from there to the king
 * from, to: [x, y], both may change on the way.
 */
export function planFlight(from, to, kind, {speed = 330, least = 0.7, most = 2, more = 0, seed = 1, base = null} = {}) {
    return {
        from: [...from], to: [...to], kind, seed, base, way: to[0] >= from[0] ? 1 : -1,
        lands: within(Math.abs(to[0] - from[0]) / speed, least, most) + more,
    };
}
/* An arc: up from where it starts, along the bar at `high`, and down again.
 * (Under the clock and in front of all names.) */
export function arcAt({from, to, lands}, t, {high = 7, rise = 0.22, sinks = 0.72, ease = 0.4} = {}) {
    const s = within(t / lands, 0, 1);
    const k = ease * smooth(s) + (1 - ease) * s;
    let y = from[1] + (high - from[1]) * smooth(part(s, 0, rise));
    y += (to[1] - high) * part(s, sinks, 1) ** 2;
    return [from[0] + (to[0] - from[0]) * k, y];
}

// ---- where they wait --------------------------------------------------------------------

/* Where each of `count` signs is at the right end of the bar, the first one
 * next to the edge: [{x: its middle}], and how far all of it reaches. x is
 * measured from the edge, so it is below 0.
 *   place   {row: so many have a name each, room: from the edge to the first
 *           one, wide: how wide one is, close: with many of them, tip: what
 *           goes on after the last one}
 *   names   how wide each of their names is, with what is around it
 */
export function seatsOf(place, count, names) {
    const list = [];
    if (count > place.row) {
        for (let i = 0; i < count; i++)
            list.push({x: -(place.room + place.close * (i + 0.5))});
    } else {
        let x = -place.room;
        for (let i = 0; i < count; i++) {
            x -= names[i] + place.wide / 2;
            list.push({x});
            x -= place.wide / 2;
        }
    }
    const last = list.at(-1);
    const reach = last ? -last.x + place.wide / 2 + place.tip : 0;
    return {list: list.map(({x}) => ({x: Math.round(x)})), reach: Math.round(reach)};
}
