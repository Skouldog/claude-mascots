// SPDX-License-Identifier: GPL-3.0-or-later

/* The people of the shadow king: his prisoners. They are no characters and
 * wear nothing: each is the usual mascot, with blood on it, held by vines full
 * of thorns that grow out of the ground.
 *
 * The vines do more than hold him (see flow.js for when):
 *
 *   they grow       pose.grown   0 nothing is there yet, 1 they hold him
 *   he walks        pose.bound   the same for what is around his body, if that
 *                   is not the same: when he has to go to the corner they let
 *                   go of the ground, and only this goes with him
 *   the others      pose.drag    move up, and the vines drag him along: -1 to
 *                   the left, 1 to the right
 *   they crush him  pose.crush   0 they hold him, 1 nothing is left of him.
 *                   Below 0 they spring open again (see crush.js)
 *   blood on them   pose.gore    how many they have killed so far: 0 to 5
 *
 * To keep it that way: dull, dark colours, no bright edges, nothing that
 * shines, nothing straight; the face stays free for as long as he lives, and
 * most of the body. The colour of the chat is on the raven and not on the
 * vines.
 *
 * (See court.js for what a costume is made of. More of it here:
 *   stains   blood on its body, as in a design: [column, row, shade]
 *   drips    where it drips from, and `puddle`: see dripParts in sprites.js
 *   pulls(c) how far it is dragged to the side just now)
 */
import {BLOOD, noise, palette, part, within} from './painter.js';

// ---- to draw something that has grown ----------------------------------------

// A soft line through all the points.
export function through(points, steps = 12) {
    const at = i => points[Math.max(0, Math.min(points.length - 1, i))];
    const line = [];
    for (let i = 0; i < points.length - 1; i++) {
        const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        for (let k = 0; k < steps; k++) {
            const t = k / steps;
            line.push([0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t +
                (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t +
                (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3)));
        }
    }
    return [...line, points.at(-1)];
}

/* A strand along the points, with a rough edge.
 *   wide(u)            how thick it is; u: 0 at its start, 1 at its end
 *   tone(x, y, m, u)   the colour there, or null for a hole; m: 0 at the edge,
 *                      1 in the middle
 */
export function strand(c, points, wide, tone, {rough = 1, seed = 1, to = 'head'} = {}) {
    const line = through(points);
    const squares = new Map();
    line.forEach(([px, py], i) => {
        const u = i / (line.length - 1);
        const half = wide(u) / 2;
        for (let x = Math.floor(px - half - 1); x <= px + half + 1; x++) {
            for (let y = Math.floor(py - half - 1); y <= py + half + 1; y++) {
                const m = 1 - Math.hypot(x + 0.5 - px, y + 0.5 - py) /
                    (half + (noise(x, y, seed) - 0.5) * rough + 0.01);
                const key = x * 1000 + y;
                if (m > 0 && !(squares.get(key)?.[2] >= m))
                    squares.set(key, [x, y, m, u]);
            }
        }
    });
    for (const [x, y, m, u] of squares.values()) {
        const paint = tone(x, y, m, u);
        if (paint)
            c.dot(paint, x, y, 1, 1, 1, to);
    }
}

// ---- wood ----------------------------------------------------------------------

// Dead wood, for the branch (see branch.js), and the vines.
const ROOTS = palette({a: '#4a3527', b: '#35261c', c: '#241a14', m: '#2f3323'});
export const bark = seed => (x, y) => {
    const kind = noise(x, y >> 1, seed);
    return kind < 0.22 ? ROOTS.a : kind < 0.6 ? ROOTS.b : kind < 0.93 ? ROOTS.c : ROOTS.m;
};
export const THORN = palette({a: '#46503a', b: '#333b2b', c: '#23291f', t: '#5f5a45', r: '#4a1f1d'});
const vine = seed => (x, y) => {
    const kind = noise(x, y, seed);
    return kind < 0.28 ? THORN.a : kind < 0.72 ? THORN.b : THORN.c;
};

// ---- wounds ------------------------------------------------------------------

// Cuts: slanted, with blood that ran out of them: [x, y, how long, how far
// it ran].
function cuts(c, list) {
    for (const [x, y, long, run = 2] of list) {
        for (let i = 0; i < long; i++) {
            c.dot(BLOOD[2], x + i, y + i);
            c.dot(BLOOD[0], x + i + 1, y + i);
        }
        c.dot(BLOOD[1], x + long - 1, y + long, 1, run);
    }
}

const STAINS = [
    [2, 5, 0], [3, 5, 1], [4, 4, 0], [5, 4, 0], [6, 4, 1], [7, 4, 0], [9, 2, 1], [9, 1, 0],
    [3, 6, 2], [0, 4, 0], [8, 1, 2], [2, 7, 1], [11, 4, 1], [5, 1, 1], [8, 5, 0],
];

// ---- blood on the vines --------------------------------------------------------

// So much of them is red after so many deaths. It never gets bright: it dries.
const RED = [0, 0.13, 0.24, 0.36, 0.5, 0.66];
const goreOf = c => within(Math.round(c.pose.gore ?? 0), 0, 5);
function gory(c, x, y, colour) {
    const red = RED[goreOf(c)];
    // (In clots, and most of it near the middle, where he was.)
    const near = 1 - Math.min(1, Math.abs(x - 12) / 34);
    if (!red || noise(x >> 1, y >> 1, 61) >= red * (0.55 + 0.75 * near))
        return colour;
    return BLOOD[noise(x, y, 62) < 0.34 ? 1 : 2];
}

// ---- how they grow -------------------------------------------------------------

// How far those that come out of the ground have grown, and those around him.
const outOf = c => c.pose.grown ?? 1;
const around = c => c.pose.bound ?? c.pose.grown ?? 1;

const ROOM = 13;                // so far they reach to each side of his body

// A strand that has grown so far (`g`, 0 to 1). It is thin where it grows.
function shoot(c, g, points, wide, tone, how = {}) {
    if (g <= 0)
        return;
    const own = (x, y, m, u) => {
        // (There is no room for more: see `left` and `right`. When they crush
        // him, there is: see crush.js.)
        const colour = !c.pose.crush && (x < -ROOM || x >= 24 + ROOM) ? null : tone(x, y, m, u);
        return colour && gory(c, x, y, colour);
    };
    if (g >= 1) {
        strand(c, points, wide, own, how);
    } else {
        strand(c, points, u => Math.min(wide(u), 0.7 + Math.max(0, g - u) * 9),
            (x, y, m, u) => (u > g ? null : own(x, y, m, u)), how);
    }
}
// Thorns, [x, y, which way it points], and leaves, [x, y]: they come last,
// one after the other.
function spikes(c, g, list, to = 'head') {
    list.forEach(([x, y, dx, dy], i) => {
        const here = g * (list.length + 1) - i;
        if (here > 0.2)
            c.dot(gory(c, x, y, THORN.b), x, y, 1, 1, 1, to);
        if (here > 1)
            c.dot(gory(c, x + dx, y + dy, THORN.t), x + dx, y + dy, 1, 1, 1, to);
    });
}
function foliage(c, g, list, to = 'head') {
    list.forEach(([x, y], i) => {
        const here = g * (list.length + 1) - i;
        for (const [dx, dy] of here > 1 ? [[0, 0], [1, 0], [1, 1]] : here > 0.4 ? [[0, 0]] : [])
            c.dot(THORN.r, x + dx, y + dy, 1, 1, 1, to);
    });
}

// ---- how they crush ------------------------------------------------------------

/* Where a spot goes while they crush him: the higher it is, the further it
 * leans in, until they have closed over him like a fist. When it is over
 * they spring open. */
const closes = c => {
    const q = c.pose.crush ?? 0;
    return ([x, y]) => {
        const high = within((26 - y) / 16, 0, 1);
        return q >= 0 ? [12 + (x - 12) * (1 - 0.78 * q * high), y + 1.5 * q * high]
            : [12 + (x - 12) * (1 - 0.32 * q * high), y - 3 * q * high];
    };
};
// What is around his body gets as narrow as he does.
const narrows = c => {
    const q = c.pose.crush ?? 0;
    return ([x, y]) => [12 + (x - 12) * (q >= 0 ? 1 - 0.5 * q : 1 - 0.7 * q), q >= 0 ? y : y - 5 * q];
};
/* The new ones that shoot up while they crush him, and close over him:
 * [points, how wide, when it begins (of `crush`)]. */
const FISTS = [
    [[[-7, 27], [-5, 21], [2, 18], [10, 19], [17, 18], [22, 21]], 3.0, 0.02],
    [[[32, 27], [29, 21], [22, 19], [14, 21], [7, 19], [2, 21]], 3.0, 0.12],
    [[[-4, 27], [-6, 17], [-1, 11], [7, 11], [15, 14], [21, 18]], 3.0, 0.46],
    [[[29, 27], [30, 16], [24, 9], [15, 8], [8, 12], [3, 17]], 3.0, 0.54],
];
// (And their thorns: of the first two, and of the last two.)
const FIST_SPIKES = [
    [[4, 17, 0, -1], [13, 17, 0, -1], [20, 17, 1, -1], [9, 21, 0, 1]],
    [[-2, 12, -1, -1], [8, 9, 0, -1], [17, 7, 0, -1], [27, 12, 1, -1]],
];
function fists(c) {
    const q = c.pose.crush ?? 0;
    if (!q)
        return;
    const at = narrows(c);
    FISTS.forEach(([points, wide, from], i) => {
        const g = Math.min(outOf(c), q > 0 ? part(q, from, from + 0.42) : 1);
        shoot(c, g, points.map(at), u => wide - 1.1 * u, vine(20 + i), {rough: 0.6, seed: 30 + i, to: 'ground'});
    });
    if (q < 0)
        return;
    FIST_SPIKES.forEach((list, i) => spikes(c, Math.min(outOf(c), part(q, 0.3 + 0.45 * i, 0.42 + 0.5 * i)),
        list.map(([x, y, ...way]) => [...at([x, y]).map(Math.round), ...way]), 'ground'));
}

// (While they drag him along, what is on the ground lags behind.)
const lags = c => ([x, y]) => [x - (c.pose.drag ?? 0) * within((y - 12) / 14, 0, 1) * 7, y];

/* How he works: he is made to. He throws himself to one side and up goes that
 * arm, the vines yank him back, then to the other side. It has to be seen at
 * a glance at the size of the bar, so all of it moves: his body two pixels to
 * each side, his arms up and down, and the vines against him.
 * One round is six steps, two thirds of a second. */
const ROUND = {
    frame: ['workA', 'workA', 'stand', 'workB', 'workB', 'stand'],
    aside: [-1, -2, 0, 1, 2, 0],
    yank: [0, 0, 2, 0, 0, 2],       // the vines pull tight
    left: [2, 3, -1, -3, -2, 0],    // their ends lash about
    right: [-3, -2, 0, 2, 3, -1],
};
const beat = (c, what) => (c.busy && !c.pose.crush ? ROUND[what][c.step % 6] : 0);

// Blood drops off them, from the third death on: [x, y, every, offset].
function runs(c, list) {
    const gore = goreOf(c);
    if (gore < 3 || outOf(c) < 1 || c.pose.crush)
        return;
    list.slice(0, gore - 1).forEach(([x, y, every, offset]) => {
        const step = (c.step + offset) % every;
        const fallen = Math.max(0, step - 3);
        const down = y + 1 + fallen * (fallen + 1) / 2;
        if (step < 3)
            c.dot(BLOOD[1], x, y + 1, 1, 1, 1, 'ground');
        else if (down < 25)
            c.dot(BLOOD[1], x, down, 1, 1, 1, 'ground');
    });
}

// ---- all of it -----------------------------------------------------------------

// What is slow and small, like breathing: -1 to 1.
const breath = (c, slow) => Math.sin(c.t * 1.6 / slow);

export const vines = {
    left: ROOM, right: ROOM, hops: 0.35, tone: [0, 0, 0], dim: () => 0, stains: STAINS,
    drips: [{col: 0, half: 1, every: 24, offset: 3}, {col: 5, half: 0, every: 31, offset: 14}],
    puddle: [[4, 15]],
    frame: pose => (pose.busy && pose.frame.startsWith('work') ? ROUND.frame[Math.floor(pose.time ?? 0) % 6] : null),
    // (When he needs you he tugs at them, and is pulled back.)
    pulls: c => (c.calls ? [0, 0, -1, -1, 0, 0, 1, 0][c.step % 8] : beat(c, 'aside')),
    // What comes out of the ground to his left and right.
    behind(c) {
        const near = c.calls ? 2 : beat(c, 'yank');
        const s = breath(c, 1.5) * 0.9 + beat(c, 'left'), r = breath(c, 1.5) * 0.9 - beat(c, 'right');
        const g = outOf(c), at = closes(c), lag = lags(c), wide = u => 2.6 - 1.4 * u;
        const to = 'ground', move = p => lag(at(p));
        const side = part(g, 0, 0.72);
        shoot(c, side, [[2, 26], [-4 + near, 24], [-7 + near, 18], [-4 + near, 12], [-7 + s + near, 8], [-10 + s + near, 10], [-9 + near, 13]].map(move), wide, vine(1), {rough: 0.6, to});
        shoot(c, part(g, 0.08, 0.8), [[22, 26], [29 - near, 24], [31 - near, 18], [27 - near, 13], [30 - r - near, 7], [34 - r - near, 8], [33 - near, 12]].map(move), wide, vine(2), {rough: 0.6, to});
        const on = list => list.map(([x, y, ...way]) => [...move([x, y]).map(Math.round), ...way]);
        spikes(c, part(g, 0.4, 0.95), on([[-6 + near, 22, -1, -1], [-8 + near, 17, -1, 0], [-3 + near, 15, 1, -1], [-6 + near, 12, -1, -1], [-7 + near, 7, 0, -1]]), to);
        spikes(c, part(g, 0.45, 1), on([[31 - near, 22, 1, -1], [32 - near, 17, 1, 0], [27 - near, 16, -1, -1], [29 - near, 11, 1, -1], [31 - near, 6, 0, -1]]), to);
        foliage(c, part(g, 0.6, 1), on([[-10 + near, 20], [33 - near, 20], [-5 + near, 9]]), to);
        runs(c, [[-8, 12, 31, 4], [32, 10, 37, 19], [-3, 14, 29, 12], [28, 14, 43, 30]]);
    },
    // What is around his body.
    front(c) {
        const up = c.calls || beat(c, 'yank') ? 1 : 0, g = around(c), at = narrows(c);
        shoot(c, part(g, 0.45, 0.95), [[-3, 24], [3, 21 - up], [9, 19 - up], [15, 21 - up], [21, 19 - up], [26, 15 - up]].map(at), () => 2, vine(3), {rough: 0.5});
        shoot(c, part(g, 0.55, 1), [[2, 17], [6, 20 - up], [12, 21 - up], [18, 18 - up], [22, 21]].map(at), () => 1.6, vine(4), {rough: 0.5});
        const on = list => list.map(([x, y, ...way]) => [...at([x, y]).map(Math.round), ...way]);
        spikes(c, part(g, 0.75, 1), on([
            [5, 18 - up, 0, -1], [9, 17 - up, 0, -1], [14, 18 - up, 1, -1], [19, 16 - up, 0, -1],
            [8, 22, 0, 1], [16, 22, 0, 1], [2, 22, -1, 0],
        ]));
        foliage(c, part(g, 0.9, 1), [[12, 22]]);
        // (Where they dig in, he bleeds.)
        if (g >= 0.95 && !c.pose.crush) {
            for (const [x, y, shade, w, h] of [[9, 18, 0, 1, 2], [14, 19, 0, 1, 2], [5, 19, 1, 1, 2], [19, 17, 0, 1, 3], [16, 23, 1, 1, 1]])
                c.dot(BLOOD[shade], x, y, w, h);
            cuts(c, [[8, 16, 1, 1], [17, 16, 1, 1]]);
        }
        fists(c);
    },
};
