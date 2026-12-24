// SPDX-License-Identifier: GPL-3.0-or-later

/* The kings of the elements: fire, ice and the moon. Each has a scenery that
 * is about as wide as two mascots (see scenery.js, also for how much may move
 * when). Their people are in captives.js.
 */
import {noise} from './painter.js';
import {
    Sheet, along, bodyOf, figure, glint, inks, kept, specks, step,
} from './scenery.js';

const wave = turns => Math.sin(turns * 2 * Math.PI);

// ---- the fire king -----------------------------------------------------------

const FIRE = {
    2: '#d97757', 3: '#c26648', 4: '#a4533b', W: '#fff9d2', Y: '#ffe06a', G: '#ffbf3a', O: '#ff8f26',
    o: '#ee5a1c', r: '#b92f17', R: '#741b14', S: '#3f1013', I: '#8a7a78', i: '#55474a', j: '#33282d',
    J: '#1d161b',
};
const fireBody = figure({
    colours: FIRE,
    skin: [
        '....GGGGGGGGGGGGGGGG....',
        '....O22222222222222O....',
        '....O33333333333333O....',
        '....O33333333333333O....',
        '....O3YW33333333WY3O....',
        '....O3WW33333333WW3O....',
        'GGGG33WW33333333WW33GGGG',
        'O33333GY33333333YG33333O',
        'O3333333333333333333333O',
        'O4333333333333333333334O',
        '....O33333333333333O....',
        '....O33333333333333O....',
        '....O33333333333333O....',
        '....O33333333333333O....',
        '....OO..OO....OO..OO....',
        '....OO..OO....OO..OO....',
        '....rr..rr....rr..rr....',
        '....RR..RR....RR..RR....',
    ],
    crown: [[
        '.......WW.......',
        '.......GO.......',
        'W...G..Ii..G...W',
        'O..IiJ.ij.IiJ..O',
        'Ii.IijIijJIij.iJ',
        'IiiIijIijJiijiiJ',
        'IIIiiiiOoiiiijjj',
        'JJJJJJJYGJJJJJJJ',
        '.JjjjjJJJJjjjjJ.',
    ], 4, 0],
    belt: [[
        'JIiiiiJYYJiiiijJ',
        '.JJJJJ.OO.JJJJJ.',
    ], 4, 18],
    bands: [[
        'Ii.',
        'ijJ',
        'IiJ',
    ], 1, 13],
    lines: ['S', 'O'],
    tints: {eyes: 'WYG', front: 'WYGOo'},
});
// Tongues of fire: from where, through where, to where.
const FEATHERS = [
    [[3, 20], [-3, 22], [-9, 23.6]], [[3, 18.6], [-5, 19.4], [-12, 19.4]], [[3, 17], [-6, 16], [-14, 14.6]],
    [[3, 15.6], [-6, 12.4], [-14, 9]], [[3, 14.6], [-5, 9], [-12.4, 3.8]], [[3, 13.6], [-3, 6.6], [-8.6, 0.2]],
    [[4, 12.6], [0, 5.6], [-3.4, 0.4]],
];
const FLICKERS = 12;            // pictures of the wings
/* His wings. how: 0 he rests: they glow, and hardly move; 1 he works: they
 * blaze, heat runs through them, the two wings in turn; 2 he needs you: they
 * shoot up. */
const fireWings = kept((how, n) => {
    const sheet = new Sheet();
    for (const right of [false, true]) {
        sheet.mirrored = right;
        const at = n / FLICKERS + (how === 1 && right ? 0.5 : 0);
        FEATHERS.forEach(([foot, middle, tip], i) => {
            const sway = how ? 1.5 * wave(at + i * 0.31) : 0.45 * wave(at) * (i % 2 ? 1 : -1);
            const long = how === 2 ? 1.04 + 0.12 * wave(at * 2 + i * 0.2)
                : how ? 0.96 + 0.13 * wave(at + i * 0.43) : 1 + 0.02 * wave(at);
            const to = tip.map((v, k) => foot[k] + (v - foot[k]) * long);
            const heat = u => (how ? (how === 2 ? 1.1 : 0.9) * wave(u * 1.1 - at * (how === 2 ? 2 : 1) + i * 0.17) - (how === 2 ? 0.5 : 0)
                : 0.3 * wave(at) * wave(u + i * 0.3));
            sheet.tongue([foot, [middle[0], middle[1] + sway * 0.6], [to[0], to[1] + sway]],
                u => 4.6 * (u < 0.55 ? 0.7 + u * 0.55 : (1 - u) ** 0.62 * 1.52),
                (q, u) => q > 0.5 ? step('oorR', u * 3 + heat(u) * 0.6)
                    : step('WYGOor', u * 4.6 + (q < -0.5 ? -0.8 : 0.2) + heat(u)));
        });
        sheet.tongue([[4, 14], [0, 10.6], [-2.6, 8]], u => 5 * (1 - u) + 1, (q, u) => step('WYG', u * 2.4 + q));
    }
    return sheet.layer();
});
const fireInk = inks(FIRE);
const emberInk = inks(FIRE, 'YGO');

export const fireKing = {
    left: 15, right: 15, hops: 0.5, rests: 3,
    behind(c) {
        c.layer(fireWings(c.lively, Math.floor(c.step / [9, 2, 1][c.lively]) % FLICKERS), fireInk(c), {to: 'floor'});
        fireBody.seam(c);
    },
    skin: fireBody.skin,
    eyes: fireBody.eyes,
    front(c) {
        fireBody.front(c);
        // Embers fly off the wings.
        const ink = emberInk(c);
        specks(c, [ink.Y.colour, ink.O.colour, ink.G.colour], {
            count: [Number(c.step > 0), 10, 14][c.lively], lasts: c.lively ? 13 : 26, seed: 5,
            place: (i, k) => {
                const x = 1 + noise(i, k, 3) * 13;
                return [noise(i, k, 8) < 0.5 ? -x : 23 + x, 8 + noise(i, k, 4) * 12];
            },
            moves: (age, i) => [Math.sin(age * 5 + i) * 1.5, -age * 12],
        });
    },
};

// ---- the ice king ------------------------------------------------------------

const ICE = {
    1: '#f0966f', 2: '#d97757', 3: '#c26648', W: '#ffffff', a: '#dcecf5', b: '#abcada', c: '#7ba3ba',
    g: '#e9b7a4', B: '#7fe3ff', C: '#2fa8e0', D: '#1668a8', j: '#c4e8f7', J: '#8fcbe6', i: '#5aa0cb',
    I: '#3573a5', k: '#224f7c', K: '#173552',
};
const iceBody = figure({
    colours: ICE,
    skin: [
        '....WWWWWWWWWWWWWWWW....',
        '....aaggaaaaagaaaaag....',
        '....a11gg222g22gggab....',
        '....111222222222ba3b....',
        '....a1WB22222222BW3b....',
        '....a1WW22222222WW3b....',
        'WWWW22WW22222222WW33WWWW',
        'aggg22BW22222222WB33aaaa',
        'ag2222222222222b33333g3b',
        'aaa22222b22222ba3333bbbb',
        '....2222ab222222ab33....',
        '....a2ba22222222ba33....',
        '....22ab2222222233a3....',
        '....aa2222a22b223333....',
        '....22..22....22..33....',
        '....a2..2a....22..b3....',
        '....22..22....bb..bb....',
        '....2a..a2....bb..3b....',
    ],
    crown: [[
        '.......Wj.......',
        '......WjJi......',
        '......WjJi......',
        '.W..W.WjJi.W..W.',
        'WjJWjJWjJiWjJWjJ',
        'WjJWjJWjJiWjJWjJ',
        'WWjjjjWBCjJJJJJi',
        'iIIIIIiCDIIIIIIk',
    ], 4, 1],
    belt: [[
        'jJJJJJWBCJJJJJJi',
        '.......CD.......',
    ], 4, 18],
    bands: [[
        '.W.',
        'WjJ',
        'jJi',
        '.i.',
    ], 2, 14],
    bandsRight: [[
        '.j.',
        'Jjj',
        'iJj',
        '.i.',
    ], 19, 14],
    lines: ['K', 'K'],
    tints: {eyes: 'B', front: 'BCD'},
});
// Crystals, from the back to the front: [foot, tip x, tip y, width], and
// their colours from the lit edge to the dark one.
const CRYSTALS = [
    ['IkkK', [[9, 3, -1, 6], [5, -5, 3.4, 5.4], [1, -12, 10.6, 5], [12, 12, -2, 8]]],
    ['JiIk', [[7, -1.4, 0, 5], [2, -9, 7, 4.8], [-1, -14, 16, 4.2]]],
    ['WjJi', [[2, -4.6, 9.4, 4.4], [-2, -10, 15, 3.8], [-6, -13.6, 21, 3]]],
];
const LIGHTER = 'KkIiJjW';
const SWEEP = 18;
/* The cathedral. n: 0 at rest, else light runs up through it, from its foot to
 * the tips; `grown`: how far the crystals have shot up. */
const cathedral = kept((n, grown) => {
    const sheet = new Sheet();
    for (const [ramp, list] of CRYSTALS) {
        for (const [foot, x, y, w] of list) {
            sheet.blade(foot, 27, x - (x < 12 ? grown * 0.6 : 0), y - grown * (foot < 8 ? 1.3 : 0.4), w,
                q => ramp[q < -0.55 ? 0 : q < 0.05 ? 1 : q < 0.6 ? 2 : 3], 0.72);
        }
    }
    sheet.fold();
    if (n) {
        sheet.map((letter, x, y) => {
            const off = Math.hypot(x - 11.5, (y - 26) * 1.15) - n / SWEEP * 40;
            return off > 0 || off < -6 ? letter : step(LIGHTER, LIGHTER.indexOf(letter) + (off > -3 ? 2 : 1));
        });
    }
    return sheet.layer();
});
const iceInk = inks(ICE);
// Icicles on its arms and between its legs: [x, y, how long].
const ICICLES = [
    [[0, 18, 4], [2, 18, 2], [3, 18, 5]], [[20, 18, 3], [22, 18, 5], [23, 18, 2]],
    [[6, 22, 2], [11, 22, 3], [13, 22, 2], [16, 22, 2]],
];
export const icicles = kept((which, longer) => {
    const sheet = new Sheet();
    for (const [x, y, long] of ICICLES[which]) {
        const end = long + (noise(x, longer) < 0.5 ? Number(longer) : 0);
        for (let i = 0; i < end; i++)
            sheet.set(x, y + i, i === end - 1 ? 'c' : i ? 'b' : 'a');
    }
    return sheet.layer();
});
export function hangIcicles(c, ink, longer = 0) {
    ['left', 'hand', 'floor'].forEach((to, i) => c.layer(icicles(i, longer), ink, {to}));
}
// Where it can glint.
const FACETS = [[-13, 17], [-9, 8], [-12, 11], [-4, 10], [27, 10], [32, 8], [36, 17], [28, 1], [-5, 4], [33, 16]];

export const iceKing = {
    left: 15, right: 15, hops: 0.35, rests: 2,
    behind(c) {
        const sweeps = c.lively === 1 ? 1 + c.step % (SWEEP + 4) : c.lively ? 1 + c.step * 2 % SWEEP : 0;
        const grown = c.lively === 2 ? [0, 1, 2, 3, 3, 2, 1, 0][c.step % 8] : 0;
        c.layer(cathedral(sweeps > SWEEP ? 0 : sweeps, grown), iceInk(c), {to: 'floor'});
        iceBody.seam(c);
        hangIcicles(c, iceInk(c));
    },
    skin: iceBody.skin,
    eyes: iceBody.eyes,
    front(c) {
        iceBody.front(c);
        // A glint, rarely; many while he works, and ice dust that sinks.
        const every = [46, 9, 5][c.lively];
        for (let i = 0; i < (c.lively ? 2 : 1); i++) {
            const at = c.step + 10 + i * Math.round(every / 2);
            const [x, y] = FACETS[Math.floor(noise(Math.floor(at / every), i, 6) * FACETS.length)];
            glint(c, ICE_WHITE, x, y, at % every / 8, 'floor');
        }
        if (c.lively) {
            specks(c, [ICE_WHITE, iceInk(c).j.colour], {
                count: 9, lasts: 20, seed: 9,
                place: (i, k) => [-14 + noise(i, k, 3) * 51, noise(i, k, 4) * 10],
                moves: (age, i) => [Math.sin(age * 4 + i) * 1.6, age * 15],
            });
        }
    },
};
const ICE_WHITE = [1, 1, 1];

// ---- the moon king -----------------------------------------------------------

const NIGHT = {
    W: '#fbfaf4', a: '#dcdce2', b: '#b2b4c2', c: '#83869a', d: '#3a3d50', e: '#262838', f: '#171824',
    Q: '#14141e', q: '#83869a', m: '#191c38', l: '#2a2f5c', S: '#eef0ff', s: '#b9bede', t: '#7d83ad',
    T: '#4c5178', y: '#fff1b8',
};
const moonBody = figure({
    colours: NIGHT,
    skin: [
        '....WWWWaaacdddddddd....',
        '....Waaabbbbceeeeeed....',
        '....Wcbbbbbbcfffffed....',
        '....Wabbbbbbcfffffed....',
        '....abQqaabbcfffbaed....',
        '....abQQaabbbcffWaed....',
        'WWWWaaQQbbaabcffWafedddd',
        'WWaaaaQQbbaabcffbaffeeed',
        'Waaaaaaaaabbbcffffffeeed',
        'abbbaaaaaabbbcfffffeeeed',
        '....Waaaccbbcfffffed....',
        '....Waaacbbbcfffffed....',
        '....Wacbbbbbceffeeed....',
        '....Wabcbbbcceeeeeed....',
        '....Wa..ab....ed..ed....',
        '....Wa..ab....ed..ed....',
        '....Wa..ab....ed..ed....',
        '....ab..bc....ed..ed....',
    ],
    crown: [[
        '......WWWW......',
        '.....WWbWWa.....',
        '.....WWWWab.....',
        'S..S.WbWWab.S..S',
        'St.St.Waab.St.St',
        'SstSstSttTSstSst',
        'SSSSSSSyySSSSSSt',
        'TTTTTTTtTTTTTTTT',
    ], 4, 1],
    belt: [[
        'SSSSSSSyySstttTT',
        '.......tT.......',
    ], 4, 18],
    bands: [[
        'Ss',
        'tT',
    ], 1, 14],
    tints: {skin: 'Qq', eyes: 'QqW', front: 'yT'},
});
// The arch: an oval around this middle.
const ARCH = {cx: 12, cy: 19, rx: 23.4, ry: 19.2};
// Where the moons are on it, in degrees (0 is over the crown): each one goes
// on to the next place, waxes until it is over him and wanes after that.
const PLACES = [-132, -97, -68, -39, 0, 39, 68, 97, 132];
const WAXES = [[-132, 0], [-97, 0], [-68, 0.2], [-39, 0.36], [0, 0.5], [39, 0.64], [68, 0.8], [97, 1], [132, 1]];
const MOVES = 24;               // steps from one place to the next
const STARS = [[-10, 13], [-7, 7], [-2, 4], [29, 6], [32, 10], [34, 20], [-9, 21], [25, 3]];

// Is this spot of a moon lit? p: 0 it is new, 0.5 it is full, 1 new again.
function lights(dx, dy, r, p) {
    const edge = Math.sqrt(Math.max(0, r * r - dy * dy)) * Math.cos(p * 2 * Math.PI);
    return p <= 0.5 ? dx > edge : dx < -edge;
}
function moon(sheet, cx, cy, r, p, seed) {
    const [mx, my] = [Math.round(cx * 2) / 2, Math.round(cy * 2) / 2];
    for (let y = Math.floor(my - r - 1); y <= my + r + 1; y++) {
        for (let x = Math.floor(mx - r - 1); x <= mx + r + 1; x++) {
            const [dx, dy] = [x + 0.5 - mx, y + 0.5 - my];
            const d = Math.hypot(dx, dy);
            if (d > r)
                continue;
            const spot = noise(x - seed[0], y - seed[1], 5) > 0.82 ? 1 : 0;
            sheet.set(x, y, lights(dx, dy, r, p) ? step('WWab', (dx + dy) / r + 1 + spot)
                : d > r - 1 ? (p < 0.02 || p > 0.98 ? 'c' : 'T') : 'e');
        }
    }
}
// n: how far the moons have come; full: 0 to 4, all of them become full;
// stars: which of the stars are out.
const arch = kept((n, full, stars) => {
    const {cx, cy, rx, ry} = ARCH;
    const sheet = new Sheet().round(cx, cy, (r, w, x, y) => {
        const [dx, dy] = [x + 0.5 - cx, Math.min(0, y + 0.5 - cy)];
        const oval = less => Math.hypot(dx / (rx - less), dy / (ry - less));
        if (oval(0) > 1 || oval(8.2) < 1)
            return null;
        return oval(1.05) > 1 ? (x < 12 ? 'S' : 's') : oval(7.2) < 1 ? 't' : oval(1.05) > 0.955 ? 'l' : 'm';
    });
    if (stars >= 0) {
        STARS.forEach(([x, y], i) => {
            const at = (Number(stars) + i * 3) % 12;
            if (at < 4 && sheet.get(x, y) === 'm')
                sheet.set(x, y, at === 1 || at === 2 ? 'S' : 't');
        });
    }
    const spot = degrees => [cx + Math.sin(degrees * Math.PI / 180) * (rx - 4.1),
        cy - Math.cos(degrees * Math.PI / 180) * (ry - 4.1)];
    for (let i = 0; i < PLACES.length - 1; i++) {
        const at = PLACES[i] + (PLACES[i + 1] - PLACES[i]) * n / MOVES;
        const [x, y] = spot(at);
        const [x0, y0] = spot(PLACES[i]);
        const p = along(WAXES, at);
        moon(sheet, x, y, 2.7, p + (0.5 - p) * full / 4, [Math.round(x - x0), Math.round(y - y0)]);
    }
    return sheet;
});
const MOON_CROWN = new Sheet().art([
    '......WWWW......',
    '.....WWbWWa.....',
    '.....WWWWab.....',
    'S..S.WbWWab.S..S',
    'St.St.Waab.St.St',
    'SstSstSttTSstSst',
    'SSSSSSSyySSSSSSt',
    'TTTTTTTtTTTTTTTT',
], 4, 1).spots();
// Around him it is free: what is near his body and his crown is left out.
const archAround = kept((n, full, stars, rows, head) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const down = Number(head) * 2;
    const near = new Set();
    for (const [x, y] of MOON_CROWN) {
        for (let j = -2; j <= 2; j++) {
            for (let i = -2; i <= 2; i++) {
                if (Math.hypot(i, j) < 2.3)
                    near.add(`${x + i}/${y + j + down}`);
            }
        }
    }
    return arch(n, full, stars).where((x, y) => {
        for (let j = -1; j <= 1; j++) {
            for (let i = -1; i <= 1; i++) {
                if (isBody(x + i, y + j))
                    return false;
            }
        }
        return y > 8 + down || !near.has(`${x}/${y}`);
    }).layer();
});
const nightInk = inks(NIGHT, 'Sst');

export const moonKing = {
    left: 12, right: 12, hops: 0.35, rests: 3,
    behind(c) {
        const full = c.lively === 2 ? [0, 1, 2, 3, 4, 4, 3, 2, 1, 0][c.step % 10] : 0;
        c.layer(archAround(c.worked % MOVES, full, c.lively === 1 ? Math.floor(c.step / 2) % 12 : c.lively ? 5 : -1,
            c.rows.join('|'), c.headRow), nightInk(c), {to: 'floor'});
        // The light of the rim runs along it.
        const every = [64, 16, 8][c.lively];
        const s = (c.step + every - 6) % every / [9, 14, 8][c.lively];
        if (s < 1) {
            for (let k = 0; k < 3; k++) {
                const w = (-100 + 200 * s - k * 5) * Math.PI / 180;
                c.dot(MOONLIGHT, 11.5 + Math.sin(w) * 22.6, 18.5 - Math.cos(w) * 18.4, 1, 1, 1 - k * 0.3, 'floor');
            }
        }
    },
    skin: moonBody.skin,
    eyes: moonBody.eyes,
    front(c) {
        moonBody.front(c);
        c.dot(MOONLIGHT, 11, 7, 1, 1, c.lively ? 0.5 + 0.5 * Math.sin(c.t * 5) : 0, 'head');
    },
};
const MOONLIGHT = [1, 1, 1];
