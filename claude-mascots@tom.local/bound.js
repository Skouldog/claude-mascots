// SPDX-License-Identifier: GPL-3.0-or-later

/* The people of the shadow king: his prisoners. They are no characters and
 * wear nothing: each is the usual mascot, with blood on it, and only what
 * holds it differs: smoke, pitch, cloth, roots, cobwebs or thorns.
 *
 * What holds them shows what they do:
 *   it works       it holds the mascot, and moves a little
 *   it needs you   it pulls tight, and the mascot tugs at it
 *   it is done     it comes loose and is gone. The wounds stay.
 *
 * To keep it that way: dull, dark colours, no bright edges, nothing that
 * shines, nothing straight; the face stays free, and most of the body. The
 * colour of the chat is on the raven and not on the shadow.
 *
 * (See court.js for what a costume is made of. More of it here:
 *   stains   blood on its body, as in a design: [column, row, shade]
 *   drips    where it drips from, and `puddle`: see dripParts in sprites.js
 *   pulls(c) how far it is dragged to the side just now)
 */
import {BLOOD, FLOOR, noise, palette} from './painter.js';

// ---- to draw something that has grown ----------------------------------------

// One square of what holds it. When it comes loose, what is around the body
// slips down and falls apart, and what is on the ground sinks into it.
function put(c, colour, x, y, alpha = 1, to = 'head') {
    if (c.loose >= 1 || noise(Math.round(x), Math.round(y), 77) < c.loose * 0.9)
        return;
    c.dot(colour, x, y + Math.round(c.loose * (to === 'ground' ? 12 : 5)), 1, 1, alpha, to);
}

// A soft line through all the points.
function through(points, steps = 12) {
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
 *   tone(x, y, m, u)   the colour there, or [colour, alpha], or null for a
 *                      hole; m: 0 at the edge, 1 in the middle
 */
function strand(c, points, wide, tone, {rough = 1, seed = 1, to = 'head'} = {}) {
    if (c.loose >= 1)
        return;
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
            put(c, ...typeof paint[0] === 'number' ? [paint, x, y, 1] : [paint[0], x, y, paint[1]], to);
    }
}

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
// Blood on what holds it: [x, y, shade, w, h].
function wet(c, list) {
    for (const [x, y, shade, w = 2, h = 1] of c.held ? list : [])
        c.dot(BLOOD[shade], x, y, w, h);
}

const STAINS = [
    [2, 5, 0], [3, 5, 1], [4, 4, 0], [5, 4, 0], [6, 4, 1], [7, 4, 0], [9, 2, 1], [9, 1, 0],
    [3, 6, 2], [0, 4, 0], [8, 1, 2], [2, 7, 1], [11, 4, 1], [5, 1, 1], [8, 5, 0],
];

// What all of them have in common.
const bond = (behind, front, more = {}) => ({
    left: 10, right: 10, hops: 0.35, tone: [0, 0, 0], dim: () => 0, behind, front, stains: STAINS,
    drips: [{col: 0, half: 1, every: 24, offset: 3}, {col: 5, half: 0, every: 31, offset: 14}],
    puddle: [[4, 15]],
    // It tugs, and is pulled back.
    pulls: c => (c.calls ? [0, 0, -1, -1, 0, 0, 1, 0][c.step % 8] : 0),
    ...more,
});
// What is slow and small, like breathing: -1 to 1.
const breath = (c, slow = 1, from = 0) => Math.sin(c.t * 1.6 / slow + from);

// ---- smoke -------------------------------------------------------------------

const SMOKE = palette({a: '#4a3a5a', b: '#332641', c: '#21182c'});
// It frays, and is gone at its upper end.
const wisp = (c, seed) => (x, y, m, u) => {
    const kind = noise(x >> 1, y + (c.step >> 2), seed);
    const thin = Math.max(0, u - 0.35) / 0.65;
    if (noise(x, y + (c.step >> 1), seed + 3) < thin * 0.75)
        return null;
    return [kind < 0.25 ? SMOKE.a : kind < 0.65 ? SMOKE.b : SMOKE.c,
        Math.min(1, 0.35 + m * 1.5) * (1 - thin * 0.75)];
};
const smoke = bond(c => {
    const s = breath(c), near = c.calls ? 2 : 0;
    const wide = u => (c.calls ? 8 : 7) - 5 * u;
    strand(c, [[1, 27], [-4 + near, 22], [-1 + s + near, 16], [-5 + near, 10], [-2 - s, 3]], wide, wisp(c, 1), {rough: 2.6, seed: 1, to: 'ground'});
    strand(c, [[22, 27], [28 - near, 22], [25 - s - near, 16], [29 - near, 10], [26 + s, 4]], wide, wisp(c, 2), {rough: 2.6, seed: 2, to: 'ground'});
    strand(c, [[8, 10], [6, 6], [9 + s, 2], [7, -2]], u => 4 - 3 * u, wisp(c, 4), {rough: 2, seed: 4});
}, c => {
    const s = breath(c, 1.4, 1) * 0.6, up = c.calls ? 1 : 0;
    strand(c, [[-3, 24], [4, 22 + s], [10, 20 - up], [17, 20 + s - up], [23, 16 - up], [27, 12 - up]],
        u => 3.4 - 1.6 * Math.abs(u - 0.4) + up * 0.5, (x, y, m) => {
            const kind = noise(x - (c.step >> 2), y >> 1, 9);
            return kind < 0.06 ? null : [kind < 0.45 ? SMOKE.a : kind < 0.85 ? SMOKE.b : SMOKE.c, Math.min(1, 0.5 + m * 1.5)];
        }, {rough: 1.6, seed: 7});
    for (let x = -4; x < 28; x++) {
        const high = 1 + Math.round(noise((x + (c.step >> 3)) >> 1, 3) * 2);
        for (let k = 0; k < high; k++) {
            if (x < 4 || x > 19 || k === 0)
                put(c, k ? SMOKE.b : SMOKE.c, x, FLOOR - 1 - k, k === high - 1 ? 0.5 : 0.85, 'ground');
        }
    }
    cuts(c, [[7, 18, 1, 1], [12, 17, 2, 1]]);
});

// ---- pitch -------------------------------------------------------------------

const PITCH = palette({a: '#5d5168', b: '#443a4e', c: '#312a39'});
const tar = (x, y) => {
    const kind = noise(x >> 1, y >> 1, 21);
    return kind < 0.22 ? PITCH.a : kind < 0.74 ? PITCH.b : PITCH.c;
};
const pitch = bond(c => {
    // Threads that do not tear: they sag, and are thick at both ends.
    const thin = c.calls ? 0.7 : 0;
    const thread = u => 1.1 - thin * 0.3 + 2.6 * (2 * u - 1) ** 2 + 2.4 * u ** 4;
    const s = breath(c, 1.6) * 0.5;
    strand(c, [[1, 16], [-1 - s, 19 - thin], [-2 - s, 22 - thin], [-6, 25]], thread, tar, {rough: 0.7, seed: 3, to: 'ground'});
    strand(c, [[22, 16], [23 + s, 20 - thin], [26 + s, 22 - thin], [30, 25]], thread, tar, {rough: 0.7, seed: 5, to: 'ground'});
    strand(c, [[21, 17], [21, 20], [23, 25]], thread, tar, {rough: 0.7, seed: 6, to: 'ground'});
}, c => {
    // Up its legs, on each to another height.
    for (const [x, high, slant] of [[4, 4, 1], [8, 2, 0], [14, 3, 1], [18, 5, 0]]) {
        for (let k = 0; k < high; k++) {
            for (let i = 0; i < 2; i++) {
                if (k < high - 1 || i !== slant)
                    put(c, tar(x + i, 25 - k), x + i, 25 - k);
            }
        }
    }
    // It runs together on the ground.
    for (let x = -9; x < 33; x++) {
        const edge = Math.min(x + 9, 32 - x);
        const high = edge < 2 ? 1 : 1 + Math.round(noise((x + 9) >> 2, 2) * 1.3);
        for (let k = 0; k < high; k++)
            put(c, tar(x, 25 - k), x, 25 - k, 1, 'ground');
    }
    // Around its body, with noses that have run down, each as far as it got.
    const up = c.calls ? 1 : 0;
    strand(c, [[24, 15 - up], [21, 18 - up], [16, 18], [11, 20 - up], [6, 19], [2, 20]], u => 2.3 + Math.sin(u * 11) * 0.8, tar, {rough: 0.6, seed: 8});
    for (const [x, y, long, wide] of [[5, 21, 2, 2], [11, 21, 3, 1], [12, 21, 1, 1], [16, 19, 3, 1], [17, 19, 2, 1]]) {
        for (let k = 0; k < long; k++) {
            for (let i = 0; i < wide; i++)
                put(c, tar(x + i, y + k), x + i, y + k);
        }
    }
    const run = c.step % 26;        // one drop, now and then
    if (run < 8)
        put(c, PITCH.b, 11, 23 + run / 4);
    cuts(c, [[8, 17, 1, 2], [13, 16, 1, 2]]);
    wet(c, [[14, 19, 1], [4, 20, 2]]);
}, {stains: STAINS.filter(([, row]) => row < 6)});

// ---- cloth -------------------------------------------------------------------

const CLOTH = palette({a: '#6a5946', b: '#54463a', c: '#33291f', p: '#4b4050', q: '#382f3d', r: '#2a242e'});
// Old rope: twisted, with a slanted notch after every two pixels.
const rope = long => (x, y, m, u) => [CLOTH.c, CLOTH.a, CLOTH.b][Math.floor(u * long + y * 0.5) % 3];
// Folds run along it; it has holes, more of them towards its end.
const folds = (seed, way) => (x, y, m, u) => {
    if (u > 0.25 && noise(x >> 1, y >> 1, seed + 9) < 0.05 + u * 0.12)
        return null;
    const kind = noise((x + y * way + Math.round(Math.sin(y * 0.8) * 1.5)) >> 1, 3, seed);
    return kind < 0.35 ? CLOTH.p : kind < 0.75 ? CLOTH.q : CLOTH.r;
};
const KNOT = ['.bab.', 'acbca', 'bacab', '.b.b.', 'a...b', 'c...a', 'b...c'];
const cloth = bond(c => {
    const s = breath(c, 1.3) * 0.8, near = c.calls ? 1.5 : 0;
    // Long rags that are caught in the ground. They hang in folds.
    strand(c, [[3, 15], [-1, 16 + near], [-3 + s + near, 20], [-1 + near, 23], [-6 - s, 24], [-9, 27]],
        u => 3 + 3.6 * u + Math.sin(u * 13) * 1.1, folds(31, 1), {rough: 2.4, seed: 31, to: 'ground'});
    strand(c, [[20, 14], [25, 14 + near], [28 - s - near, 18], [26 - near, 22], [31 + s, 23], [33, 27]],
        u => 3.4 + 4 * u + Math.sin(u * 12 + 1) * 1.2, folds(33, -1), {rough: 2.4, seed: 33, to: 'ground'});
    // One shred is loose, and stirs.
    strand(c, [[24, 15], [28, 13], [31, 14 + s], [33, 11 + s * 2]], u => 2.6 - 1.8 * u, folds(35, -1), {rough: 1.2, seed: 35, to: 'ground'});
}, c => {
    // A rag around its hips, askew.
    for (let x = 4; x < 20; x++) {
        const end = 21 + Math.round(noise(x, 6) * 2.6) + (x > 14 ? 1 : 0);
        for (let y = x < 9 ? 21 : 20; y < end; y++)
            put(c, [CLOTH.p, CLOTH.q, CLOTH.r][Math.floor(noise(x >> 1, y >> 1, 3) * 3)], x, y);
    }
    // A rope, twice around it and slack, with a knot that somebody made.
    const up = c.calls ? 1 : 0;
    strand(c, [[2, 17 - up], [6, 19], [11, 20 - up], [16, 19], [22, 15 - up]], () => 1.8, rope(24), {rough: 0});
    strand(c, [[11, 20 - up], [16, 21 - up], [21, 20 - up]], () => 1.8, rope(12), {rough: 0});
    KNOT.forEach((row, y) => [...row].forEach((letter, x) => {
        if (letter !== '.')
            put(c, CLOTH[letter], 8 + x + (y > 4 && x === 0 && c.step % 24 < 12 ? -1 : 0), 18 + y - up);
    }));
    wet(c, [[5, 18, 1], [17, 18, 0], [6, 21, 2, 2, 2], [16, 21, 1], [14, 19, 1, 1]]);
    cuts(c, [[6, 16, 1, 1], [14, 16, 1, 2]]);
}, {left: 12, right: 12});

// ---- roots -------------------------------------------------------------------

const ROOTS = palette({a: '#4a3527', b: '#35261c', c: '#241a14', m: '#2f3323'});
const bark = seed => (x, y) => {
    const kind = noise(x, y >> 1, seed);
    return kind < 0.22 ? ROOTS.a : kind < 0.6 ? ROOTS.b : kind < 0.93 ? ROOTS.c : ROOTS.m;
};
const roots = bond(c => {
    // Their tips feel around.
    const s = Math.round(breath(c, 1.5)), near = c.calls ? 2 : 0;
    const on = {to: 'ground'};
    strand(c, [[-1, 27], [-5 + near, 23], [-3 + near, 19], [-6 + near, 15], [-3 + near, 11], [-4 + s + near * 1.5, 7]], u => 4.6 - 3.8 * u, bark(1), {rough: 1.4, seed: 1, ...on});
    strand(c, [[-3 + near, 19], [0, 17], [1, 13]], u => 1.8 - u, bark(2), {rough: 0.6, seed: 2, ...on});
    strand(c, [[-6 + near, 15], [-9 + near, 13], [-9 + near, 10 + s]], u => 1.6 - 0.8 * u, bark(2), {rough: 0.6, seed: 3, ...on});
    strand(c, [[24, 27], [29 - near, 23], [26 - near, 18], [29 - near, 13], [26 - near, 9], [28 - s - near * 1.5, 5]], u => 5 - 4.2 * u, bark(3), {rough: 1.4, seed: 4, ...on});
    strand(c, [[28 - near, 21], [32 - near, 19], [31 - near, 15 - s]], u => 1.9 - u, bark(4), {rough: 0.6, seed: 5, ...on});
    strand(c, [[29 - near, 13], [32 - near, 11], [32 - near, 8 + s]], u => 1.5 - 0.7 * u, bark(4), {rough: 0.5, seed: 6, ...on});
}, c => {
    const up = c.calls ? 1 : 0;
    const wood = (x, y) => {
        const kind = noise(x, y >> 1, 5);
        return kind < 0.4 ? ROOTS.a : kind < 0.8 ? ROOTS.b : ROOTS.c;
    };
    strand(c, [[-3, 25], [3, 23 - up], [6, 20 - up], [11, 21 - up], [15, 18 - up], [20, 19 - up], [25, 15 - up]], u => 3.5 - 1.9 * u, wood, {rough: 1.1, seed: 7});
    strand(c, [[11, 21], [12, 18], [10, 16]], u => 1.6 - 0.8 * u, bark(6), {rough: 0.4, seed: 8});
    strand(c, [[15, 18], [17, 21], [16, 24]], u => 1.7 - 0.9 * u, bark(6), {rough: 0.4, seed: 9});
    strand(c, [[5, 21], [3, 19], [3, 17]], u => 1.6 - 0.8 * u, bark(6), {rough: 0.4, seed: 10});
    strand(c, [[-8, 25], [0, 25], [7, 25]], u => 1.8 - u, bark(7), {rough: 0.8, seed: 11, to: 'ground'});
    strand(c, [[32, 25], [24, 25], [17, 25]], u => 1.8 - u, bark(7), {rough: 0.8, seed: 12, to: 'ground'});
    cuts(c, [[9, 17, 1, 2], [17, 17, 1, 1], [3, 15, 1, 1]]);
});

// ---- cobwebs -----------------------------------------------------------------

const WEB = palette({a: '#7c7683', b: '#5d5865', c: '#423e4a', d: '#2f2c36'});
const silk = seed => (x, y) => {
    const kind = noise(x, y, seed);
    return kind < 0.08 ? null : [kind < 0.3 ? WEB.a : kind < 0.75 ? WEB.b : WEB.c, 0.9];
};
const dust = seed => (x, y, m) => {
    const kind = noise(x, y, seed);
    return kind < 0.42 ? null : [kind < 0.7 ? WEB.c : WEB.d, 0.55 + m * 0.4];
};
/* A web that is held at one point: threads from there to all the `ends`, and
 * rings from thread to thread.
 *   rings   how far out each ring is, 0 to 1
 *   sag     how much the threads hang through
 */
function web(c, [ox, oy], ends, rings, seed, sag) {
    ends.forEach(([x, y], i) => strand(c, [[ox, oy], [(ox + x) / 2, (oy + y) / 2 + sag], [x, y]],
        () => 1.1, silk(seed + i), {rough: 0, to: 'ground'}));
    for (const ring of rings) {
        for (let i = 1; i < ends.length; i++) {
            const [a, b] = [ends[i - 1], ends[i]].map(([x, y]) =>
                [ox + (x - ox) * ring, oy + (y - oy) * ring + sag * 4 * ring * (1 - ring)]);
            const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            strand(c, [a, [mx + (ox - mx) * 0.18, my + 0.8], b], () => 1, silk(seed + 20 + i), {rough: 0, to: 'ground'});
        }
    }
}
const cobwebs = bond(c => {
    const s = breath(c, 1.4) * 0.8, sag = c.calls ? -0.6 : 1.2;
    web(c, [2, 15], [[-3, 3], [-9 + s, 8], [-11, 16], [-9, 25], [-1, 26]], [0.45, 0.8], 41, sag);
    web(c, [22, 15], [[27, 4], [33 - s, 9], [35, 17], [32, 25], [24, 26]], [0.42, 0.78], 51, sag);
    strand(c, [[-8, 25], [-3, 24], [3, 25]], () => 2.4, dust(3), {rough: 1.5, to: 'ground'});
    strand(c, [[21, 25], [27, 24], [33, 25]], () => 2.4, dust(4), {rough: 1.5, to: 'ground'});
}, c => {
    const up = c.calls ? 1 : 0;
    strand(c, [[1, 19], [7, 21 - up], [14, 20 - up], [22, 21]], u => 3.6 + Math.sin(u * 9), dust(6), {rough: 1.8, seed: 6});
    strand(c, [[1, 16], [6, 19 - up], [13, 19 - up], [19, 18], [23, 15]], () => 1.2, silk(7), {rough: 0});
    strand(c, [[2, 21], [8, 20 - up], [15, 21 - up], [22, 17]], () => 1.2, silk(8), {rough: 0});
    strand(c, [[4, 25], [9, 21], [17, 21], [20, 25]], () => 1.1, silk(9), {rough: 0});
    cuts(c, [[7, 17, 1, 1], [16, 16, 1, 2]]);
    wet(c, [[10, 20, 2], [15, 21, 1]]);
}, {left: 13, right: 13});

// ---- thorns ------------------------------------------------------------------

const THORN = palette({a: '#46503a', b: '#333b2b', c: '#23291f', t: '#5f5a45', r: '#4a1f1d'});
const vine = seed => (x, y) => {
    const kind = noise(x, y, seed);
    return kind < 0.28 ? THORN.a : kind < 0.72 ? THORN.b : THORN.c;
};
// Single thorns: [x, y, which way it points].
function spines(c, list, to = 'head') {
    for (const [x, y, dx, dy] of list) {
        put(c, THORN.b, x, y, 1, to);
        put(c, THORN.t, x + dx, y + dy, 1, to);
    }
}
function leaves(c, list, to = 'head') {
    for (const [x, y] of list) {
        for (const [dx, dy] of [[0, 0], [1, 0], [1, 1]])
            put(c, THORN.r, x + dx, y + dy, 1, to);
    }
}
const thorns = bond(c => {
    const s = breath(c, 1.5) * 0.9, near = c.calls ? 2 : 0;
    const wide = u => 2.6 - 1.4 * u;
    strand(c, [[2, 26], [-4 + near, 24], [-7 + near, 18], [-4 + near, 12], [-7 + s + near, 8], [-10 + s + near, 10], [-9 + near, 13]], wide, vine(1), {rough: 0.6, to: 'ground'});
    strand(c, [[22, 26], [29 - near, 24], [31 - near, 18], [27 - near, 13], [30 - s - near, 7], [34 - s - near, 8], [33 - near, 12]], wide, vine(2), {rough: 0.6, to: 'ground'});
    spines(c, [
        [-6, 22, -1, -1], [-8, 17, -1, 0], [-3, 15, 1, -1], [-6, 12, -1, -1], [-7, 7, 0, -1],
    ].map(([x, ...rest]) => [x + near, ...rest]), 'ground');
    spines(c, [
        [31, 22, 1, -1], [32, 17, 1, 0], [27, 16, -1, -1], [29, 11, 1, -1], [31, 6, 0, -1],
    ].map(([x, ...rest]) => [x - near, ...rest]), 'ground');
    leaves(c, [[-10 + near, 20], [33 - near, 20], [-5 + near, 9]], 'ground');
}, c => {
    const up = c.calls ? 1 : 0;
    strand(c, [[-3, 24], [3, 21 - up], [9, 19 - up], [15, 21 - up], [21, 19 - up], [26, 15 - up]], () => 2, vine(3), {rough: 0.5});
    strand(c, [[2, 17], [6, 20 - up], [12, 21 - up], [18, 18 - up], [22, 21]], () => 1.6, vine(4), {rough: 0.5});
    spines(c, [
        [5, 18 - up, 0, -1], [9, 17 - up, 0, -1], [14, 18 - up, 1, -1], [19, 16 - up, 0, -1],
        [8, 22, 0, 1], [16, 22, 0, 1], [2, 22, -1, 0],
    ]);
    leaves(c, [[12, 22]]);
    wet(c, [[9, 18, 0, 1, 2], [14, 19, 0, 1, 2], [5, 19, 1, 1, 2], [19, 17, 0, 1, 3], [16, 23, 1, 1, 1]]);
    cuts(c, [[8, 16, 1, 1], [17, 16, 1, 1]]);
}, {left: 13, right: 13});

export const BONDS = {smoke, pitch, cloth, roots, cobwebs, thorns};
