// SPDX-License-Identifier: GPL-3.0-or-later

/* The hall of the fire king: baskets with big fires, two bowls above him, and
 * a channel full of fire in the floor. One fire after the other goes out, the
 * channel burns shorter and shorter, and the hall gets dark and cold.
 */
import {
    GROUND, WIDTH, chance, hex, line, masonry, mix, mod, ramp, step, wall, within,
} from './kingkit.js';

const HEAT = ramp('#fffad6 #ffe470 #ffb734 #ff8a1e #e4561a #9c2c12');
const WARM = ramp('#0f0706 #20100c #381a12 #552616 #7a3818 #a04c1c #c46424');
const COLD = ramp('#0c0b0b #181615 #272422 #3b3633');
const COOLS = [0, 0.12, 0.38, 0.72, 1];         // how cold the stone is
const ASH = ramp('#8a837c #625c57 #45403d #2d2a29');

// What burns: [x of its middle, row of its rim, from which age on it is dark,
// does it stand on the ground?]
const FIRES = [
    [5, 13, 3, false], [14, 20, 4, false], [5, 28, 2, true],
    [90, 13, 1, false], [81, 20, 2, false], [90, 28, 3, true],
];
const burning = (fires, age) => fires.filter(([, , until]) => age < until);

// How much light falls on a spot. `lamps`: [[x, y, how far, how strong], ...]
const lightOf = lamps => (x, y) => lamps.reduce((all, [cx, cy, far, strong]) =>
    all + strong * Math.max(0, 1 - Math.hypot(x - cx, (y - cy) * 1.1) / far) ** 1.4, 0);

// He stands in the dark of his throne, so that his own fire is seen: 1 close
// to him, 0 far away.
const shadow = (x, y) => within((1.5 - Math.hypot((x - 47.5) / 26.5, (y - 25) / 17)) / 0.32, 0, 1);

const toneOf = age => v => {
    const i = within(Math.round(v), 0, WARM.length - 1);
    return i < COLD.length ? mix(WARM[i], COLD[i], COOLS[age]) : WARM[i];
};

/* Walls, pillars and floor.
 *   base   how light the stone is by itself
 *   gain   how much it takes of the light
 *   most   how bright it gets at most, or no flame is seen before it */
function hall(b, age, light, {base = 1.5, gain = 3.4, most = 4} = {}) {
    const hue = toneOf(age), tone = v => hue(Math.min(v, most));
    const own = base * (1 - 0.35 * COOLS[age]);
    const woven = (x, y) => ((x + y) & 1) * 0.5 - 0.25;
    wall(b, (x, y) => {
        const dark = 1 - 0.85 * shadow(x, y);
        const lit = light(x, y) * gain;
        // Two pillars.
        const p = x - (x < 48 ? 10 : 85);
        if (Math.abs(p) < 2 || ((y < 2 || y > 32) && Math.abs(p) < 4))
            return tone((own + 1.1 - Math.abs(p) * 0.35 + lit + (y % 9 === 8 ? -0.8 : 0)) * dark + woven(x, y) * 0.6);
        const [bright, gap] = masonry(x, y, 9, 5, 11);
        return tone((own + bright * 0.7 + lit - (gap ? 1.3 : 0)) * dark + woven(x, y));
    }, {side: 4, top: 1});
    b.ground([tone(own + 1), tone(own), tone(0.6)]);
    // The fire shines on the floor.
    for (let x = 1; x < WIDTH - 1; x++) {
        const lit = light(x, GROUND - 3) * gain;
        for (let j = 0; j < 3; j++) {
            if (lit > 0.5 + j)
                b.dot(x, GROUND + j, tone(own + lit * (1.1 - j * 0.3) + woven(x, j)), 0.9);
        }
    }
}

// The throne: black blades that stand up behind him, wider than his fire. A
// thin light lies on those edges that look at what burns.
const BLADES = [[19, 14], [24, 10], [29, 7], [35, 4], [41, 2], [47.5, 0], [54, 2], [60, 4], [66, 7], [71, 10], [76, 14]];
function throne(b, age, light, rim = 2.2) {
    const iron = ramp('#6e4c40 #38231e #170d0b').map((c, i) => mix(c, ramp('#55504c #2c2927 #131211')[i], COOLS[age]));
    BLADES.forEach(([x, top], i) => {
        const broken = age > 2 && (i === 3 || i === 8) ? 5 : age > 3 && (i === 4 || i === 10) ? 7 : 0;
        for (let y = top + broken; y < GROUND; y++) {
            const wide = broken ? 2.5 : Math.min(3, (y - top) * 0.45 + 0.5);
            const [from, to] = [Math.ceil(x - wide), Math.floor(x + wide)];
            for (let at = from; at <= to; at++) {
                const [edge, back] = x < 48 ? [from, to] : [to, from];
                b.dot(at, y, at === edge ? mix(iron[0], HEAT[4], within(light(at, y) * rim * 0.45, 0, 0.8))
                    : iron[at === back ? 2 : 1]);
            }
        }
    });
}

const BASKET = [
    'h.........h',
    'hHHHHHHHHHd',
    '.HkHkHkHkd.',
    '.HkHkHkHkd.',
    '..HkHkHkd..',
    '...HHHHd...',
];
const FALLEN = [
    '...HHHd....',
    '.HHkHkHd...',
    'HkHkHkkHdd.',
    'hHkHkHkHHdd',
];
// How wide a flame is, `u` of the way up.
const wideAt = u => u < 0.3 ? 0.72 + u : 1.02 * ((1 - u) / 0.7) ** 0.85;
const heatOf = (u, i, half) => step(HEAT, 0.3 + u * 2.7 + (Math.abs(i) / (half + 0.4)) ** 1.5 * 2.9);

/* A fire. Its lower half stands still and is painted with the walls, only the
 * upper half moves: that saves a lot of pixels.
 *   x, y         the middle of its foot
 *   high, wide   how big it is */
function fire(b, x, y, high, wide) {
    for (let j = 0; j < high / 2; j++) {
        const half = wide / 2 * wideAt(j / high);
        for (let i = -Math.round(half); i <= Math.round(half); i++)
            b.dot(x + i, y - j, heatOf(j / high, i, half));
    }
}
function fireMoves(b, x, y, high, wide, time, busy, seed) {
    const from = Math.ceil(high / 2);
    const tall = high * (1 + 0.12 * Math.sin(time * (0.5 + 0.5 * busy) + seed * 2.4) +
        0.07 * Math.sin(time * 1.3 + seed) + 0.3 * busy);
    for (let j = from; j < tall; j++) {
        const u = 0.5 + 0.5 * (j - from) / (tall - from);
        const half = wide / 2 * wideAt(u);
        const lean = Math.sin(time * (0.45 + 0.45 * busy) + j * 0.45 + seed) * (u - 0.42) * wide * 0.5;
        for (let i = -Math.round(half); i <= Math.round(half); i++)
            b.dot(x + i + lean, y - j, heatOf(u, i, half));
    }
    // A small tongue at its side, and light that runs up inside.
    const side = Math.sin(time * 0.37 + seed) > 0 ? 1 : -1;
    for (let k = 0; k < 2 + 2 * busy; k++)
        b.dot(x + side * (wide / 2 - k * 0.3), y - high * 0.42 - k, HEAT[3 + (k > 1 ? 1 : 0)]);
    const t = mod(time * (0.5 + 0.5 * busy) + seed * 3, high * 0.6);
    b.dot(x - side, y - t, HEAT[0]);
    b.dot(x, y - mod(t + 2, high * 0.5), HEAT[0]);
}

/* The baskets, and the fire in those that still burn. */
function baskets(b, fires, age, high, wide) {
    b.box(0, 0, 21, 1, hex('#2a1a16'));
    b.box(75, 0, 21, 1, hex('#2a1a16'));
    for (const [x, y, until, stands] of fires) {
        const lit = age < until;
        const iron = lit ? ramp('#c8743a #4a261a #1a0d0b')
            : ramp('#7c7672 #4b4643 #242120').map((c, i) => mix(c, ramp('#7a6458 #4c3c36 #241c1a')[i], 1 - COOLS[age]));
        const tone = {h: iron[0], H: iron[1], d: iron[2]};
        // What is seen between its bars: fire, or the last of it.
        const inside = (c, r) => lit ? HEAT[within(r - 1 + (chance(c, r, x) < 0.4 ? 1 : 0), 1, 4)]
            : chance(c, r, x) < 0.16 ? HEAT[5] : hex('#0c0a0b');
        const art = rows => (left, top) => rows.forEach((row, r) => [...row].forEach((letter, c) => {
            if (letter !== '.')
                b.dot(left + c, top + r, letter === 'k' ? inside(c, r) : tone[letter]);
        }));
        if (!stands && age > until) {
            // Its chain broke: it lies there in its ash.
            for (let j = 1; j < 4 + y * 0.25; j++)
                b.dot(x, j, iron[j % 2 ? 0 : 2]);
            art(FALLEN)(x - 5, GROUND - 4);
            heap(b, x + (x < 48 ? 6 : -6), 4, 2);
            continue;
        }
        if (stands) {
            for (let j = 0; j < GROUND - y - 4; j++) {
                b.dot(x - 2 - j, y + 4 + j, iron[1]);
                b.dot(x + 2 + j, y + 4 + j, iron[2]);
            }
        } else {
            for (let j = 1; j < y - 7; j++)
                b.dot(x, j, iron[j % 2 ? 0 : 2]);
            line(b, x, y - 7, x - 5, y - 1, iron[0]);
            line(b, x, y - 7, x + 5, y - 1, iron[1]);
        }
        if (lit)
            fire(b, x, y + 1, high, wide);
        else
            b.box(x - 3, y, 7, 1, i => ASH[i % 3 ? 1 : 0]);
        art(BASKET)(x - 5, y);
    }
}
function basketsMove(b, fires, age, high, wide, time, busy) {
    fires.forEach(([x, y, until, stands], i) => {
        if (age < until) {
            fireMoves(b, x, y + 1, high, wide, time, busy, i * 3 + 1);
        } else if (age === until && !stands) {
            // Smoke of one that has just gone out.
            for (let k = 0; k < 4 + 2 * busy; k++) {
                const t = mod(time * 0.25 + k * 2.4, 11);
                b.dot(x + Math.sin(t * 0.8 + i) * 1.6, y - 1 - t, hex('#a09890'), 0.5 * (1 - t / 11));
            }
        }
    });
}

// A heap of ash on the floor.
function heap(b, x, half, high) {
    for (let i = -half; i <= half; i++) {
        const top = high * Math.sqrt(1 - (i / (half + 0.5)) ** 2);
        for (let j = 0; j < Math.round(top); j++)
            b.dot(x + i, GROUND - 1 - j, step(ASH, (j > top - 1.4 ? 0.3 : 1.6) + chance(x + i, j, 14)));
    }
}
// Ash that has come down, more of it every time.
function ash(b, age) {
    for (let x = 0; x < WIDTH; x++) {
        if (chance(x, age > 3 ? 3 : 0, 15) < [0, 0.08, 0.25, 0.55, 0.9][age])
            b.dot(x, GROUND, step(ASH, 0.6 + chance(x, 16) * 2), 0.9);
    }
    const heaps = [[13, 5, 2, 3], [83, 6, 2.6, 3], [4, 4, 3, 4], [18, 4, 2, 4], [92, 4, 3.4, 4], [76, 4, 2, 4]];
    for (const [x, half, high, from] of heaps) {
        if (age >= from)
            heap(b, x, half, high);
    }
}

// What flies about: sparks as long as something burns, ash, and in the end the
// embers that are left in it.
const EMBERS = [[4, 33], [12, 34], [15, 33], [19, 34], [77, 34], [82, 33], [86, 34], [92, 32], [90, 34], [7, 34]];
function flies(b, fires, age, time, busy, much = 1) {
    const left = burning(fires, age);
    for (let i = 0; left.length && i < left.length * (0.7 + 2.2 * busy) * much; i++) {
        const [x, y] = left[i % left.length];
        const t = mod(time * (0.5 + 0.3 * busy) + chance(i, 12) * 18, 18);
        b.dot(x + Math.sin(t * 0.6 + i * 2) * (1.5 + t * 0.3), y - 8 - t * 0.9, HEAT[1 + Math.floor(t / 6)], 1 - t / 20);
    }
    for (let i = 0; i < (1 + age * 1.6) * (0.7 + 1.1 * busy); i++) {
        const t = mod(time * (0.4 + 0.2 * busy) * (0.7 + 0.6 * chance(i, 17)) + chance(i, 18) * 33, 33);
        b.dot(chance(i, 19) * 95 + Math.sin(time * 0.12 + i) * 2, 1 + t, ASH[i % 2], 0.7);
    }
    if (age > 2) {
        EMBERS.slice(0, age === 3 ? 4 : 10).forEach(([x, y], i) => {
            const on = 0.25 + 0.75 * Math.max(0, Math.sin(time * (0.1 + 0.25 * busy) + i * 1.9));
            b.dot(x, y, HEAT[on > 0.8 ? 3 : 4], on);
            if (busy > 0.3 && on > 0.7) {
                b.dot(x + 1, y, HEAT[4], on * 0.8);
                b.dot(x, y - 1, HEAT[2], on * busy);
            }
        });
    }
}

const [HIGH, WIDE] = [12, 9];
// Two bowls on the throne: [x, row of the rim, from which age on it is dark]
const BOWLS = [[28, 6, 3], [67, 6, 2]];
// The channel: how far it burns from the middle to both sides.
const LONG = [45, 36, 25, 12, 0];
const burns = (x, age) => Math.abs(x - 47.5) < LONG[age];

function hallStill(b, age) {
    const lamps = [
        ...burning(FIRES, age).map(([x, y]) => [x, y - 4, 25, 0.95]),
        ...burning(BOWLS, age).map(([x, y]) => [x, y, 12, 0.5]),
    ];
    const light = lightOf(lamps);
    hall(b, age, light, {base: 1.7, gain: 3.8, most: 4.4});
    throne(b, age, light, 3);
    ash(b, age);
    for (const [x, y, until] of BOWLS) {
        const lit = age < until;
        if (lit)
            fire(b, x, y, 6, 5);
        const iron = {h: hex(lit ? '#c8743a' : '#6a625e'), H: hex(lit ? '#3a1d15' : '#38343a'), d: hex('#170d0c')};
        b.art(['hHHHHHd', '.HHHHd.', '..HHd..'], iron, x - 3, y + 1);
    }
    baskets(b, FIRES, age, HIGH, WIDE);
    for (let x = 3; x < WIDTH - 3; x++) {
        const lit = burns(x, age);
        b.dot(x, GROUND, lit ? mix(hex('#3a1c12'), HEAT[4], 0.3) : hex(age > 3 ? '#2b2a2d' : '#241815'));
        for (let j = 1; j < 3; j++)
            b.dot(x, GROUND + j, lit ? step(HEAT, 1.6 + j * 0.7 + chance(x >> 1, j, 81) * 1.4)
                : hex(chance(x, j, 82) < 0.3 ? '#4a4643' : '#141113'));
    }
}

function hallMoves(b, age, time, busy) {
    BOWLS.forEach(([x, y, until], i) => {
        if (age < until)
            fireMoves(b, x, y, 6, 5, time, busy, i * 5 + 2);
    });
    basketsMove(b, FIRES, age, HIGH, WIDE, time, busy);
    // Fire runs along the channel, and licks up out of it.
    for (let x = 4; x < WIDTH - 4; x++) {
        if (!burns(x, age))
            continue;
        const side = x < 48 ? -1 : 1;
        const v = Math.sin(x * 0.7 - side * time * (0.3 + 0.5 * busy)) + Math.sin(x * 0.31 + time * 0.23);
        if (v > 0.9)
            b.dot(x, GROUND + 1, HEAT[v > 1.5 ? 0 : 1]);
        if (v > 1.2 - 0.5 * busy)
            b.dot(x, GROUND, HEAT[v > 1.5 ? 1 : 3]);
        if (busy > 0.3 && v > 1.3)
            b.dot(x, GROUND - 1, HEAT[v > 1.6 ? 2 : 4], busy);
    }
    flies(b, FIRES, age, time, busy, 1.2);
}

export const FIRE_PLACE = {
    name: 'Baskets of fire', width: WIDTH, at: 36, still: hallStill, moves: hallMoves,
};
