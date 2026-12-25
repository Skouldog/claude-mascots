// SPDX-License-Identifier: GPL-3.0-or-later

/* The fire king: his way (see ways.js for what a way consists of).
 *
 *   He hurls a ball of fire. A pillar stands where it strikes, and in it
 *   somebody. When his work is done the fire takes him: from his feet up he is
 *   coal, and then he bursts. His flame goes into an iron basket at the end of
 *   the bar, and looks at you.
 */
import {drips, gory, gush} from './gore.js';
import {noise, palette, part, smooth} from './painter.js';
import {WHITE, cloud, disc, fast, mix} from './strokes.js';
import {
    FIRE, GROUND, arcAt, blaze, flyApart, fumes, heatInk, isBody, pieces, planFlight, shape, sparks, spotsOf,
} from './waykit.js';

const COAL = palette({a: '#4a3a37', b: '#332826', c: '#231b1b', d: '#171213'});
const coalAt = (x, y) => COAL[noise(x, y, 71) < 0.12 ? 'a' : noise(x >> 1, y >> 1, 72) < 0.5 ? 'b' : noise(x, y, 73) < 0.7
    ? 'c' : 'd'];

/* Fire that flies: its head at x, y, and its tail where it came from.
 *   way    [dx, dy], where it goes, of length 1
 *   r      how big it is, `long` its tail
 */
function comet(dot, x, y, [dx, dy], r, long, t, {seed = 1, eyes = null, fade = 1} = {}) {
    const reach = long + r + 2;
    for (let py = Math.floor(y - reach); py <= y + reach; py++) {
        for (let px = Math.floor(x - reach); px <= x + reach; px++) {
            const [a, b] = [px + 0.5 - x, py + 0.5 - y];
            const [along, across] = [-(a * dx + b * dy), Math.abs(a * dy - b * dx)];
            const d = Math.hypot(a, b);
            if (d <= r) {
                dot(d < r * 0.45 ? FIRE.W : d < r * 0.75 ? FIRE.Y : FIRE.G, px, py, 1, 1, fade);
                continue;
            }
            if (along < 0 || along > long)
                continue;
            const u = along / long;
            const half = r * (1.15 - u * 0.75) + 1.2 * (cloud(along * 0.3 - t * 16, 3, seed) - 0.5);
            if (across > half)
                continue;
            const v = 1.0 - u * 0.95 - across / half * 0.22
                + (cloud(along * 0.34 - t * 17, across * 0.5 * Math.sign(a * dy - b * dx) + 9, seed) - 0.5) * 0.7;
            const ink = heatInk(v);
            if (ink)
                dot(ink, px, py, 1, 1, fade);
        }
    }
    if (eyes) {
        for (const px of [-2, 1])
            dot(eyes, Math.round(x) + px, Math.round(y) - 2, 1, 3);
    }
}
const headed = (flight, t, how) => {
    const [x0, y0] = arcAt(flight, Math.max(0, t - 0.03), how);
    const [x1, y1] = arcAt(flight, t + 0.03, how);
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    return [(x1 - x0) / long, (y1 - y0) / long];
};

// ---- the ball ----------------------------------------------------------------------

const GATHERS = 0.3;            // seconds: the ball grows over his crown
const ARC = {high: 8, rise: 0.25, sinks: 0.66};

function planBall(from, to, kind, more) {
    const flight = planFlight(from, to, kind, {speed: 340, least: 0.65, most: 1.7, ...more});
    if (kind === 'sent')
        flight.lands += GATHERS;
    return flight;
}
function drawBall(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const waits = flight.kind === 'sent' ? GATHERS : 0;
    const [x0, y0] = flight.from;
    if (t < waits) {
        const s = t / waits;
        const r = 0.6 + 3 * smooth(s);
        const y = y0 - 5 * smooth(s);
        for (let i = 0; i < 12; i++) {
            const k = (s * 1.4 + noise(i, 3)) % 1;
            const w = i * 2.4 + s * 3;
            dot(k > 0.6 ? FIRE.Y : FIRE.O, x0 + Math.cos(w) * 13 * (1 - k), y + Math.sin(w) * 9 * (1 - k), 1, 1, k);
        }
        blaze(dot, x0, y + r, r + 1.4, q => 7 * s * (1 - q * q), t, {seed: 4});
        disc(x0, y, r, (px, py, a, b, d) => dot(d < r * 0.5 ? FIRE.W : FIRE.Y, px, py));
        return;
    }
    const way = {...flight, from: [x0, y0 - (waits ? 5 : 0)], lands: flight.lands - waits};
    const at = t - waits;
    const [x, y] = arcAt(way, at, ARC);
    const small = flight.kind === 'moves';
    comet(dot, x, y, headed(way, at, ARC), small ? 3.6 : 3.2, (small ? 15 : 26) * part(at, 0, 0.18) + 2, t,
        {seed: flight.seed, eyes: small ? COAL.d : null});
    for (let i = 0; i < 9; i++) {
        const age = (t * 2.2 + i / 9) % 1;
        const [sx, sy] = arcAt(way, at - age * 0.34, ARC);
        if (at > age * 0.34)
            dot(age < 0.4 ? FIRE.G : age < 0.7 ? FIRE.o : FIRE.r, sx + (noise(i, 5) - 0.5) * 4,
                sy + (noise(i, 6) - 0.3) * 6 + age * 7, 1, 1, 1 - age * 0.6);
    }
}

const COME = {whole: 0.98, seconds: 1.45};
function makePillar({design, seed = 1}) {
    return {seed, him: spotsOf(design, {frame: 'stand', lift: 0, look: 0, eyesClosed: false, time: 0, held: true})};
}
function drawPillar(dot, come, t) {
    const {seed, him} = come;
    // It strikes.
    if (t < 0.34) {
        const s = t / 0.34;
        const far = 6 + 26 * fast(s);
        for (const side of [-1, 1]) {
            for (let i = 0; i < 9; i++)
                dot(i < 2 ? FIRE.W : i < 5 ? FIRE.G : FIRE.o, 12 + side * (far - i) - (side < 0 ? 1 : 0),
                    GROUND - 1 - (i === 1 || i === 2 ? 1 : 0), 1, i < 4 ? 2 : 1, 1 - s);
        }
        if (t < 0.09)
            disc(12, 20, 13, (x, y, dx, dy, d) => y < GROUND && dot(d < 9 ? WHITE : FIRE.Y, x, y));
    }
    sparks(dot, t, {seed, count: 26, x: 12, y: 22, wide: 10, up: 95, out: 75, falls: 150, lasts: 0.7, late: 0.1});
    // The pillar: it shoots up, stands, and goes down again.
    const up = fast(part(t, 0.02, 0.2)) * (1 - smooth(part(t, 0.66, 1.05)));
    const pillar = q => (29 - 9 * q * q) * up * (0.88 + 0.12 * Math.sin(t * 40 + q * 5));
    if (up > 0.02)
        blaze(dot, 12, GROUND, 14.5 - 3 * part(t, 0.7, 1.1), pillar, t, {seed, heat: 1.05 - 0.2 * part(t, 0.55, 0.9)});
    // Somebody is in there. He gets up, black, and his eyes open.
    if (t > 0.2 && t < COME.whole) {
        const tall = 0.45 + 0.55 * smooth(part(t, 0.2, 0.48));
        const frame = t > 0.36 && t < 0.74 ? 'armsUp' : 'stand';
        const cools = part(t, 0.6, COME.whole - 0.02);
        const own = new Map(him.map(s => [`${s[0]}/${s[1]}`, s]));
        for (const [x, y, eye] of shape(frame)) {
            const at = GROUND - (GROUND - y) * tall;
            // (From the ground up he becomes what he is.)
            const edge = GROUND + 1 - cools * 23 + (noise(x >> 1, y >> 1, seed) - 0.5) * 3;
            if (cools > 0 && y > edge && own.has(`${x}/${y}`))
                continue;
            const hot = cools > 0 && y > edge - 1.6;
            dot(eye && t > 0.42 ? (y < 14 ? FIRE.W : FIRE.Y) : hot ? FIRE.Y : coalAt(x, y), x, at);
        }
        if (cools > 0) {
            for (const [x, y, colour, alpha] of him) {
                if (y > GROUND + 1 - cools * 23 + (noise(x >> 1, y >> 1, seed) - 0.5) * 3)
                    dot(colour, x, y, 1, 1, alpha);
            }
        }
        // Flames lick over him.
        blaze(dot, 12, GROUND, 15, q => (4 + 9 * q * q) * up, t + 3, {seed: seed + 1, heat: 0.92});
    }
}

/* Dies: it takes him from his feet up. */
const BURNT = 0.86;             // he is coal, and stands there
const DIE = {bursts: 1.02, gone: 1.75, seconds: 3.6, leaves: 1.06, from: [12, 12]};
function makeBurning({design, pose, gore = 0, seed = 1}) {
    const still = {...pose, lift: 0, look: 0, eyesClosed: false, held: true, freed: 0};
    const coal = shape('armsUp').map(([x, y, eye]) => [x, y, eye ? FIRE.Y : coalAt(x, y)]);
    return {
        seed, gore, held: spotsOf(design, {...still, frame: 'stand'}),
            him: spotsOf(design, {...still, frame: 'armsUp'}, true),
        parts: pieces(coal, {count: 10, seed, edge: FIRE.o, up: 110, out: 6}),
    };
}
// Where he has cracks, once he is coal.
const crack = (x, y) => Math.abs(cloud(x * 0.36, y * 0.36, 81) - 0.5) < 0.036 &&
    !(y > 10 && y < 17 && ((x > 4 && x < 9) || (x > 14 && x < 19)));
function drawBurning(dot, death, t) {
    const {gore, seed, him, held, parts} = death;
    const flare = fast(part(t, 0, 0.2)) * (1 - part(t, 0.95, 1.5));
    const burst = t >= DIE.bursts;
    const shakes = burst ? 0 : t > BURNT ? 0 : (Math.floor(t * 26) % 2 ? 1 : 0) * (t > 0.12 ? 1 : 0);
    // The fire around him stands up.
    if (flare > 0.02) {
        blaze(dot, 12, GROUND, 15, q => (9 + 19 * flare - 7 * q * q) * (burst ? flare : 1), t,
            {seed, heat: 0.98 - 0.12 * part(t, 0.7, 1.4)});
    }
    if (!burst) {
        if (t < 0.12) {
            for (const [x, y, colour, alpha] of held)
                dot(colour, x, y, 1, 1, alpha);
        } else {
            const eaten = part(t, 0.14, BURNT - 0.06);
            const flash = part(t, BURNT, DIE.bursts);
            for (const [x, y, colour] of him) {
                const at = y - GROUND + eaten * 24 + (noise(x >> 1, y >> 1, seed) - 0.5) * 5;
                const eye = isBody('armsUp', x, y) && shapeEye(x, y);
                let ink = at < -2.4 ? colour : at < -1.2 ? mix(colour, FIRE.r, 0.6) : at < 0 ? FIRE.Y : at < 1.4 ? FIRE.O
                    : at < 2.6 ? FIRE.r : coalAt(x, y);
                if (at >= 2.6 && crack(x, y))
                    ink = flash > 0 ? mix(FIRE.O, FIRE.W, flash) : noise(x, y, Math.floor(t * 12)) < 0.6 ? FIRE.o : FIRE.r;
                // (His eyes: wide open, and then they burn.)
                if (eye)
                    ink = at > 0 ? (flash > 0 ? FIRE.W : FIRE.Y) : [0.06, 0.05, 0.05];
                dot(ink, x + shakes, y);
            }
        }
        blaze(dot, 12, GROUND, 16, q => (3 + 13 * q * q) * (0.4 + 0.6 * flare), t + 5, {seed: seed + 2, heat: 0.92});
        sparks(dot, t, {seed, count: 18, x: 12, y: 14, wide: 22, up: 55, out: 16, falls: 0, lasts: 0.8, late: 0.8});
    } else {
        const u = t - DIE.bursts;
        if (u < 0.07)
            disc(12, 16, 15, (x, y, a, b, d) => y < GROUND && dot(d < 8 ? FIRE.W : d < 12 ? FIRE.Y : FIRE.O, x, y));
        gush(dot, u, {seed, gore, x: 12, y: 16, wide: 14});
        flyApart(dot, parts, u, {goes: [1.1, 2], change: c => (c === FIRE.o && u > 0.5 ? COAL.a : c)});
        sparks(dot, u, {seed: seed + 3, count: 24, x: 12, y: 16, wide: 12, up: 80, out: 80, falls: 130, lasts: 0.9,
            late: 0.05});
        // His blood boils away where he stood.
        if (u > 0.25 && u < 1.9) {
            fumes(dot, u - 0.25, {seed, count: 7, x: 12, y: 25, wide: 18 + gore * 3, high: 15, to: 1.1,
                tint: [[0.42, 0.32, 0.32], [0.30, 0.22, 0.23]]});
            blaze(dot, 12, GROUND, 9 + gore,
                q => 6 * (1 - part(u, 0.5, 1.6)) * (0.4 + 0.6 * Math.abs(cloud(q * 4, 1, seed) * 2 - 1)), t,
                {seed: seed + 5, heat: 0.7 * (1 - part(u, 0.8, 1.7) * 0.6)});
        }
    }
}
const shapeEye = (x, y) => (x >> 1 === 3 || x >> 1 === 8) && y >= 12 && y < 16;

/* An iron rail comes in from the edge, with baskets on chains. In each of them
 * is somebody. */
const IRON = palette({a: '#8d8783', b: '#5f5957', c: '#3f3a3a', d: '#272323', r: '#6b3a28'});
const BASKET = [
    'a...........b',
    'abaabaabaabbc',
    '.b..b..b..cd.',
    '.abbbbbbbbcd.',
    '..b.b.b.bcd..',
    '..bbccccccd..',
    '....cccdd....',
];
const HANGS = {row: 6, room: 6, wide: 17, close: 14, tip: 7, hangs: true};
const drawRail = (dot, reach) => {
    for (let x = 1; x <= reach; x++) {
        const end = x > reach - 3;
        dot(noise(x, 1, 91) < 0.2 ? IRON.r : IRON.a, -x, end ? 1 : 0);
        if (!end) {
            dot(IRON.c, -x, 1);
            if (x % 15 === 4)
                dot(IRON.d, -x, 2, 2, 1);
        }
    }
};
function drawBasket(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null} = {}) {
    // (It has just come down: it swings.)
    const swing = Math.round(2 * Math.exp(-age * 3) * Math.sin(age * 13));
    for (const side of [-1, 1]) {
        for (let y = 2; y < 17; y++) {
            const px = x + side * (3 + Math.round(3 * (y / 17))) + Math.round(swing * y / 17) - (side > 0 ? 1 : 0);
            dot(y % 3 === 0 ? IRON.a : y % 3 === 1 ? IRON.b : IRON.d, px, y);
        }
    }
    const left = x - 6 + swing;
    const red = (c, px, py) => gory(gore * 0.8, px + seed * 5, py) ?? c;
    // (It glows where the flame is.)
    const glows = letter => mix(IRON[letter], FIRE.r, letter === 'd' ? 0.15 : 0.32);
    const weave = (from, to, ink) => {
        for (let r = from; r < to; r++)
            [...BASKET[r]].forEach((letter, c) => letter !== '.' && dot(red(ink(letter), c, r), left + c, 17 + r));
    };
    weave(0, 2, letter => IRON[letter]);
    // The flame, and in it his eyes.
    const flares = 1 + 0.5 * Math.exp(-age * 5);
    const tall = q => (12.5 - 6 * q * q) * flares * (0.94 + 0.06 * Math.sin(t * 9 + seed));
    blaze(dot, x + 0.5 + swing, 22, 5.5, tall, t * 0.62 + seed * 3, {seed, heat: 1.02});
    const shut = (Math.floor(t / 0.11) + seed * 13) % 47 < 2;
    for (const px of [x - 2, x + 2])
        dot(base ?? COAL.d, px + swing, shut ? 16 : 14, 1, shut ? 1 : 3);
    weave(2, BASKET.length, glows);
    if (gore > 1 && age > 1)
        drips(dot, x + swing, 24, Math.floor(t / 0.11), {every: 41, offset: seed * 17, floor: 29});
}

export const BALL = {
    lands: [12, 20], plan: planBall, draw: drawBall,
    come: COME, makeCome: makePillar, drawCome: drawPillar,
    die: DIE, makeDeath: makeBurning, drawDeath: drawBurning,
    place: HANGS, seatY: 14, drawPlace: drawRail, drawSign: drawBasket,
};
