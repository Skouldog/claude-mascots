// SPDX-License-Identifier: GPL-3.0-or-later

/* What the places of the kings are made with (kingplaces.js), on top of
 * placekit.js.
 */
import {hex, within} from './painter.js';
import {GROUND, chance, hills, mix, shade, step} from './placekit.js';

export {GROUND, chance, hex, hills, mix, shade, step, within};
export const WIDTH = 96;
export const ramp = list => list.split(' ').map(hex);
export const ramps = lists => lists.map(ramp);
const soft = u => u * u * (3 - 2 * u);
export const mod = (a, n) => ((a % n) + n) % n;

// A line of single pixels.
export function line(b, x0, y0, x1, y1, colour, alpha = 1) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++)
        b.dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, typeof colour === 'function' ? colour(i / n) : colour, alpha);
}

// A soft line through all the points: [[x, y], ...].
export function through(points, steps = 14) {
    const at = i => points[within(i, 0, points.length - 1)];
    const all = [];
    for (let i = 0; i < points.length - 1; i++) {
        const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        for (let k = 0; k < steps; k++) {
            const t = k / steps;
            all.push([0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t +
                (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t +
                (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3)));
        }
    }
    return [...all, points.at(-1)];
}

/* A thick line through the points: a root, a rib, a chain, a neck.
 *   wide(u)         how thick it is, u: 0 at its start, 1 at its end
 *   colour(q, u, x, y)   q: -1 at the edge where the light falls on it (up and
 *                   to the left), 1 at the other one; null leaves a hole */
export function strand(b, points, wide, colour) {
    const way = through(points);
    const spots = new Map();
    way.forEach(([px, py], i) => {
        const u = i / (way.length - 1);
        const half = Math.max(0.5, wide(u) / 2);
        for (let y = Math.floor(py - half); y <= py + half; y++) {
            for (let x = Math.floor(px - half); x <= px + half; x++) {
                const [dx, dy] = [x + 0.5 - px, y + 0.5 - py];
                const far = Math.hypot(dx, dy) / half;
                const key = y * 512 + x;
                if (far <= 1.02 && !(spots.get(key)?.[0] <= far))
                    spots.set(key, [far, x, y, (dx + dy) / half / 1.4, u]);
            }
        }
    });
    for (const [, x, y, q, u] of spots.values()) {
        const c = colour(q, u, x, y);
        if (c)
            b.dot(x, y, c.slice(0, 3), c[3]);
    }
}

// Light around something, in a few steps, woven so that it is no stain.
// `hollow`: so far out from the middle nothing of it is seen.
export function glow(b, x, y, radius, colour, alpha, hollow = 0) {
    b.disc(x, y, radius, (i, j, out) => {
        if (out * radius < hollow)
            return null;
        const bright = Math.floor((1 - out) * 5 + ((i + j) & 1) * 0.5) / 5;
        return bright > 0 ? [...colour, bright * alpha] : null;
    });
}

/* A flame that stands on (x, y).
 *   high, wide   how big it is
 *   heat         its colours, from the inside to the tips */
export function flame(b, x, y, high, wide, time, heat, seed = 0) {
    if (high < 1)
        return;
    const tall = high * (0.86 + 0.2 * Math.sin(time * 1.1 + seed * 2.4) + 0.12 * Math.sin(time * 2.3 + seed));
    for (let j = 0; j < tall; j++) {
        const u = j / tall;
        const half = wide / 2 * (u < 0.25 ? 0.75 + u : (1 - u) ** 0.75 * 1.24);
        const lean = Math.sin(time * 0.9 + j * 0.5 + seed) * u * wide * 0.22;
        for (let i = -Math.round(half); i <= Math.round(half); i++) {
            const v = u * 0.75 + Math.abs(i) / (half + 0.6) * 0.42 + (chance(i + seed, j - Math.floor(time * 1.5), 3) - 0.5) * 0.18;
            b.dot(x + i + lean, y - j, step(heat, v * heat.length - 0.4));
        }
    }
}

// A spot that glints. `how` strong: 0 to 1, `dim`: how solid its rays are while
// that is little.
const WHITE = [1, 1, 1];
export function glint(b, x, y, how, dim = 0.3) {
    b.dot(x, y, WHITE);
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        b.dot(x + i, y + j, WHITE, how > 0.5 ? 0.85 : dim);
    for (const [i, j] of how > 0.8 ? [[2, 0], [-2, 0], [0, 2], [0, -2]] : [])
        b.dot(x + i, y + j, WHITE, 0.4);
}

// Sparks, embers, motes, ash: `rises` below 0 they fall. Each has its way
// again and again: x from `from` to `to`, y from `low` up over `high`.
export function specks(b, count, {time, from = 0, to = WIDTH, low = GROUND, high = 30, rises = 0.6, sways = 2, colours, alpha = 0.95, seed = 1}) {
    for (let i = 0; i < count; i++) {
        const own = 0.6 + 0.8 * chance(i, seed, 1);
        const way = mod(chance(i, seed, 2) * high + time * Math.abs(rises) * own, high);
        const u = way / high;
        const x = from + chance(i, seed + Math.floor((chance(i, seed, 2) * high + time * Math.abs(rises) * own) / high), 3) * (to - from) +
            Math.sin(time * 0.12 + i * 1.7) * sways;
        b.dot(x, rises > 0 ? low - way : low - high + way, colours[i % colours.length], alpha * Math.min(1, u * 5, (1 - u) * 3));
    }
}

/* A wall behind all of it, that is lost in the dark at the sides and at the
 * top, so that it is no box. `colour(x, y)` */
export function wall(b, colour, {side = 9, top = 4, alpha = 1, to = GROUND} = {}) {
    for (let y = 0; y < to; y++) {
        for (let x = 0; x < b.width; x++) {
            const edge = soft(within((Math.min(x, b.width - 1 - x) + 1.5) / side, 0, 1));
            const down = 0.2 + 0.8 * within((y + 1) / top, 0, 1);
            const c = colour(x, y);
            if (c)
                b.dot(x, y, c, Math.round(edge * down * alpha * 8) / 8);
        }
    }
}

// Stones of a wall: [how light it is, true between two stones].
export function masonry(x, y, long = 8, high = 4, k = 0) {
    const row = Math.floor(y / high);
    const along = x + (row % 2) * (long >> 1);
    const gap = mod(y, high) === high - 1 || mod(along, long) === long - 1;
    return [chance(Math.floor(along / long), row, k), gap];
}

// A small bird, for flocks far away and near. It beats its wings.
const FLIES = [
    ['l.....l', 'll...ll', '.lkkkl.', '..kkek.', '...k...'],
    ['.......', '.......', 'llkkkll', '..kkek.', '...k...'],
    ['.......', '..kkk..', '.lkkek.', 'll.k.ll', 'l.....l'],
    ['.......', '.......', 'llkkkll', '..kkek.', '...k...'],
];
export function bird(b, x, y, beat, colours, left = false) {
    const rows = FLIES[mod(Math.floor(beat), 4)];
    b.art(left ? rows.map(r => [...r].reverse().join('')) : rows, colours, Math.round(x) - 3, Math.round(y) - 2);
}
