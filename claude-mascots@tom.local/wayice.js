// SPDX-License-Identifier: GPL-3.0-or-later

/* The ice king: his way (see ways.js for what a way consists of).
 *
 *   He throws a lance of ice. Where it strikes a block grows, and in it is
 *   somebody. When his work is done the ice turns red from inside, and he goes to
 *   pieces with it. He hangs in an icicle at the end of the bar.
 */
import {drips, gory, gush, pool, raw} from './gore.js';
import {BLOOD, hex, noise, palette, part, smooth} from './painter.js';
import {TAU, blade, cloud, fast, mix} from './strokes.js';
import {GROUND, arcAt, flyApart, pieces, planFlight, shape, sparks, spotsOf} from './waykit.js';

const ICE = palette({W: '#ffffff', a: '#d6f3fc', b: '#93cfe9', c: '#5fa8cf', d: '#3a7ba8', e: '#1f4a70', f: '#14304c'});
const FLESH = {light: hex('#e08d70'), skin: hex('#d97757'), dark: hex('#a4533b'), eye: hex('#1a1f2c')};
const facet = q => (q < -0.6 ? ICE.W : q < -0.1 ? ICE.a : q < 0.45 ? ICE.b : ICE.d);

// Snow that whirls around x, y, `r` wide.
function whirl(dot, x, y, r, t, {seed = 1, count = 26, high = 1, alpha = 1} = {}) {
    for (let i = 0; i < count; i++) {
        const own = 0.35 + 0.65 * noise(i, seed, 1);
        const w = noise(i, seed, 2) * TAU + t * (9 - 4 * own);
        const [px, py] = [x + Math.cos(w) * r * own, y + (noise(i, seed, 3) - 0.5) * 22 * high + Math.sin(w) * r * own * 0.3];
        const front = Math.sin(w) > 0;
        dot(front ? ICE.W : ICE.b, px, py, i % 4 === 0 ? 2 : 1, 1, alpha * (front ? 1 : 0.6));
        if (i % 3 === 0)
            dot(ICE.a, px - Math.sign(Math.sin(w)) * 2, py, 2, 1, alpha * 0.5);
    }
}
function flakes(dot, t, {seed = 1, count = 14, x = 12, y = 8, wide = 50, lasts = 1.6} = {}) {
    for (let i = 0; i < count; i++) {
        const age = t / lasts - noise(i, seed, 5) * 0.35;
        if (age > 0 && age < 1)
            dot(i % 3 ? ICE.W : ICE.b, x + (noise(i, seed, 6) - 0.5) * wide + Math.sin(age * 7 + i) * 3,
                y + noise(i, seed, 7) * 6 + age * 17, 1, 1, 0.9 * Math.min(1, (1 - age) * 3));
    }
}

// ---- the lance -------------------------------------------------------------------------

const GROWS = 0.28;             // seconds: it grows over his crown
const STRAIGHT = {high: 9, rise: 0.12, sinks: 0.78, ease: 0};
const LONG = 21;
function planLance(from, to, kind, more) {
    const how = {sent: {speed: 430, least: 0.42, most: 1.3}, moves: {speed: 330, least: 0.6}, back: {speed: 430, least: 0.5},
        home: {speed: 300, least: 0.8}}[kind];
    const flight = planFlight(from, to, kind, {most: 1.9, ...how, ...more});
    flight.waits = {sent: GROWS, moves: 0, back: 0.12, home: 0.34}[kind];
    flight.lands += flight.waits;
    return flight;
}
const lanceInk = (q, u) => (u > 0.93 ? ICE.W : q < -0.45 ? ICE.W : q < 0 ? ICE.a : q < 0.5 ? ICE.c : ICE.e);
function drawLance(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const {kind, way, waits, from: [x0, y0], seed} = flight;
    const own = {...flight, lands: flight.lands - waits};
    const at = t - waits;
    if (kind === 'home') {
        // The icicle breaks off, falls, and is snow. The wind takes it home.
        const breaks = 0.1, falls = part(t, breaks, waits) ** 2;
        if (at < 0) {
            drawIcicle(dot, x0 + (t < breaks ? Math.floor(t * 40) % 2 : 0),
                {t, age: 9, seed, gore: 0, base: flight.base, down: Math.round(9 * falls), loose: true});
            return;
        }
        const [x, y] = arcAt(own, at, {high: 13, rise: 0.3, sinks: 0.7});
        if (at < 0.3) {
            for (let i = 0; i < 12; i++) {
                const [vx, vy] = [(noise(i, seed, 11) - 0.5) * 90, -30 - 50 * noise(i, seed, 12)];
                dot(i % 4 === 0 ? BLOOD[1] : i % 2 ? ICE.W : ICE.b, x0 + vx * at, Math.min(25, 24 + vy * at + 260 * at * at),
                    i % 3 ? 1 : 2, 1);
            }
        }
        whirl(dot, x, y, 5 + 5 * part(at, 0, 0.2), t, {seed, count: 24, high: 0.55});
        for (let i = 0; i < 16; i++) {
            const age = (t * 1.5 + i / 16) % 1;
            if (at > age * 0.5)
                dot(i % 2 ? ICE.W : ICE.b, x - way * (6 + age * 30), y + (noise(i, seed, 13) - 0.5) * 10 + age * 5,
                    i % 3 ? 1 : 2, 1, 1 - age);
        }
        return;
    }
    if (kind === 'moves') {
        // A splinter with his blood in it turns over and over.
        const [x, y] = arcAt(own, at, {high: 7, rise: 0.35, sinks: 0.8});
        const w = at * 17 * way;
        blade(dot, x - Math.cos(w) * 6, y - Math.sin(w) * 6, x + Math.cos(w) * 7, y + Math.sin(w) * 7, 5,
            (q, u) => (Math.abs(q) < 0.4 && u < 0.75 ? raw(facet(q), BLOOD[u < 0.3 ? 2 : 1]) : facet(q)), 0.35);
        for (let i = 0; i < 9; i++) {
            const age = (t * 2 + i / 9) % 1;
            const [sx, sy] = arcAt(own, Math.max(0, at - age * 0.3), {high: 7, rise: 0.35, sinks: 0.8});
            if (at > age * 0.3)
                dot(i % 3 === 0 ? BLOOD[1] : i % 2 ? ICE.W : ICE.b, sx + (noise(i, 14) - 0.5) * 5, sy + age * 9, 1, 1,
                    1 - age * 0.7);
        }
        return;
    }
    if (at < 0) {
        // It grows, and points to where it will go.
        const s = smooth(part(t, 0, waits));
        const y = kind === 'sent' ? y0 - 5 * s : y0 + 4;
        blade(dot, x0 - way * LONG * 0.5 * s, y, x0 + way * LONG * 0.5 * s, y, 6 * s, lanceInk, 0.3);
        for (let i = 0; i < 10; i++) {
            const k = (s * 1.3 + noise(i, seed, 15)) % 1;
            const w = i * 2.6;
            dot(i % 2 ? ICE.W : ICE.b, x0 + Math.cos(w) * 14 * (1 - k), y + Math.sin(w) * 9 * (1 - k), 1, 1, k);
        }
        return;
    }
    const lifted = {...own, from: [x0, kind === 'sent' ? y0 - 5 : y0 + 4]};
    const [x, y] = arcAt(lifted, at, STRAIGHT);
    const [xb, yb] = arcAt(lifted, Math.max(0, at - 0.02), STRAIGHT);
    const w = at < 0.03 ? 0 : Math.atan2(y - yb, Math.abs(x - xb));
    const [dx, dy] = [Math.cos(w) * way, Math.sin(w)];
    // The air freezes behind it.
    for (let i = 0; i < 30; i++) {
        const age = i / 30;
        const [sx, sy] = arcAt(lifted, Math.max(0, at - age * 0.22), STRAIGHT);
        if (at < age * 0.22)
            break;
        dot(i < 8 ? ICE.W : i < 18 ? ICE.a : ICE.b, sx - dx * LONG,
            sy - dy * LONG + (noise(Math.floor(sx), seed, 16) - 0.5) * (2 + 6 * age) + 4 * age, i < 12 ? 2 : 1, 1,
            0.9 * (1 - age));
    }
    blade(dot, x - dx * LONG, y - dy * LONG, x, y, 6, lanceInk, 0.55);
}

// The block of ice: jagged above, with three sides.
const inBlock = (x, y) => {
    if (x < -5 || x > 28 || y < 0 || y >= GROUND)
        return false;
    const top = 2 + [9, 7, 4, 2, 1, 2, 3, 1, 0, 1, 2, 3, 2, 4, 6, 7, 9][(x + 5) >> 1];
    return y >= top;
};
const EDGES = [3, 21];
function iceTone(x, y) {
    if (!inBlock(x - 1, y) || !inBlock(x, y - 1))
        return ICE.W;
    if (!inBlock(x + 1, y))
        return ICE.e;
    const [l, r] = [EDGES[0] - (y > 14 ? 1 : 0), EDGES[1] + (y > 16 ? 1 : 0)];
    if (x === l || x === r)
        return ICE.a;
    const band = (x + y * 0.8) % 17;
    return x < l ? (band < 3 ? ICE.a : ICE.b) : x > r ? ICE.d : band < 2.4 ? ICE.a : y > 20 ? ICE.d : ICE.c;
}
// How much of what is in it the ice hides.
const hides = (x, y) => (!inBlock(x - 1, y) || !inBlock(x, y - 1) || !inBlock(x + 1, y) ? 1 : x <= EDGES[0] || x >= EDGES[1]
    ? 0.72 : (x + y * 0.8) % 17 < 2.4 ? 0.6 : 0.34);
const BLOCK = [];
for (let y = 0; y < GROUND; y++) {
    for (let x = -5; x < 29; x++) {
        if (inBlock(x, y))
            BLOCK.push([x, y, iceTone(x, y), hides(x, y)]);
    }
}
const COME = {whole: 0.95, seconds: 1.5};
const calm = {lift: 0, look: 0, eyesClosed: false, time: 0, held: true};
function makeBlock({design, seed = 1}) {
    const him = spotsOf(design, {...calm, frame: 'stand'});
    const own = new Set(him.map(([x, y]) => `${x}/${y}`));
    return {seed, him, own};
}
function drawBlock(dot, come, t) {
    const {seed, him, own} = come;
    const climbs = fast(part(t, 0.03, 0.3));
    const front = GROUND - climbs * 28;
    const clears = part(t, 0.52, COME.whole);
    // It strikes: the ground turns white, and crystals shoot up.
    const ring = part(t, 0, 0.3);
    dot(ICE.W, 12 - 8 - 26 * ring, GROUND - 1, 16 + 52 * ring, 1, 1 - part(t, 0.4, 1.2));
    for (const [foot, high, lean] of [[-9, 13, -4], [33, 12, 4], [-14, 7, -4], [38, 8, 4], [-5, 17, -2], [29, 16, 3]]) {
        const s = fast(part(t, 0.02, 0.2)) * (1 - part(t, 0.7, 1.3));
        if (s > 0.05)
            blade(dot, foot, GROUND + 1, foot + lean, GROUND - high * s, 5, facet, 0.3);
    }
    if (t < COME.whole) {
        // Somebody is in it: dark at first, then you see who it is.
        const sees = smooth(part(t, 0.24, 0.55));
        const inside = new Map(shape('stand').map(([x, y, eye]) => [`${x}/${y}`, eye]));
        const line0 = -4 + clears * 34;
        for (const [x, y, colour, alpha] of him) {
            if (clears > 0 && y + (noise(x >> 1, 1, seed) - 0.5) * 6 < line0)
                dot(colour, x, y, 1, 1, alpha);
        }
        for (const [x, y, tone, cover] of BLOCK) {
            const edge = front + (noise(x >> 1, 2, seed) - 0.5) * 8 * (1 - climbs);
            if (y < edge || (clears > 0 && y + (noise(x >> 1, 1, seed) - 0.5) * 6 < line0))
                continue;
            const eye = inside.get(`${x}/${y}`);
            let ink = tone;
            if (eye !== undefined && sees > 0)
                ink = mix(tone, eye ? FLESH.eye : mix(ICE.e, FLESH.skin, sees), sees * (1 - cover * 0.8));
            const melts = clears > 0 && y + (noise(x >> 1, 1, seed) - 0.5) * 6 < line0 + 1.5;
            dot(y < edge + 1.4 && climbs < 1 || melts ? ICE.W : ink, x, y);
        }
    }
    if (clears > 0) {
        // What he does not need falls off.
        for (let i = 0; i < 16; i++) {
            const at = 0.5 + 0.4 * noise(i, seed, 21);
            const s = t - at;
            if (s < 0)
                continue;
            const side = i % 2 ? 1 : -1;
            const y = 4 + 20 * (at - 0.5) / 0.4 - 26 * s + 230 * s * s;
            if (y < GROUND - 1)
                dot(i % 3 ? ICE.b : ICE.W, 12 + side * (10 + 5 * noise(i, seed, 22)) + side * 26 * s, y, 2, 1 + i % 2);
        }
    }
    sparks(dot, t, {seed, count: 18, x: 12, y: 20, wide: 14, up: 70, out: 70, falls: 150, lasts: 0.5, late: 0.06,
        tint: [ICE.W, ICE.a, ICE.b]});
    flakes(dot, t, {seed, count: 10});
}

/* Dies: the ice closes, and turns red from inside. Then it breaks. */
const BREAK = {bursts: 1.0, gone: 1.8, seconds: 3.7, leaves: 1.05, from: [12, 12]};
function makeBreak({design, pose, gore = 0, seed = 1}) {
    const still = {...pose, ...calm, freed: 0};
    const him = shape('stand').map(([x, y, eye]) => [x, y, eye]);
    const bare = new Map(spotsOf(design, {...still, frame: 'stand'}, true).map(([x, y, colour]) => [`${x}/${y}`, colour]));
    // Everything that breaks: ice, blood, and he.
    const all = BLOCK.map(([x, y, tone, cover]) => {
        const flesh = bare.get(`${x}/${y}`);
        const red = bleeds(x, y, 1, seed);
        const inner = flesh ? mix(red && noise(x >> 1, y >> 1, seed + 5) < 0.55 ? BLOOD[1] : flesh, tone, cover * 0.2) : red
            ?? tone;
        return [x, y, inner];
    });
    return {seed, gore, held: spotsOf(design, {...still, frame: 'stand'}), him, bare,
        parts: pieces(all, {count: 15, seed, edge: ICE.W, up: 105, out: 5.5, wide: 34, y0: 0, high: 26})};
}
// How his blood goes through the ice: it starts at his wounds and follows the
// cracks. (`s`: how far it is, 0 to 1.)
function bleeds(x, y, s, seed) {
    const far = Math.max(0, Math.hypot((x + 0.5 - 12) / 1.15, (y + 0.5 - 18) / 1.05) - 3);
    const vein = Math.abs(cloud(x * 0.32, y * 0.3, seed + 40) - 0.5);
    const reach = s * 15 * (vein < 0.05 ? 1.25 : vein < 0.11 ? 0.85 : 0.42) + (noise(x >> 1, y >> 1, seed) - 0.5) * 3 * s;
    return far > reach || s <= 0 ? null
        : raw(null, BLOOD[far > reach - 1.5 || noise(x, y, seed) < 0.3 ? 2 : vein < 0.03 ? 0 : 1]);
}
const cracksOf = seed => Array.from({length: 6}, (_, i) => {
    let [x, y, w] = [12 + (noise(seed, 31) - 0.5) * 6, 14, i * TAU / 6 + noise(i, seed, 32)];
    return Array.from({length: 24}, (_n, k) => {
        if (k % 4 === 3)
            w += (noise(i, k, seed + 33) - 0.5) * 1.8;
        x += Math.cos(w);
        y += Math.sin(w);
        return [Math.floor(x), Math.floor(y)];
    }).filter(([a, b]) => inBlock(a, b));
});
function drawBreak(dot, death, t) {
    const {seed, gore, held, bare, him, parts} = death;
    const closes = fast(part(t, 0, 0.2));
    const red = smooth(part(t, 0.16, 0.8)) ** 0.8;
    const jerk = Math.ceil(part(t, 0.62, 0.94) * 3) / 3;
    const u = t - BREAK.bursts;
    if (u < 0) {
        const shakes = jerk > 0 || t < 0.2 ? (Math.floor(t * 34) % 2 ? 1 : 0) : 0;
        if (closes < 1) {
            for (const [x, y, colour, alpha] of held)
                dot(colour, x, y, 1, 1, alpha);
        }
        // (The ice squeezes him before it gives.)
        const thin = 1 - 0.22 * part(t, 0.6, 1);
        for (const [x, y, tone, cover] of BLOCK) {
            if (y < GROUND - closes * 28 + (noise(x >> 1, 3, seed) - 0.5) * 5)
                continue;
            const at = Math.floor(12 + (x + 0.5 - 12) / thin);
            const flesh = bare.get(`${at}/${y}`);
            const blood = bleeds(x, y, red, seed);
            let ink = flesh ? mix(flesh, tone, cover) : blood && cover < 1 ? blood : tone;
            if (flesh && blood && noise(at >> 1, y >> 1, seed + 5) < red * 0.6)
                ink = blood;
            dot(ink, x + shakes, y);
        }
        // His eyes: they go wide.
        for (const [x, y, eye] of him) {
            if (eye)
                dot(t > 0.55 && y < 13 ? ICE.W : FLESH.eye, x + shakes, y - (t > 0.55 ? 1 : 0), 1, 1, closes);
        }
        for (const one of jerk > 0 ? cracksOf(seed) : []) {
            for (const [x, y] of one.slice(0, Math.ceil(one.length * jerk))) {
                dot(ICE.f, x + 1 + shakes, y, 1, 1, 0.7);
                dot(ICE.W, x + shakes, y);
            }
        }
        if (jerk > 0)
            pool(dot, 12, Math.round(jerk * (6 + gore)), {seed});
        return;
    }
    if (u < 0.05)
        BLOCK.forEach(([x, y]) => dot(ICE.W, x, y));
    gush(dot, u, {seed, gore, x: 12, y: 15, wide: 20, amount: 1.05});
    flyApart(dot, parts, u, {goes: [1.3, 2.5]});
    sparks(dot, u, {seed: seed + 3, count: 26, x: 12, y: 14, wide: 26, up: 70, out: 100, falls: 170, lasts: 0.6, late: 0.04,
        tint: [ICE.W, ICE.a, ICE.b]});
    flakes(dot, u, {seed, count: 16, wide: 66, lasts: 1.9});
    for (let x = -14; x < 38; x++) {
        if (noise(x, 27) > 0.35 + part(u, 1.2, 2.6))
            dot(noise(x, 28) < 0.4 ? ICE.a : ICE.b, x, GROUND - 1, 1, 1, 0.75);
    }
}

/* Ice hangs from the upper edge of the bar. Whoever is done is in one of the
 * big icicles, and what is left of his blood drips off it. */
const HANGS = {row: 6, room: 5, wide: 15, close: 12, tip: 7, hangs: true};
const drawLedge = (dot, reach) => {
    for (let x = 0; x <= reach; x++) {
        const thin = Math.min(1, (reach - x) / 7);
        const n = noise(x >> 1, 41);
        const high = Math.round((2 + (x % 5 === 2 ? 3 * n : n)) * thin);
        for (let y = 0; y < high; y++)
            dot(y === 0 ? ICE.W : y < 2 ? ICE.a : y === high - 1 ? ICE.c : ICE.b, -x, y);
    }
};
function drawIcicle(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null, down = 0, loose = false} = {}) {
    if (age < 0)
        return;
    const grown = fast(part(age, 0, 0.45));
    const long = Math.round((21 + seed * 7 % 3) * grown);
    const red = 0.6 + 0.2 * gore;
    for (let y = 0; y < long; y++) {
        const u = y / long;
        const half = 6.4 * (1 - u) ** 0.8 + 0.4 + (noise(y >> 2, seed, 42) - 0.5) * 0.9 * (1 - u);
        for (let px = Math.floor(-half); px <= half; px++) {
            const q = (px + 0.5) / half;
            if (Math.abs(q) > 1)
                continue;
            let ink = u > 0.92 ? ICE.W : q < -0.62 ? ICE.W : q < -0.3 ? ICE.a : q < 0.45 ? ICE.b : q < 0.8 ? ICE.c : ICE.e;
            // His blood runs down inside, in threads, to the tip.
            const thread = Math.abs(px + 0.5 - (cloud(y * 0.3, seed, 43) - 0.5) * 4) < red
                || (y < 15 && Math.abs(px - 1.5 + (cloud(y * 0.4, seed, 44) - 0.5) * 4) < 0.7);
            if (y > 9 && u < 0.97 && (thread || u > 0.84))
                ink = raw(ink, BLOOD[noise(px, y, seed) < 0.3 ? 2 : 1]);
            ink = gory(gore * 0.5, px + seed * 9, y) ?? ink;
            dot(ink, x + px, y + down);
        }
    }
    // He.
    if (grown > 0.7) {
        const shut = (Math.floor(t / 0.11) + seed * 17) % 61 < 2;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 7; c++) {
                const eye = (c === 1 || c === 5) && r > 1 && r < 5 && (!shut || r === 4);
                if (r > 6 && c % 2)
                    continue;
                dot(eye ? base && !shut ? base : FLESH.eye
                    : mix(c === 6 || r > 5 ? FLESH.dark : r === 0 || c === 0 ? FLESH.light : FLESH.skin, ICE.c, 0.3),
                    x - 3 + c, 3 + r + down);
            }
        }
        dot(ICE.W, x - 2, 3 + down, 2, 1, 0.8);
    }
    if (!loose && grown >= 1)
        drips(dot, x, long, Math.floor(t / 0.11), {every: 46 - gore * 4, offset: seed * 19, floor: 31});
}

export const LANCE = {
    lands: [12, 25], plan: planLance, draw: drawLance,
    come: COME, makeCome: makeBlock, drawCome: drawBlock,
    die: BREAK, makeDeath: makeBreak, drawDeath: drawBreak,
    place: HANGS, seatY: 5, drawPlace: drawLedge, drawSign: drawIcicle,
};
