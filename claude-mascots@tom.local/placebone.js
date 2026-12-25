// SPDX-License-Identifier: GPL-3.0-or-later

/* The bone king lives in the bones of something huge. Fire of souls burns in
 * it. Rib after rib breaks, and in the end its skull goes out.
 */
import {
    GROUND, WIDTH, chance, flame, glow, hex, mix, mod, ramp, ramps, specks, step, strand, within,
} from './kingkit.js';

const SOUL = ramp('#e8ffe9 #9cf7bd #45e08f #1f9a5c #11573a');
const SOULS = [SOUL, SOUL, SOUL.map(c => mix(c, hex('#3f5f50'), 0.25)), SOUL.map(c => mix(c, hex('#46584f'), 0.5)),
    SOUL.map(c => mix(c, hex('#46504b'), 0.8))];
const BONES = ramps(['#fff8e2 #ece4cc #b5a98d #776b58 #3d362f', '#f7efd8 #e2d9c0 #aea287 #736755 #3b342e',
    '#e2dac6 #cbc2ac #9a907b #665c4e #37312c',
    '#bdb6a6 #a69f8f #7f7869 #575045 #302c28', '#9a958b #868178 #69645b #4a463f #2a2725']);
const bonePalette = age => ({I: BONES[age][1], i: BONES[age][2], j: BONES[age][3], J: BONES[age][4], W: BONES[age][0],
    k: hex('#0b0f0d')});
const boneTone = age => q => step(BONES[age], 1.3 + q * 1.7);

const CAVE = ramps([
    '#081410 #0e2a20 #174a36 #268055 #4fd08c', '#081410 #0e281f #164433 #23704c #3fae76',
        '#0a1412 #10241e #193b30 #275744 #3b7a5e',
    '#0e1312 #151d1b #20302b #2d463d #3b5a4d', '#101212 #181b1b #222826 #2e3634 #3a4441',
]);
// Its skull, from the side. The hole of its eye is at (10, 8).
const SKULL = [
    '..........................iij.',
    '......................IIIIij..',
    '..................WIIIIiijj...',
    '...........IIIIIIIIIiiijj.....',
    '........WIIIIIIIIIiiijj.......',
    '......WIIIIIIIIIIIiiijj.......',
    '....WWIIIIkkkkIIIIiiiijj......',
    '..WWIIIIIkkkkkkIIIiiiiijj.....',
    '.WIIkIIIIkkkkkkIIiikkiijj.....',
    'WIIkkIIIIIkkkkIIIikkkkijj.....',
    'WIIIIIIIIIIIIIIiiiikkkijj.....',
    'IIIIIIIiIIiiiiijjjjikijjj.....',
    'iI.WI.WI.Wi.Wij.jj.iiijj......',
    '....W..W..W..W...j.Iiijj......',
];
const JAW = [
    '...W..W..W..W.....Iiij',
    '..WI.WI.WI.WI....Iiij.',
    '.WIIIIIIIIIIIIIIIiijj.',
    '.iIIIIIIIIIIIiiiiijj..',
    '..jjjiiiiijjjjjjjj....',
];
// Where the skull is, at every age, and how far below it the jaw.
const HEAD = [[2, 6, 14], [2, 7, 14], [1, 11, 13], [1, 17, 12], [2, 25, 0]];
// The ribs: [x where it hangs on the spine, from which age on it is broken,
// how much of it is left then (from below)].
const RIBS = [[31, 5, 1], [39, 4, 0.35], [48, 3, 0.3], [57, 3, 0.3], [66, 2, 0.4], [75, 4, 0.3], [83, 1, 0.45], [90, 2, 0]];
const SPINE = [[24, 15], [30, 8], [40, 3.5], [54, 2.5], [68, 4], [80, 10], [89, 20], [95, 31]];
const spineAt = x => {
    const i = Math.max(0, SPINE.findIndex(([at], k) => x < (SPINE[k + 1]?.[0] ?? Infinity)));
    const [[x0, y0], [x1, y1]] = [SPINE[i], SPINE[Math.min(i + 1, SPINE.length - 1)]];
    return x1 === x0 ? y0 : y0 + (y1 - y0) * within((x - x0) / (x1 - x0), 0, 1);
};
// How far the spine still goes, from the left.
const WHOLE = [96, 88, 73, 44, 0];

function beastStill(b, age, sky) {
    const tone = boneTone(age);
    // (In a light title bar it stays dark: what is pale would not be seen.)
    b.sky(CAVE[sky ? age : 3], {side: 11, top: 5, alpha: sky ? [0.96, 0.96, 0.92, 0.8, 0.6][age] : 0.92});
    // The ribs of its far side, half in the dark.
    const far = mix(CAVE[age][1], BONES[age][3], 0.45);
    for (const [x, from] of RIBS) {
        if (age < from) {
            const y = spineAt(x + 4);
            strand(b, [[x + 4, y], [x + 8, y + (GROUND - y) * 0.45], [x + 4, GROUND]], () => 1.6, () => far);
        }
    }
    b.ground(ramps(['#4f6a55 #38493d #23231d', '#4c6351 #36453a #23231d', '#49584b #353f37 #22221d',
        '#44493f #333731 #21201d', '#403f3b #302f2d #1f1e1d'])[age]);

    // The spine, with a spike on every bone of it.
    if (age < 4) {
        const line = SPINE.filter(([x]) => x < WHOLE[age]);
        const end = [WHOLE[age] - 1, spineAt(WHOLE[age] - 1)];
        strand(b, [...line, end].filter(([x], i, all) => i === 0 || x > all[i - 1][0]), u => 4.2 - u * 1.4, tone);
        for (let x = 27; x < WHOLE[age] - 2; x += 5) {
            const y = spineAt(x);
            b.box(x, y - 3, 2, 2, i => BONES[age][i ? 2 : 0]);
            b.dot(x + 1, y - 4, BONES[age][1]);
            b.box(x + 3, y - 1, 1, 3, BONES[age][4]);
        }
    }
    for (const [x, from, left] of RIBS) {
        const y = spineAt(x);
        const whole = age < from;
        const old = age - from;
        const share = whole ? 1 : left * (1 - old * 0.25);
        if (share <= 0.05)
            continue;
        const high = GROUND + 1 - y;
        const at = v => [x - 5.5 * Math.sin(v * Math.PI * 0.92) - v * 2, y + high * v];
        const points = [0, 0.25, 0.5, 0.75, 1].map(v => at(1 - (1 - v) * share));
        // (Those behind him are darker, or his crown would be lost in them.)
        const his = x > 44 && x < 64;
        strand(b, points, u => whole ? 2.4 + 1.1 * Math.sin(u * Math.PI) : 1.4 + 1.8 * u,
            q => his ? mix(step(BONES[age], 2.6 + q * 1.2), CAVE[age][1], 0.3) : tone(q));
    }
    // What broke off lies around.
    const lies = [[84, 9, 0.05], [62, 10, -0.08], [70, 9, 0.12], [34, 9, 0.05], [50, 8, -0.1], [22, 10, 0.1],
        [80, 8, -0.1], [40, 7, 0.1], [88, 7, 0]];
    for (const [x, long, lean] of lies.slice(0, [0, 1, 3, 6, 9][age])) {
        for (let i = 0; i < long; i++) {
            b.dot(x + i, GROUND - 1 + i * lean, BONES[age][i < 2 ? 0 : 1]);
            b.dot(x + i, GROUND + i * lean, BONES[age][3]);
        }
        b.dot(x - 1, GROUND - 2, BONES[age][1]);
        b.dot(x + long, GROUND - 2 + long * lean, BONES[age][2]);
    }
    const [x, y, jaw] = HEAD[age];
    if (jaw)
        b.art(JAW, bonePalette(age), x + 1, y + jaw + 1);
    b.art(age > 3 ? SKULL.slice(0, 13) : SKULL, bonePalette(age), x, y);
    if (age > 3) {
        for (let i = 0; i < 30; i++)
            b.box(i, GROUND - 2 * Math.sin(i / 30 * Math.PI) - chance(i, 4), 1, 4, hex('#33312e'));
    }
}

function beastMoves(b, age, time, busy) {
    const soul = SOULS[age];
    const [x, y, jaw] = HEAD[age];
    const heat = [soul[0], soul[1], soul[2], soul[3]];
    if (age < 4) {
        // The fire in its eye, and in its throat.
        glow(b, x + 12, y + 8, 7 + 2 * busy, soul[2], (0.5 + 0.2 * Math.sin(time * 0.7) * busy) * [1, 0.95, 0.75, 0.5][age]);
        flame(b, x + 12, y + 10, [8, 7, 5, 3][age] * (1 + 0.45 * busy), 5, time, heat, 1);
        b.box(x + 11, y + 8, 2, 2, soul[0]);
        if (age < 3) {
            for (let i = 0; i < 9 - age * 2; i++)
                flame(b, x + 6 + i * 1.8, y + jaw + 1, (2 + 2.5 * chance(i, 3)) * (1 + 0.5 * busy) - age * 0.4, 2,
                    time + i * 3, heat.slice(1), i);
        }
    } else if (busy > 0.2) {
        // Something in it still wants to wake up.
        const wakes = Math.max(0, Math.sin(time * 0.33)) * busy;
        glow(b, x + 12, y + 8, 5, SOUL[2], 0.5 * wakes);
        b.box(x + 11, y + 8, 2, 1, SOUL[2], wakes);
    }
    // At work it breathes fire.
    if (busy > 0.3 && age < 3) {
        for (let i = 0; i < 14 - age * 3; i++) {
            const u = mod(chance(i, 2) + time * 0.045, 1);
            const size = u < 0.5 ? 2 : 1;
            b.box(x + 8 - u * 14 + Math.sin(i * 3), y + jaw - 1 + (chance(i, 5) - 0.5) * 6 * u - u * 3, size, size,
                soul[1 + Math.floor(u * 3)], 0.95 * (1 - u) * busy);
        }
    }
    // Fire on the ground, inside of its ribs.
    [[33, 9], [40, 5], [72, 6], [79, 10], [86, 6]].forEach(([at, high], i) => {
        const tall = high * [1, 0.8, 0.5, 0.25, 0][age] * (0.7 + 1 * busy);
        flame(b, at, GROUND - 1, tall, 3.4, time + i * 5, heat, i);
    });
    // Souls rise.
    specks(b, Math.round((4 + 12 * busy) * [1, 0.8, 0.6, 0.45, 0.3][age]), {
        time, from: 26, to: 92, low: 33, high: 32, rises: 0.7, colours: [soul[0], soul[1], soul[2]], seed: 6,
    });
}

export const BONE_PLACE = {
    name: 'Inside the bones', width: WIDTH, at: 44, still: beastStill, moves: beastMoves,
};
