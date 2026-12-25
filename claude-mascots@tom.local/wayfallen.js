// SPDX-License-Identifier: GPL-3.0-or-later

/* The fallen king: his way (see ways.js for what a way consists of).
 *
 *   He throws his broken sword. Where it sticks blood wells up, and out of it
 *   rises somebody who is pierced already. When his work is done it rains
 *   swords, and the last one takes his head off. It waits on a sword.
 */
import {drips, gory, gush, pool, raw} from './gore.js';
import {BLOOD, hex, noise, palette, part, smooth} from './painter.js';
import {STEEL, sword} from './prisoners.js';
import {WHITE, fast, late, moved} from './strokes.js';
import {FIRE, GROUND, arcAt, flyApart, pieces, planFlight, sparks, spotsOf} from './waykit.js';

const calm = {lift: 0, look: 0, eyesClosed: false, time: 0, held: true};
const FLESH = palette({a: '#e08d70', b: '#d97757', c: '#a4533b', d: '#7a3524', k: '#15110f'});
const CLOTH = [STEEL.V, STEEL.v, STEEL.d];

// Torn cloth that blows from x, y to one side.
function cloth(dot, x, y, way, long, t, {wide = 4, seed = 1, gore = 0} = {}) {
    for (let k = 0; k < long; k++) {
        const wave = Math.sin(t * 5 - k * 0.55 + seed) * Math.min(2, k * 0.3);
        const w = wide * (1 - 0.35 * k / long) + (noise(k, seed, 1) - 0.5) * 1.4;
        for (let j = 0; j < w; j++) {
            if (k > long * 0.6 && noise(k, j, seed + 2) < (k / long - 0.6) * 1.6)
                continue;
            dot(gory(gore * 0.5, k + 30, j)
                ?? CLOTH[j === 0 ? 0 : Math.sin(t * 5 - k * 0.55 + seed) > 0.2 ? 0 : j > w - 2 ? 2 : 1], x + way * k,
                y + j + wave);
        }
    }
}

// ---- the sword on its way -------------------------------------------------------------------

const HALF = 11;
function plan(from, to, kind, more) {
    const flight = planFlight(from, to, kind, {speed: 340, least: 0.7, most: 1.8, ...more});
    flight.waits = {sent: 0.16, moves: 0, back: 0.3, home: 0.34}[kind];
    flight.lands += flight.waits;
    return flight;
}
// It turns over and over; at the end its point is down.
function spins(dot, x, y, w, t, {rust = 0.2, broken = true, trail = 0} = {}) {
    for (let k = trail; k > 0; k--) {
        const a = w - k * 0.34;
        const [px, py] = [Math.cos(a), Math.sin(a)];
        for (const r of [HALF - 1, HALF - 3])
            dot(k > 2 ? STEEL.n : STEEL.m, x + px * r, y + py * r, 1, 1, 0.7 - k * 0.13);
    }
    sword(dot, x + Math.cos(w) * HALF, y + Math.sin(w) * HALF, x - Math.cos(w) * HALF, y - Math.sin(w) * HALF,
        {rust, broken, seed: 5, wide: 4});
}
function draw(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const {kind, waits, way, from: [x0, y0], to: [x1, y1], seed, base} = flight;
    const own = {...flight, lands: flight.lands - waits};
    const at = t - waits;
    const down = Math.PI / 2;
    const s = Math.max(0, at) / own.lands;
    if (kind === 'moves') {
        // The sword with his head on it.
        const [x, y] = arcAt(own, at, {high: 9, rise: 0.3, sinks: 0.75, ease: 0.3});
        const lean = way * 0.5 * Math.sin(s * Math.PI);
        for (let i = 0; i < 9; i++) {
            const age = (t * 2 + i / 9) % 1;
            if (t > age * 0.35)
                dot(BLOOD[i % 3 ? 1 : 0], x - way * age * 34, y + 2 + age * age * 18, 1, i % 3 ? 1 : 2, 1 - age * 0.4);
        }
        pike(moved(dot, x, y - (GROUND - 13)), 0, {t, seed, base, gore: 1, lean, loose: true});
        return;
    }
    if (at < 0) {
        if (kind === 'sent') {
            const k = smooth(part(t, 0, waits));
            spins(dot, x0, y0 + 2 - 6 * k, down - way * (2.2 + k), t, {});
            return;
        }
        // It is torn out of the ground, and his head comes off.
        const k = part(t, 0.12, waits);
        const up = 9 * fast(k);
        if (k < 0.3)
            pike(dot, x0 + (t < 0.12 ? Math.floor(t * 40) % 2 : 0), {t, seed, base, gore: 1, up});
        else {
            head(dot, x0 + way * -6 * k, GROUND - 21 - 6 * Math.sin(k * Math.PI), {base, seed, gore: 2, dead: true});
            sword(dot, x0, GROUND + 4 - up - 4 * k, x0, GROUND - 19 - up - 4 * k, {rust: 0.5, seed});
        }
        return;
    }
    if (kind !== 'sent' && at < 0.7) {
        // (It falls, and is gone.)
        const y = GROUND - 21 + 170 * at * at;
        if (y < GROUND - 9)
            head(dot, x0 - way * (6 + 14 * at), y, {base, seed, gore: 2, dead: true});
        gush(dot, at - 0.27, {seed, gore: 0, x: x0 - way * 10, y: 22, wide: 6, up: 0.5, amount: 0.6, wall: false,
            lasts: 1.2});
    }
    const [x, y] = arcAt({...own, from: [x0, kind === 'sent' ? y0 - 4 : GROUND - 20],
        to: [x1, y1 - (kind === 'home' ? 0 : HALF - 3)]}, at,
        {high: kind === 'home' ? 10 : 9, rise: 0.2, sinks: 0.76, ease: 0.15});
    const turns = Math.max(1, Math.round(own.lands * 2.6));
    const w = kind === 'home' ? down - way * (Math.PI * 2 * turns) * s
        : down - way * 3.2 * (1 - s) - way * Math.PI * 2 * turns * (1 - s);
    spins(dot, x, y, -w + Math.PI, t, {trail: 4, rust: kind === 'home' ? 0.6 : 0.2});
}

// ---- he rises from the blood ----------------------------------------------------------------------

const RISES = {whole: 1.05, seconds: 1.6};
function makeRise({design, seed = 1}) {
    return {seed, him: spotsOf(design, {...calm, frame: 'stand'})};
}
function drawRise(dot, come, t) {
    const {seed, him} = come;
    const wide = Math.round(19 * fast(part(t, 0.02, 0.5)) * (1 - 0.6 * part(t, 1.1, RISES.seconds)));
    const fades = 1 - part(t, 1.2, RISES.seconds);
    // The sword sticks, and trembles.
    const stands = 1 - part(t, 0.62, 0.86);
    const trembles = Math.sin(t * 70) * 1.8 * (1 - part(t, 0, 0.35));
    if (t < 0.86)
        sword((c, x, y, w, h) => y < GROUND && dot(c, x, y, w, h), 12, GROUND + 5 + 20 * (1 - stands), 12 + trembles,
            6 + 20 * (1 - stands), {broken: false, rust: 0.2 + part(t, 0, 0.6), seed: 5, wide: 4});
    if (t < RISES.whole) {
        const up = smooth(part(t, 0.34, 0.98));
        const down = Math.round(30 * (1 - up));
        for (const [x, y, colour, alpha = 1] of him) {
            if (y + down >= GROUND)
                continue;
            // It runs off him from the top down.
            const wet = 1.25 - part(t, 0.55, 1.05) * 1.6 + (y - 8) / 26 + (noise(x >> 1, 3, seed) - 0.5) * 0.7;
            dot(wet > 0.62 && alpha > 0.5 ? raw(colour, BLOOD[noise(x, y, 4) < 0.25 ? 0 : noise(x, y, 4) < 0.7 ? 1 : 2])
                : colour, x, y + down, 1, 1, alpha);
        }
    }
    // The pool he comes out of: it boils over.
    for (let x = -wide; x <= wide; x++) {
        const edge = wide - Math.abs(x);
        const swell = t < 1.1 ? Math.round((2.4 * Math.sin(x * 0.5 + t * 15) + 2) * Math.min(1, edge / 6) * part(t, 0.1,
            0.4) * (1 - part(t, 0.8, 1.1))) : 0;
        for (let k = -swell; k < (edge > 9 ? 3 : edge > 3 ? 2 : 1); k++)
            dot(k === -swell && noise(x, 5) < 0.6 ? BLOOD[0] : k > 1 ? BLOOD[2] : BLOOD[1], 12 + x, GROUND - 1 + k, 1, 1,
                fades);
    }
    sparks(dot, t, {seed, count: 12, x: 12, y: 24, wide: 6, up: 80, out: 50, falls: 170, lasts: 0.4, late: 0.03,
        tint: [WHITE, FIRE.Y, STEEL.M]});
    gush(dot, t - 0.02, {seed, gore: 0, x: 12, y: 24, wide: 8, up: 0.6, amount: 0.5, wall: false, lasts: 1.1});
    gush(dot, t - 0.42, {seed: seed + 3, gore: 0, x: 12, y: 23, wide: 24, up: 0.8, amount: 0.5, wall: false, lasts: 1.1});
}

// ---- it rains swords ----------------------------------------------------------------------------------

// [when, x and y of the point, x and y of the hilt, before him]
const RAIN = [
    [0.10, 7, 20, -3, -2, true], [0.20, 19, 21, 30, 1, true], [0.29, 3, 26, -9, 6, false], [0.36, 13, 17, 10, -5, true],
    [0.43, 22, 27, 34, 9, false], [0.50, 16, 22, 21, -3, true], [0.56, 9, 24, 1, 3, true],
];
const HEADS_OFF = 0.86;
const NECK = 17;
const HEWN = {bursts: HEADS_OFF, gone: 1.75, seconds: 3.7, leaves: 1.75, from: [12, GROUND - 13]};
function makeHewn({design, pose, gore = 0, seed = 1}) {
    const now = {...pose, ...calm, freed: 0};
    const bare = spotsOf(design, {...now, frame: 'stand'}, true);
    // Below the neck: it stands for a moment without a head.
    const trunk = bare.filter(([, y]) => y >= NECK).map(([x, y, colour]) => [x, y,
        y < NECK + 2 && x > 3 && x < 20 ? raw(colour, BLOOD[noise(x, y, 8) < 0.45 ? 0 : 1]) : colour]);
    const top = bare.filter(([x, y]) => y < NECK && x > 3
        && x < 20).map(([x, y, colour]) => [x - 12, y - 12, y > NECK - 3 ? raw(colour, BLOOD[noise(x, y, 8) < 0.45 ? 0 : 1])
        : colour]);
    return {
        seed, gore, held: spotsOf(design, {...now, frame: 'stand'}), up: spotsOf(design, {...now, frame: 'armsUp'}), trunk,
            top,
        arms: pieces(bare.filter(([x, y]) => y < NECK && (x < 4 || x > 19)), {count: 4, seed, up: 40, out: 5}),
        rest: pieces(trunk, {count: 9, seed, up: 24, out: 3, y0: NECK, high: 9}),
    };
}
function drawHewn(dot, death, t) {
    const {seed, gore, held, up, trunk, top, arms, rest} = death;
    const u = t - HEADS_OFF;
    const shakes = RAIN.some(([at]) => t > at + 0.05 && t < at + 0.11) ? 1 : 0;
    const steel = (c, x, y, w, h, a) => y < GROUND && dot(c, x, y, w, h, a);
    const falls = ([at, px, py, hx, hy], i) => {
        const s = part(t, at, at + 0.06);
        const fades = 1 - part(t, 2.6 + i * 0.1, 3.2 + i * 0.05);
        if (s <= 0 || fades <= 0)
            return;
        const far = 40 * (1 - s);
        const long = Math.hypot(hx - px, hy - py);
        const [ux, uy] = [(hx - px) / long, (hy - py) / long];
        const wob = s >= 1 ? Math.sin((t - at) * 60) * 1.6 * (1 - part(t, at + 0.06, at + 0.3)) : 0;
        // (When there is nothing left to hold them they drop, and stick in the ground.)
        const drops = py < GROUND - 1 ? (GROUND + 1 - py) * late(part(u, 0.5, 0.62)) : 0;
        const lean = 3 * Math.sign(ux) * part(u, 0.5, 0.62);
        sword((c, x, y, w, h) => steel(c, x, y, w, h, fades), px + ux * far + lean, py + uy * far + drops,
            hx + ux * far + wob + lean * 2, hy + uy * far + drops,
            {rust: s >= 1 ? 0.35 + gore * 0.1 : 0.1, seed: i + 7, wide: 3.6});
    };
    RAIN.forEach((one, i) => one[5] || falls(one, i));
    if (u < 0) {
        const hit = RAIN.filter(([at]) => t > at + 0.06).length;
        for (const [x, y, colour, alpha = 1] of t < 0.1 || t > 0.66 ? held : up) {
            const wound = hit > 1 && noise(x >> 1, y >> 1, seed + 9) < hit * 0.035;
            dot(wound ? raw(colour, BLOOD[1]) : colour, x + shakes, y, 1, 1, alpha);
        }
    } else if (u < 0.5) {
        const sways = u > 0.3 ? Math.floor(u * 26) % 2 : 0;
        trunk.forEach(([x, y, colour]) => dot(colour, x + sways, y));
    } else {
        flyApart(dot, rest, u - 0.5, {goes: [0.7, 1.7]});
    }
    RAIN.forEach((one, i) => one[5] && falls(one, i));
    RAIN.forEach(([at, px, py, , , front], i) => {
        if (front)
            gush(dot, t - at - 0.05, {seed: seed + i * 5, gore: gore * 0.5, x: px, y: Math.min(py, 18), wide: 4, up: 0.8,
                amount: 0.3 + 0.03 * gore, wall: i % 2 === 0, lasts: 2.4});
        else
            sparks(dot, t - at - 0.05, {seed: seed + i, count: 7, x: px, y: 24, wide: 3, up: 60, out: 40, falls: 180,
                lasts: 0.3, late: 0.02, tint: [WHITE, FIRE.Y, STEEL.m]});
    });
    // The big one: it comes from the left, through his neck, and is gone.
    const swings = part(t, HEADS_OFF - 0.1, HEADS_OFF + 0.12);
    if (swings > 0 && swings < 1) {
        const x = -44 + 118 * swings;
        for (let k = 0; k < 34; k++)
            dot(k < 12 ? WHITE : STEEL.M, x - 6 - k * 1.3, NECK - 1 - k * 0.12, 2, k < 20 ? 2 : 1, (1 - k / 34) * 0.8);
        sword(dot, x + 13, NECK, x - 17, NECK - 5, {wide: 6.5, rust: u > 0 ? 0.6 : 0.1, seed: 20});
    }
    if (u < 0)
        return;
    // His head goes up, out of the picture.
    if (u < 0.4) {
        const y = 12 - 105 * u + 70 * u * u;
        const quarter = Math.floor(u * 9) % 4;
        for (const [a, b, colour] of top) {
            const [px, py] = quarter === 0 ? [a, b] : quarter === 1 ? [-b, a] : quarter === 2 ? [-a, -b] : [b, -a];
            dot(colour, 12 + 10 * u + px, y + py);
        }
    }
    flyApart(dot, arms, u, {goes: [1.0, 1.9]});
    gush(dot, u, {seed, gore, x: 12, y: 16, wide: 10, up: 1, amount: 1});
    // It spurts out of his neck, as long as his heart beats.
    for (const at of [0.1, 0.22, 0.34])
        gush(dot, u - at, {seed: seed + at * 90, gore: gore * 0.6, x: 12, y: 16, wide: 6, up: 1.4, amount: 0.45,
            wall: at < 0.2, lasts: 2});
    // A sword comes out of the ground, and his head comes down on it.
    if (t < HEWN.leaves && u > 0.56) {
        const grows = fast(part(u, 0.56, 0.66));
        const lands = part(u, 0.62, 0.76);
        if (lands < 1) {
            sword(steel, 12, GROUND - 25 + 27 * (1 - grows), 12, GROUND + 3 + 27 * (1 - grows), {rust: 0.3, seed, wide: 4});
            head(dot, 12, -12 + (GROUND - 21 + 12) * late(lands), {seed, gore: 1 + gore * 0.4});
        } else {
            pike(dot, 12, {t, seed, gore: 1 + gore * 0.3});
        }
        gush(dot, u - 0.76, {seed: seed + 9, gore: gore * 0.5, x: 12, y: 8, wide: 8, up: 0.7, amount: 0.5, lasts: 1.6});
    }
}

// ---- his head on a sword --------------------------------------------------------------------------------

// His head, cut off: x its middle, y its upper edge.
function head(dot, x, y, {base = null, seed = 1, gore = 0, dead = false, shut = false, look = 0} = {}) {
    const [left, top] = [Math.round(x) - 6, Math.round(y)];
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 12; c++) {
            const eye = (c - look === 2 || c - look === 3 || c - look === 8 || c - look === 9) && r > 2 && r < 6;
            // (Below it is torn.)
            if (r > 7 && noise(c >> 1, r, seed + 10) < (r - 7) * 0.42)
                continue;
            let ink = c === 0 || r === 0 ? FLESH.a : c > 10 || r === 7 ? FLESH.c : FLESH.b;
            if (r > 7)
                ink = BLOOD[noise(c, r, 11) < 0.4 ? 0 : 1];
            else if (eye)
                ink = dead || (shut && r < 5) ? (r === 5 ? FLESH.k : ink) : c - look === 2 || c - look === 8 ? base
                    ?? FLESH.k : FLESH.k;
            else
                ink = gory(1 + gore * 0.7, c + seed * 13, r, r > 2 && r < 6 ? 0.4 : 1) ?? ink;
            dot(ink, left + c, top + r);
        }
    }
}
/* The sword stands with its point up, the head is on it, and a torn cloth
 * hangs from it. */
function pike(dot, x, {t = 0, seed = 1, base = null, gore = 0, up = 0, loose = false, shut = false, look = 0,
    lean = 0} = {}) {
    const foot = GROUND + (loose ? 2 : 0) - up;
    const steel = (c, a, b, w, h) => (loose || b < GROUND + 1) && dot(c, a, b, w, h);
    sword(steel, x + lean * 6, foot - 25, x - lean * 6, foot + 3, {rust: 0.5 + gore * 0.08, seed, wide: 4});
    cloth(dot, x + 1, foot - 10, 1, 7, t, {wide: 3, seed, gore});
    head(dot, x + lean * 3, foot - 21, {seed, base, gore, shut, look});
    dot(STEEL.M, x + lean * 6, foot - 24, 1, 3);
    dot(BLOOD[1], x + lean * 6 + 1, foot - 22, 1, 1);
    dot(BLOOD[0], x + lean * 2, foot - 12, 1, 3 + seed % 3);
    dot(BLOOD[1], x - 2 + lean * 2, foot - 12, 1, 2);
}
const FIELD = {row: 6, room: 6, wide: 19, close: 14, tip: 7};
const drawField = (dot, reach, {gore = 0} = {}) => {
    for (let x = 0; x <= reach; x++) {
        const thin = Math.min(1, (reach - x) / 7);
        if (noise(x, 12) < thin)
            dot(gore && noise(x >> 1, 13) < 0.15 + gore * 0.12 ? BLOOD[1] : hex('#3a2c26'), -x, GROUND);
        if (noise(x, 14) < 0.7 * thin)
            dot(gore > 2 && noise(x >> 1, 15) < 0.4 ? BLOOD[2] : hex('#241b18'), -x, GROUND + 1);
    }
};
function drawPike(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null} = {}) {
    if (age < 0)
        return;
    const n = (Math.floor(t / 0.11) + seed * 23) % 70;
    const wob = age < 0.4 ? Math.sin(age * 55) * 1.6 * (1 - age / 0.4) : 0;
    pike(dot, x, {t, seed, base, gore, shut: n < 2 || (n > 30 && n < 33), look: n > 44 && n < 60 ? -1 : 0, lean: wob * 0.12});
    drips(dot, x - 3, GROUND - 10, Math.floor(t / 0.11), {every: 34 - gore * 4, offset: seed * 11});
    pool(dot, x, 2 + gore, {seed, deep: gore > 2 ? 2 : 1});
}

export const PIERCED = {
    lands: [12, GROUND], plan, draw,
    come: RISES, makeCome: makeRise, drawCome: drawRise,
    die: HEWN, makeDeath: makeHewn, drawDeath: drawHewn,
    place: FIELD, seatY: GROUND - 13, drawPlace: drawField, drawSign: drawPike,
};
