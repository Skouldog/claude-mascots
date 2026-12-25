// SPDX-License-Identifier: GPL-3.0-or-later

/* The hall of the fallen king, where his last knights stand by him. They fall,
 * one after the other, until nobody is left but him.
 */
import {
    GROUND, WIDTH, chance, hex, line, masonry, mix, mod, ramp, ramps, shade, specks, step, wall, within,
} from './kingkit.js';

const HEAT = ramp('#fff6c4 #ffd35a #ff8f2e #e2461c #8e1c14');
const RED = ramps([
    '#e2433a #b3282b #7c1a22 #47101a', '#d03e38 #a5272b #731a22 #43111a', '#a83c38 #862b2e #5e1f25 #38141b',
    '#74403e #5e3233 #45272a #2b1a1d', '#57474a #473a3c #362d2f #252021',
]);
const GILT = ramps([
    '#ffe08a #d9a440 #8a5f24', '#f2d484 #cc9a40 #845c26', '#c8b07a #a08048 #6c5030', '#8c8270 #706650 #4e463a',
    '#6e6a62 #57534c #3e3b37',
]);
const BLOOD = ramp('#b3141c #7d0c14 #4a080e');
const IRON = ramps(['#e4e6ea #a9aeb8 #6d727e #3a3d48 #1c1c24', '#d8dade #a0a4ae #686c78 #393b45 #1c1c24',
    '#b8b8ba #8a8b90 #5e5f68 #37373f #1c1b21', '#8f8c8b #6e6b6b #4e4b4d #302e31 #1a191b',
    '#76736f #5c5957 #434040 #2b2929 #191818']);

function pool(b, x, y, wide, age) {
    for (let i = 0; i < wide; i++) {
        const edge = Math.min(i, wide - 1 - i);
        b.dot(x + i, y, mix(BLOOD[edge < 1 ? 2 : i % 4 === 1 ? 0 : 1], hex('#3a2a2a'), age * 0.08));
        if (edge > 1)
            b.dot(x + i, y + 1, BLOOD[2]);
    }
}

const EVENING = ramps(['#fff0b0 #ffc85c #ff8c3a #e0502c #9c2a28', '#ffe6a4 #f8b854 #ee7d38 #c8482c #8a2828',
    '#e8c08a #cc8e54 #b0623e #884034 #60282c',
    '#8c7a70 #75605a #5f4a48 #49383a #352a2d', '#605c5a #504b4b #403c3d #312e30 #262426']);
const HALL = ramps([
    '#6b3a3c #4c2529 #30161c #1a0c11', '#643739 #472428 #2d161b #190c11', '#533438 #3c2428 #27171b #160d11',
    '#413536 #302829 #211c1d #141113', '#373435 #292727 #1d1b1c #121112',
]);
const KNIGHT = [
    '...rR....',
    '..rRMn...',
    '..MMmmn..',
    '.MMmmmnn.',
    '.MKKMKKn.',
    '.MmKmKnn.',
    '..Mmmnn..',
    '.MMmmmnn.',
    'MMmVVvnnN',
    'MmVVVvvnN',
    'MmVgVvvnN',
    'nmVVVvvnN',
    '.MVVVvvN.',
    '.mVVVvvN.',
    '.mVVVvvN.',
    '..VV.vv..',
    '..Mm.nN..',
    '..Mm.nN..',
    '..mm.nN..',
    '.MMn.mnN.',
];
const LIES = ['.....................', 'MMmm..rVVVvv....mm...', 'MKKmnMMVVVVvvMmnnnMn.', '.mmnnmmvvVvvvmnnNNnnn'];
// [x, from which age on he lies there]
const GUARD = [[2, 4], [12, 2], [22, 3], [66, 2], [76, 1], [86, 3]];
const HALBERD = 32;

const suit = age => ({M: IRON[age][0], m: IRON[age][1], n: IRON[age][2], N: IRON[age][3], K: hex('#120b0e'),
    r: RED[age][0], R: RED[age][1],
    V: RED[age][1], v: RED[age][2], g: GILT[age][0]});

function guardStill(b, age, sky) {
    const stone = HALL[age];
    const windows = [[7, 5], [27, 5], [48, 17], [69, 5], [89, 5]];
    wall(b, (x, y) => {
        for (const [c, w] of windows) {
            const d = Math.abs(x + 0.5 - c) / w;
            const top = c === 48 ? 2 : 6;
            const from = y - top - (w > 9 ? 13 : 8) * (1 - Math.sqrt(Math.max(0, 1 - ((d + 0.3) / 1.3) ** 2)));
            if (d < 1 && from > 0 && y < 31) {
                if ((c === 48 && Math.abs(x - 47.5) % 8 > 7) || (c !== 48 && x === Math.floor(c)) || y % 9 === 8)
                    return stone[3];
                return step(EVENING[age], y / 31 * 4.4 - 0.3 + (chance(x >> 1, y >> 1, 3) - 0.5) * 0.6);
            }
            if (d < 1 + 1.6 / w && from > -2 && y < 32)
                return shade(stone[0], 1.15);
        }
        const [light, gap] = masonry(x, y, 9, 5, 12);
        return gap ? stone[3] : step(stone, 0.9 + light * 1.7);
    }, {side: 8, top: 3, alpha: sky ? 1 : 0.85});
    // His cloth between the windows. It is torn, more and more.
    for (const [x, k] of [[15, 1], [36, 2], [57, 3], [77, 4]]) {
        const long = [19, 18, 15, 10, 5][age];
        for (let j = 0; j < long; j++) {
            for (let i = 0; i < 5; i++) {
                const frays = j > long - 3 - age && chance(i, j, k) < 0.25 + age * 0.12;
                if (!frays && !(j === long - 1 && i === 2))
                    b.dot(x + i, 1 + j, j === 0 ? GILT[age][1]
                        : step(RED[age], 0.4 + i * 0.5 + (chance(i, j >> 1, k) < 0.2 ? 0.7 : 0)));
            }
        }
        if (age < 3)
            b.art(['.g.', 'ggg', '.g.'], {g: GILT[age][0]}, x + 1, 7);
    }
    // His throne, black in front of the light.
    const seat = [mix(hex('#5a2a2c'), stone[1], age * 0.2), mix(hex('#2a1217'), hex('#1c191b'), age * 0.2),
        mix(hex('#1a0b10'), hex('#121112'), age * 0.2)];
    for (let y = 4; y < 33; y++) {
        const half = y < 9 ? 11 + (y - 4) * 0.4 : 13;
        for (let i = -Math.round(half); i < half; i++) {
            const out = Math.min(i + half, half - 1 - i);
            b.dot(48 + i, y, out < 1.2 ? seat[0] : out < 2.4 ? seat[2] : seat[1]);
        }
    }
    [[-13, 5, 1], [-7, 1, 1], [0, -1, 1], [6, 1, 1], [12, 5, 1]].forEach(([i, y], k) => {
        if (age > 1 && k === 3 || age > 2 && k === 0)
            return;
        b.box(48 + i - 1, y + 1, 2, 6, (p) => seat[p ? 2 : 0]);
        b.dot(48 + i - 1, y, GILT[age][0]);
        b.dot(48 + i, y, GILT[age][1]);
    });
    b.ground([mix(stone[0], EVENING[age][2], 0.35), stone[0], stone[2]]);
    b.box(30, 33, 36, 2, (i, j) => j ? RED[age][1] : RED[age][0]);
    b.box(26, GROUND, 44, 2, (i, j) => (i < 1 || i > 42) ? GILT[age][1] : RED[age][j ? 2 : 1]);
    const letters = suit(age);
    for (const [x, falls] of GUARD) {
        if (age >= falls)
            continue;
        const left = x > 48;
        b.art(left ? KNIGHT.map(r => [...r].reverse().join('').replace(/^/, '')) : KNIGHT, letters, x, GROUND - 20);
    }
    // Who fell stays where he fell, and his halberd with him.
    for (const [x, falls] of GUARD) {
        if (age < falls)
            continue;
        const at = within(x - 6, 0, 75) + (x === 86 ? 1 : 0);
        pool(b, at + 2, GROUND, 15, age);
        b.art(x > 48 ? LIES.map(r => [...r].reverse().join('')) : LIES, letters, at, GROUND - 4 + (falls % 2));
        line(b, at + 1, GROUND + 1, at + 19, GROUND + 1 - falls % 2, hex('#5a3a28'));
    }
}

function guardMoves(b, age, time, busy) {
    const metal = IRON[age];
    // They stand and hold their halberds; at work they strike the ground with
    // them, all together.
    const beat = mod(time, 8);
    const up = busy > 0.3 ? [3, 3, 2, 0, 0, 0, 0, 1][Math.floor(beat)] : 0;
    for (const [x, falls] of GUARD) {
        if (age >= falls)
            continue;
        const at = x > 48 ? x - 1 : x + 9;
        for (let j = 0; j < HALBERD - 4; j++)
            b.dot(at, GROUND - 1 - j - up, j % 6 === 5 ? hex('#8a5a3a') : hex('#6b4229'));
        const top = GROUND - HALBERD + 1 - up;
        const way = x > 48 ? -1 : 1;
        for (const [i, j, tone] of [[0, -1, 0], [0, 0, 0], [0, 1, 1], [0, 2, 1], [0, 3, 2], [1, 1, 0], [2, 0, 0],
            [3, 0, 0], [1, 2, 1], [2, 1, 0], [3, 1, 1], [2, 2, 1], [3, 2, 1], [2, 3, 2], [3, 3, 2], [1, 3, 2], [3, 4, 2],
            [-1, 2, 1], [-2, 2, 2]])
            b.dot(at + i * way, top + j, metal[tone]);
        if (busy > 0.3 && beat >= 3 && beat < 5) {
            for (const i of [-2, 2])
                b.dot(at + i, GROUND - 1 - (beat - 3), HEAT[1]);
        }
        // Their eyes.
        const glows = 0.55 + 0.45 * Math.sin(time * 0.3 + x);
        for (const i of x > 48 ? [3, 6] : [2, 5])
            b.dot(x + i, GROUND - 16, busy > 0.3 ? hex('#ff5a3c') : hex('#c4322a'), busy > 0.3 ? 1 : 0.35 + 0.5 * glows);
    }
    // At work those who lie there open their eyes once more.
    const down = GUARD.filter(([, falls]) => age >= falls);
    if (busy > 0.3 && down.length) {
        const [x, falls] = down[Math.floor(time / 9) % down.length];
        const at = within(x - 6, 0, 75) + (x === 86 ? 1 : 0);
        for (const i of [1, 2])
            b.dot(at + (x > 48 ? 20 - i : i), GROUND - 2 + falls % 2, hex('#ff4a30'),
                Math.sin(mod(time, 9) / 9 * Math.PI) * busy);
    }
    // Light falls in, with dust in it.
    specks(b, Math.round((5 + 13 * busy) * [1, 0.9, 0.7, 0.55, 0.4][age]), {
        time, from: 6, to: 90, low: 34, high: 31, rises: 0.5, colours: [EVENING[age][0], EVENING[age][1], HEAT[2]],
            seed: 3, alpha: 0.85,
    });
    // The cloth moves in the wind.
    for (const [x, k] of [[15, 1], [36, 2], [57, 3], [77, 4]]) {
        const long = [19, 18, 15, 10, 5][age];
        const wave = Math.sin(time * (0.12 + 0.3 * busy) + k * 1.7);
        for (let j = Math.floor(long * 0.5); j < long - 2; j++)
            b.dot(x + (wave > 0 ? 5 : -1), 1 + j, RED[age][wave > 0 ? 2 : 0], Math.abs(wave) > 0.4 ? 1 : 0);
    }
}

export const FALLEN_PLACE = {
    name: 'The last watch', width: WIDTH, at: 36, still: guardStill, moves: guardMoves,
};
