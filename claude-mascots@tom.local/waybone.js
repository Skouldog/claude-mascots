// SPDX-License-Identifier: GPL-3.0-or-later

/* The bone king: his way (see ways.js for what a way consists of).
 *
 *   A soul goes into the ground, and a hand of bones comes out of it with
 *   somebody in its fist. When his work is done the ribs snap shut and his
 *   flesh bursts off him: what stands there is only bones, for a moment, and
 *   then not even that. His skull waits at the end of the bar.
 */
import {gory, gush, pool, raw} from './gore.js';
import {BLOOD, noise, palette, part, smooth} from './painter.js';
import {BONE, bone} from './prisoners.js';
import {WHITE, art, cloud, fast, limb, mix} from './strokes.js';
import {GROUND, arcAt, flyApart, pieces, planFlight, shape, sparks, spotsOf} from './waykit.js';

const SOUL = palette({W: '#e4ffe9', a: '#8bf5b2', b: '#45e08f', c: '#1f9a5c', d: '#125a38', e: '#0a2f20'});
const EARTH = palette({a: '#5a4d3f', b: '#3d342b', c: '#28221d'});
const calm = {lift: 0, look: 0, eyesClosed: false, time: 0, held: true};

const SKULL = [
    '..IIIIIIIIi..',
    '.IIIIIIIIIIi.',
    'IIIIIIIIIIIij',
    'IIkkkIIkkkIij',
    'IIkkkIIkkkIij',
    'IIkkkIIkkkijj',
    '.IIIIkkIIIij.',
    '..IiIIiIiij..',
    '..kIkIkIkIj..',
    '...i.i.i.j...',
];
/* His skull. eyes: their colour, or null; glow: how much they burn; jaw: how
 * far its mouth is open. */
function skull(dot, cx, top, {eyes = SOUL.b, glow = 1, jaw = 0, gore = 0, seed = 1, alpha = 1, t = 0, look = 0} = {}) {
    const left = Math.round(cx) - 6;
    art((colour, x, y, w, h, a) => dot((y - top > 2 && y - top < 6 && x - left > 1 && x - left < 11 ? null
        : gory(gore, x - left + seed * 13, y - top, 1.1)) ?? colour, x, y, w, h, a), SKULL.slice(0, 8), BONE, left, top,
        {alpha});
    art(dot, SKULL.slice(8), BONE, left, top + 8 + jaw, {alpha});
    if (eyes && glow > 0) {
        for (const x of [3, 8]) {
            dot(eyes, left + x + (look > 0 ? 1 : 0), top + 4, 1, 2, alpha * glow);
            dot(mix(eyes, WHITE, 0.6), left + x + (look > 0 ? 1 : 0), top + 4, 1, 1, alpha * glow);
            const f = (t * 1.6 + x * 0.3) % 1;
            dot(eyes, left + x + (f > 0.5 ? 1 : 0), top + 3 - f * 4, 1, 1, alpha * glow * (1 - f) * 0.8);
        }
    }
}
/* A soul: a skull of green fire, that blows away behind. x, y: its middle. */
const GHOST = ['.aWWWa.', 'aWWWWWa', 'aWeWeWa', 'aWeWeWa', '.aWWWa.', '..aea..'];
function soul(dot, x, y, way, t, {alpha = 1, seed = 1, long = 1} = {}) {
    for (let k = 0; k < 20 * long; k++) {
        const u = k / (20 * long);
        const px = x - way * (2 + k), py = y + Math.sin(t * 13 - k * 0.42) * (0.6 + u * 3.4);
        const half = 4.2 * (1 - u) ** 0.8;
        for (let j = Math.ceil(-half); j <= half; j++) {
            const v = 1 - Math.abs(j) / (half + 0.5) - u * 0.55
                + (cloud(px * 0.4 + t * 22 * way, (py + j) * 0.5, seed) - 0.5) * 0.7;
            if (v > 0.04)
                dot(v > 0.72 ? SOUL.a : v > 0.42 ? SOUL.b : v > 0.2 ? SOUL.c : SOUL.d, px, py + j, 1, 1, alpha);
        }
    }
    art(dot, GHOST, SOUL, Math.round(x) - 3, Math.round(y) - 3, {alpha});
}
function plan(from, to, kind, more) {
    const flight = planFlight(from, to, kind, {speed: 310, least: 0.75, most: 1.9, ...more});
    flight.waits = kind === 'home' || kind === 'back' ? 0.4 : kind === 'sent' ? 0.15 : 0;
    flight.lands += flight.waits;
    return flight;
}
function draw(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const {kind, waits, way, from: [x0, y0], seed, base} = flight;
    const own = {...flight, lands: flight.lands - waits};
    const at = t - waits;
    if (kind === 'moves') {
        // His skull hops along the ground, and its jaw claps.
        const s = t / flight.lands;
        const x = x0 + (flight.to[0] - x0) * s;
        const hops = Math.max(3, Math.round(Math.abs(flight.to[0] - x0) / 46));
        const h = s * hops % 1;
        const up = Math.abs(Math.sin(h * Math.PI)) * (s < 1 / hops ? 13 : 8);
        if (h < 0.2 && s > 0.05) {
            for (let i = 0; i < 5; i++)
                dot(i % 2 ? BLOOD[1] : EARTH.a, x + (noise(i, Math.floor(s * hops), 1) - 0.5) * 16,
                    GROUND - 1 - h * 18 * noise(i, 2), 1, 1);
        }
        for (let i = 1; i < hops; i++) {
            if (s * hops > i)
                dot(BLOOD[1], x0 + (flight.to[0] - x0) * i / hops - 3, GROUND, 5, 1, 1 - part(s * hops - i, 0.8, 2));
        }
        skull(dot, x, Math.round(GROUND - 11 - up),
            {eyes: base ?? SOUL.b, jaw: h > 0.2 && h < 0.75 ? 1 : 0, t, gore: 1, seed});
        return;
    }
    if (at < 0 && kind !== 'sent') {
        // It leaves the skull through its eyes, and the skull goes to dust.
        const goes = part(t, 0.1, waits);
        const lift = 9 * smooth(goes);
        skullDust(dot, x0, t, goes, {seed, base});
        soul(dot, x0, y0 + 2 - lift, way, t, {alpha: part(t, 0.06, 0.2), long: 0.35 + 0.4 * goes, seed});
        return;
    }
    if (kind !== 'sent' && at < 0.5)
        skullDust(dot, x0, t, 1 + at, {seed, base});
    const start = kind === 'sent' ? [x0, y0] : [x0, y0 - 7];
    const [x, y] = arcAt({...own, from: start}, Math.max(0, at),
        kind === 'home' ? {high: 9, rise: 0.2, sinks: 0.8, ease: 0.5} : {high: 9, rise: 0.25, sinks: 0.7, ease: 0.45});
    // (It wavers.)
    const w = at > 0 ? Math.sin(at * 9) * 2.4 * Math.min(1, (own.lands - at) * 4) : 0;
    soul(dot, x, y + w, way, t, {alpha: kind === 'sent' ? part(t, 0, 0.15) : 1,
        long: at < 0 ? 0.3 : 0.4 + 0.8 * part(at, 0, 0.25), seed});
}
function skullDust(dot, x, t, goes, {seed, base}) {
    if (goes < 0.35) {
        skull(dot, x + (t < 0.12 ? Math.floor(t * 40) % 2 : 0), GROUND - 11,
            {eyes: base ?? SOUL.b, jaw: 1, glow: 1 - goes * 2.6, t, seed});
        return;
    }
    const s = goes - 0.35;
    const left = Math.round(x) - 6;
    SKULL.forEach((row, r) => {
        for (let i = 0; i < row.length; i++) {
            const colour = BONE[row[i]];
            const own = noise(i, r, seed) * 0.35 + (r / 10) * 0.25;
            if (!colour || s > own + 0.8)
                continue;
            const f = Math.max(0, s - own);
            const y = Math.min(GROUND - 1, GROUND - 11 + r + 60 * f * f);
            dot(colour, left + i + (f > 0 ? (noise(i, r, 3) - 0.5) * 10 * f : 0), y, 1, 1, 1 - part(f, 0.45, 0.8));
        }
    });
}

// ---- he comes: in a fist ----------------------------------------------------------------

/* The hand of bones, from below. close: 1 a fist, 0 open; up: how far it is out
 * of the ground. front: the fingers, or else what is behind him. */
const FINGERS = [[-9, 21], [-3.5, 26], [3, 27], [9, 24]];
function hand(dot, close, up, front, {gore = 0, alpha = 1} = {}) {
    const low = Math.round(31 * (1 - up));
    const paint = (colour, x, y) => y + low < GROUND && y + low >= 0
        && dot(gory(gore, x + 40, y, 1) ?? colour, x, y + low, 1, 1, alpha);
    const o = 1 - close;
    if (!front) {
        // Its palm, and the thumb.
        for (let i = 0; i < 4; i++)
            limb(paint, [[12 + (i - 1.5) * 3, 30], [12 + (i - 1.5) * 5.4, 22 + o * 2]], () => 2.4, bone);
        limb(paint, [[20, 28], [29 + o * 4, 20 + o * 2], [30 + o * 7, 12 + o * 6], [24 + o * 14, 7 + o * 8]],
            u => 3.4 - u * 1.2, bone);
        return;
    }
    for (const [fx, high] of FINGERS) {
        // (Three joints each: it bends over him, or lies back.)
        const x = 12 + fx * (1 + o * 0.9), side = fx < 0 ? -1 : 1;
        const top = GROUND - high * (1 - o * 0.45);
        const points = close > 0.5
            ? [[12 + fx * 1.3, 28], [x + side * 2.4, 19], [x + side * 1.2, top + 3],
                [12 + fx * 0.72, top + 2 + (1 - close) * -3], [12 + fx * 0.5, top + 9 - (1 - close) * 10]]
            : [[12 + fx * 1.3, 28], [x + side * 3, 21], [x + side * 8, top + 4], [x + side * 13, top + 6],
                [x + side * 16, top + 11]];
        limb(paint, points, u => 3.5 - u * 1.3,
            (m, u, lit, px, py) => (Math.abs(u * 4 % 1.34 - 0.67) < 0.07 && m < 0.95 ? BONE.J : bone(m, u, lit, px, py)));
    }
}
const FIST = {whole: 1.0, seconds: 1.45};
function makeFist({design, seed = 1}) {
    return {seed, him: spotsOf(design, {...calm, frame: 'stand'}), bare: spotsOf(design, {...calm, frame: 'stand'}, true)};
}
function drawFist(dot, come, t) {
    const {seed, him, bare} = come;
    // The ground breaks open, green from below.
    const open = fast(part(t, 0, 0.16)) * (1 - part(t, 1.05, FIST.seconds));
    for (let x = -10; x < 34; x++) {
        const q = 1 - Math.abs(x + 0.5 - 12) / (22 * open + 0.01);
        if (q > 0) {
            dot(q > 0.5 ? SOUL.a : SOUL.b, x, GROUND - 1);
            dot(q > 0.6 ? SOUL.b : SOUL.c, x, GROUND);
            if (q > 0.35)
                dot(SOUL.d, x, GROUND + 1);
        }
    }
    if (t < FIST.whole) {
        const shoots = t < 0.12 ? 0 : fast(part(t, 0.12, 0.34)) * (1 - 0.08 * Math.sin(part(t, 0.34, 0.5) * Math.PI));
        const opens = smooth(part(t, 0.58, 0.8));
        const sinks = part(t, 0.78, FIST.whole);
        const up = shoots * (1 - late0(sinks));
        const low = Math.round(31 * (1 - shoots));
        hand(dot, 1 - opens, up, false);
        // He: in the dark of the fist only his eyes are to be seen.
        const sees = opens;
        const cage = part(t, 0.74, 0.98);
        for (const [x, y, colour] of bare) {
            if (y + low < GROUND)
                dot(mix(mix(SOUL.e, SOUL.d, noise(x >> 1, y >> 1, 4) * 0.8), colour, sees), x, y + low);
        }
        if (shoots >= 1) {
            for (const [x, y, eye] of shape('stand')) {
                if (eye && sees < 0.6)
                    dot(y % 2 ? SOUL.a : SOUL.b, x, y);
            }
        }
        // (The ribs come after the hand has let go.)
        if (cage > 0) {
            for (const [x, y, colour, alpha] of him) {
                if (y > GROUND - 27 * cage)
                    dot(colour, x, y, 1, 1, alpha);
            }
        }
        hand(dot, 1 - opens, up, true);
        for (let i = 0; i < 18; i++) {
            const s = t - 0.12 - noise(i, seed, 5) * 0.08;
            if (s > 0 && s < 0.7)
                dot([EARTH.a, EARTH.b, BONE.j][i % 3],
                    12 + (noise(i, seed, 6) - 0.5) * 30 + (noise(i, seed, 7) - 0.5) * 70 * s,
                    Math.min(GROUND - 1, GROUND - 3 - 90 * noise(i, seed, 8) * s + 210 * s * s), 1 + i % 2,
                    1 + (i % 3 === 0 ? 1 : 0));
        }
    }
    sparks(dot, t, {seed, count: 16, x: 12, y: 22, wide: 34, up: 40, out: 12, falls: -10, lasts: 1, late: 0.7,
        tint: [SOUL.W, SOUL.a, SOUL.b, SOUL.c]});
}
const late0 = s => s * s;

// ---- he dies: down to the bones -----------------------------------------------------------

const BONES = [
    '......IIIIIIIIIIIi......',
    '.....IIIIIIIIIIIIii.....',
    '....IIIIIIIIIIIIIIij....',
    '....IIkkkkIIIkkkkIij....',
    '....IIkkkkIIIkkkkIij....',
    '....IIkkkkIIIkkkkIij....',
    '....IIIkkIIkIIkkIijj....',
    '.....IIIIIkkkIIIiij.....',
    'II...iIkIkIkIkIkij...ij.',
    '.IIi..kIkIkIkIkIj..iij..',
    '...IIi....Ii....iiij....',
    '.....IIIIIIiIIiij.......',
    '....Ii....Ii....ij......',
    '.....IIIIIIiIIiij.......',
    '.....Ii...Ii...ij.......',
    '.....I..I.....i..j......',
    '.....I..I.....i..j......',
    '....II.II....ii.ij......',
];
const STRIPS = {bursts: 0.62, gone: 1.9, seconds: 3.6, leaves: 1.62, from: [12, 15]};
function makeStrip({design, pose, gore = 0, seed = 1}) {
    const now = {...pose, ...calm, freed: 0};
    // What bursts off him: flesh, and only the outside of it is orange.
    const flesh = spotsOf(design, {...now, frame: 'armsUp'}, true)
        .map(([x, y, colour]) => [x, y, noise(x, y, 9) < 0.42 ? raw(colour, BLOOD[noise(x, y, 10) < 0.4 ? 0 : 1]) : colour]);
    const bones = [];
    art((colour, x, y) => y > 17 && bones.push([x, y, noise(x, y, 11) < 0.3 ? raw(colour, BLOOD[1]) : colour]), BONES, BONE,
        0, 8);
    return {
        seed, gore, held: spotsOf(design, {...now, frame: 'stand'}), up: spotsOf(design, {...now, frame: 'armsUp'}, true),
        flesh: pieces(flesh, {count: 20, seed, up: 120, out: 7}),
        bones: pieces(bones, {count: 11, seed: seed + 3, up: 10, out: 2.2, y0: 17, high: 9}),
    };
}
// The ribs that close over him.
function ribs(dot, q, back, gore) {
    const paint = (colour, x, y) => y < GROUND && dot(gory(gore, x, y, 1.1) ?? colour, x, y);
    for (const side of [-1, 1]) {
        const x = v => 12 + side * v;
        if (back) {
            limb(paint, [[x(9), 27], [x(15 - 4 * q), 21], [x(15.5 - 5 * q), 12 + q], [x(11 - 5 * q), 4 + 3 * q],
                [x(5 - 5 * q), 1 + 4 * q]], u => 2.8 - u * 2, bone);
            limb(paint, [[x(15), 27], [x(20.5 - 8 * q), 21], [x(21.5 - 9 * q), 13], [x(18 - 12 * q), 6 + 4 * q]],
                u => 2.8 - u * 2, bone);
        } else {
            limb(paint, [[x(16 - 5 * q), 17], [x(12 - 2 * q), 17.5], [x(7.5 - 3 * q), 18.5], [x(4 - 5 * q), 19.6]],
                u => 2.6 - u * 1.4, bone);
            limb(paint, [[x(18 - 6 * q), 22], [x(13 - 3 * q), 22.6], [x(7 - 3 * q), 23.4], [x(2.6 - 4 * q), 24.2]],
                u => 2.6 - u * 1.4, bone);
        }
    }
}
function drawStrip(dot, death, t) {
    const {seed, gore, held, up, flesh, bones} = death;
    const u = t - STRIPS.bursts;
    if (u < 0) {
        const jerk = [[0.12, 0.3], [0.28, 0.25],
            [0.44, 0.3]].reduce((sum, [at, by]) => sum + by * fast(part(t, at, at + 0.07)), 0) - 0.12 * part(t, 0.52,
            STRIPS.bursts);
        if (t < 0.08) {
            held.forEach(([x, y, colour, alpha = 1]) => dot(colour, x, y, 1, 1, alpha));
            return;
        }
        ribs(dot, jerk, true, gore);
        const shakes = Math.floor(t * 32) % 2;
        for (const [x, y, colour] of up)
            dot(colour, Math.round(12 + (x - 12) * (1 - 0.12 * jerk)) + shakes, y);
        ribs(dot, jerk, false, gore + 1);
        for (const at of [0.12, 0.28, 0.44])
            gush(dot, t - at, {seed: seed + at * 60, gore: gore * 0.5, x: 12, y: 18, wide: 14, up: 0.6, amount: 0.35,
                wall: false, lasts: 1.2});
        return;
    }
    gush(dot, u, {seed, gore, x: 12, y: 16, wide: 18, amount: 1.25});
    // The ribs fly open.
    const open = part(u, 0, 0.5);
    if (open < 1)
        ribs((colour, x, y) => dot(colour, x, y + open * open * 26), 0.7 - 1.5 * fast(Math.min(1, open * 2)), true, gore + 1);
    const falls = t - 1.34;
    if (falls < 0) {
        // Only bones. It looks down at itself.
        const shakes = u < 0.12 || t > 1.2 ? Math.floor(t * 30) % 2 : 0;
        art((colour, x, y) => dot(gory(1.6 + gore * 0.4, x, y, 1) ?? colour, x + shakes, y), BONES, BONE, 0, 8);
        const look = t > 0.92 && t < 1.2 ? 1 : 0;
        for (const x of [7, 14])
            dot(SOUL.b, x + shakes, 12 + look, 2, 2);
        for (const x of [7, 14])
            dot(SOUL.W, x + shakes, 12 + look, 1, 1);
    } else {
        flyApart(dot, bones, falls, {goes: [0.7, 1.7]});
        if (t < STRIPS.leaves) {
            // The skull comes down last, and stays.
            const y = Math.min(GROUND - 11, 8 + 190 * falls * falls);
            skull(dot, 12, Math.round(y), {eyes: SOUL.b, jaw: y >= GROUND - 11 ? 0 : 1, gore: 1 + gore * 0.4, seed, t});
        }
    }
    flyApart(dot, flesh, u, {goes: [0.9, 1.9]});
}

// ---- his skull waits -----------------------------------------------------------------------

const HEAP = {row: 6, room: 6, wide: 18, close: 15, tip: 7};
const drawHeap = (dot, reach) => {
    // Bones on the ground.
    for (let i = 0; i * 6 < reach - 3; i++) {
        const x = -reach + 4 + i * 6 + Math.round(noise(i, 12) * 3);
        const long = 4 + Math.floor(noise(i, 13) * 3);
        const y = GROUND + (i % 2);
        if (x + long > 0)
            continue;
        dot(BONE.i, x, y, long, 1);
        dot(BONE.I, x, y - (i % 3 ? 0 : 1), 1, 1 + (i % 3 ? 0 : 1));
        dot(BONE.j, x + long - 1, y - (i % 3 === 1 ? 1 : 0), 1, 2);
    }
};
function drawSkull(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null} = {}) {
    if (age < 0)
        return;
    // Now and then its jaw claps, and it looks to the king.
    const n = (Math.floor(t / 0.11) + seed * 29) % 74;
    const claps = n < 8 ? n % 2 : 0;
    const settles = age < 0.3 ? Math.round(3 * Math.sin(age / 0.3 * Math.PI)) : 0;
    skull(dot, x, GROUND - 11 - settles,
        {eyes: base ?? SOUL.b, jaw: claps, t, seed, gore: 0.6 + gore * 0.75, look: n > 40 ? 1 : 0});
    if (gore > 0)
        pool(dot, x, gore + 2, {seed, floor: GROUND + 1, deep: 1});
}

export const RISEN = {
    lands: [12, 25], plan, draw,
    come: FIST, makeCome: makeFist, drawCome: drawFist,
    die: STRIPS, makeDeath: makeStrip, drawDeath: drawStrip,
    place: HEAP, seatY: GROUND - 8, drawPlace: drawHeap, drawSign: drawSkull,
};
