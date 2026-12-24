// SPDX-License-Identifier: GPL-3.0-or-later

/* The places in the title bar that belong to a legendary look. Whoever
 * wears the look lives there, whatever place (places.js) it had before.
 *
 *   stoneWreath    a ring of stones in the moor, with runes that glow
 *   sunWheel       a temple, with the sun rising behind it
 *   windRose       two towers above the clouds, with flags between them
 *   goldenGates    a battlefield in the evening, with what was left there
 *   nomad          the desert, and what lives in it
 *   fallenAngel    it falls from the sun into hell (icarus.js)
 *
 * They are wider than the others and have a sky. In a narrow window only a part
 * of them is seen (see cutOf() in places.js). As everywhere, a place is drawn
 * for five ages, 0 (new) to 4 (nearly all of the limit is used up), and what
 * moves is drawn by itself: `time` counts its steps.
 */
import {ICARUS} from './icarus.js';
import {hex, palette, within} from './painter.js';
import {GROUND, chance, hills, mix, shade, step} from './placekit.js';

const ramps = lists => lists.map(list => list.split(' ').map(hex));
// From young to old, a colour gets dull and grey.
const FADED = [0, 0.12, 0.3, 0.52, 0.72];
const faded = (colours, age, grey = '#4a4846') =>
    colours.split(' ').map(c => mix(hex(c), hex(grey), FADED[age]));
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---- the ring of stones --------------------------------------------------------

const MOOR_SKY = ramps([
    '#16222e #1e3439 #2b4a45 #416650 #5d8459', '#17222c #1f3236 #2d4640 #425e49 #5a744f',
    '#1a2028 #23292f #343a35 #4b4d3a #605b40', '#1a1c21 #22242a #2d2e30 #3a3835 #484239',
    '#17181b #1c1d21 #242528 #2b2b2c #323130',
]);
const MOOR = ramps(['#6f9a4a #517a40 #3a3327', '#7f9348 #5f733d #3a3327', '#8a8044 #6a6138 #392f26',
    '#625c42 #4c4838 #302a26', '#474542 #383735 #272524']);
const [GRASS, REEDS, MOSS] = ramps(['#86b356 #93a552 #9c8d4a #6d6546 #4e4b46',
    '#5f8a48 #6f8246 #7a6c3c #574f3a', '#5d7a42 #5d7a42 #667040 #5a5a3c']);
const STONE = '#b4b6a2 #8f927f #6d7164 #50544c #383b37'.split(' ').map(hex);
const RUNES = [
    [4, 17], [5, 18], [3, 18], [4, 19], [4, 20], [4, 24], [5, 25], [4, 26], [14, 16], [13, 17],
    [14, 18], [15, 18], [14, 22], [13, 23], [15, 23], [14, 24], [81, 17], [82, 18], [80, 18],
    [81, 19], [81, 23], [82, 24], [81, 25], [91, 16], [92, 17], [91, 18], [90, 18], [91, 22],
    [92, 23], [90, 23], [91, 24], [5, 10], [9, 10], [13, 10], [82, 10], [86, 10], [90, 10],
];

function moorStill(b, age, sky) {
    const stone = STONE.map(c => mix(c, hex('#45443f'), age * 0.1));
    if (sky)
        b.sky(MOOR_SKY[age], {side: 14, top: 9, alpha: [0.9, 0.9, 0.8, 0.6, 0.4][age]});
    if (age < 4) {
        const moon = mix(hex('#eef0c8'), hex('#4a5048'), age * 0.24);
        b.disc(84, 4.6, 4.2, (x, y) => Math.hypot(x - 85.5, y - 3.1) < 3.6 ? null : moon);
    }
    for (const [x, y] of age < 3 ? [[6, 3], [24, 5], [31, 2], [66, 3], [73, 6], [58, 1]] : [])
        b.dot(x, y, hex('#c9d8c0'), 0.75 - age * 0.2);

    // The far side of the ring.
    const far = [mix(stone[2], hex('#2b4a45'), 0.45), mix(stone[3], hex('#2b4a45'), 0.5)];
    for (const [x, high] of [[22, 8], [28, 7], [65, 7], [71, 8]]) {
        if (age < 4 || x === 22)
            b.box(x, 34 - (age > 2 ? high - 4 : high), 4, high + 1, i => far[i < 2 ? 0 : 1]);
    }
    if (age < 2) {
        b.box(21, 24, 12, 2, (_i, j) => far[j]);
        b.box(64, 24, 12, 2, (_i, j) => far[j]);
    }

    const pillar = (x, y, high, k, lean = 0) => {
        for (let j = 0; j < high; j++) {
            for (let i = 0; i < 5; i++) {
                if (j === 0 && (i === 0 || i === 4) && high > 3)
                    continue;
                const at = x + i + Math.round(lean * (high - j));
                const light = i === 0 ? 0 : i < 2.25 ? 1 : i < 4 ? 2 : 3;
                b.dot(at, y + j, j < 1 ? stone[0]
                    : step(stone, light + (chance(x + i, (y + j) >> 1, k) < 0.2 ? 1 : 0)));
                if (age > 0 && age < 4 && chance(x + i, y + j, k + 5) < 0.05 + age * 0.03)
                    b.dot(at, y + j, MOSS[age]);
            }
        }
    };
    // The stone across two pillars. `gap`: where it is broken.
    const lintel = (x0, y0, x1, y1, thick = 5, gap = null) => {
        for (let x = x0; x <= x1; x++) {
            if (gap && x >= gap[0] && x <= gap[1] + (chance(x, 4) < 0.5 ? 1 : 0))
                continue;
            const top = Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
            for (let j = 0; j < thick; j++) {
                if ((x === x0 || x === x1) && (j === 0 || j === thick - 1))
                    continue;
                b.dot(x, top + j, step(stone, (j === 0 ? 0 : j < 3 ? 1 : j < thick - 1 ? 2 : 3) +
                    (chance(x >> 1, j, 3) < 0.18 ? 1 : 0)));
            }
        }
    };
    // Two gates. One after the other, they fall.
    if (age < 3) {
        pillar(2, 13, 22, 1);
        pillar(12, 13, 22, 2);
        lintel(0, 8, 19, 8);
    } else if (age === 3) {
        pillar(2, 14, 21, 1);
        pillar(12, 15, 20, 2, 0.06);
        lintel(0, 9, 20, 10, 5, [8, 10]);
    } else {
        pillar(3, 20, 15, 1, -0.16);
        pillar(12, 30, 5, 2);
        lintel(11, 33, 24, 31, 4);
    }
    if (age < 2) {
        pillar(79, 13, 22, 4);
        pillar(89, 13, 22, 5);
        lintel(76, 8, 95, 8);
    } else if (age === 2) {
        pillar(79, 13, 22, 4);
        pillar(89, 20, 15, 5);
        lintel(77, 9, 95, 17);
    } else if (age === 3) {
        pillar(79, 18, 17, 4, 0.12);
        pillar(88, 30, 5, 5);
        lintel(82, 31, 95, 32, 4);
    } else {
        pillar(80, 31, 4, 4);
        lintel(86, 32, 95, 33, 3);
    }

    // The runes go out, one by one.
    const glow = [];
    RUNES.forEach(([x, y], i) => {
        if (age > 3 || (age > 1 && x > 85) || (age > 1 && y < 12 && x > 60) || (age === 3 && x > 60))
            return;
        if (chance(i, 11) > [0, 0.28, 0.45, 0.8][age])
            glow.push([x, y]);
        else
            b.dot(x, y, stone[4]);
    });

    b.ground(MOOR[age]);
    for (let x = 1; x < 95; x += 2) {
        if (chance(x, 5) < [0.75, 0.65, 0.5, 0.25, 0.06][age])
            b.box(x, GROUND - 1 - Math.floor(chance(x, 6) * 3), 1, 1 + Math.floor(chance(x, 6) * 3), GRASS[age]);
    }
    for (const [x, high] of age < 4 ? [[8, 9], [10, 7], [19, 8], [76, 8], [86, 9], [87, 6]] : []) {
        b.box(x, GROUND - high + age, 1, high - age, REEDS[age]);
        if (age < 3)
            b.box(x, GROUND - high + age - 2, 1, 2, hex('#7a4f33'));
    }
    // In the end there is only mud.
    for (const [x, wide] of [[24, 9], [66, 11], [6, 7], [86, 6]].slice(0, age > 1 ? age : 0)) {
        b.box(x, GROUND, wide, 1, hex('#1d2524'));
        b.box(x + 2, GROUND, 3, 1, hex('#4a5a58'));
        b.box(x + 1, GROUND + 1, wide - 2, 1, hex('#171d1d'));
    }
    for (const [x, y] of glow) {
        b.dot(x, y, mix(hex('#d2ff9a'), hex('#7ac04a'), age * 0.3));
        for (const [i, j] of AROUND)
            b.dot(x + i, y + j, hex('#8ee05a'), 0.22);
    }
}

const WISP = ['#f4ffd0', '#b6f07a'].map(hex);
const FOG = ['#b8d0c0', '#8a8c8c'].map(hex);

function moorMoves(b, age, time) {
    [[9, 28], [24, 20], [86, 26], [70, 16]].slice(0, 4 - age).forEach(([left, top], i) => {
        const x = left + 2 * Math.sin(time * 0.2 + i * 2);
        const y = top + 1.5 * Math.cos(time * 0.17 + i);
        b.dot(x, y, WISP[0]);
        for (const [u, v] of AROUND)
            b.dot(x + u, y + v, WISP[1], 0.5);
    });
    for (let x = 0; x < 96; x++) {
        for (const [y, k, way] of [[31, 3, -1], [33, 7, 1]]) {
            const thick = hills(x + time * 0.4 * way, k, 13);
            if (thick > 0.5 - age * 0.05)
                b.dot(x, y, FOG[age > 2 ? 1 : 0], Math.round((thick - 0.35) * 6) / 10);
        }
    }
}

// ---- the temple of the sun ------------------------------------------------------

const DAWN = ramps([
    '#4a2a5e #8a3d62 #d2643f #f5a83e #ffe08a', '#42285a #77375c #b65342 #e08a3a #f4bd5e',
    '#2f2450 #54305a #86404e #b0553e #cc743c', '#1f1f3e #2e284a #443252 #5a3e52 #6c4a50',
    '#1b1e2b #20242f #282b35 #2f313a #36373e',
]);
const TILES = ramps(['#c2453a #3f8f8a #f0bf4a', '#ae4a40 #4a837f #d8ac4e', '#8a4a48 #557270 #b08e54',
    '#67494e #54585f #7a6858', '#54494c #4c4e52 #5a5452']);
const FLOORS = ramps(['#e6bd84 #c1905e #7a4f42', '#d8ae7c #b28457 #704a40', '#b08a6a #8f6a56 #5a3f3e',
    '#7a6664 #645254 #443639', '#5c5856 #4a4645 #322f30']);
const SANDSTONE = '#f4d6a2 #d6a670 #ac7c54 #7e5642 #573b36'.split(' ').map(hex);
const [SANDSTONE_OLD, SUN, SUN_EDGE] = ramps(['#d6a670 #c08a66 #8a6470 #565064 #4a4a50',
    '#fff0b0 #ffd070 #e88a48', '#ffc45a #f0953e #b8543e']);

function templeStill(b, age, sky) {
    const stone = SANDSTONE.map(c => mix(c, SANDSTONE_OLD[age], [0, 0.12, 0.3, 0.55, 0.72][age]));
    const tiles = TILES[age];
    if (sky)
        b.sky(DAWN[age], {side: 9, top: 4, alpha: [0.95, 0.95, 0.9, 0.8, 0.5][age]});

    // The sun: the older, the lower.
    if (age < 3) {
        b.disc(48, 24 + age * 5, 15, (_x, y, share) => y >= GROUND ? null
            : [...mix(SUN[age], SUN_EDGE[age], share), share > 0.86 ? 0.55 : 0.9]);
    }
    for (const way of age < 2 ? [-1.25, -0.95, -0.62, 0.62, 0.95, 1.25] : []) {
        for (let far = 16; far < 50; far++) {
            for (let i = -1; i <= 1; i++) {
                const x = 48 + Math.sin(way) * far + i;
                const y = 24 - Math.cos(way) * far;
                if (y < GROUND && x > 3 && x < 92)
                    b.dot(x, y, hex('#ffe9a0'), 0.12);
            }
        }
    }
    if (age > 2 && sky) {
        for (const [x, y] of [[23, 9], [31, 4], [60, 3], [70, 8], [85, 12], [10, 13]])
            b.dot(x, y, hex('#c4c8dc'), age === 3 ? 0.8 : 0.4);
    }

    // The light comes from the middle. `top`: where a column is broken off.
    const column = (x, right, top, whole) => {
        const from = i => right ? i : 5 - i;
        for (let y = Math.max(10, top); y < 33; y++) {
            for (let i = 0; i < 6; i++) {
                if (y < top + 2 && top > 10 && chance(x + i, y) < 0.5)
                    continue;
                const light = from(i) === 0 ? 0 : from(i) < 3 ? 1 : from(i) < 5 ? 2 : 3;
                b.dot(x + i, y, step(stone, light + (i % 2 ? 0.5 : 0) +
                    (chance(x + i, y >> 1, 2) < 0.08 ? 1 : 0)));
                const band = {13: 0, 29: 0, 14: 2, 28: 2, 15: 1}[y];
                if (band !== undefined)
                    b.dot(x + i, y, tiles[band]);
            }
        }
        for (const [y, out] of whole ? [[6, 2], [7, 2], [8, 1], [9, 1]] : []) {
            for (let i = -out; i < 6 + out; i++)
                b.dot(x + i, y, y === 6 ? tiles[2] : [tiles[0], tiles[1], stone[1]][(i + 20) % 3]);
        }
        b.box(x - 1, 33, 8, 1, i => stone[from(i - 1) < 3 ? 0 : 2]);
        b.box(x - 1, 34, 8, 1, stone[2]);
        // A crack, longer from age to age.
        let at = x + 1 + Math.floor(chance(x) * 3);
        for (let y = 17; y < Math.min(17 + age * 4, 32); y++) {
            if (y > top)
                b.dot(at, y, stone[4]);
            const turn = chance(x, y, 3);
            at = within(at + (turn < 0.4 ? 1 : turn > 0.75 ? -1 : 0), x + 1, x + 4);
        }
    };
    const beam = (x0, x1) => {
        for (let x = x0; x <= x1; x++) {
            for (let y = 0; y < 6; y++) {
                if (((x === x0 && x0 > 0) || (x === x1 && x1 < 95)) && chance(x, y, age) < 0.5)
                    continue;
                const pattern = [stone[1], stone[1], tiles[2], tiles[2], stone[1], tiles[0]][x % 6];
                b.dot(x, y, [stone[0], stone[1], stone[2], pattern, stone[2], stone[3]][y]);
                if (age > 0 && chance(x, y, 9) < age * 0.03)
                    b.dot(x, y, stone[4]);
            }
        }
    };
    column(2, false, [6, 6, 6, 6, 14][age], age < 4);
    column(13, false, [6, 6, 6, 6, 27][age], age < 4);
    column(77, true, [6, 6, 12, 19, 29][age], age < 2);
    column(88, true, [6, 6, 6, 11, 25][age], age < 3);
    for (const [x0, x1] of [[[0, 95]], [[0, 95]], [[0, 56], [80, 95]], [[0, 23]], []][age])
        beam(x0, x1);

    b.ground(FLOORS[age]);
    for (let x = 3; x < 95; x += 9) {
        b.dot(x, GROUND, stone[3]);
        b.dot(x + 4, GROUND + 1, stone[3]);
    }
    // What fell down, and the sand that covers it in the end.
    const fallen = [[73, 5, 3], [84, 4, 2], [21, 4, 2], [70, 3, 2], [90, 5, 3], [9, 6, 4], [24, 6, 4], [66, 6, 4]];
    for (const [x, wide, high] of fallen.slice(0, [0, 0, 3, 5, 8][age])) {
        b.box(x, GROUND - high, wide, high, (i, j) => j > 0 ? stone[i < wide / 2 ? 1 : 2]
            : i > 0 && i < wide - 1 ? stone[0] : null);
    }
    for (let x = 0; age > 2 && x < 96; x++) {
        const high = Math.round((age - 2) * 1.6 * hills(x, 4, 12));
        for (let j = 0; j < high; j++)
            b.dot(x, GROUND - 1 - j, stone[j === high - 1 ? 1 : 2]);
    }
}

const DUST = hex('#fff3c0');

function templeMoves(b, age, time) {
    for (let i = 0; i < [14, 10, 6, 3, 0][age]; i++) {
        b.dot((chance(i, 1) * 96 + time * (0.2 + chance(i, 4) * 0.3)) % 96,
            8 + chance(i, 2) * 24 + Math.sin(time * 0.1 + i) * 1.5, DUST, 0.4 + chance(i, 3) * 0.5);
    }
    if (age > 2)
        b.gusts(age * 3, {fast: 1.5, top: 22, high: 12, long: 3, colour: hex('#c0aa90'), time});
}

// ---- the towers above the clouds --------------------------------------------------

const HIGH_SKY = ramps([
    '#1b2c52 #2a4b78 #3f7396 #6a9fae #c9b79a', '#1f2b4a #2e4669 #456782 #6c8a94 #a89a88',
    '#222a42 #33415a #4b5c6e #6e7478 #8a7c74', '#1f2b4a #2e4669 #456782 #6c8a94 #a89a88',
    '#17191f #1f2229 #292d34 #353940 #40434a',
]);
const FLAG_COLOURS = '#4f9bd8 #f7f3e4 #e2553f #5fb36e #f5c64a';
const FLAGS = [0, 1, 2, 3, 4].map(age => faded(FLAG_COLOURS, age)
    .map(c => [c, c, shade(c, 0.82)]));
const ROPES = ['#6a5a4a', '#6a5a4a', '#6a5a4a', '#5a5048', '#4a443f'].map(hex);
const GLIDER = {rows: ['a.....a', '.aabaa.', '...b...'], colours: palette({a: '#f0a04a', b: '#8a4a2c'})};
const CLOUD = '#ffffff #dbe7ea #a9c3cf #7d9cb0'.split(' ').map(hex);
const CLOUD_OLD = '#ffffff #c8d4dc #8a929c #5c626c #3c4048'.split(' ').map(hex);

function towersStill(b, age, sky) {
    const wall = faded('#f6f1de #d9d2bd #aba793 #7b7a70 #545552', age);
    const roof = faded('#7fd0cc #3f9ea6 #2a7484 #1e5064', age, '#3e4246');
    const rock = faded('#b99f86 #937a66 #6e5a50 #4d4040', age);
    const [gold] = faded('#f0b94a', age);
    if (sky)
        b.sky(HIGH_SKY[age], {side: 12, top: 6, alpha: [0.92, 0.92, 0.85, 0.7, 0.5][age]});

    // Needles of rock, far away.
    const far = [mix(hex('#5f8aa0'), hex('#3a3f46'), age * 0.2), mix(hex('#4a7490'), hex('#33383f'), age * 0.2)];
    for (const [x, top, wide] of [[25, 18, 3], [31, 22, 2], [66, 20, 3], [72, 15, 3]]) {
        for (let y = top; y < GROUND; y++) {
            const half = wide * 0.5 + (y - top) * 0.13;
            for (let i = -Math.round(half); i <= half; i++)
                b.dot(x + i, y, far[i < 0 ? 0 : 1]);
        }
    }
    const needle = (x, top, above, below) => {
        for (let y = top; y < GROUND + 2; y++) {
            const half = above + (below - above) * ((y - top) / (GROUND - top)) ** 1.4 + 0.8 * chance(y >> 1, x);
            for (let i = -Math.round(half); i <= half; i++) {
                b.dot(x + i, y, step(rock, (i < -half * 0.4 ? 0 : i < half * 0.3 ? 1 : 2) +
                    (chance(x + i, y >> 1, 3) < 0.25 ? 1 : 0)));
            }
        }
    };
    // `left`: how much of its roof is left (0 to 1), `gone`: how many rows of
    // its wall are not.
    const tower = (x, foot, high, half, roofHigh, left = 1, gone = 0) => {
        for (let j = 0; j < high - gone; j++) {
            for (let i = -half; i <= half; i++) {
                if (gone && j > high - gone - 3 && chance(x + i, j) < 0.5)
                    continue;
                b.dot(x + i, foot - 1 - j, step(wall, (i < -half * 0.3 ? 0 : i < half * 0.5 ? 1 : 2) + (j === 0 ? 1 : 0)));
            }
        }
        if (high > 7) {
            b.box(x - 1, foot - 5, 2, 4, hex('#2a4456'));
            b.dot(x - 1, foot - 6, hex('#2a4456'));
        }
        if (gone && !left)
            return;
        b.box(x - half - 1, foot - high - 1, half * 2 + 3, 1, i => i <= half ? gold : shade(gold, 0.75));
        for (let j = 0; j < roofHigh * left; j++) {
            const wide = (half + 0.6) * (1 - j / roofHigh) ** 1.5;
            for (let i = -Math.round(wide); i <= Math.round(wide); i++) {
                b.dot(x + i, foot - high - 2 - j, step(roof,
                    (i < -wide * 0.2 ? 0 : i < wide * 0.45 ? 1 : 2) + (j % 3 === 2 ? 1 : 0)));
            }
        }
        if (left === 1)
            b.box(x, foot - high - 3 - roofHigh, 1, 2, gold);
    };
    needle(9, 24, 6, 9);
    needle(87, 25, 5, 8);
    tower(9, 25, 11, 4, 9, [1, 1, 1, 0.45, 0][age], age > 3 ? 5 : 0);
    if (age < 4)
        tower(16, 27, 6, 2, 6, [1, 1, 0.4, 0][age], age > 2 ? 3 : 0);
    tower(87, 26, 10, 3, 9, [1, 1, 0.35, 0, 0][age], [0, 0, 0, 4, 8][age]);
    if (age < 4)
        tower(80, 28, 5, 2, 5, [1, 1, 1, 0][age], age > 2 ? 2 : 0);

    // The terrace it stands on.
    b.box(18, GROUND, 60, 1, i => wall[i < 40 ? 0 : 1]);
    b.box(18, GROUND + 1, 60, 1, wall[2]);
    b.box(20, GROUND + 2, 56, 1, i => wall[i % 7 === 0 ? 4 : 3]);
    b.box(24, GROUND + 3, 48, 1, rock[2]);
    b.box(30, GROUND + 4, 36, 1, rock[3]);
    for (let x = 22; x < 78; x += 8)
        b.dot(x, GROUND, wall[2]);
    for (let i = 0; age > 1 && i < age * 3; i++) {
        b.dot(20 + chance(i, 3) * 56, GROUND, wall[4]);
        b.dot(21 + chance(i, 3) * 56, GROUND + 1, wall[4]);
    }

    const cloud = CLOUD.map(c => mix(c, CLOUD_OLD[age], [0, 0.25, 0.55, 0.7, 0.82][age]));
    b.clouds(37, 5, 3, cloud, -5, 17);
    b.clouds(37, 5, 8, cloud, 79, 101);

    for (let x = 10; age < 3 && x < 87; x++)
        b.dot(x, ropeAt(x, age), ROPES[age]);
    for (let y = 20; age > 3 && y < 33; y++)
        b.dot(4 + Math.round(Math.sin(y * 0.5)), y, ROPES[age]);
}

// How high the rope with the flags is. Once it is torn, it flies in the wind.
function ropeAt(x, age, time = 0) {
    const along = (x - 9) / 78;
    const y = 3.5 + 3 * along + 10 * along * (1 - along);
    const loose = (x - 10) / 8;
    return age < 3 ? y : y + loose ** 2 * (0.7 + 0.3 * Math.sin(time * 0.35)) +
        loose * 0.5 * Math.sin(time * 0.9 - x * 0.35);
}

function towersMoves(b, age, time) {
    for (let x = 10; age === 3 && x < 38; x++)
        b.dot(x, ropeAt(x, age, time), ROPES[age]);
    for (let k = 0; k < 15 && age < 4; k++) {
        const x = 12 + k * 5;
        if (age > 2 ? k > 4 || k % 2 : chance(k, 5) < [0, 0.12, 0.42][age])
            continue;
        const top = Math.round(ropeAt(x, age, time)) + 1;
        const long = age > 1 && chance(k, 6) < 0.5 ? 2 : 4;
        for (let j = 0; j < long; j++) {
            const blown = Math.round(j * 0.35 * (1 + Math.sin(time * 0.5 + k)));
            for (let i = 0; i < 3; i++) {
                if (age < 2 || j < long - 1 || i !== 1)     // (else it is in rags)
                    b.dot(x + i + blown, top + j, FLAGS[age][k % 5][i]);
            }
        }
    }
    [[29, 3], [69, 2]].slice(0, [2, 2, 1, 0, 0][age]).forEach(([x, y], i) =>
        b.art(GLIDER.rows, GLIDER.colours, x + Math.round(4 * Math.sin(time * 0.06 + i * 3)) - 3, y));
    if (age > 2)
        b.gusts(9, {fast: 2, top: 5, high: 26, long: 4, colour: hex('#9aa2ac'), time});
}

// ---- the battlefield ------------------------------------------------------------------

const DUSK = ramps([
    '#35141f #6e1f24 #b53a26 #ea7030 #ffb456', '#31141f #601e24 #9c3627 #cc6231 #e2984e',
    '#28161d #481e23 #6e2e27 #91472f #a5673f', '#201820 #302024 #452b29 #573930 #63473a',
    '#1a181b #221e20 #2b2626 #342e2c #3c3532',
]);
const SCORCHED = ramps(['#8a4a34 #6a3830 #33222a', '#7e4735 #613731 #312329', '#6a4639 #523833 #2d2428',
    '#574640 #453a38 #292527', '#4c4643 #3c3938 #272526']);
const [STEEL, RUST, WOOD, GOLD, DUSK_CLOUD, FAR, CLOTH, BLUE, BROWN, EMBER] = ramps([
    '#f2f6fa #b9c4d0 #7d8a9a #4c5666', '#c79a78 #94664a #694534 #452f2a', '#a87848 #7a5232 #523624',
    '#ffd76a #d29a35 #8a5c22', '#ff9a4a #dc7c42 #7c3a2e #4a2c2a', '#6a2424 #5c2526 #452426 #352626 #2c2829',
    '#c23a34 #b03a36 #8e3a38 #6e3b3a #544040', '#3f6ea8 #456a98 #4c5f7c #4c525f #48484c',
    '#8a6a3a #80653c #685840 #575048 #4c4846', '#fff0a8 #ffb347 #ff6a30',
]);
const RAVEN = {
    rows: ['.kk....', 'okkk...', '.kkkkk.', '..kkkkk', '...k.k.'],
    colours: palette({k: '#15131a', o: '#c8a040'}),
};
const metalOf = age => STEEL.map((c, i) => mix(c, RUST[i], [0, 0.25, 0.55, 0.8, 1][age]));

// A sword that sticks in the ground at x. `lean`: to the right, in pixels a
// row; `broken`: how much of it is missing.
function sword(b, x, long, metal, {lean = 0, wide = 2, hilt = GOLD[0], broken = 0} = {}) {
    const at = y => x + (GROUND - y) * lean;
    for (let j = 0; j < long - broken; j++) {
        const y = GROUND - 1 - j;
        b.box(at(y), y, wide, 1, i => metal[i === 0 ? 0 : i === wide - 1 ? 2 : 1]);
    }
    const top = GROUND - 1 - long;
    if (broken) {
        b.dot(at(top + broken + 1), top + broken, metal[0]);
        return;
    }
    const left = at(top);
    b.box(left - 2, top, wide + 4, 1, i => i - 2 < wide / 2 ? hilt : shade(hilt, 0.65));
    for (let j = 1; j < 5; j++)
        b.dot(left + (wide - 1) / 2 + j * lean, top - j, j === 4 ? hilt : WOOD[j % 2]);
}

function lance(b, x, long, metal, lean, broken) {
    for (let j = 0; j < long; j++)
        b.dot(x + j * lean, GROUND - 1 - j, WOOD[j % 5 === 4 ? 2 : 1]);
    const at = x + long * lean;
    const y = GROUND - 1 - long;
    if (broken) {
        b.dot(at, y, WOOD[0]);
        return;
    }
    for (const [i, j, light] of [[-1, 0, 1], [0, 0, 0], [1, 0, 2], [-1, 1, 0], [0, 1, 1], [1, 1, 2], [0, 2, 0], [0, 3, 1]])
        b.dot(at + i, y - j, metal[light]);
}

function shield(b, x, y, colour, metal, half) {
    b.disc(x, y, 4.5, (i, j, share) => {
        const light = i + j < x + y;
        if (half && i - x > (j - y) * 0.4 + chance(j) * 1.5 - 0.5)
            return null;
        if (share > 0.82)
            return metal[light ? 0 : 2];
        if (share < 0.3)
            return GOLD[light ? 0 : 2];
        const cross = Math.abs(i + 0.5 - x) < 1 || Math.abs(j + 0.5 - y) < 1;
        return shade(colour, cross ? 1.3 : light ? 1 : 0.7);
    });
}

// The banner, from age to age: how high its pole is, how much of the cloth is
// left (0 to 1), and how big that was.
const BANNER = [[31, 1, 13, 11], [31, 0.85, 13, 11], [30, 0.5, 13, 11], [24, 0.15, 13, 11], [12, 0, 6, 5]];

function bannerCloth(b, age, time) {
    const [pole, left, high, wide] = BANNER[age];
    const cloth = [1.25, 1, 0.72, 0.5].map(k => shade(CLOTH[age], k));
    for (let i = 0; i < wide && i <= wide * (0.55 + 0.45 * left); i++) {
        const wave = Math.sin(i * 0.8 - time * 0.45);
        const long = high * (0.45 + 0.55 * left) -
            (left < 0.95 ? chance(i, 5) * high * 0.6 * (1.1 - left) : i % 4 === 1 ? 2 : 0);
        for (let j = 0; j < long; j++) {
            if (left < 0.8 && chance(i, j, 8) < (1 - left) * 0.28)
                continue;
            const y = GROUND - pole + 1 + j;
            b.dot(13 - i, y + Math.round(wave * 0.8 * (i / wide)),
                cloth[(wave > 0.45 ? 0 : wave > -0.3 ? 1 : 2) + (j === 0 ? 1 : 0)]);
            const sign = Math.abs(i - 4.5) + Math.abs(j - 6);
            if (left > 0.6 && j > 3 && j < 9 && i > 2 && i < 7 && sign < 2.6)
                b.dot(13 - i, y, GOLD[sign < 1.6 ? 1 : 0]);
        }
    }
}

function fieldStill(b, age, sky) {
    const metal = metalOf(age);
    if (sky) {
        b.sky(DUSK[age], {side: 11, top: 7, alpha: [0.95, 0.95, 0.85, 0.7, 0.5][age]});
        for (let i = 0; age < 4 && i < 7; i++) {
            const x = chance(i, 1) * 84;
            const y = 2 + chance(i, 2) * 9;
            for (let k = 0; k < 9; k++)
                b.dot(x + k, y + (k > 6 ? 1 : 0), DUSK_CLOUD[age], 0.35);
        }
    }
    // Swords far away, in front of the glow.
    for (let x = 20; x < 77; x += 3) {
        const high = Math.floor(4 + chance(x, 3) * 8);
        if (chance(x, 9) < age * 0.16)
            continue;
        b.box(x, GROUND - high, 1, high, FAR[age]);
        b.dot(x - 1, GROUND - high + 2, FAR[age]);
        b.dot(x + 1, GROUND - high + 2, FAR[age]);
    }
    b.hill(x => 32.5 - 2 * hills(x, 5, 13), () => mix(FAR[age], hex('#201418'), 0.35));

    const [pole] = BANNER[age];
    b.box(14, GROUND - pole, 1, pole, WOOD[0]);
    b.box(15, GROUND - pole, 1, pole, WOOD[2]);
    b.box(14, GROUND - 1 - pole, 2, 1, i => GOLD[i]);
    b.dot(14, GROUND - 2 - pole, GOLD[0]);

    sword(b, 18, 15, metal, {lean: 0.12, broken: age > 3 ? 8 : 0});
    sword(b, 3, 9, metal, {lean: age < 3 ? 0.05 : 0, wide: 3, broken: [0, 0, 0, 2, 4][age]});
    sword(b, 80, age === 3 ? 18 : 22, metal, {lean: age < 4 ? 0.06 : 0, wide: 3, broken: [0, 0, 0, 8, 12][age]});
    lance(b, 90, [26, 26, 17, 12, 5][age], metal, -0.05, age > 1);
    if (age < 3)
        sword(b, 86, 12, metal, {lean: -0.14, hilt: hex('#c8ccd4')});
    shield(b, 88.5, 31.5, BLUE[age], metal, age > 1);
    shield(b, 11, 31, BROWN[age], metal, age > 2);

    b.ground(SCORCHED[age]);
    // More and more of them lie on the ground.
    for (const [x, long] of [[72, 9], [22, 8], [84, 7], [2, 8], [62, 7]].slice(0, age > 1 ? (age - 1) * 2 : 0)) {
        b.box(x, GROUND - 1, long, 1, i => metal[i < long - 3 ? 1 : 2]);
        b.dot(x + long - 3, GROUND - 2, GOLD[1]);
        b.dot(x + long - 1, GROUND - 1, WOOD[0]);
    }
    for (let x = 0; age > 2 && x < 96; x++) {
        const high = Math.round((age - 2) * 1.5 * hills(x, 7, 10));
        for (let j = 0; j < high; j++)
            b.dot(x, GROUND - 1 - j, hex(j === high - 1 ? '#6e6663' : '#524b4a'));
    }
}

const ASH = hex('#8a8482');

function fieldMoves(b, age, time) {
    bannerCloth(b, age, time);
    if (age > 3)
        b.art(RAVEN.rows, RAVEN.colours, 11, 17);
    // Sparks rise. In the end it is ash, and that falls.
    for (let i = 0; i < [18, 13, 8, 5, 6][age]; i++) {
        const x = (chance(i, 4) * 96 + Math.sin(time * 0.1 + i) * 3 + 96) % 96;
        const y = ((chance(i, 5) * 34 + (age > 3 ? 1 : -1) * time * 0.5) % 34 + 34) % 34;
        b.dot(x, y, age > 3 ? ASH : EMBER[i % 3], age > 3 ? 0.6 : 0.95);
    }
}

// ---- the desert -------------------------------------------------------------------------

const DESERT_SKY = ramps([
    '#2b1c4a #5a2c5c #a4464e #e07a3e #ffc06a', '#291c46 #532a56 #93434c #c86f40 #e8ac62',
    '#231b38 #402844 #6c3c48 #935a42 #a88058', '#1d1a2a #2c2433 #453238 #59443e #66564a',
    '#19181f #211f25 #2c292c #363232 #3f3b38',
]);
const SAND = ramps(['#ffdc96 #eab56c #c4834a #8f5836', '#f4cd8c #dba765 #b57947 #845336',
    '#d8b07c #b98d5e #926644 #6a4836', '#ab9074 #8c745e #6b584b #4c403a', '#8a7f74 #6d645d #524b47 #393433']);
const [HIDE, THROAT, TOOTH, BONE, SPICE] = ramps(['#f5d199 #cc9e6e #9c7052 #6b4a3d #402929',
    '#9e2124 #661017 #380810 #17030a', '#fff7db #ccb894', '#d8d0c0 #a59d90 #76706a', '#fff2b0 #ff9a3a #e0602a']);

const dune = (b, top, sand, k) => b.hill(top, (x, y, deep) => step(sand,
    deep < 1 ? 0 : (top(x + 1) < top(x) ? 0.6 : 1.6) + (deep > 5 ? 0.6 : 0) + (chance(x >> 1, y, k) < 0.14 ? 1 : 0)));

function moons(b, age) {
    const alpha = [1, 1, 0.8, 0.5, 0.25][age];
    const [y1, y2] = [7 + Math.round(age * 1.5), 4 + age];
    b.disc(39, y1, 5, (x, y) => [...mix(hex(x + y < 38 + y1 ? '#fff4d8'
        : chance(x >> 1, y >> 1, 4) < 0.25 ? '#d8b088' : '#f0d4a8'), hex('#4a4648'), age * 0.14), alpha]);
    b.disc(52, y2, 2.6, (x, y) => [...mix(hex(x + y < 52 + y2 ? '#d8f0f4' : '#8fb8cc'),
        hex('#44484c'), age * 0.14), alpha]);
}

/* The worm: a thick line through four points, with rings, and a round mouth
 * full of teeth at its end. `open`: how wide the mouth is, 0 to 1. */
function worm(b, points, thick, open) {
    const at = (share, k) => {
        const i = Math.min(points.length - 2, Math.floor(share * (points.length - 1)));
        const t = share * (points.length - 1) - i;
        const [p0, p1, p2, p3] = [-1, 0, 1, 2].map(j => points[within(i + j, 0, points.length - 1)][k]);
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
            (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
    };
    const dot = (x, y, colour) => {
        if (Math.floor(y) < GROUND)
            b.dot(Math.floor(x), Math.floor(y), colour);
    };
    let way = 0;
    let last = [at(0, 0), at(0, 1)];
    let to = [0, -1];
    for (let share = 0.002; share <= 1; share += 0.002) {
        const here = [at(share, 0), at(share, 1)];
        const far = Math.hypot(here[0] - last[0], here[1] - last[1]);
        if (far > 0)
            to = [(here[0] - last[0]) / far, (here[1] - last[1]) / far];
        way += far;
        last = here;
        const seam = way % 5 < 1.2;
        const half = thick * (0.86 + 0.14 * within((1 - share) * 3, 0, 1)) * (seam ? 0.92 : 1.04) *
            (1 + 0.16 * within((share - 0.85) * 7, 0, 1));
        for (let v = -half; v <= half; v += 0.5) {
            const light = (to[1] * v - to[0] * v) / half * 0.62;
            dot(here[0] - to[1] * v, here[1] + to[0] * v,
                step(HIDE, (light > 0.42 ? 0 : light > 0.1 ? 1 : light > -0.25 ? 2 : 3) + (seam ? 1 : 0)));
        }
    }
    const [wide, deep] = [thick * 1.12, thick * 0.62 * open];
    const mouth = (v, w, colour) => dot(last[0] + to[0] * (w + deep * 0.5) - to[1] * v,
        last[1] + to[1] * (w + deep * 0.5) + to[0] * v, colour);
    for (let v = -wide; v <= wide; v += 0.4) {
        for (let w = -deep; w <= deep; w += 0.4) {
            const out = Math.hypot(v / wide, w / deep);
            if (out > 1)
                continue;
            const x = Math.floor(last[0] + to[0] * (w + deep * 0.5) - to[1] * v);
            const y = Math.floor(last[1] + to[1] * (w + deep * 0.5) + to[0] * v);
            mouth(v, w, out > 0.84 ? HIDE[x + y < last[0] + last[1] ? 0 : 2]
                : THROAT[out > 0.62 ? 0 : out > 0.42 ? 1 : out > 0.22 ? 2 : 3]);
        }
    }
    for (let i = 0; i < 11; i++) {
        const angle = (i + 0.5) / 11 * 2 * Math.PI;
        for (let k = 0.82; k > 0.5; k -= 0.08)
            mouth(Math.sin(angle) * wide * k, Math.cos(angle) * deep * k, TOOTH[k > 0.66 ? 0 : 1]);
    }
}

// Where it is, from age to age: it sinks back into the sand.
const WORM = [
    [[[11, 40], [9, 27], [12, 15], [23, 9]], 6.6, 1],
    [[[11, 40], [9, 29], [12, 19], [23, 13]], 6.4, 0.95],
    [[[11, 44], [10, 33], [14, 26], [23, 23]], 6.2, 0.8],
];

function wormAndHole(b, age) {
    if (age < 3) {
        // (Its picture is worked out first: most of its pixels are hit often.)
        const spots = new Map();
        worm({dot: (...spot) => spots.set(spot[1] * b.width + spot[0], spot)}, ...WORM[age]);
        for (const spot of spots.values())
            b.dot(...spot);
    } else if (age === 3) {
        // Only its back is out.
        const hide = HIDE.map(c => mix(c, hex('#5a5048'), 0.35));
        for (let x = 3; x < 25; x++) {
            const top = Math.round(GROUND - 6 * Math.sqrt(Math.max(0, 1 - ((x - 14) / 11) ** 2)));
            for (let y = top; y < GROUND; y++)
                b.dot(x, y, step(hide, (y - top < 1 ? 0 : y - top < 3 ? 1 : 2) + (x % 5 === 0 ? 1 : 0)));
        }
    }
    // The sand it has thrown up.
    for (let x = 0; x < 30; x++) {
        const high = [6, 6, 7, 4][age] * Math.max(0, 1 - Math.abs((x - 11) / 15) ** 1.6) * (0.7 + 0.5 * chance(x, 3));
        for (let j = 0; j < high; j++)
            b.dot(x, GROUND - 1 - j, SAND[age][j > high - 2 ? 0 : j > high - 4 ? 1 : 2]);
    }
    for (let i = 0; i < [18, 14, 9, 3][age]; i++) {
        const angle = chance(i, 2) * 3.4 - 0.1;
        const far = 9 + chance(i, 3) * 12;
        b.dot(11 + Math.cos(angle) * far * 1.1, GROUND - 3 - Math.sin(angle) * far * 0.62, SAND[age][i % 3], 0.9);
    }
}

function desertStill(b, age, sky) {
    if (sky)
        b.sky(DESERT_SKY[age], {side: 9, top: 7, alpha: [0.95, 0.95, 0.85, 0.7, 0.5][age]});
    if (sky || age < 3)
        moons(b, age);
    for (const [x, y] of age < 3 ? [[33, 15], [30, 3], [62, 7], [46, 3], [4, 5]] : [])
        b.dot(x, y, hex('#ffe9c8'), 0.8);
    dune(b, x => 30 - 3 * Math.sin((x - 20) / 8) - 1.5 * hills(x, 3, 9),
        SAND[age].map(c => mix(c, hex('#7a3a48'), 0.45)), 2);
    if (age > 3) {
        // In the end there are its ribs.
        for (let i = 0; i < 5; i++) {
            const high = [9, 13, 14, 11, 7][i];
            for (let j = 0; j < high; j++) {
                const x = 4 + i * 5 + Math.round(3.4 * (j / high) ** 2.4);
                b.dot(x, GROUND - 1 - j, BONE[0]);
                b.dot(x + 1, GROUND - 1 - j, BONE[j > high - 3 ? 1 : 2]);
            }
        }
        b.box(2, GROUND - 2, 26, 1, i => BONE[i % 3 ? 1 : 2]);
    }
    b.ground([SAND[age][0], SAND[age][1], SAND[age][3]]);
    if (age > 2)
        dune(b, x => GROUND - (age - 2) * 2.2 * hills(x, 9, 12), SAND[age], 5);
    if (age < 4)
        wormAndHole(b, age);
}

function desertMoves(b, age, time) {
    for (let i = 0; i < [16, 12, 8, 3.2, 0][age]; i++) {
        const glow = (chance(i, 6) + time * 0.05) % 1;
        b.dot(chance(i, 4) * 68, GROUND - 2 + chance(i, 5) * 5, SPICE[glow < 0.4 ? 0 : glow < 0.7 ? 1 : 2]);
    }
    if (age > 2)
        b.gusts(6, {fast: 2, top: 12, high: 20, long: 3, colour: hex('#b8a68e'), time});
}

/* Which look has which place. As in places.js, but the look alone decides
 * the colours, and `still` is told whether there is a sky: (brush, age, sky),
 * moves: (brush, age, time). One that has `sky` and `life` instead paints all
 * of it, its mascot too, and goes by how much is used, not by an age. */
const ALWAYS = [true, true, true, true, true];
export const OWN_PLACES = {
    stoneWreath: {name: 'Ring of stones', width: 96, at: 36, still: moorStill, moves: moorMoves, lively: ALWAYS},
    sunWheel: {name: 'Temple of the sun', width: 96, at: 36, still: templeStill, moves: templeMoves, lively: ALWAYS},
    windRose: {name: 'Towers above the clouds', width: 96, at: 36, still: towersStill, moves: towersMoves, lively: ALWAYS},
    goldenGates: {name: 'Battlefield', width: 96, at: 36, still: fieldStill, moves: fieldMoves, lively: ALWAYS},
    nomad: {name: 'Desert', width: 68, at: 41, still: desertStill, moves: desertMoves, lively: ALWAYS},
    fallenAngel: ICARUS,
};
