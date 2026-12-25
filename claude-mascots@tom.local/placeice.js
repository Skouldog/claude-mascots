// SPDX-License-Identifier: GPL-3.0-or-later

/* The palace of the ice king: towers of ice under the northern lights. They
 * melt, the water rises, and then there is only a puddle.
 */
import {
    GROUND, WIDTH, chance, glint, hex, hills, mix, mod, ramp, ramps, specks, step, within,
} from './kingkit.js';

const WHITE = [1, 1, 1];
const ICE = ramps(['#ffffff #c8ecfa #7fc6ea #3f8fc6 #235c92 #143a62', '#ffffff #c4e6f4 #7cbde0 #3f88ba #24598a #15385c',
    '#eef6f8 #b4d2de #78a8c0 #467c9c #2a5470 #19364a',
    '#d2dcde #9cb2ba #6e8a96 #486470 #2f4650 #1d2d34', '#a4acae #7c878a #5a6669 #414b4e #2e3638 #1e2425']);
// Now and then something glints: `spots` [[x, y], ...]
function glints(b, spots, time, busy, seed) {
    for (let i = 0; i < 1 + 3 * busy; i++) {
        const every = busy > 0.3 ? 9 : 24;
        const at = time + i * 5;
        const t = mod(at, every);
        if (t < 5 && spots.length) {
            const [x, y] = spots[Math.floor(chance(Math.floor(at / every), i, seed) * spots.length)];
            glint(b, x, y, [0.4, 0.7, 1, 0.7, 0.3][Math.floor(t)], 0.35);
        }
    }
}

const POLAR = ramps(['#060d24 #0c1f42 #143a66 #1f5f88 #4fa0b4', '#070e24 #0e2040 #173a60 #265b7c #569aa8',
    '#0f1626 #1b2a3e #2b465a #446676 #7a9496', '#1c2028 #2c333a #434c50 #626a68 #8f8f80',
    '#1d1e21 #2a2c2f #3b3d3f #4f5150 #676660']);
// Its towers: [x of the middle, half its width, how high, how high its tip is
// on top of that, how much of it is left at every age].
const TOWERS = [
    [12, 5, 20, 13, [1, 0.94, 0.7, 0.4, 0.13]], [84, 5, 19, 14, [1, 0.96, 0.76, 0.36, 0.11]],
    [4, 3, 13, 10, [1, 0.88, 0.6, 0.3, 0.08]], [92, 3, 14, 10, [1, 0.9, 0.62, 0.36, 0.1]],
    [20, 2, 11, 7, [1, 0.8, 0.5, 0.2, 0]], [76, 2, 12, 7, [1, 0.84, 0.46, 0.2, 0]],
];
// They are darker than he is: he stands in front of them.
const DEEP = ICE.map((ice, age) => ice.map((c, i) => mix(mix(c, ice[Math.min(5, i + 1)], 0.55), hex('#2a5fb0'),
    0.2 - age * 0.04)));
// What is left of them still looks like ice, and the puddle like water.
for (const [age, much] of [[2, 0.1], [3, 0.42], [4, 0.36]])
    DEEP[age] = DEEP[age].map((c, i) => mix(c, hex(['#e2f6ff', '#a4dcf4', '#64b0d8', '#3a84b4', '#245c88', '#183e62'][i]),
        much));
const PUDDLE = ramps([
    '#8fd8f4 #3f8fc6 #1d4f80', '#8ccce4 #3f86b4 #1e4c76', '#94c8dc #447fa2 #245070', '#a6dcf0 #44809f #234a62',
    '#8fb8c6 #43687a #263a46',
]);

function palaceStill(b, age, sky) {
    // (In a light title bar it stays dark: what is pale would not be seen.)
    b.sky(POLAR[sky ? age : 3], {side: 11, top: 5, alpha: sky ? [0.96, 0.96, 0.9, 0.78, 0.58][age] : 0.92});
    const ice = ICE[age];
    for (const [x, y] of sky && age < 3 ? [[30, 4], [36, 9], [60, 3], [66, 10], [48, 2], [27, 14], [70, 5], [10, 3],
        [88, 5]] : [])
        b.dot(x, y, WHITE, 0.9 - age * 0.3);
    // Mountains of ice, and what is under them when it is gone.
    b.hill(x => 27 - 7 * hills(x, 61, 9) * [1, 1, 0.8, 0.6, 0.5][age],
        (x, y, deep) => mix(POLAR[age][1], age > 2 ? hex('#4a4238') : ice[deep < 1.5 ? 2 : 4], 0.45));

    b.ground(ramps(['#f4fcff #b4dcee #3f7ea8', '#e6f2f6 #a4cade #3c7294', '#b8ccd0 #7c98a0 #3e5458',
        '#7a7a6c #5c5a50 #35322c', '#5c564c #46423a #2a2823'])[age]);

    for (const [x, half, high, tip, lefts] of TOWERS) {
        const left = lefts[age];
        const all = (high + tip) * left;
        // What melts gets round on top, and wide at its foot.
        for (let j = 0; j < all; j++) {
            const y = GROUND - 1 - j;
            const whole = j < high ? half : half * 1.25 * (1 - (j - high) / tip);
            const melts = age === 0 ? whole : Math.min(whole + age * 0.7 * Math.max(0, 1 - j / 5),
                half * Math.sqrt(Math.max(0, (all - j) / (2 + age))) + 0.4);
            for (let i = -Math.round(melts); i <= Math.round(melts); i++) {
                const q = i / (melts + 0.4);
                const face = q < -0.55 ? 0 : q < -0.1 ? 1 : q < 0.45 ? 2 : q < 0.8 ? 3 : 4;
                b.dot(x + i, y, step(DEEP[age], face + (j % 7 === 6 && age < 3 ? 1 : 0) +
                    (chance(x + i, y >> 1, 62) < 0.13 ? 1 : 0)));
            }
        }
        if (age < 2) {
            // Battlements, and windows with light in them.
            b.box(x - half - 1, GROUND - high - 1, half * 2 + 3, 2, (i, j) => j === 0 ? (i % 2 ? null : ice[1])
                : DEEP[age][i < half ? 0 : 2]);
            for (let y = GROUND - high + 3; y < GROUND - 3; y += 6) {
                for (const i of half > 4 ? [-2, 2] : [0])
                    b.box(x + i, y, 1, 3, hex(y < 26 ? '#fff2b8' : '#ffdf8a'));
            }
            b.dot(x, GROUND - high - tip - 1, WHITE);
        }
    }
    // The water.
    const wet = PUDDLE[age];
    for (const [x, wide] of [[], [[3, 20], [74, 18]], [[2, 34], [60, 34]], [[2, 92]], [[8, 30], [58, 28]]][age]) {
        for (let i = 0; i < wide; i++) {
            const edge = Math.min(i, wide - 1 - i);
            for (let j = 0; j < Math.min(3, 1 + edge / 2); j++)
                b.dot(x + i, GROUND + j, wet[j === 0 && (i + x) % 7 < 3 ? 0 : j < 2 ? 1 : 2]);
        }
    }
    for (const [x, y, wide, high] of [[], [], [[30, 32, 5, 3], [62, 33, 4, 2]],
        [[28, 32, 6, 3], [64, 32, 5, 3], [84, 33, 5, 2]], [[34, 33, 4, 2], [70, 34, 3, 1]]][age])
        b.box(x, y, wide, high, (i, j) => DEEP[age][j === 0 ? 0 : i < wide / 2 ? 1 : 3]);
}

// How far down one sees the sky in every column, next to the towers.
const SKYLINE = Array.from({length: WIDTH}, (_, x) => Math.min(...TOWERS
    .filter(([c, half]) => Math.abs(x - c) <= half)
    .map(([c, half, high, tip]) => GROUND - (high + tip) * (1 - Math.abs(x - c) / half * 0.3)), Infinity));
const LIGHTS = ramp('#7dffc8 #3fe0b0 #2fa8d8 #6a6cf0 #b06cf0');
function palaceMoves(b, age, time, busy) {
    // The northern lights: curtains that sway.
    const bright = [1, 0.8, 0.4, 0, 0][age] * (0.7 + 0.5 * busy);
    for (let x = 3; bright && x < 93; x++) {
        const at = 7 + 4.5 * Math.sin(x * 0.075 + time * 0.045) + 2 * Math.sin(x * 0.19 - time * 0.08);
        const thick = 0.5 + 0.5 * Math.sin(x * 0.42 + time * 0.12 * (1 + busy));
        const edge = within(Math.min(x, 95 - x) / 14, 0, 1);
        for (let j = 0; j < 12; j++) {
            const y = at + 2 - j;
            // (In few steps: every shade by itself takes time to paint.)
            const alpha = Math.round(12 * bright * edge * (1 - j / 12) * (0.4 + 0.6 * thick)) / 12;
            if (alpha && y < SKYLINE[x])
                b.dot(x, y, LIGHTS[Math.min(4, Math.floor(j / 2.6 + (x * 0.02) % 1))], alpha);
        }
    }
    // Drops, from every edge that melts.
    const drops = Math.round([0, 5, 12, 12, 5][age] * (0.6 + 1 * busy));
    for (let i = 0; i < drops; i++) {
        const [x, half, high, tip, lefts] = TOWERS[i % 4];
        const from = GROUND - (high + tip) * lefts[age] + 3;
        const t = mod(time * 0.5 * (1 + 0.5 * busy) + chance(i, 64) * 30, 16);
        const px = x + (i % 2 ? half + 1 : -half - 1) + (i % 3 - 1);
        const y = from + t * t * 0.17;
        if (y < GROUND) {
            b.dot(px, y, PUDDLE[2][0]);
            b.dot(px, y - 1, PUDDLE[0][0], 0.6);
        } else if (y < GROUND + 6) {
            b.dot(px - 1, GROUND - 1, WHITE, 0.8);
            b.dot(px + 1, GROUND - 1, WHITE, 0.8);
        }
    }
    // Snow, as long as it is cold.
    specks(b, Math.round([9, 8, 4, 0, 0][age] * (0.8 + 1.7 * busy)),
        {time, low: 34, high: 34, rises: -0.55 - 0.2 * busy, sways: 3, colours: [WHITE, ICE[age][1]], seed: 15});
    if (age < 4) {
        const spots = TOWERS.flatMap(([x, , high, tip, lefts]) => [
            [x - 1, GROUND - high * lefts[age]],
            [x, GROUND - (high + tip) * lefts[age] + 2],
            [x - 2, GROUND - high * lefts[age] * 0.5],
        ]);
        glints(b, spots.map(([x, y]) => [Math.round(x), Math.round(y)]), time, busy, 65);
    }
    if (age > 1) {
        for (let x = 6; x < 90; x += 9)
            b.box(x + mod(time * 0.3, 9), GROUND + 1, 3, 1, PUDDLE[age][0], 0.75);
    }
}

export const ICE_PLACE = {
    name: 'Palace of ice', width: WIDTH, at: 36, still: palaceStill, moves: palaceMoves,
};
