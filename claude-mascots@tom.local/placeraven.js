// SPDX-License-Identifier: GPL-3.0-or-later

/* The tree in which all ravens of the raven king sleep, in front of the moon.
 * They leave it, and it dies.
 */
import {
    GROUND, WIDTH, bird, chance, hex, line, mix, mod, ramps, step, strand,
} from './kingkit.js';

const PLUMES = {L: hex('#7469a8'), l: hex('#3b335c'), p: hex('#241f39'), k: hex('#14111f'), e: hex('#e8d0ff'),
    B: hex('#a49dae'), b: hex('#5a5466')};
const SITS = ['...LLp..', '..LlepBB', '..LlppB.', '.Lllpp..', 'Lllppk..', 'lppkk...', 'k..bb...'];
const LOOKS = ['..LLp...', 'BBpelL..', '.BppLl..', '.Lllpp..', 'Lllppk..', 'lppkk...', 'k..bb...'];
const CAWS = ['...LLpBB', '..LlepB.', '..Llpp.B', '.LllppB.', 'Lllppk..', 'lppkk...', 'k..bb...'];
const OPENS = ['L..LLp..', 'Ll.LepBB', 'LllLppB.', '.lllppL.', '.LlppkLL', 'lppkk..L', 'k..bb...'];
const FLOCK = {l: hex('#4a3f78'), k: hex('#0f0c18'), e: hex('#e0b8ff')};

// A feather that sails down again and again.
function feathers(b, count, time, {from = 0, to = WIDTH, top = 4, seed = 1}) {
    for (let i = 0; i < count; i++) {
        const t = mod(chance(i, seed) * 90 + time * 0.55, 90);
        const y = top + t * 0.62;
        if (y > GROUND - 1)
            continue;
        const x = from + chance(i, seed, 1) * (to - from) + Math.sin(t * 0.22 + i) * 5;
        const flat = Math.cos(t * 0.22 + i) > 0;
        b.dot(x, y, PLUMES.L);
        b.dot(x + (flat ? 1 : -1), y, PLUMES.l);
        b.dot(x + (flat ? 2 : 0), y + (flat ? 0 : 1), PLUMES.p);
    }
}

const DUSK = ramps([
    '#4b2f92 #6a42b4 #8f5cd0 #b984e6 #e0b8f6', '#472e86 #6440a4 #8456be #ab7cd2 #d0a8e4',
        '#3d3160 #534379 #67538c #8772a6 #a996bf',
    '#2b2733 #3d3848 #524c60 #6a6478 #868094', '#26262b #33333a #43434c #56565f #6a6a72',
]);
const MOONS = ramps(['#ffffff #f6eaff #dcc2f8 #b892e2', '#fdf6ff #ecdcf8 #cdb0ea #a884d0',
    '#e4dcec #ccc0d8 #aa9abc #87779c', '#aaa6b0 #938e9c #777283 #5f5a6b',
    '#74727a #656369 #55535a #48464d']);
const WOOD = ramps(['#6c5a86 #3d3152 #211a30 #120e1b', '#69587f #3c314e #211a2f #120e1b',
    '#645a72 #3a3247 #221c2c #131019', '#5c5661 #38343e #232026 #141216',
    '#565358 #38363a #252427 #171618']);
// [points, how thick at its start, until which age it is there]
const LIMBS = [
    [[[24, 37], [23, 28], [26, 20], [24, 13], [28, 6], [27, 1]], 9, 5],
    [[[15, 37], [21, 33], [23, 27]], 5, 5],
    [[[35, 37], [28, 33], [25, 27]], 5, 5],
    [[[25, 18], [33, 11], [44, 8.5], [58, 7.5], [76, 7.5], [93, 9]], 4.8, 3],
    [[[70, 7.5], [77, 3], [84, 1]], 2, 2],
    [[[80, 8], [88, 12], [94, 18]], 2, 2],
    [[[24, 24], [16, 18], [8, 18], [1, 21]], 4, 4],
    [[[26, 14], [18, 9], [9, 9], [1, 6]], 3.8, 4],
    [[[14, 9], [9, 4], [8, 0]], 2, 3],
    [[[25, 25], [34, 20], [41, 21], [47, 18]], 3.4, 2],
    [[[28, 7], [35, 2], [41, 0]], 2.4, 3],
];
// The branch over his head, after it broke.
const STUMP = [[[25, 18], [33, 11], [41, 9]], 4.8];
// Where they sit: [x, y of the feet, until which age, looks left]
const PERCHES = [
    [65, 7, 2, false], [80, 7, 2, true], [51, 8, 1, false], [90, 9, 0, true], [38, 10, 3, false], [6, 18, 3, false],
        [13, 18, 1, true],
    [15, 9, 2, false], [6, 9, 1, true], [35, 20, 1, false], [44, 20, 0, true],
];

function treeStill(b, age, sky) {
    if (sky)
        b.sky(DUSK[age], {side: 11, top: 5, alpha: [0.95, 0.95, 0.9, 0.78, 0.58][age]});
    b.disc(69, 17, 17, (x, y, share) => {
        const sea = [[62, 9, 4], [76, 7, 4], [80, 16, 4], [58, 18, 3]].some(([i, j, r]) => Math.hypot(x - i, y - j) < r +
            chance(x, y, 1));
        return [...step(MOONS[age], share * 1.7 - 0.4 + (sea ? 1 : 0)), share > 0.96 ? 0.6 : 1];
    });
    // Graves on the hill behind.
    b.hill(x => 31.5 - 2.5 * Math.sin((x + 8) / 15), () => mix(DUSK[age][1], DUSK[age][0], 0.4));
    b.ground(ramps(['#5b4b78 #41355a #241d30', '#58496f #3f3455 #241d30', '#524866 #3b344b #231e2c',
        '#494551 #36333c #211f25', '#434246 #323135 #1f1e21'])[age]);
    const wood = WOOD[age];
    const tone = (q, u, x, y) => step(wood, 1.2 + q * 1.6 + (chance(x, y >> 1, 5) < 0.2 ? 0.8 : 0));
    const limbs = LIMBS.filter(([, , until]) => age < until);
    if (age >= 3)
        limbs.push(STUMP);
    limbs.forEach(([points, thick], k) => {
        const cut = age === 4 && k === 0 ? points.slice(0, 4) : points;
        strand(b, cut, u => Math.max(1, thick * (k === 0 ? 1 - u * 0.5 : 1 - u * 0.85)), tone);
    });
    // Twigs at the ends.
    if (age < 3) {
        for (const [x, y, dx, dy] of [[93, 9, 2, 5], [55, 8, 4, 5], [46, 8, 3, -5], [3, 20, -2, 5], [11, 18, -3, 6],
            [38, 1, 4, 3], [16, 9, -2, 5], [40, 20, 3, 4], [72, 7, 3, 4]].slice(0, 9 - age * 2))
            line(b, x, y, x + dx, y + dy, wood[1]);
    }
    if (age > 2) {
        // The big branch lies on the ground.
        strand(b, [[44, 33], [58, 35], [78, 33], [92, 35]], u => 3.4 - u * 2.4, tone);
        line(b, 74, 33, 80, 29, wood[1]);
    }
    if (age === 4) {
        strand(b, [[25, 14], [22, 9], [23, 6]], u => 3 - u * 2, tone);
        line(b, 27, 14, 31, 8, wood[1]);
    }
    // Feathers in the grass.
    for (let i = 0; i < [2, 4, 8, 12, 14][age]; i++) {
        const x = 3 + chance(i, 33) * 88;
        b.box(x, GROUND - 1 + i % 2, 3, 1, j => PLUMES[['l', 'L', 'p'][j]]);
    }
}

function treeMoves(b, age, time, busy) {
    PERCHES.forEach(([x, y, until, left], i) => {
        if (age > until)
            return;
        // At work each of them is off for a while.
        const round = mod(time + i * 23, 120);
        if (busy > 0.3 && round < 46 && i % 2 === 0) {
            const s = round / 46;
            const w = s * Math.PI * 2;
            bird(b, x + Math.sin(w) * (left ? -18 : 18), y - 3 + (1 - Math.cos(w)) * 6, time * 0.8 + i, FLOCK,
                (Math.cos(w) > 0) === left);
            return;
        }
        const n = mod(Math.floor(time * (0.5 + busy)) + i * 13, busy > 0.3 ? 16 : 52);
        const rows = n < 2 ? CAWS : n < 5 && busy > 0.3 ? OPENS : n > 9 && n < 14 ? LOOKS : SITS;
        b.art(left ? rows.map(r => [...r].reverse().join('')) : rows, PLUMES, x - 4, y - 7 + (rows === OPENS ? -1 : 0));
    });
    // The flock that is on its way, away from here.
    const away = Math.round([1, 2, 3, 2, 0][age] + busy * [4, 4, 3, 2, 1][age]);
    for (let i = 0; i < away; i++) {
        const t = mod(time * 0.9 + i * 41, 150);
        const s = t / 150;
        bird(b, 26 + s * 78 - (i % 2) * 6, 15 - s * 9 + Math.sin(t * 0.13 + i * 2) * 4 + i % 3 * 3, time * 0.7 + i, FLOCK);
    }
    feathers(b, Math.round([1, 2, 3, 2, 1][age] + 4 * busy * [1, 1, 0.8, 0.5, 0.3][age]), time, {from: 4, to: 92, seed: 5});
}

export const RAVEN_PLACE = {
    name: 'Raven tree', width: WIDTH, at: 57, still: treeStill, moves: treeMoves,
};
