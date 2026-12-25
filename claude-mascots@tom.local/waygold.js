// SPDX-License-Identifier: GPL-3.0-or-later

/* The golden king: his way (see ways.js for what a way consists of).
 *
 *   He flips a coin. It melts, and a man of gold rises from it; only his upper
 *   half comes free again. When his work is done he is coined: the die comes
 *   down on him. The coin has his face, and rolls back when you have been
 *   there.
 */
import {gory, gush, pool, raw} from './gore.js';
import {BLOOD, noise, palette, part, smooth, within} from './painter.js';
import {GOLD, goldAt} from './prisoners.js';
import {WHITE, cloud, fast, late} from './strokes.js';
import {GROUND, arcAt, planFlight, sparks, spotsOf} from './waykit.js';

const calm = {lift: 0, look: 0, eyesClosed: false, time: 0, held: true};
const IRON = palette({W: '#a9a39c', a: '#6f6a66', b: '#4a4644', c: '#322f2f', d: '#1f1d1e'});
const GLINT = [WHITE, GOLD.W, GOLD.Y, GOLD.G];

/* A coin with his face on it.
 *   turn   0 it is seen from the front, 1 from its edge (it spins)
 *   roll   how far it has rolled, in radians
 *   eyes   the colour they shine in */
function coin(dot, cx, cy, r, {turn = 0, roll = 0, eyes = null, gore = 0, seed = 1, t = 0, shut = false, alpha = 1} = {}) {
    const wide = Math.max(1.3, r * Math.cos(turn * Math.PI / 2));
    const [co, si] = [Math.cos(roll), Math.sin(roll)];
    for (let y = Math.floor(-r); y <= r; y++) {
        for (let x = Math.floor(-wide); x <= wide; x++) {
            const [sx, sy] = [(x + 0.5) / wide * r, y + 0.5];
            const d = Math.hypot(sx, sy);
            if (d > r)
                continue;
            // On the coin itself:
            const [u, v] = [sx * co + sy * si, sy * co - sx * si];
            const lit = -(sx + sy) / r;
            let ink;
            if (wide < 2)
                ink = y % 2 ? GOLD.O : GOLD.Y;
            else if (d > r - 1.1)
                ink = Math.floor(Math.atan2(v, u) * r * 0.75) % 2 ? (lit > 0 ? GOLD.Y : GOLD.O) : lit > 0.2 ? GOLD.W : GOLD.o;
            else if (r > 6 && d > r - 2.1)
                ink = lit > 0 ? GOLD.O : GOLD.o;
            else {
                const s = r / 9;
                const body = Math.abs(u) < 5 * s && v > -4.4 * s && v < 3.2 * s;
                const legs = v >= 3.2 * s && v < 5.4 * s && Math.abs(Math.abs(u) - 3 * s) < 1.3 * s;
                const arms = Math.abs(u) < 6.7 * s && Math.abs(v - 0.2 * s) < 1.2 * s;
                const eye = Math.abs(Math.abs(u) - 2.6 * s) < 0.85 * s && v > -2.4 * s && v < (r > 6 ? 0.6 * s : 0);
                const him = body || legs || arms;
                ink = eye ? (shut && v < -0.6 ? GOLD.O : eyes ?? GOLD.D) : him
                    ? (v < -3.4 * s || u < -4 * s ? GOLD.W : u > 4 * s || v > 2.2 * s ? GOLD.G : GOLD.Y) : lit > 0.45
                    ? GOLD.O : GOLD.o;
                if (!eye)
                    ink = gory(gore, Math.floor(u) + seed * 17 + 40, Math.floor(v), him ? (v < 1.6 ? 0.3 : 0.8) : 1.2) ?? ink;
            }
            // (Light goes over it now and then.)
            const g = (sx + sy * 0.6 + 26 - (t * 30 + seed * 23) % 90);
            if (t > 0 && Math.abs(g) < 0.8)
                ink = WHITE;
            dot(ink, cx + x, cy + y, 1, 1, alpha);
        }
    }
}
const small = (dot, x, y, n) => {
    dot(n % 3 ? GOLD.Y : GOLD.W, x, y, 4, 1);
    dot(GOLD.o, x, y + 1, 4, 1);
    dot(GOLD.G, x + 1 + n % 2, y + 1, 1, 1);
};

// ---- on its way ----------------------------------------------------------------------------

const R = 9;
function plan(from, to, kind, more) {
    const flight = planFlight(from, to, kind,
        {speed: {sent: 300, moves: 250, back: 280, home: 270}[kind], least: 0.8, most: 2, ...more});
    flight.waits = {sent: 0.2, moves: 0, back: 0.2, home: 0.24}[kind];
    flight.lands += flight.waits;
    return flight;
}
function draw(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const {kind, waits, way, from: [x0, y0], to: [x1, y1], seed, base} = flight;
    const own = {...flight, lands: flight.lands - waits};
    const at = Math.max(0, t - waits);
    const s = at / own.lands;
    if (kind === 'sent') {
        // Flipped with a thumb: it spins, and rings.
        const [x, y] = t < waits ? [x0, y0 - 2 - 5 * Math.sin(part(t, 0, waits) * Math.PI / 2)]
            : arcAt({...own, from: [x0, y0 - 7], to: [x1, y1 - 5]}, at, {high: 8, rise: 0.2, sinks: 0.68, ease: 0.2});
        const spin = Math.abs((t * 7) % 2 - 1);
        for (let i = 0; i < 10; i++) {
            const age = i / 10 * 0.3;
            if (at > age) {
                const [px, py] = arcAt({...own, from: [x0, y0 - 7], to: [x1, y1 - 5]}, at - age,
                    {high: 8, rise: 0.2, sinks: 0.68, ease: 0.2});
                if (noise(i, Math.floor(t * 14), 1) < 0.75)
                    dot(GLINT[Math.min(3, i >> 1)], px + (noise(i, 2) - 0.5) * 7, py + (noise(i, 3) - 0.5) * 8, 1, 1,
                        1 - age * 2.8);
            }
        }
        coin(dot, x, y, 5, {turn: spin, t});
        return;
    }
    // It rolls along the ground.
    const run = x0 + (x1 - x0) * (kind === 'moves' ? 1 - (1 - s) ** 1.5 : 0.45 * s * s + 0.55 * smooth(s));
    const jumps = kind === 'home' ? part(s, 0.8, 1) : 0;
    const hop = kind === 'moves' && s < 0.16 ? 10 * Math.sin(s / 0.16 * Math.PI) : 0;
    const r = R - (kind === 'home' ? 3.5 * jumps : 0);
    const y = GROUND - R - hop - (jumps > 0 ? (GROUND - R - y1) * Math.sin(jumps * Math.PI / 2) : 0);
    const x = t < waits ? x0 - way * 3 * Math.sin(part(t, 0, waits) * Math.PI) : run;
    const roll = (x - x0) / R;
    if (t >= waits) {
        for (let i = 0; i < 46; i++) {
            const px = x - way * (4 + i * 1.6);
            if ((px - x0) * way < 0 || jumps > 0.1)
                break;
            if (kind === 'moves' ? noise(Math.floor(px / 3), seed, 4) < 0.75 : noise(Math.floor(px), 5) < 0.3)
                dot(kind === 'moves' ? BLOOD[noise(Math.floor(px), 6) < 0.3 ? 0 : 1] : GOLD.O, px, GROUND, 2, 1, 1 - i / 46);
        }
        for (let i = 0; i < 8; i++) {
            const age = (t * 3 + i / 8) % 1;
            dot(kind === 'moves' && i % 2 ? BLOOD[1] : GLINT[i % 4], x - way * (3 + age * 16),
                GROUND - 1 - age * 13 * noise(i, seed, 7), 1, 1, 1 - age);
        }
    }
    coin(dot, x, y, r, {roll, eyes: s < 0.9 ? base : null, gore: kind === 'moves' ? 2 : 2 * (1 - s), seed, t: 0});
}

// ---- he comes: poured ---------------------------------------------------------------------------

const POURED = {whole: 1.12, seconds: 1.6};
function makePoured({design, seed = 1}) {
    return {seed, him: spotsOf(design, {...calm, frame: 'stand'}), bare: spotsOf(design, {...calm, frame: 'stand'}, true)};
}
function drawPoured(dot, come, t) {
    const {seed, him, bare} = come;
    const melts = smooth(part(t, 0.3, 0.5));
    const wide = Math.round(5 + 16 * melts);
    if (t > 0.28 && t < POURED.whole) {
        for (let x = 12 - wide; x < 12 + wide; x++) {
            const edge = wide - Math.abs(x + 0.5 - 12);
            const high = Math.round(Math.min(3, edge * 0.4) + 1.2 * Math.sin(x * 0.7 + t * 14) * (1 - part(t, 0.8, 1.1)));
            for (let k = 0; k < Math.max(1, high); k++)
                dot(k === high - 1 ? GOLD.W : k ? GOLD.Y : GOLD.O, x, GROUND - 1 - k);
        }
    }
    if (t < 0.4) {
        // It dances on its edge.
        const spin = Math.abs((t * (8 - t * 6)) % 2 - 1);
        coin(dot, 12, GROUND - 5 + 7 * part(t, 0.3, 0.4), 5, {turn: spin, t: 0});
        for (let i = 0; i < 3; i++)
            dot(GOLD.O, 12 - 8 - i * 2 + 20 * (t * 5 % 1), GROUND, 5, 1, 0.5);
    }
    if (t > 0.42 && t < POURED.whole) {
        // It rises, slowly, and has his shape; then it bursts open, from above.
        const up = smooth(part(t, 0.42, 0.8));
        const free = part(t, 0.86, POURED.whole);
        const own = new Map(him.map(([x, y, colour, alpha]) => [`${x}/${y}`, [colour, alpha]]));
        for (const [x, y] of bare) {
            const down = Math.round((GROUND - y) * (1 - up));
            const at = y + down;
            const eye = y >= 12 && y < 16 && (x >> 1 === 3 || x >> 1 === 8);
            const opens = free > 0 && y - 8 + (cloud(x * 0.4, y * 0.4, seed) - 0.5) * 9 < free * 24 - 2;
            const colour = opens ? own.get(`${x}/${y}`)?.[0] ?? GOLD.G : eye ? GOLD.o : goldAt(x, at, t * 2);
            dot(!opens && free > 0 && y - 8 + (cloud(x * 0.4, y * 0.4, seed) - 0.5) * 9 < free * 24 ? GOLD.W : colour, x, at);
        }
        if (free > 0) {
            for (const [x, y, colour, alpha = 1] of him) {
                if (!bare.some(([a, b]) => a === x && b === y))
                    dot(colour, x, y, 1, 1, alpha * free);
            }
            for (let i = 0; i < 18; i++) {
                const from = 0.86 + 0.2 * noise(i, seed, 8);
                const s = t - from;
                if (s < 0)
                    continue;
                const side = i % 2 ? 1 : -1;
                const y = 8 + 14 * noise(i, seed, 9) - 40 * s + 260 * s * s;
                if (y < GROUND)
                    dot(i % 3 ? GOLD.Y : GOLD.W, 12 + side * (5 + 5 * noise(i, 10)) + side * 40 * s, y, 1 + i % 3, 1 + i % 2);
            }
        }
    }
    sparks(dot, t, {seed, count: 10, x: 12, y: 22, wide: 6, up: 50, out: 40, falls: 120, lasts: 0.4, late: 0.05,
        tint: GLINT});
    sparks(dot, t - 0.8, {seed: seed + 2, count: 14, x: 12, y: 14, wide: 28, up: 26, out: 20, falls: 10, lasts: 0.7,
        late: 0.3, tint: GLINT});
}

// ---- he dies: coined --------------------------------------------------------------------------------

/* The die: it comes from above and is as wide as he is. y: its lower edge. */
const DIE = 19;                 // half of how wide it is
function die(dot, y, {gore = 0, seed = 1, wet = 0} = {}) {
    const low = Math.round(y);
    for (let r = 0; r < 34; r++) {
        const at = low - 1 - r;
        if (at < 0)
            break;
        const half = r < 6 ? DIE : r < 8 ? DIE - 2 : 11;
        for (let x = -half; x < half; x++) {
            const q = (x + 0.5) / half;
            let ink = r < 6 ? (r === 5 || x === -half ? IRON.W : r === 0 ? IRON.d : q > 0.75 ? IRON.c : q < -0.4 ? IRON.a
                : IRON.b)
                : r < 8 ? (q < 0 ? GOLD.G : GOLD.o) : q < -0.75 ? IRON.W : q < -0.2 ? IRON.a : q < 0.5 ? IRON.b : IRON.c;
            // Bolts on the plate, and the crown of the king on its shaft.
            if (r === 3 && (x + half) % 7 === 3)
                ink = GOLD.Y;
            if (r === 2 && (x + half) % 7 === 3)
                ink = IRON.d;
            const crown = r - 10;
            if (r >= 8 && crown >= 0 && crown < 6 && Math.abs(x + 0.5) < 6) {
                const jag = crown < 3 || Math.abs((Math.abs(x + 0.5) % 5) - 0.5) < (6 - crown) * 0.42;
                if (jag)
                    ink = crown === 0 ? GOLD.o : x < 0 ? GOLD.Y : GOLD.G;
            }
            const red = gory(gore, x + 60, at - low, r < 6 ? 1.2 : 0.5);
            if (red)
                ink = red;
            // (What squirted up at it runs down.)
            if (wet > 0 && r < 9 * wet * (0.4 + noise(x >> 1, seed, 11)) && noise(x >> 1, seed, 12) < 0.8)
                ink = raw(ink, BLOOD[noise(x, r, 13) < 0.35 ? 0 : 1]);
            dot(ink, 12 + x, at);
        }
    }
}
const COINED = {bursts: 0.8, gone: 0.95, seconds: 3.7, leaves: 1.9, from: [12, GROUND - R]};
function makeCoined({design, pose, gore = 0, seed = 1}) {
    const now = {...pose, ...calm, freed: 0};
    return {seed, gore, held: spotsOf(design, {...now, frame: 'stand'}), up: spotsOf(design, {...now, frame: 'armsUp'})};
}
function drawCoined(dot, death, t) {
    const {seed, gore, held, up} = death;
    const u = t - COINED.bursts;
    // How low it is: onto his head, he holds against it, it gives way, and then not.
    const low = t < 0.24 ? -2 + 10 * late(part(t, 0.04, 0.24)) : t < 0.6
        ? 8 + 4 * fast(part(t, 0.34, 0.4)) + 2 * fast(part(t, 0.5, 0.56)) - (Math.floor(t * 40) % 2 ? 0 : 0.6)
        : t < 0.72 ? 14 - 5 * smooth(part(t, 0.6, 0.72)) : 9 + (GROUND - 1 - 9) * late(part(t, 0.72, COINED.bursts));
    if (u < 0) {
        // He gets lower, and wider.
        const k = within((GROUND - Math.max(8, low)) / 18, 0.08, 1);
        const shakes = t > 0.24 ? Math.floor(t * 34) % 2 : 0;
        const spread = 1 + 0.5 * (1 - k);
        for (const [x, y, colour, alpha = 1] of t < 0.12 ? held : up) {
            const at = y < 8 ? y : GROUND - (GROUND - y) * k;
            const px = Math.floor(12 + (x + 0.5 - 12) * spread);
            const open = k < 0.85 && noise(x >> 1, y >> 1, seed) < (1 - k) * 0.8;
            dot(open ? raw(colour, BLOOD[noise(x, y, 14) < 0.4 ? 0 : 1]) : colour, px + shakes, Math.floor(at),
                spread > 1.02 ? 2 : 1, 1, alpha);
        }
        die(dot, low, {gore, seed});
        for (const at of [0.38, 0.54])
            gush(dot, t - at, {seed: seed + at * 50, gore: gore * 0.5, x: 12, y: 14, wide: 20, up: 0.3, amount: 0.4,
                wall: at > 0.4, lasts: 1.6});
        // Under it, it gets dark.
        for (let x = -DIE; x < DIE; x++)
            dot([0, 0, 0], 12 + x, GROUND - 1, 1, 1, 0.5 * part(t, 0, 0.3));
        return;
    }
    // Down. Everything goes to the sides.
    const lifts = part(u, 0.42, 0.7);
    const jolt = u < 0.08 ? 1 : 0;
    if (t < 2.2) {
        for (const side of [-1, 1]) {
            gush(dot, u, {seed: seed + side, gore, x: 12 + side * 17, y: 23, wide: 4, up: 0.35, side: side * 0.95,
                amount: 0.85});
            // (In sheets, close to the ground.)
            for (let i = 0; i < 26 + gore * 8; i++) {
                const own = noise(i, seed + side, 15);
                const s = u - own * 0.05;
                const far = (60 + 190 * own) * s - 60 * s * s;
                const y = 23 - (50 * noise(i, seed, 16)) * s + 210 * s * s;
                if (s > 0 && y < GROUND)
                    dot(BLOOD[i % 3], 12 + side * (DIE + far), y, 3 - i % 2, 1);
            }
        }
    }
    if (u < 0.09) {
        dot(WHITE, 12 - DIE - 8, GROUND - 2, DIE * 2 + 16, 2, 1 - u / 0.09);
    }
    if (lifts < 1)
        die(dot, GROUND - 1 + jolt - 40 * lifts ** 1.6, {gore: Math.min(5, gore + 1), seed, wet: part(u, 0.02, 0.4)});
    if (lifts > 0) {
        // It drips off it.
        for (let i = 0; i < 7; i++) {
            const s = u - 0.45 - 0.05 * i;
            const from = GROUND - 1 - 40 * part(0.45 + 0.05 * i, 0.42, 0.7) ** 1.6;
            const y = from + 230 * s * s;
            if (s > 0 && y < GROUND)
                dot(BLOOD[i % 2], 12 + (noise(i, seed, 17) - 0.5) * 34, y, 1, 3);
        }
    }
    pool(dot, 12, Math.round((14 + gore * 3) * fast(part(u, 0, 0.4)) * (1 - 0.3 * part(t, 2.8, 3.5))),
        {seed, deep: gore > 2 ? 3 : 2, alpha: 1 - part(t, 3, 3.6)});
    if (t < COINED.leaves && u > 0.44) {
        // What lies there is a coin. It gets up.
        const stands = part(u, 0.72, 0.98);
        if (stands <= 0) {
            dot(GOLD.Y, 12 - R, GROUND - 2, R * 2, 1);
            dot(GOLD.o, 12 - R, GROUND - 1, R * 2, 1);
            for (let x = 0; x < R * 2; x += 2)
                dot(GOLD.G, 12 - R + x, GROUND - 1);
            for (let x = 0; x < 12; x++) {
                if (noise(x, seed, 18) < 0.7)
                    dot(BLOOD[x % 2], 12 - 6 + x, GROUND - 2);
            }
            dot(WHITE, 12 - R + Math.floor(R * 2 * part(u, 0.5, 0.7)), GROUND - 2, 2, 1);
        } else {
            const spin = stands < 1 ? Math.abs((stands * 5) % 2 - 1) : 0;
            coin(dot, 12, GROUND - R - 7 * Math.sin(stands * Math.PI), R, {turn: spin, gore: 1.4 + gore * 0.4, seed, t: 0});
        }
        sparks(dot, u - 0.7, {seed, count: 12, x: 12, y: 18, wide: 20, up: 40, out: 40, falls: 40, lasts: 0.6, late: 0.2,
            tint: GLINT});
    }
}

// ---- the coin waits -------------------------------------------------------------------------------------

const HOARD = {row: 6, room: 6, wide: 20, close: 16, tip: 6};
const drawHoard = (dot, reach) => {
    for (let i = 0; i * 5 < reach - 2; i++) {
        const x = -reach + 2 + i * 5 + Math.round(noise(i, 19));
        const tall = 1 + Math.floor(noise(i, 20) * 2.4);
        for (let k = 0; k < tall; k++)
            small(dot, x + (k % 2), GROUND + 1 - k * 2, i + k);
    }
};
function drawCoin(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null} = {}) {
    if (age < 0)
        return;
    // Now and then it turns once around itself.
    const s = (t + seed * 1.3) % 5.2;
    const spin = s < 0.8 ? Math.abs(((s / 0.8) * 4 + 1) % 2 - 1) : 0;
    const rocks = age < 0.7 ? Math.sin(age * 14) * 0.35 * (1 - age / 0.7) : 0;
    const shut = (Math.floor(t / 0.11) + seed * 13) % 57 < 2;
    coin(dot, x, GROUND - R + 1, R,
        {turn: s < 0.8 ? 1 - spin : 0, roll: rocks, eyes: base ?? null, gore: 1 + gore * 0.7, seed, shut, t});
    if (gore > 0)
        pool(dot, x, gore + 2, {seed, floor: GROUND + 1});
}

export const COIN = {
    lands: [12, GROUND], plan, draw,
    come: POURED, makeCome: makePoured, drawCome: drawPoured,
    die: COINED, makeDeath: makeCoined, drawDeath: drawCoined,
    place: HOARD, seatY: GROUND - R + 1, drawPlace: drawHoard, drawSign: drawCoin,
};
