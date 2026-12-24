// SPDX-License-Identifier: GPL-3.0-or-later

/* What deaths do to the desert nomad, by level (see levels.js):
 *   1   its eyes turn blue, and glow
 *   2   sand whirls around it
 *   3   a worm has come up behind it, and the whirl is a storm
 *
 * sprites.js paints it: behind() before the body, front() after the hood,
 * and the eyes in EYES. x is measured from the left edge of the body, y from
 * the top of the picture; the feet are on the row above y = 26. Sand and worm
 * stay on the ground while it hops.
 */
import {FLOOR, noise} from './painter.js';
import {Sheet, kept, through} from './scenery.js';

const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const SAND = ['#fbe3a6', '#e3b974', '#b98a52', '#7d5836'].map(hex);

// The upper and the lower half of an eye, and the light around it.
export const EYES = {upper: hex('#c4f2ff'), lower: hex('#3fa9ff'), glow: hex('#2f7dff')};

// How much room it needs to the left and to the right of the body.
export const REACH = [[0, 0], [0, 0], [10, 8], [17, 11]];

// ---- the worm ------------------------------------------------------------------

const HIDE = {A: '#e9bd86', B: '#c48f5c', C: '#8f603d', D: '#573723', m: '#7d1f1c', M: '#2a0a0c', T: '#fff6dc'};
const INK = Object.fromEntries(Object.entries(HIDE).map(([letter, colour]) => [letter, hex(colour)]));

// A thick line with rings: thick(u) is half of its width, u from 0 to 1.
function hide(sheet, points, thick) {
    const line = through(points, 30);
    let way = 0;
    line.forEach(([x, y], i) => {
        const [nx, ny] = line[Math.min(line.length - 1, i + 1)];
        const [px, py] = line[Math.max(0, i - 1)];
        const [dx, dy] = [nx - px, ny - py];
        const long = Math.hypot(dx, dy) || 1;
        way += long / 2;
        const seam = way % 4 < 1.1;
        const half = thick(i / (line.length - 1));
        for (let v = -half; v <= half; v += 0.4) {
            // (The light falls from the upper left.)
            const lit = (dy - dx) / long * v / half * 0.7;
            const shade = (lit > 0.3 ? 0 : lit > -0.25 ? 1 : 2) + (seam ? 1 : 0);
            sheet.set(Math.floor(x - dy / long * v), Math.floor(y + dx / long * v), 'ABCD'[shade]);
        }
    });
}

// sway: -2 to 2, how far its head leans; open: 0 to 2, how wide its mouth is.
const worm = kept((sway, open) => {
    const sheet = new Sheet(REACH[3][0]);
    const [x, y] = [-7.5 + sway * 0.6, 7.5 + Math.abs(sway) * 0.3];
    hide(sheet, [[-9, 30], [-12, 21], [-11.5, 13], [x - 1, y + 1]], u => 4 - 0.5 * Math.abs(u - 0.7));
    // Its back comes out of the sand once more on the other side.
    hide(sheet, [[24.5, 30], [26.5, 21.5 - sway * 0.3], [30.5, 21.5 - sway * 0.3], [33, 30]], () => 2.4);
    // A round mouth with teeth all around.
    const wide = [3.6, 4.5, 5.2][open];
    sheet.round(x + 0.5, y, (r, w) => {
        if (r > wide + 1.1)
            return null;
        if (r > wide)
            return w > 100 && w < 260 ? 'C' : 'A';
        if (r > wide - 1.7)
            return Math.floor(w / 30) % 2 ? 'T' : 'm';
        return r > wide - 2.6 ? 'm' : 'M';
    });
    return sheet.layer();
});

// ---- the sand --------------------------------------------------------------------

// Grains on their way around it: the front half of a ring is in front of it.
function whirl(add, level, time, lively, inFront) {
    const many = [0, 0, 34, 56][level];
    for (let i = 0; i < many; i++) {
        const high = noise(i, 3) ** 1.4;
        const wide = (level > 2 ? 23 : 18) - high * 4 + noise(i, 5) * 2;
        const at = noise(i, 7) + time * [0.006, 0.026, 0.045][lively] * (1.2 - high * 0.4);
        const w = at * 2 * Math.PI;
        if (Math.sin(w) > 0 !== inFront)
            continue;
        const x = Math.round(11.5 + Math.cos(w) * wide);
        const y = Math.round(23.5 - high * 17 + Math.sin(w) * 2.4);
        // (Nothing flies across its face.)
        if (inFront && y < 19 && x > 2 && x < 21)
            continue;
        const long = i % 3 === 0 ? 3 : 2;
        const left = -REACH[level][0];
        const right = 24 + REACH[level][1];
        const from = Math.max(left, x - (long >> 1));
        const to = Math.min(right, x - (long >> 1) + long);
        if (to > from && y >= 0 && y < FLOOR)
            add(from, y, to - from, 1, SAND[(inFront ? 0 : 1) + i % 2], inFront ? 0.95 : 0.8);
    }
}

// What lies at its feet: [from, to] in every row, from the ground up.
const HEAPS = [
    [], [],
    [[[-8, 4], [20, 31]], [[-5, 2], [22, 28]], [[-2, 0], [24, 26]]],
    [[[-17, 5], [19, 34]], [[-15, 3], [21, 33]], [[-13, -5], [23, 31]], [[-12, -8], [25, 28]]],
];
function heaps(add, level) {
    HEAPS[level].forEach((rows, up) => rows.forEach(([from, to]) => {
        for (let x = from; x < to; x++)
            add(x, FLOOR - 1 - up, 1, 1, SAND[up === HEAPS[level].length - 1 || x === from ? 0 : 1 + (noise(x, up) < 0.35)]);
    }));
}

const livelyOf = pose => pose.kills || pose.calls ? 2 : pose.busy ? 1 : 0;

export function behind(add, level, pose) {
    if (level < 2)
        return;
    const lively = livelyOf(pose);
    const time = pose.time ?? 0;
    if (level > 2) {
        const sway = Math.round(2 * Math.sin(time * [0.05, 0.22, 0.4][lively]));
        const open = lively === 2 ? 2 : lively ? 1 + Math.round(Math.sin(time * 0.5)) : 0;
        for (const [letter, spots] of worm(sway, open)) {
            for (let i = 0; i < spots.length; i += 4)
                add(spots[i], spots[i + 1], spots[i + 2], spots[i + 3], INK[letter]);
        }
    }
    whirl(add, level, time, lively, false);
    heaps(add, level);
}

export function front(add, level, pose) {
    if (level > 1)
        whirl(add, level, pose.time ?? 0, livelyOf(pose), true);
}
