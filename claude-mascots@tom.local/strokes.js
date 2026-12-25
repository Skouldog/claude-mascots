// SPDX-License-Identifier: GPL-3.0-or-later

/* Shapes made of squares: blades, bones, discs, lines and clouds, for what the
 * kings do to their people (see prisoners.js and ways.js). None of it knows what
 * a mascot looks like.
 *
 * `dot(colour, x, y, w, h, alpha)` paints one square, everywhere.
 */
import {noise, smooth, within} from './painter.js';

export const TAU = Math.PI * 2;
export const WHITE = [1, 1, 1];
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// From 0 to 1, fast at first, or only at the end.
export const fast = s => 1 - (1 - s) ** 3;
export const late = s => s ** 3;
export const pick = (list, v) => list[within(Math.floor(v * list.length), 0, list.length - 1)];

// Soft chance: like noise(), but what is near each other is alike.
export function cloud(x, y, k = 0) {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [smooth(x - i), smooth(y - j)];
    const at = (a, b) => noise(a, b, k);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

// The same, moved to another place.
export const moved = (dot, x, y) => (c, a, b, w, h, alpha) => dot(c, a + x, b + y, w, h, alpha);

// A picture made of letters.
export function art(dot, rows, ink, x, y, {mirrored = false, alpha = 1, chat = null} = {}) {
    rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            const colour = chat?.[row[c]] ?? ink[row[c]];
            if (colour)
                dot(colour, x + (mirrored ? row.length - 1 - c : c), y + r, 1, 1, alpha);
        }
    });
}

// A line of squares.
export function line(x0, y0, x1, y1, each) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++)
        each(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), i / n);
}

// Every square of a disc: each(x, y, dx, dy, d).
export function disc(cx, cy, r, each) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
            const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
            const d = Math.hypot(dx, dy);
            if (d <= r)
                each(x, y, dx, dy, d);
        }
    }
}

/* A blade, a crystal, a thorn: from its foot to its tip, w wide.
 *   ink(q, u, x, y)   its colour, or null. q: across it, -1 to 1 (the lit side
 *                     is -1), u: along it, 0 to 1
 *   belly             where it is widest (0: at its foot)
 */
export function blade(dot, bx, by, tx, ty, w, ink, belly = 0) {
    const [dx, dy] = [tx - bx, ty - by];
    const long = Math.hypot(dx, dy) || 1;
    for (let y = Math.floor(Math.min(by, ty) - w); y <= Math.max(by, ty) + w; y++) {
        for (let x = Math.floor(Math.min(bx, tx) - w); x <= Math.max(bx, tx) + w; x++) {
            const [px, py] = [x + 0.5 - bx, y + 0.5 - by];
            const u = (px * dx + py * dy) / long / long;
            const s = (px * -dy + py * dx) / long * (dx >= dy ? 1 : -1);
            if (u < 0 || u > 1)
                continue;
            const half = w / 2 * (u < belly ? 0.25 + 0.75 * u / belly : (1 - u) / (1 - belly)) + 0.2;
            if (Math.abs(s) > half)
                continue;
            const colour = ink(s / half, u, x, y);
            if (colour)
                dot(colour, x, y);
        }
    }
}

/* Something that has grown: a strand along the points (a soft line through all
 * of them).
 *   wide(u)            how thick it is there; u: 0 at its start, 1 at its end
 *   ink(m, u, lit, x, y)   its colour, or null. m: 0 at the edge, 1 in the
 *                      middle; lit: above 0 on the side the light comes from
 *   upto               so far it has grown
 */
export function limb(dot, points, wide, ink, {upto = 1, steps = 10} = {}) {
    const at = i => points[within(i, 0, points.length - 1)];
    const seen = new Map();
    const n = (points.length - 1) * steps;
    for (let i = 0; i <= n * upto; i++) {
        const k = Math.min(points.length - 2, Math.floor(i / steps)), t = i / steps - k;
        const [a, b, d, e] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
        const [px, py] = [0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t
            + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3));
        const u = i / n, half = wide(u) / 2;
        for (let x = Math.floor(px - half); x <= px + half; x++) {
            for (let y = Math.floor(py - half); y <= py + half; y++) {
                const [dx, dy] = [x + 0.5 - px, y + 0.5 - py];
                const m = 1 - Math.hypot(dx, dy) / (half + 0.35);
                const key = x * 1000 + y;
                if (m > 0 && !(seen.get(key)?.[2] >= m))
                    seen.set(key, [x, y, m, u, -(dx + dy) / (half + 0.35)]);
            }
        }
    }
    for (const [x, y, m, u, lit] of seen.values()) {
        const colour = ink(m, u, lit, x, y);
        if (colour)
            dot(colour, x, y);
    }
}
