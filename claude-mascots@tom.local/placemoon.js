// SPDX-License-Identifier: GPL-3.0-or-later

/* The moon king has caught the moon, and holds it on chains. It breaks, piece
 * by piece, and the chains hang empty.
 */
import {
    GROUND, WIDTH, chance, glow, hex, masonry, mix, mod, ramps, specks, step, within,
} from './kingkit.js';

const WHITE = [1, 1, 1];
const SILVER = ramps(['#ffffff #eceefa #c9cdee #9da3cc #6d739c', '#fbfbff #e4e6f4 #c0c4e4 #969bc2 #686d94',
    '#ececf0 #d0d2de #acafc4 #858aa0 #5c6076', '#ccccd0 #aeb0b8 #8c8f9a #6c6f7a #4c4e58',
    '#9c9ca0 #84868c #6a6c74 #52545c #3c3e46']);
const SEAS = [[-0.35, -0.3, 0.3], [0.3, 0.05, 0.34], [-0.15, 0.45, 0.24], [0.45, -0.45, 0.17], [0.1, -0.62, 0.13]];
// How bright a spot of the moon is: 0 the brightest. (dx, dy: from its middle, -1 to 1)
function face(dx, dy, x, y) {
    const sea = SEAS.some(([a, b, s]) => Math.hypot(dx - a, dy - b) < s * (0.8 + 0.3 * chance(x, y, 71)));
    return within(1.1 + (dx + dy) * 1.15, 0, 3) + (sea ? 1 : 0);
}

const YARD = ramps([
    '#464c7c #2c3158 #1a1d3a #0d0f20', '#434872 #2b2f52 #1a1d38 #0d0f20', '#3f4258 #2a2c40 #1a1b2b #0f1019',
    '#3a3b44 #28292f #1a1b20 #101114', '#36373a #26272a #1a1b1d #111213',
]);
const VOID = ramps([
    '#070818 #0e1130 #1a1f4c #2c3470 #4a5498', '#070818 #0e112e #191d46 #293066 #444d88',
    '#0a0b16 #121424 #1c1f34 #2a2e48 #3e4460', '#0d0d13 #14151b #1d1f27 #292b35 #383b45',
    '#0f1013 #16171a #1e1f23 #28292d #333539',
]);
const CHAIN = ramps([
    '#d4d8ee #8a90b4 #474c70', '#ccd0e4 #858aac #464a6a', '#b4b6c4 #787b8e #42445a', '#97989e #686a72 #3c3e46',
    '#808286 #5a5c60 #363739',
]);
const BALL = [71, 17, 14.5];
// Where the chains are held: [x, y there, where on the moon (degrees), from
// which age on it hangs down].
const CHAINS = [[94, 2, 42, 2], [49, 2, -48, 4], [52, 33, -128, 3], [93, 33, 130, 1]];
// The pieces it breaks into. `gone`: from which age on.
function pieceOf(dx, dy, age) {
    const w = Math.atan2(dx, -dy) * 180 / Math.PI;      // 0 is up, clockwise
    const d = Math.hypot(dx, dy);
    const rough = (chance(Math.floor(w / 9), 101) - 0.5) * 0.22 + Math.sin(w * 0.13) * 0.06;
    if (age > 0 && w > 96 && w < 152 && d > 0.62 + rough)
        return false;
    if (age > 1 && (w > 20 && w < 170) && d > 0.28 + rough + Math.abs(w - 95) / 260)
        return false;
    if (age > 2 && dx > -0.32 + rough * 1.2 + dy * 0.25)
        return false;
    return age < 4;
}

// What is left of it at every age: [[x, y, colour], ...] around its middle.
// (Worked out once: it is big, and only moves a little.)
const BALLS = [0, 1, 2, 3].map(age => {
    const r = BALL[2];
    const spots = [];
    for (let y = Math.floor(-r); y <= r; y++) {
        for (let x = Math.floor(-r); x <= r; x++) {
            const [dx, dy] = [(x + 0.5) / r, (y + 0.5) / r];
            if (Math.hypot(dx, dy) > 1 || !pieceOf(dx, dy, age))
                continue;
            // Where it broke, its inside glows.
            const raw = !pieceOf(dx + 0.12, dy, age) || !pieceOf(dx, dy + 0.12, age) || !pieceOf(dx + 0.1, dy + 0.1, age);
            spots.push([x, y, raw && Math.hypot(dx, dy) < 0.93 ? mix(SILVER[age][4], hex('#4a5ab8'), 0.4)
                : step(SILVER[age], face(dx, dy, x, y))]);
        }
    }
    return spots;
});

function chainsStill(b, age, sky) {
    const stone = YARD[age];
    // (In a light title bar it stays dark: what is pale would not be seen.)
    b.sky(VOID[sky ? age : 2], {side: 10, top: 5, alpha: sky ? [0.96, 0.96, 0.92, 0.82, 0.62][age] : 0.96});
    for (const [x, y] of [[8, 4], [15, 9], [30, 3], [38, 6], [3, 12], [45, 14], [24, 5]])
        b.dot(x, y, hex('#dfe4ff'), 0.7 - age * 0.12);
    // The walls of the yard.
    b.hill(x => 26 + (x % 7 < 4 ? 0 : 2) - (x > 58 && x < 86 ? 0 : 1), (x, y, deep) => {
        const [light, gap] = masonry(x, y, 8, 4, 102);
        return mix(gap ? stone[3] : step(stone, 1 + light), VOID[age][1], deep < 1 ? 0 : 0.35);
    });
    // Two pillars, bent like claws, hold it.
    for (const [foot, way] of [[50, 1], [93, -1]]) {
        for (let y = 0; y < GROUND; y++) {
            const u = y / 34;
            const half = 1.6 + u * 1.9;
            const x = foot + way * (y < 10 ? (10 - y) * 0.22 : 0) - way * u * 1.2;
            for (let i = -Math.round(half); i <= half; i++) {
                if (age > 2 && way < 0 && y < 9 + chance(x + i, 103) * 4)
                    continue;
                b.dot(x + i, y, step(stone, 1 + i / half * 1.3 + (y % 7 === 6 ? 1 : 0) - (y % 7 === 0 ? 0.6 : 0)));
            }
        }
    }
    b.ground([mix(stone[0], SILVER[age][3], [0.45, 0.36, 0.22, 0.1, 0][age]), stone[0], stone[2]]);
    // The light it throws on the ground.
    b.box(54, GROUND, 35, 1, i => chance(i, 104) < 0.85 ? SILVER[age][1] : null, [0.85, 0.7, 0.45, 0.2, 0][age]);
    b.box(58, GROUND + 1, 27, 1, i => chance(i, 105) < 0.8 ? SILVER[age][2] : null, [0.7, 0.55, 0.35, 0.12, 0][age]);
    // Pieces of it on the ground.
    const pieces = [[86, 5, 4], [78, 8, 6], [66, 5, 4], [58, 7, 5], [71, 9, 7], [83, 6, 5], [62, 4, 3]];
    for (const [x, wide, high] of pieces.slice(0, [0, 1, 3, 5, 7][age])) {
        for (let j = 0; j < high; j++) {
            for (let i = 0; i < wide; i++) {
                const cut = (i + j < 1 + chance(x, 106) * 1.5) || (wide - 1 - i + j < 1.5) || (j < 2 && chance(x + i,
                    107) < 0.35);
                if (!cut)
                    b.dot(x + i, GROUND - high + j, step(SILVER[age],
                        0.4 + j * 0.5 + i / wide * 1.6 + (chance(x + i, j, 108) < 0.2 ? 1 : 0)));
            }
        }
    }
}

function link(b, x0, y0, x1, y1, age, sag = 0) {
    const n = Math.hypot(x1 - x0, y1 - y0) / 1.0;
    for (let i = 0; i <= n; i++) {
        const u = i / n;
        const x = x0 + (x1 - x0) * u;
        const y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag;
        const flat = i % 5 < 3;
        const [dx, dy] = [(y0 - y1) / n, (x1 - x0) / n];
        b.dot(x, y, CHAIN[age][flat ? 2 : 0]);
        if (flat) {
            b.dot(x + dx, y + dy, CHAIN[age][1]);
            b.dot(x - dx, y - dy, CHAIN[age][0]);
        }
    }
}

function chainsMoves(b, age, time, busy) {
    // It pulls at its chains; at work it wants to get away.
    const tug = busy > 0.3 && mod(time, 19) < 6 ? 1 : 0;
    const shakes = tug ? (Math.floor(time) % 2 ? 1 : -1) : 0;
    const [cx, cy, r] = BALL;
    const [mx, my] = [cx + shakes, cy + Math.sin(time * 0.09) * 0.7 - tug + (age > 2 ? 2 : 0)];
    if (age < 4)
        glow(b, mx - (age > 2 ? 6 : 0), my, r + 6 + busy * 2, SILVER[0][2],
            ([0.5, 0.42, 0.3, 0.16][age]) * (0.75 + 0.3 * busy + 0.15 * Math.sin(time * 0.2)),
            age ? 0 : r - 2);
    const at = w => [mx + Math.sin(w * Math.PI / 180) * r * 0.96, my - Math.cos(w * Math.PI / 180) * r * 0.96];
    // The chains behind it.
    CHAINS.forEach(([x, y, w, until], i) => {
        if (age < until) {
            const [px, py] = at(w);
            link(b, x, y, px, py, age, tug ? 0 : 1);
        } else {
            // It hangs down, and swings.
            const long = [9, 15, 6, 5][i];
            const w2 = Math.sin(time * (0.09 + 0.1 * busy) + i) * (0.2 + 0.3 * busy);
            if (y < 20)
                link(b, x, y, within(x + Math.sin(w2) * long, 47, 95), y + long, age);
            else
                link(b, x, y, x + (x > 70 ? -8 : 8), 34, age);
        }
    });
    if (age < 4) {
        for (const [x, y, colour] of BALLS[age])
            b.dot(mx + x, my + y, colour);
        // Cracks with light in them.
        const cracks = [[], [[0.55, 0.45, -0.55, -0.35, 9]], [[0.1, 0.1, -0.7, -0.4, 11], [-0.1, 0.5, -0.5, 0.5, 6]],
            [[-0.55, -0.35, -0.5, 0.6, 5]]][age];
        cracks.forEach(([x, y, dx, dy, long], k) => {
            let [px, py] = [mx + x * r, my + y * r];
            for (let j = 0; j < long; j++) {
                px += dx * 1.3 + (chance(j, k, 109) - 0.5) * 1.8;
                py += dy * 1.3 + (chance(j, k, 110) - 0.5) * 1.8;
                if (!pieceOf((px - mx) / r, (py - my) / r, age))
                    continue;
                b.dot(px, py, mix(hex('#2a3068'), hex('#a8b8ff'), 0.5 + 0.5 * Math.sin(time * 0.3)));
                b.dot(px, py + 1, hex('#1c2048'));
            }
        });
        // Rings of iron where they hold it.
        CHAINS.forEach(([, , w, until]) => {
            if (age < until) {
                const [px, py] = at(w);
                b.box(px - 1, py - 1, 3, 3, (i, j) => i === 1 && j === 1 ? hex('#12142a') : CHAIN[age][i + j < 2 ? 0 : 1]);
            }
        });
    }
    // Dust and splinters fall off it.
    const from = [[84, 26], [83, 26], [78, 24], [66, 28], [70, 6]][age];
    for (let i = 0; i < [2, 4, 6, 5, 0][age] * (0.6 + 1.6 * busy); i++) {
        const t = mod(time * 0.5 + chance(i, 111) * 22, 22);
        const y = from[1] - 4 + chance(i, 112) * 6 + t * t * 0.05;
        if (y < GROUND)
            b.box(from[0] - 9 + chance(i, 113) * 14, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2, SILVER[age][i % 3]);
    }
    specks(b, Math.round((3 + 10 * busy) * [1, 0.8, 0.6, 0.35, 0.15][age]),
        {time, from: 50, to: 94, low: 34, high: 32, rises: 0.35, colours: [WHITE, SILVER[age][2]], seed: 19, alpha: 0.85});
}

export const MOON_PLACE = {
    name: 'Moon in chains', width: WIDTH, at: 14, still: chainsStill, moves: chainsMoves,
};
