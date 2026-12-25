// SPDX-License-Identifier: GPL-3.0-or-later

/* The raven king: his way (see ways.js for what a way consists of).
 *
 *   He does not send one raven, he sends all of them. They close in to a black
 *   lump, and when they fly up again somebody is in it. When his work is done
 *   they come back and are hungry. What is left lies in a nest as an egg, and
 *   looks out through the crack.
 */
import {drips, gory, gush, raw} from './gore.js';
import {BLOOD, hex, noise, palette, part, smooth, within} from './painter.js';
import {CROW, crow} from './prisoners.js';
import {TAU, WHITE, fast, line, mix} from './strokes.js';
import {GROUND, planFlight, shape, spotsOf} from './waykit.js';

const calm = {lift: 0, look: 0, eyesClosed: false, time: 0, held: true};
const FLESH = [hex('#d97757'), hex('#a4533b'), BLOOD[0]];

// One feather that sails down.
function feathers(dot, t, {seed = 1, count = 10, x = 12, y = 6, wide = 40, lasts = 1.8, late = 0.5} = {}) {
    for (let i = 0; i < count; i++) {
        const own = lasts * (0.7 + 0.4 * noise(i, seed, 1));
        const s = (t - late * noise(i, seed, 2)) / own;
        if (s < 0 || s > 1)
            continue;
        const px = x + (noise(i, seed, 3) - 0.5) * wide + Math.sin(s * 9 + i) * 4;
        const py = Math.min(GROUND - 1, y + (noise(i, seed, 4) - 0.5) * 8 + s * 24);
        const flat = Math.cos(s * 9 + i) > 0;
        dot(CROW[i % 3 ? 'l' : 'L'], px, py, flat ? 3 : 2, 1, Math.min(1, (1 - s) * 4));
        dot(CROW.p, px + (flat ? 1 : 0), py + (flat ? 0 : 1), 2, 1, Math.min(1, (1 - s) * 4));
    }
}

// ---- the swarm on its way ---------------------------------------------------------------

const MANY = 13;
function plan(from, to, kind, more) {
    const flight = planFlight(from, to, kind, {speed: 300, least: 0.8, most: 1.9, ...more});
    flight.waits = kind === 'sent' ? 0.1 : kind === 'home' ? 0.5 : kind === 'back' ? 0.4 : 0;
    flight.lands += flight.waits;
    return flight;
}
function draw(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const {kind, waits, way, from: [x0, y0], to: [x1, y1], seed, base} = flight;
    const own = flight.lands - waits;
    const at = t - waits;
    const flap = Math.floor(t / 0.07);
    if (kind === 'sent') {
        // Each has a way of its own; they come out from behind him.
        for (let i = 0; i < MANY; i++) {
            const late = 0.32 * noise(i, seed, 5);
            const s = part(t, late * 0.6, flight.lands - 0.22 * (1 - noise(i, seed, 6)));
            if (s <= 0 || s >= 1)
                continue;
            const k = 0.35 * smooth(s) + 0.65 * s;
            const wide = Math.sin(s * Math.PI);
            const x = x0 + (x1 - x0) * k + Math.sin(s * 11 + i * 2) * 5;
            const y = y0 + (y1 - 6 - y0) * s + wide * ((noise(i, seed, 7) - 0.45) * 22) + Math.sin(t * 8 + i) * 1.6;
            crow(dot, x, within(y, 3, 24), way, flap + i, {alpha: Math.min(1, s * 12)});
        }
        return;
    }
    if (kind === 'moves') {
        // One of them carries the egg.
        const s = at / own;
        const x = x0 + (x1 - x0) * (0.5 * smooth(s) + 0.5 * s);
        const y = y0 + (7 - y0) * smooth(part(s, 0, 0.25)) + (y1 - 9 - 7) * smooth(part(s, 0.75, 1)) + Math.sin(t * 9) * 1.2;
        egg(dot, x, y + 11, {seed, base, small: true});
        crow(dot, x, y - 1, way, flap);
        crow(dot, x - way * 17, y - 1 + Math.sin(t * 7) * 2, way, flap + 1, {prey: FLESH[0]});
        for (let i = 0; i < 5; i++) {
            const age = (t * 1.8 + i / 5) % 1;
            if (t > age * 0.4)
                dot(BLOOD[i % 2], x - way * age * 30, y + 11 + age * age * 14, 1, 1, 1 - age * 0.5);
        }
        return;
    }
    if (at < 0) {
        // The shell breaks, and out it comes.
        const s = part(t, 0, waits);
        egg(dot, x0 + (s < 0.5 ? Math.floor(t * 34) % 2 : 0), y0 + 5, {seed, base, open: part(s, 0.45, 1)});
        if (s > 0.5)
            crow(dot, x0, y0 - 1 - 5 * part(s, 0.5, 1), way, flap);
        return;
    }
    if (at < 0.45) {
        for (let i = 0; i < 9; i++) {
            const [vx, vy] = [(noise(i, seed, 8) - 0.5) * 110, -50 - 60 * noise(i, seed, 9)];
            dot(i % 3 === 0 ? BLOOD[1] : SHELL[i % 2 ? 'a' : 'b'], x0 + vx * at,
                Math.min(GROUND - 1, y0 + vy * at + 260 * at * at), 2, i % 2 + 1);
        }
    }
    const s = at / own;
    const x = x0 + (x1 - x0) * (0.4 * smooth(s) + 0.6 * s);
    const y = y0 - 6 + (8 - y0 + 6) * smooth(part(s, 0, 0.3)) + (y1 - 8) * smooth(part(s, 0.75, 1)) + Math.sin(t * 8) * 1.4;
    crow(dot, x, y, way, flap);
    feathers(dot, at, {seed, count: 5, x: x0, y: y0 - 4, wide: 16});
}

// ---- they close in, and let go -------------------------------------------------------------

/* Each of the birds around him: where it sits at him, and where it comes from
 * and goes to. */
const PERCHED = Array.from({length: 20}, (_, i) => {
    const w = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 20);
    return {x: 12 + Math.cos(w) * r * 11, y: 16 + Math.sin(w) * r * 8, way: Math.cos(w) > 0 ? -1 : 1, w};
});
const LUMP = {whole: 0.72, seconds: 1.7};
function makeLump({design, seed = 1}) {
    return {seed, him: spotsOf(design, {...calm, frame: 'stand'}, true)};
}
function drawLump(dot, come, t) {
    const {seed, him} = come;
    const flap = Math.floor(t / 0.07);
    const dark = part(t, 0.06, 0.3) * (1 - part(t, 0.62, 0.72));
    if (t < LUMP.whole) {
        // In the middle it is black, and then somebody opens his eyes.
        const sees = smooth(part(t, 0.52, LUMP.whole));
        for (const [x, y, colour] of him) {
            if (noise(x >> 1, y >> 1, seed) < part(t, 0.06, 0.26))
                dot(mix(mix(CROW.k, CROW.p, noise(x, y, 10)), colour, sees), x, y);
        }
        if (dark > 0) {
            for (let i = 0; i < 60; i++) {
                const w = noise(i, 11) * TAU, r = 7 + noise(i, 12) * 9;
                dot(CROW[i % 4 === 0 ? 'l' : i % 2 ? 'p' : 'k'], 12 + Math.cos(w + t * 5) * r,
                    16 + Math.sin(w + t * 5) * r * 0.62, 3, 1 + i % 2, dark);
            }
        }
        if (t > 0.34) {
            for (const [x, y, eye] of shape('stand')) {
                if (eye && (t > 0.4 || y === 14))
                    dot(mix(WHITE, hex('#1a1a1a'), sees), x, y);
            }
        }
    }
    PERCHED.forEach(({x, y, way, w}, i) => {
        const comes = fast(part(t, 0.02 * (i % 5), 0.2 + 0.02 * (i % 5)));
        const goes = part(t, 0.5 + 0.018 * i, 1.0 + 0.03 * i);
        if (comes <= 0 || goes >= 1)
            return;
        // (Out of the turmoil, around him, and up and away.)
        const out = 26 * (1 - comes);
        const px = x + Math.cos(w) * out + Math.sin(t * 16 + i) * 1.4 + (i % 2 ? 1 : -1) * 44 * goes * goes;
        const py = y - 10 * (1 - comes) + Math.cos(t * 14 + i) * 1.2 - 34 * goes ** 1.4;
        crow(dot, px, py, goes > 0 ? (i % 2 ? 1 : -1) : way, flap + i, {alpha: Math.min(1, comes * 3)});
    });
    feathers(dot, t - 0.45, {seed, count: 14, y: 8, wide: 50, lasts: 1.2});
}

// ---- they are hungry --------------------------------------------------------------------------

const EATEN = {bursts: 0.24, gone: 1.25, seconds: 3.6, leaves: 1.75, from: [12, 16]};
function makeEaten({design, pose, gore = 0, seed = 1}) {
    const now = {...pose, ...calm, freed: 0};
    return {seed, gore, held: spotsOf(design, {...now, frame: 'stand'}),
        up: spotsOf(design, {...now, frame: 'armsUp'}, true), at: spotsOf(design, {...now, frame: 'armsUp'})};
}
function drawEaten(dot, death, t) {
    const {seed, gore, held, up, at: before} = death;
    const flap = Math.floor(t / 0.06);
    const shakes = t < 1.1 ? Math.floor(t * 30) % 3 - 1 : 0;
    // Bite by bite there is less of him: from the outside in.
    const eaten = part(t, EATEN.bursts, 1.12);
    if (t < EATEN.bursts)
        (t < 0.1 ? held : before).forEach(([x, y, colour, alpha = 1]) => dot(colour, x, y, 1, 1, alpha));
    else if (eaten < 1) {
        for (const [x, y, colour] of up) {
            const far = Math.hypot((x + 0.5 - 12) / 12, (y + 0.5 - 15) / 10);
            const own = 1.12 - far * 0.62 - noise(x >> 1, y >> 1, seed) * 0.34;
            if (eaten > own)
                continue;
            // (Around a bite he is raw.)
            dot(eaten > own - 0.13 ? BLOOD[noise(x, y, 13) < 0.4 ? 0 : 1] : colour, x + shakes, y + (eaten > 0.6 ? 1 : 0));
        }
    }
    // It spurts wherever they get him.
    for (let i = 0; i < 5; i++) {
        gush(dot, t - EATEN.bursts - i * 0.17, {
            seed: seed + i * 7, gore: gore * 0.75, x: 4 + 16 * noise(i, seed, 14), y: 10 + 10 * noise(i, seed, 15), wide: 5,
                up: 0.75,
            side: noise(i, 16) - 0.5, amount: 0.42 + 0.04 * gore, wall: i % 2 === 0, lasts: 3.2 - i * 0.17,
        });
    }
    // The ravens: they dive, tear, and fly off with a bit of him.
    PERCHED.forEach(({x, y, way, w}, i) => {
        const from = 0.02 * i;
        const comes = part(t, from, from + 0.2);
        const goes = part(t, 0.86 + 0.026 * i, 1.4 + 0.03 * i);
        if (comes <= 0 || goes >= 1)
            return;
        const near = 1 - 0.5 * eaten;           // (They close in as he gets less.)
        const tears = Math.sin(t * 34 + i * 2.1);
        const px = 12 + (x - 12) * near + Math.cos(w) * 40 * (1 - fast(comes)) - way * Math.max(0, tears) * 3
            + (i % 2 ? 1 : -1) * 62 * goes * goes;
        const py = 16 + (y - 16) * near - 30 * (1 - fast(comes)) + tears * 1.2 - 36 * goes ** 1.3;
        const leaves = goes > 0;
        crow(dot, px, py, leaves ? (i % 2 ? 1 : -1) : way, flap + i,
            {prey: leaves || tears > 0.4 ? FLESH[i % 3] : null, red: 0.05 + gore * 0.06});
        if (leaves) {
            for (let k = 1; k < 3; k++)
                dot(BLOOD[1], px - (i % 2 ? 1 : -1) * k * 4, py + 3 + k * 4, 1, 1 + k % 2);
        }
    });
    feathers(dot, t - 0.4, {seed, count: 16, y: 7, wide: 60, late: 0.9});
    // What is left of him.
    const left = part(t, 0.95, 1.1) * (1 - part(t, 2.9, 3.5));
    if (left > 0) {
        for (const [x, y, w] of [[2, 25, 5], [17, 25, 4], [8, 24, 2], [22, 24, 2]])
            dot(BONES[x % 2], x, y, w, 1, left);
        dot(BONES[0], 2, 24, 1, 1, left);
        dot(BONES[1], 20, 24, 1, 1, left);
    }
    if (t > 1.2 && t < EATEN.leaves)
        egg(dot, 12, GROUND - 0.5 - Math.round(2 * Math.sin(part(t, 1.2, 1.4) * Math.PI)),
            {seed, grown: fast(part(t, 1.2, 1.4))});
}
const BONES = [hex('#ece4cc'), hex('#b5a98d')];

// ---- the egg ------------------------------------------------------------------------------------

const SHELL = palette({W: '#8f86c0', a: '#4b4275', b: '#332c56', c: '#221d3b', d: '#15122a'});
/* An egg. y: its foot. open: how far it has hatched. */
function egg(dot, cx, y, {seed = 1, base = null, gore = 0, open = 0, small = false, grown = 1, look = 0, shut = false} = {}) {
    const high = (small ? 9 : 13) * grown, half = (small ? 4 : 5.6) * grown;
    const foot = Math.round(y);
    for (let k = 0; k < high; k++) {
        const u = (k + 0.5) / high;
        const w = half * Math.sqrt(Math.max(0, 1 - ((u - 0.4) / (u < 0.4 ? 0.46 : 0.62)) ** 2));
        for (let x = Math.ceil(-w - 0.5); x <= w - 0.5 + 0.01; x++) {
            const v = (x + 0.5) / half * 0.6 - (u - 0.4) * 0.9;
            // (A jagged crack goes around it; he looks out of it.)
            const crack = 0.52 + (((x + 20) % 4) - 1.5) * 0.035;
            const lid = u > crack ? open : 0;
            const slit = !small && Math.abs(u - crack) < 0.15 && Math.abs(x + 0.5) < half - 1.2;
            let ink = slit ? SHELL.d : v < -0.5 ? SHELL.W : v < -0.05 ? SHELL.a : v < 0.42 ? SHELL.b : SHELL.c;
            if (!slit)
                ink = noise(x + seed * 7, k, 17) < 0.14 ? raw(ink, BLOOD[1]) : gory(gore, x + seed * 11 + 30, k, 0.9) ?? ink;
            dot(ink, cx + x + lid * 7, foot - 1 - k - lid * 9, 1, 1, 1 - part(open, 0.6, 1) * (lid ? 1 : 0));
        }
    }
    if (!small && grown >= 1 && open < 0.2) {
        const eye = base ?? WHITE;
        for (const x of [-3, 2]) {
            dot(eye, cx + x + look, foot - (shut ? 7 : 8), 1, shut ? 1 : 2);
            if (!shut)
                dot(mix(eye, WHITE, 0.6), cx + x + look, foot - 8, 1, 1);
        }
    }
}
const NEST = {row: 6, room: 8, wide: 20, close: 16, tip: 6};
const TWIG = palette({a: '#6a4d38', b: '#4c3728', c: '#33251c', t: '#8a6a4c'});
// Twigs along the ground. (Each egg brings the nest it lies in.)
const drawNest = (dot, reach, {list = [], gore = 0} = {}) => {
    for (let x = 0; x <= reach; x++) {
        const thin = Math.min(1, (reach - x) / 6);
        if (noise(x, 18) < 0.8 * thin)
            dot(TWIG[noise(x >> 1, 19) < 0.4 ? 'a' : 'b'], -x, GROUND);
        if (noise(x, 20) < 0.6 * thin)
            dot(TWIG.c, -x, GROUND + 1);
    }
    for (const {x} of list) {
        for (let i = 0; i < 9; i++) {
            const [a, b] = [-11 + i * 1.7 + noise(i, 21) * 2, -2 + i * 1.7 - noise(i, 22) * 2];
            line(x + a, GROUND - 1 - a * a * 0.035, x + b, GROUND - 1 - b * b * 0.035,
                (px, py) => dot(gory(gore * 0.6, px + 90, py) ?? TWIG[i % 3 === 0 ? 't' : i % 2 ? 'a' : 'c'], px, py));
        }
    }
};
function drawEgg(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null} = {}) {
    if (age < 0)
        return;
    const n = (Math.floor(t / 0.11) + seed * 31) % 80;
    const rocks = n < 10 ? [0, 1, 1, 0, -1, -1, 0, 1, 0, 0][n] : 0;
    egg(dot, x + rocks, GROUND - 1 - (age < 0.25 ? Math.round(2 * Math.sin(age / 0.25 * Math.PI)) : 0),
        {seed, base, gore: gore * 0.8, look: n > 30 && n < 48 ? 1 : n > 60 ? -1 : 0, shut: n % 40 < 2});
    // Twigs in front of it.
    for (let i = 0; i < 6; i++) {
        const [a, b] = [-10 + i * 2.6 + noise(i, seed, 23) * 2, -4 + i * 2.6 - noise(i, seed, 24) * 2];
        line(x + a, GROUND - a * a * 0.035 - (i % 2), x + b, GROUND - b * b * 0.035,
            (px, py) => dot(gory(gore, px + 60, py) ?? TWIG[i % 3 === 0 ? 't' : i % 2 ? 'a' : 'b'], px, py));
    }
    if (gore > 1)
        drips(dot, x - 4, GROUND - 1, Math.floor(t / 0.11), {every: 40 - gore * 4, offset: seed * 9, floor: GROUND + 4});
}

export const SWARM = {
    lands: [12, 18], plan, draw,
    come: LUMP, makeCome: makeLump, drawCome: drawLump,
    die: EATEN, makeDeath: makeEaten, drawDeath: drawEaten,
    place: NEST, seatY: GROUND - 6, drawPlace: drawNest, drawSign: drawEgg,
};
