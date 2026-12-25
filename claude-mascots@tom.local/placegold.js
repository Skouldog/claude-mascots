// SPDX-License-Identifier: GPL-3.0-or-later

/* A pair of scales as big as the hall of the golden king: gold in one pan, lead
 * in the other. What is spent goes over to the other side.
 */
import {
    GROUND, WIDTH, chance, glint, hex, mix, mod, ramp, ramps, shade, specks, step, wall, within,
} from './kingkit.js';

const GOLD = ramp('#fffbd8 #ffe680 #f6b93a #c57f1e #7c4712 #4a270c');
const WHITE = [1, 1, 1];
const gem = colour => [mix(hex(colour), WHITE, 0.65), hex(colour), shade(hex(colour), 0.6)];
const RUBY = gem('#e8283e');

// A coin that turns: seen from the front, half, and from its edge.
const COIN = [['.YY.', 'YyyO', 'YyyO', '.OO.'], ['.Y.', 'YyO', 'YyO', '.O.'], ['Y', 'y', 'O', 'O'],
    ['.Y.', 'YyO', 'YyO', '.O.']];
const COINS = {Y: GOLD[0], y: GOLD[1], O: GOLD[3]};
const coin = (b, x, y, n) => {
    const rows = COIN[mod(Math.floor(n), 4)];
    b.art(rows, COINS, Math.round(x - rows[0].length / 2), Math.round(y - 2));
};

const PALACE = ramps([
    '#7a2238 #571728 #37101c #1d0a11', '#70223a #511828 #34111c #1c0a11', '#5c2736 #431d28 #2c141c #190c11',
    '#443036 #33252a #221a1d #151112', '#383436 #2a2729 #1d1b1d #121112',
]);
const METAL = ramps(['#fff3b4 #ffd55e #dc9a2c #935a18 #55300f', '#fae9ac #f4ca5a #cf902d #8a551a #503010',
    '#dccb98 #c8a65a #a67838 #714c22 #453018', '#a59c86 #887c62 #6b5e48 #4b4030 #332b22',
    '#7f7b72 #686459 #524e45 #3b3731 #292622']);
const LEAD = ramp('#8b93a4 #5f6778 #434a59 #2c313c #191c23');
const [LEFT, RIGHT] = [17, 79];
const TILT = [6, 3.5, 0, -3.5, -6];

function scalesStill(b, age, sky) {
    const cloth = PALACE[age];
    const metal = METAL[age];
    wall(b, (x, y) => {
        // Heavy curtains, open in the middle.
        const from = Math.abs(x - 47.5);
        const open = 13 + (y / 34) ** 2 * 5;
        if (from < open) {
            const d = Math.hypot(x - 47.5, (y - 15) * 1.1) / 22;
            return mix(hex('#ffcf70'), cloth[2], within(0.25 + Math.floor(d * 6) / 6 * 0.95 + age * 0.13, 0, 1));
        }
        const fold = Math.sin(from * 0.95 + Math.sin(y * 0.12) * 0.8);
        if (age > 1 && chance(x >> 1, y >> 2, 8) < (age - 1) * 0.045 + (y > 26 ? (age - 1) * 0.07 : 0))
            return cloth[3];
        return from < open + 1.4 ? metal[1] : step(cloth, 1.2 - fold * 1.3 + (y > 30 ? 0.5 : 0));
    }, {side: 7, top: 2, alpha: sky ? 1 : 0.85});
    // Columns of gold. The gold comes off, and there is only stone.
    for (const x of [1, 88]) {
        for (let y = 3; y < GROUND; y++) {
            for (let i = 0; i < 7; i++) {
                const light = [0.2, 0.8, 1.5, 1, 2, 2.6, 3.4][i];
                const off = chance(x + (i >> 1), y >> 1, 9) < [0, 0.08, 0.3, 0.7, 1][age];
                b.dot(x + i, y, off ? step(ramp('#9a94a0 #77717e #57525e #3b3742'), light * 0.8) : step(metal, light));
            }
        }
        b.box(x - 1, 3, 9, 2, (i, j) => metal[j + (i > 5 ? 2 : 0)]);
        b.box(x - 1, 32, 9, 3, (i, j) => metal[(j === 0 ? 0 : 2) + (i > 5 ? 1 : 0)]);
    }
    b.ground([mix(cloth[0], metal[2], 0.45), cloth[0], cloth[2]]);
    for (let x = 4; x < 94; x += 8)
        b.box(x, GROUND, 4, 2, mix(metal[1], cloth[1], 0.25 + age * 0.12));
    // Steps, and what the beam hangs on.
    b.box(33, 33, 30, 1, i => metal[i < 16 ? 0 : 1]);
    b.box(30, 34, 36, 1, i => metal[i < 18 ? 1 : 2]);
    b.box(46, 3, 4, 30, i => metal[[0, 1, 2, 3][i]]);
}

const BARS = ['.WWWWW.', 'WwwwwwK', 'wwwwwKK'];
function scalesMoves(b, age, time, busy) {
    const metal = METAL[age];
    // The beam swings a little; at work, with every coin.
    const swing = Math.sin(time * (0.1 + 0.16 * busy)) * (0.35 + 0.9 * busy);
    const tilt = within(TILT[age] + swing, -6.5, 6.5);
    for (let x = LEFT - 1; x <= RIGHT + 1; x++) {
        const u = (x - 48) / 31;
        const y = 6 - u * tilt - (1 - Math.abs(u)) * 1.6;
        const thick = 2 + (1 - Math.abs(u)) * 1.6;
        for (let j = 0; j < thick; j++)
            b.dot(x, y + j - thick / 2, metal[j < 1 ? 0 : j < 2 ? 1 : 3]);
    }
    b.disc(48, 5, 4.2, (x, y, share) => metal[share > 0.75 ? (x + y < 53 ? 0 : 3) : share > 0.4 ? 2 : 1]);
    b.box(47, 4, 2, 2, (i, j) => RUBY[i + j === 0 ? 0 : i + j === 1 ? 1 : 2]);

    const gold = [10, 8, 5.4, 2.6, 0][age];
    const lead = [0, 2, 3, 5, 7][age];
    for (const [x, down, isGold] of [[LEFT, tilt, true], [RIGHT, -tilt, false]]) {
        const from = 6 + down;
        const pan = Math.min(33, 25 + down);
        for (const way of [-1, 1]) {
            for (let y = from + 1; y < pan; y++) {
                const at = x + way * (y - from) / (pan - from) * 11;
                b.dot(at, y, metal[(Math.floor(y) & 1) ? 1 : 3]);
            }
        }
        b.disc(x + 0.5, from, 2, (i, j) => metal[i + j < x + from ? 0 : 2]);
        if (isGold) {
            for (let i = -10; i <= 10; i++) {
                const high = gold * (1 - (Math.abs(i) / 10.6) ** 1.8) + (chance(i, 97) - 0.5) * 1.2;
                for (let j = 0; gold && j < high; j++)
                    b.dot(x + i, pan - 1 - j, step(GOLD, 1.8 +
                        ((i + (j % 2) * 2 + 20) % 4 === 0 ? 1 : 0) - (j > high - 1.5 ? 1.5 : 0) + i * 0.06 +
                        (chance(i, j, 5) - 0.5)));
            }
        } else {
            // Bars of lead.
            const spots = [[-3, 0], [-8, 0], [3, 0], [-6, 1], [0, 1], [-3, 2], [-9.5, 0]];
            for (const [i, row] of spots.slice(0, lead))
                b.art(BARS, {W: LEAD[0], w: LEAD[1], K: LEAD[3]}, x + i, pan - 3 - row * 3);
        }
        for (let i = -12; i <= 12; i++) {
            const deep = 3.2 * Math.sqrt(1 - (i / 12.6) ** 2);
            for (let j = 0; j < deep; j++)
                b.dot(x + i, pan + j, metal[j < 1 ? (i < 3 ? 0 : 1) : i < -3 ? 1 : i < 5 ? 2 : 3]);
        }
    }
    // At work gold leaps out of its pan and is lead when it lands.
    for (let i = 0; busy > 0.3 && i < [5, 5, 4, 3, 1][age]; i++) {
        const t = mod(time * 0.045 + i / 5 + chance(i, 98) * 0.2, 1);
        const x = LEFT + 6 + (RIGHT - LEFT - 12) * t;
        const y = 24 + tilt * (1 - 2 * t) - 8 - Math.sin(t * Math.PI) * 13 + t * 4;
        if (t < 0.52) {
            coin(b, x, y, time * 0.8 + i);
        } else {
            b.box(x - 1, y - 1, 3, 3, (p, q) => LEAD[p + q < 2 ? 0 : p + q < 3 ? 1 : 3]);
        }
    }
    const every = busy > 0.3 ? 9 : 30;
    if (age < 4 && mod(time, every) < 4) {
        const n = Math.floor(time / every);
        glint(b, LEFT + Math.floor((chance(n, 99) - 0.5) * 16), 24 + tilt - Math.floor(chance(n, 98) * gold * 0.7),
            [0.5, 1, 0.8, 0.3][Math.floor(mod(time, every))]);
    }
    specks(b, Math.round((3 + 10 * busy) * [1, 0.85, 0.6, 0.3, 0.15][age]),
        {time, from: 26, to: 70, low: 33, high: 30, rises: 0.35, colours: [GOLD[0], GOLD[1]], seed: 5, alpha: 0.75});
}

// (He stands on the steps under the scales.)
export const GOLD_PLACE = {
    name: 'The scales', width: WIDTH, at: 36, up: 2, still: scalesStill, moves: scalesMoves,
};
