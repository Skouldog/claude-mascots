// SPDX-License-Identifier: GPL-3.0-or-later

/* The people of the fire king, the ice king and the moon king: they are held
 * as those of the shadow king are (see bound.js), only by something else.
 * What holds them shows what they do:
 *   it works       it fights against what holds it, and that answers: flames
 *                  leap, chains snap tight, ice breaks and grows back. This is
 *                  what is seen nearly all the time: a helper is only there
 *                  while it works.
 *   it needs you   it closes in on the mascot
 *   it is done     it is gone: flames go out, ice breaks, the moon lets go.
 *                  The wounds stay.
 *
 * What is on their bodies (coal, ashes, frost, blood) is a picture of one that
 * stands and moves with it (see figure in scenery.js). The colour of the chat
 * is on their raven, as with the others.
 */
import {noise} from './painter.js';
import {Sheet, bodyOf, figure, glint, inks, kept, specks, step, through} from './scenery.js';

const wave = turns => Math.sin(turns * 2 * Math.PI);
const mirror = x => 23 - x;

/* What all of them have in common. `fight` is how it fights while it works,
 * step by step, and then again from the start:
 *   aside   how far it throws itself to the side, in pixels
 *   up      how far it is off the ground
 *   does    what is seen of it: A, B an arm goes up; a, b a leg; s it stands;
 *           d it is down on its knees
 *   shut    x: its eyes are shut
 *   look    where it looks: -1, 0 or 1 (else to where it throws itself)
 * The cycles of what holds it fit into that, so that few pictures have to be
 * worked out.
 */
const LONG = 24;
const DOES = {A: 'workA', B: 'workB', a: 'walkA', b: 'walkB', s: 'stand', d: 'loaf'};
export const beat = c => c.step % LONG;
export const fights = c => Boolean(c.pose.fights);
export const captive = ({fight, ...costume}) => ({
    hops: 0.35, rests: 2,
    acts(pose) {
        // (It also walks, and calls for you: then it does what all do.)
        if (!pose.busy || !pose.frame?.startsWith('work'))
            return pose;
        const n = Math.floor(pose.time ?? 0) % LONG;
        return {
            ...pose, fights: true, frame: DOES[fight.does[n]], up: Number(fight.up[n]),
            aside: fight.aside[n], look: fight.look ?? Math.sign(fight.aside[n]), eyesClosed: fight.shut[n] === 'x',
        };
    },
    // It tugs, and is pulled back.
    pulls: c => (c.calls ? [0, 0, -1, -1, 0, 0, 1, 0][c.step % 8] : fights(c) ? c.pose.aside : 0),
    ...costume,
});
/* What flies off when something breaks, or strikes sparks: from step `from` of
 * the fight on, for some steps. at: where, way: to which side (-1, 1, or 0 for
 * both), reach: not farther than that. */
function bits(c, colours, {from, at: [x, y], way = 0, count = 6, lasts = 6, fast = 2.2, reach = 99, to = 'ground'}) {
    const age = (beat(c) - from + LONG) % LONG;
    for (let i = 0; fights(c) && age < lasts && i < count; i++) {
        const side = way || (i % 2 ? 1 : -1);
        const out = side * Math.min(reach, (0.4 + noise(i, from, 3)) * fast * (age + 0.5));
        const fall = -(1 + noise(i, from, 4) * 2) * (age + 0.5) + 0.55 * (age + 0.5) ** 2;
        const size = noise(i, from, 5) < 0.4 && age < lasts / 2 ? 2 : 1;
        c.dot(colours[i % colours.length], x + out, Math.min(25, y + fall), size, size, 1 - age / lasts * 0.5, to);
    }
}
// It is still held, at least a little.
export const held = c => c.loose < 1;
// Paints a sheet; when it comes loose, that falls apart.
function paint(c, sheet, ink, to = 'ground', far = 8) {
    if (held(c))
        c.layer(c.loose ? sheet.falling(c.loose, far).layer() : sheet.flat, ink, {to});
}

// ---- ablaze ------------------------------------------------------------------

const BLAZE = {
    2: '#d97757', 4: '#a4533b', Y: '#ffe06a', G: '#ffbf3a', O: '#ff8f26', o: '#ee5a1c', r: '#b92f17',
    R: '#741b14', S: '#3f1013', p: '#5a4a46', q: '#3a2d2b', t: '#251b1b',
};
const coal = figure({
    colours: BLAZE, flesh: '24',
    skin: [
        '....qq2222qq22222qqq....',
        '....q22222222222222q....',
        '....222222tt2222rorr....',
        '....222222tt2222rorr....',
        '....22..22222222..oo....',
        '....22..22222222..oo....',
        '444422..22222222..224444',
        'rrrr22..44442244..44rrrr',
        'pqtt2244rrrr44rrrrrrtqtq',
        'ptqt44rrqttqrrqttqqqqtqq',
        '....rrttttttqqqqttqt....',
        '....pqtttqoqqGqqttqt....',
        '....potqtttGoqtttott....',
        '....ptGttqqttqtqttGt....',
        '....pt..pt....pt..ot....',
        '....pt..po....po..pt....',
        '....ot..Gt....Gq..Gq....',
        '....pG..pt....pq..po....',
    ],
});
const blazeInk = inks(BLAZE);
// Its embers, when they glow and when they have gone out.
const EMBERS = [
    inks({...BLAZE, G: '#ffe06a', o: '#ff8f26', r: '#d8401c'}, '', '24'),
    inks({...BLAZE, G: '#4a3a35', o: '#5d3527', r: '#5a2a20'}, '', '24'),
];
// Tongues of flame: [foot, how high its tip is, how wide, how it leans].
const FLAMES = [
    ['OorR', [[-3.4, 11, 3.6, 1], [27, 8, 4, -1], [1, 4, 5, 1.4], [22.6, 2.4, 5.2, -0.6], [7, 0, 6, -1], [16.6, 0.8, 6, 1]]],
    ['YGOo', [[-1.4, 14.6, 4, 0.6], [24.8, 12.6, 4.4, -0.8], [3.4, 6.4, 5.4, 0.8], [20.4, 5.6, 5.4, -0.6], [11.6, 2, 6.4, 0.8]]],
];
export function flame(sheet, points, wide, ramp, hot = 0) {
    return sheet.tongue(points, u => wide * (u < 0.35 ? 0.8 + u * 0.6 : ((1 - u) / 0.65) ** 0.75) + 0.3,
        (q, u) => step(ramp, u * (ramp.length - 1) * 0.95 + Math.abs(q) ** 2 * 1.5 - hot), 60);
}
const LICKS = 10;
// how: 0 as it is drawn, 1 it works, 2 it needs you; size: 1, or less while
// they go out.
const blaze = kept((how, n, size) => {
    const sheet = new Sheet();
    FLAMES.forEach(([ramp, list], k) => list.forEach(([foot, tip, wide, lean], i) => {
        const at = n / LICKS + i * 0.37 + k * 0.2;
        const high = (26 - tip) * size * (how ? how === 2 ? 1.08 + 0.2 * wave(at) : 0.92 + 0.34 * wave(at) : 1);
        const x = foot + (how === 2 ? (11.5 - foot) * 0.12 : 0);
        const w = lean * (how ? wave(at + 0.2) * (how === 2 ? 1.5 : 2.6) : 1);
        if (high > 2) {
            flame(sheet, [[x, 26], [x + w * 0.4, 26 - high * 0.45], [x - w, 26 - high * 0.78], [x + w, 26 - high]],
                wide * (how === 2 ? 1.1 : 1), ramp, how === 2 ? 0.5 : 0);
        }
    }));
    return sheet.layer();
});
// In front of it: on its head, and between its legs.
const LAPS = [['head', [[6.4, 10, 3.4, 3], [17, 10, 2.4, 3.6]]], ['floor', [[12, 26.4, 20, 2.4]]]];
const laps = kept((which, how, n, size) => {
    const sheet = new Sheet();
    LAPS[which][1].forEach(([x, foot, tip, wide], i) => {
        const at = n / LICKS + i * 0.5;
        const high = (foot - tip) * size * (how ? (how === 2 ? 1.25 : 1) + 0.2 * wave(at) : 1);
        const lean = how ? 0.6 * wave(at + 0.3) : 0;
        if (high > 1.5)
            flame(sheet, [[x, foot], [x + 0.6 + lean, foot - high / 2], [x, foot - high]], wide + (how === 2 ? 1 : 0), 'YGOo');
    });
    return sheet.layer();
});
// Which picture of the fire it is just now.
const lick = c => c.lively === 2 ? c.step % LICKS : c.lively ? c.step % 12 * 5 / 6 : 0;
const ablaze = captive({
    left: 10, right: 10,
    // It writhes, and cannot stand still.
    fight: {
        aside: [0, -1, -2, -2, -1, 1, 2, 2, 1, -1, -2, -1, 0, 1, 0, -1, 0, 1, 2, 2, -1, -2, -2, -1],
        up: '010200102010020101002010',
        does: 'abABabBAabdABabdBAabBAab',
        shut: '..xx..x...xx...xx..x....',
    },
    behind(c) {
        const size = Math.round((1 - c.loose) * 6) / 6;
        if (size > 0) {
            c.layer(blaze(c.lively, lick(c), size), blazeInk(c), {to: 'ground'});
            c.layer(coalSeam(c.rows.join('|'), c.headRow), blazeInk(c), {to: 'floor', alpha: size});
        }
    },
    skin(c) {
        const glows = c.lively && noise(c.step >> 1, 7) > 0.4;
        coal.skin(c, c.loose > 0.4 ? EMBERS[1](c) : glows ? EMBERS[0](c) : undefined);
    },
    front(c) {
        const size = Math.round((1 - c.loose) * 6) / 6;
        LAPS.forEach(([to], i) => size > 0 && c.layer(laps(i, c.lively, lick(c), size), blazeInk(c), {to}));
        const ink = blazeInk(c);
        if (c.lively) {
            specks(c, [ink.Y.colour, ink.O.colour], {
                count: fights(c) ? 12 : 7, lasts: 11, seed: 3, place: (i, k) => [-5 + noise(i, k, 3) * 33, 6 + noise(i, k, 4) * 12],
                moves: (age, i) => [Math.sin(age * 5 + i) * 1.5, -age * 12],
            });
        }
        // It comes down hard, and embers fly.
        for (const from of [3, 10, 15, 19])
            bits(c, [ink.Y.colour, ink.O.colour, ink.o.colour], {from, at: [11, 23], count: 8, fast: 3.4});
        smokes(c);
    },
});
// The dark edge between it and what is behind it.
const edge = letter => kept((rows, _head) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const sheet = new Sheet();
    for (let y = 0; y < 26; y++) {
        for (let x = -1; x < 25; x++) {
            if (!isBody(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => isBody(x + i, y + j)))
                sheet.set(x, y, letter);
        }
    }
    return sheet.layer();
});
const coalSeam = edge('S');
// It is out: thin smoke rises from it, for a while.
const SMOKE = [[0.42, 0.40, 0.42], [0.32, 0.30, 0.33]];
function smokes(c) {
    const since = c.pose.freed ?? 99;
    if (c.pose.held !== false || since > 60)
        return;
    specks(c, SMOKE, {
        count: 4, lasts: 18, seed: 12, place: (i, k) => [6 + noise(i, k, 3) * 12, 10],
        moves: (age, i) => [Math.sin(age * 6 + i) * 2, -age * 10], to: 'head',
    });
}

// ---- in glowing chains -------------------------------------------------------

const CHAINS = {
    2: '#d97757', 5: '#843f2e', Y: '#ffe06a', G: '#ffbf3a', O: '#ff8f26', o: '#ee5a1c', r: '#b92f17',
    S: '#3f1013', q: '#3a2d2b', t: '#251b1b', i: '#a39490', j: '#5c4e4d', W: '#fff6d0',
};
const branded = figure({
    colours: CHAINS, flesh: '25',
    skin: [
        '....2222222222222222....',
        '....2222222222222222....',
        '....222222tt2222rorr....',
        '....222222tt2222rorr....',
        '....22..22222222..oo....',
        '....22..22222222..oo....',
        '222t22..22222222..22t222',
        '222t22..22222222..22t222',
        'qq2ttttttqqqttqq2222t2tt',
        '222t22222ttttt222222t222',
        '....2222222222ttttt2....',
        '....ttttt2222222222t....',
        '....55555ttttt222222....',
        '....2222255555ttttt2....',
        '....22..22....55..5t....',
        '....55..55....55..55....',
        '....qq..oq....qo..oo....',
        '....to..to....tt..tt....',
    ],
});
const chainInk = inks(CHAINS);
const coldInk = inks({...CHAINS, Y: '#7d6e6b', G: '#7d6e6b', O: '#5c4e4d', o: '#5c4e4d', r: '#5a2a20'}, '', '25');
// A chain along the points: ring, link, ring. tone(u): [light, dark].
function chain(sheet, points, tone, every = 2.7) {
    const line = through(points, 30);
    let way = 0;
    let n = 0;
    for (let i = 1; i < line.length; i++) {
        const [dx, dy] = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]];
        way += Math.hypot(dx, dy);
        if (way < every * n)
            continue;
        const [x, y] = line[i].map(Math.floor);
        const [a, b] = tone(i / line.length);
        if (n % 2 === 0) {
            for (const [p, q, l] of [[-1, -1, a], [0, -1, a], [1, -1, a], [-1, 0, a], [1, 0, b], [-1, 1, b], [0, 1, b], [1, 1, b]])
                sheet.set(x + p, y + q, l);
        } else {
            sheet.set(x, y, a);
            sheet.set(x + Math.sign(dx), y + (Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0), b);
        }
        n++;
    }
}
const PULSE = 12;
// The chains from its hands to the ground. n: a glow runs down them; taut:
// they pull, and are hot all over; left, right: how far its hands are up;
// aside: how far it has thrown itself to the side. (The chain on the other
// side is tight then, and this one hangs down.)
const fetters = kept((n, taut, left, right, aside) => {
    const sheet = new Sheet();
    const toneOf = tight => u => {
        if (tight)
            return u * 3 + n % 2 < 1.6 ? ['W', 'Y'] : u < 0.7 ? ['Y', 'G'] : ['G', 'O'];
        const far = n < 0 ? 0 : u - n / PULSE * 1.3;
        const hot = taut ? 0.55 + (n % 4 < 2 ? 0.5 : 0) : n >= 0 && far < 0.12 && far > -0.22 ? 2 : 0.22;
        return u < hot - 0.8 ? ['Y', 'G'] : u < Math.min(hot, 0.22) || hot === 2 ? ['Y', 'O'] : u < hot + 0.23 ? ['O', 'r'] : ['i', 'j'];
    };
    for (const [side, up] of [[x => x, left], [mirror, right]]) {
        const from = [(side === mirror ? 23 : 0) + aside, 16 + up];
        const tight = side === mirror ? aside < -1 : aside > 1;
        const low = Math.abs(aside) > 1 ? 1.6 : 0;
        const middle = side === mirror ? [[26.4 + aside * 0.6, 18 + up * 0.7 + low], [28.6, 21 + up * 0.3 + low]]
            : [[-3.4 + aside * 0.6, 18 + up * 0.7 + low], [-5.6, 21 + up * 0.3 + low]];
        const to = side === mirror ? [29.4, 25] : [-6.4, 25];
        const line = middle.map(([x, y], i) => !taut && !tight ? [x, y]
            : [from[0] + (to[0] - from[0]) * (i + 1) / 3, from[1] + (to[1] - from[1]) * (i + 1) / 3]);
        chain(sheet, [from, ...line, to], toneOf(tight));
    }
    for (const x of [-8, 27])
        sheet.art(['.ii.', 'iijj'], x, 24);
    return sheet;
});
const GLOWS = [[2.6, 21.6, 2.6], [12, 19.4, 3.4], [21.4, 21, 2.6]];
const embers = kept((how, n, size) => {
    const sheet = new Sheet();
    GLOWS.forEach(([x, tip, wide], i) => {
        const high = (26 - tip) * size * (how ? 1.25 + 0.4 * wave(n / LICKS + i * 0.37) : 1);
        if (high > 1)
            flame(sheet, [[x, 26.4], [x + 0.6, 26 - high / 2], [x - 0.6, 26 - high]], wide, 'GOor', how === 2 ? 0.6 : 0);
    });
    for (let x = -3; x < 27; x++) {
        if (noise(x, 5, 2) > 0.3 && noise(x, 1, 1) <= size)
            sheet.set(x, 25, noise(x, 6 + (how ? n >> 1 : 0), 2) > 0.55 ? 'O' : 'r');
    }
    return sheet.layer();
});
// The one around its body, burnt into it: a light runs along it.
const wrapped = kept((n, taut) => {
    const sheet = new Sheet();
    for (let x = 4; x < 20; x++) {
        const y = Math.round(16.6 + (x - 4) * 0.2);
        const k = (x - 4) % 5;
        const hot = n >= 0 && (taut ? n % 4 < 2 : Math.abs(x - 4 - n / PULSE * 22 + 3) < 3);
        sheet.set(x, y, k === 4 ? (hot ? 'o' : 'S') : hot || k === 0 ? 'Y' : 'G');
        sheet.set(x, y + 1, k === 4 ? (hot ? 'r' : 'S') : hot ? 'G' : k === 3 ? 'o' : 'O');
    }
    return sheet;
});
const SHACKLE = ['GO', 'YO', 'GO', 'Oo'];
const shackles = ['left', 'hand'].map((to, i) => [to, new Sheet().art(SHACKLE, i ? 21 : 1, 14)]);
const chained = captive({
    left: 10, right: 10,
    // It throws itself to the left with all it has, is torn back and goes
    // down. Then to the right.
    fight: {
        aside: [-1, -2, -3, -2, -3, -2, -3, -3, 1, 0, 0, 0, 1, 2, 3, 2, 3, 2, 3, 3, -1, 0, 0, 0],
        up: '011101011000011101011000',
        does: 'AAAAAAAAsdddBBBBBBBBsddd',
        shut: '...x.x..xx.....x.x..xx..',
    },
    behind(c) {
        const n = c.lively ? c.step % PULSE : -1;
        paint(c, fetters(n, c.lively === 2 ? 1 : 0, c.where.left, c.where.hand, fights(c) ? c.aside : 0), c.loose > 0.3 ? coldInk(c) : chainInk(c), 'ground', 9);
        const size = Math.round((1 - c.loose) * 4) / 4;
        if (size > 0)
            c.layer(embers(c.lively, lick(c), size), chainInk(c), {to: 'ground'});
    },
    skin: c => branded.skin(c, c.loose > 0.4 ? coldInk(c) : undefined),
    front(c) {
        const n = c.lively ? c.step % PULSE : -1;
        const ink = c.loose > 0.3 ? coldInk(c) : chainInk(c);
        paint(c, wrapped(n, c.lively === 2), ink, 'head');
        shackles.forEach(([to, sheet]) => paint(c, sheet, ink, to));
        // Where the chain holds, sparks fly.
        const sparks = [ink.W.colour, ink.Y.colour, ink.O.colour];
        for (const [from, x] of [[2, 29], [6, 29], [14, -6], [18, -6]])
            bits(c, sparks, {from, at: [x, 23], way: x > 0 ? -1 : 1, count: 5, lasts: 4});
        smokes(c);
    },
});

// ---- to ashes ----------------------------------------------------------------

const ASHES = {
    2: '#d97757', 5: '#843f2e', Y: '#ffe06a', G: '#ffbf3a', O: '#ff8f26', o: '#ee5a1c', r: '#b92f17',
    A: '#a39c95', a: '#7f7872', b: '#5d5752', c: '#403b39',
};
const PLAIN = ['..########..', '..########..', '..#e####e#..', '###e####e###', '############', '..########..', '..########..', '..#.#..#.#..', '..#.#..#.#..'];
const standing = bodyOf({rows: PLAIN});
// So far it is burnt: it goes on from the lower right. (`more`: how much more
// than as it is drawn.)
function burnt(more) {
    const sheet = new Sheet();
    for (let y = 8; y < 26; y++) {
        for (let x = 0; x < 24; x++) {
            const isEye = (x >> 1 === 3 || x >> 1 === 8) && y >= 12 && y < 16;
            if (!standing(x, y) || isEye)
                continue;
            const t = (x - 4) * 0.42 + (y - 8) * 0.8 + (noise(x >> 1, y >> 1, 8) - 0.5) * 2.2 - 10.2 + more;
            const lit = !standing(x - 1, y) || !standing(x, y - 1);
            sheet.set(x, y, t < -1.6 ? '2' : t < -0.7 ? '5' : t < 0.1 ? 'r' : t < 0.8 ? 'G' : t < 1.5 ? 'o'
                : lit ? 'A' : noise(x, y, 2) > 0.8 ? 'c' : noise(x >> 1, y, 6) > 0.5 ? 'a' : 'b');
        }
    }
    for (const [x, y] of [[13, 21], [15, 19], [19, 17], [9, 24], [15, 24]])
        sheet.set(x, y, 'o');
    return Array.from({length: 18}, (_, r) => Array.from({length: 24}, (_, x) => sheet.get(x, r + 8) ?? '.').join(''));
}
const ashen = kept(more => figure({colours: ASHES, flesh: '25', skin: burnt(more)}));
const ashInk = inks(ASHES);
const ashCold = inks({...ASHES, G: '#4b4340', o: '#5d5752', r: '#4a332d'}, '', '25');
// Flakes that are on their way up: [x, y, colour, w, h].
const FLAKES = [
    [24, 14, 'a', 2, 2], [25, 11, 'b', 2, 2], [22, 11, 'a', 2, 1], [28, 9, 'b', 2, 1], [27, 13, 'c', 1, 2],
    [24, 7, 'b', 1, 2], [29, 5, 'c', 1, 1], [26, 3, 'c', 2, 1], [31, 2, 'c', 1, 1], [21, 5, 'c', 1, 1],
    [30, 11, 'o', 1, 1], [27, 6, 'O', 1, 1], [23, 3, 'o', 1, 1], [29, 15, 'c', 1, 1],
];
const flakes = (() => {
    const sheet = new Sheet();
    for (const [x, y, letter, w, h] of FLAKES) {
        for (let i = 0; i < w * h; i++)
            sheet.set(x + i % w, y + Math.floor(i / w), letter);
    }
    return sheet.where((x, y) => !standing(x, y));
})();
// The heap at its feet.
const heap = [false, true].map(front => {
    const sheet = new Sheet();
    for (let x = -3; x < 31; x++) {
        const high = Math.round(Math.max(0, 3.6 - Math.abs(x - 17) * 0.2 - Math.abs(x - 14) * 0.03 + (noise(x >> 1, 4) - 0.5) * 1.2));
        for (let i = 0; i < high; i++) {
            const y = 25 - i;
            if (standing(x, y) === front) {
                sheet.set(x, y, i >= high - 1 ? 'A' : noise(x, y, 9) > 0.86 ? 'o' : i === 0 ? 'c'
                    : noise(x >> 1, y, 3) > 0.5 ? 'b' : 'a');
            }
        }
    }
    return sheet;
});
const EDGE_FIRE = [[17.6, 9.6, 3, 3.6], [14, 9, 5.4, 2.6]];
const edgeFire = kept((how, n, size) => {
    const sheet = new Sheet();
    EDGE_FIRE.forEach(([x, foot, tip, wide], i) => {
        const high = (foot - tip) * size * (how ? (how === 2 ? 1.05 : 1.25) + 0.3 * wave(n / LICKS + i * 0.4) : 1);
        if (high > 1)
            flame(sheet, [[x, foot], [x + 0.6 + (how ? wave(n / LICKS + i * 0.4 + 0.3) * 0.7 : 0), foot - high / 2], [x, foot - high]], wide, 'YGOo');
    });
    return sheet.layer();
});
// How far the fire has eaten into it, step by step. Then it all grows back,
// and begins again.
const EATEN = [0, 0, 0.5, 0.5, 1, 1, 1.5, 1.5, 2, 2, 2.5, 2.5, 3, 3, 3.5, 3.5, 4, 4, 4, 4, 3, 2, 1, 0];
const toAshes = captive({
    left: 8, right: 9,
    // It beats at the fire, and shakes.
    fight: {
        aside: [0, 1, 0, 1, 0, 1, -1, -2, -2, -1, 0, 1, 0, 1, 0, 1, -1, -2, -1, -2, -1, 0, 1, 0],
        up: '010010011000010011000000',
        does: 'AAsBBsAAAsBBsAAsBBddddss',
        shut: '......xx........xxxx....',
    },
    behind(c) {
        const ink = c.loose ? ashCold(c) : ashInk(c);
        paint(c, heap[0], ink, 'ground', 4);
        if (!c.lively && held(c)) {
            paint(c, flakes, ink, 'head');
        } else if (held(c)) {
            // They come off its right side and rise.
            const colours = ['a', 'b', 'o', 'c', 'O', 'a', 'b'].map(letter => ink[letter].colour);
            specks(c, colours, {
                count: c.lively === 2 ? 16 : 22, lasts: 15, seed: 21,
                place: (i, k) => [17 + noise(i, k, 3) * 8, 9 + noise(i, k, 4) * 9],
                moves: (age, i) => [age * 7 + Math.sin(age * 6 + i), -age * 13], to: 'head',
            });
            // Whole pieces break off.
            for (const [from, x, y] of [[4, 23, 15], [10, 22, 12], [16, 20, 10], [17, 17, 20]])
                bits(c, ['a', 'b', 'O', 'A'].map(letter => ink[letter].colour), {from, at: [x, y], way: 1, count: 5, lasts: 7, fast: 1});
        }
    },
    skin(c) {
        // The fire eats into it, and back again: it does not end.
        const more = c.lively === 2 ? [1, 2, 3, 3, 2, 1][(c.step >> 1) % 6] : c.lively ? EATEN[beat(c)] : 0;
        ashen(more).skin(c, c.loose > 0.4 ? ashCold(c) : undefined);
    },
    front(c) {
        paint(c, heap[1], c.loose ? ashCold(c) : ashInk(c), 'ground', 4);
        const size = Math.round((1 - c.loose) * 4) / 4;
        if (size > 0)
            c.layer(edgeFire(c.lively, lick(c), size), ashInk(c));
        smokes(c);
    },
});

// ---- on the threads of the full moon -----------------------------------------

// Blood as on the people of the shadow king.
const wounds = {
    drips: [{col: 0, half: 1, every: 24, offset: 3}, {col: 5, half: 0, every: 31, offset: 14}], puddle: [[4, 15]],
};
const THREADS = {
    2: '#d97757', 7: '#cc0f17', 8: '#99080f', 9: '#69050d', W: '#dfe0e6', a: '#b9bbc8', b: '#9092a4',
    c: '#696b80', d: '#474a5e',
};
const wounded = figure({
    colours: THREADS, flesh: '2',
    skin: [
        '....2222222222222222....',
        '....2222222222222222....',
        '....2222228822229977....',
        '....2222228822229977....',
        '....22..22222222..88....',
        '....22..22222222..88....',
        '222222..22222222..222222',
        '222222..22222222..222222',
        '772222227777887722222288',
        '772222227777977722222288',
        '....7789722229727722....',
        '....7788222228227722....',
        '....2299222222222222....',
        '....2299222222222222....',
        '....88..22....22..22....',
        '....88..22....22..22....',
        '....22..22....22..22....',
        '....22..22....22..22....',
    ],
});
const threadInk = inks(THREADS);
function line(x0, y0, x1, y1, dot) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++)
        dot(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), i);
}
/* The threads. front: those over its body; pearl: light runs down them (-1:
 * it does not); left, right: how far its hands are up; aside, lift: where the
 * moon has pulled it; rows, head: its body. */
const threads = kept((front, pearl, left, right, aside, lift, rows, head) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const down = Number(head) * 2 - lift;
    const sheet = new Sheet();
    const dot = (x, y, i) => {
        const at = x - aside;
        const isEye = (at >> 1 === 3 || at >> 1 === 8) && y >= 12 + down && y < 16 + down;
        if (isBody(at, y + lift) === front && !isEye)
            sheet.set(x, y, i % 5 === 4 || (pearl >= 0 && Math.abs(i - pearl) < 2) ? 'W' : 'b');
    };
    for (const [side, up] of [[x => x, left], [mirror, right]]) {
        line(side(8), 3, side(1) + aside, 13 + up, dot);
        line(side(7), 2, side(-4), 24, dot);
    }
    if (front) {
        for (let x = 4; x < 20; x++)
            sheet.set(x + aside, 20 - (x > 9 ? 1 : 0) - (x > 15 ? 1 : 0) + down, x % 4 === 0 ? 'W' : 'b');
    }
    line(-4, 24, 4 + aside, 20 + down, dot);
    line(27, 24, 19 + aside, 18 + down, dot);
    if (!front) {
        for (const x of [-6, 26])
            sheet.art(['.bc.', 'bccd'], x, 24);
    }
    return sheet;
});
const fullMoon = kept(bright => {
    const sheet = new Sheet();
    for (let y = 0; y < 8; y++) {
        for (let x = 7; x < 17; x++) {
            const [dx, dy] = [x + 0.5 - 12, y + 0.5 - 3.5];
            if (Math.hypot(dx, dy) <= 3.9)
                sheet.set(x, y, step('WWabc', (dx + dy) / 4.3 * 1.5 + 1.3 - bright));
        }
    }
    for (const [x, y] of [[10, 2], [13, 4], [10, 5], [14, 2]])
        sheet.set(x, y, bright > 1 ? 'b' : 'c');
    return sheet;
});
// Its light, softer further out.
const MOONGLOW = new Sheet().round(12, 3.5, r => r < 3.9 ? null : r < 5.6 ? 'a' : r < 7.4 ? 'b' : null).layer();
const GLOW_INK = {a: {colour: [0.87, 0.88, 0.95], alpha: 0.22}, b: {colour: [0.87, 0.88, 0.95], alpha: 0.10}};
const LOOP = ['Wa', '78', 'bc'];
const loops = ['left', 'hand'].map((to, i) => [to, new Sheet().art(LOOP, i ? 21 : 1, 14)]);
const shine = [0.87, 0.88, 0.95];
// Which picture of the threads it is just now. (While it only calls, what is
// on its body moves with it.)
const pulledBy = c => [
    c.lively === 2 ? c.step * 2 % 14 : c.lively ? c.step % 12 * 1.5 : -1,
    c.where.left, c.where.hand, fights(c) ? c.aside : 0, fights(c) ? c.where.lift : 0,
    c.rows.join('|'), c.headRow,
];
const onThreads = captive({
    left: 8, right: 8,
    // A puppet: the moon tears it up by one arm, then by the other, lets it
    // kick in the air, and drops it.
    fight: {
        aside: [0, -1, -2, -2, -1, -2, 0, 1, 2, 2, 1, 2, 1, 0, -1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        up: '122322012232233333200000',
        does: 'sAAAAAsBBBBBababababdddd',
        shut: '..xx....xx...........xx.',
    },
    behind(c) {
        const ink = threadInk(c);
        paint(c, threads(false, ...pulledBy(c)), ink);
        if (held(c)) {
            // The moon: it lets go, rises and is gone.
            const bright = c.lively === 2 ? c.step % 6 < 3 ? 2 : 1 : c.lively ? Math.min(2, c.where.lift) : 0;
            if (c.lively)
                c.layer(MOONGLOW, GLOW_INK, {to: 'ground', alpha: 0.5 + bright * 0.4});
            c.layer(fullMoon(bright).flat, ink, {to: 'ground', y: -Math.round(c.loose * c.loose * 10), alpha: 1 - c.loose});
        }
    },
    skin: wounded.skin,
    front(c) {
        const ink = threadInk(c);
        paint(c, threads(true, ...pulledBy(c)), ink, fights(c) ? 'ground' : 'floor');
        loops.forEach(([to, sheet]) => paint(c, sheet, ink, to));
    },
    ...wounds,
});

// ---- chained to the crescent ---------------------------------------------------

const CRESCENT = {
    2: '#d97757', 7: '#cc0f17', 8: '#99080f', 9: '#69050d', W: '#dfe0e6', a: '#b9bbc8', b: '#9092a4',
    c: '#696b80', d: '#474a5e', e: '#2c2e40',
};
const crescentInk = inks(CRESCENT);
// near: how far it has come closer; n: light runs along it (-1: it does not).
const crescent = kept((near, n) => {
    const sheet = new Sheet();
    const [a, b] = [8.6 + near, 14.6 + near];
    const isIn = (x, y) => Math.hypot(x + 0.5 - a, y + 0.5 - 13) < 13.6 && Math.hypot(x + 0.5 - b, y + 0.5 - 13) > 11.6;
    for (let y = 0; y < 26; y++) {
        for (let x = -8; x < 28; x++) {
            if (!isIn(x, y))
                continue;
            const lit = n >= 0 && Math.abs(y - n * 2.2 + 3) < 3;
            sheet.set(x, y, lit || !isIn(x - 1, y) ? 'W' : !isIn(x + 1, y) ? 'c'
                : step('abbc', (x - near + 5) * 0.28 + (y - 8) * 0.07 + (noise((x - near) >> 1, y >> 1, 5) > 0.8 ? 1 : 0)));
        }
    }
    return sheet;
});
const ROUND = [[-5, 17, 24, 20], [-4, 21, 21, 17]];
// The chains around it, and where they run on to the crescent. n: how far
// they have slipped on.
const lashes = kept((front, n, up, rows) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const sheet = new Sheet();
    for (const [x0, y0, x1, y1] of ROUND) {
        for (let x = x0; x < x1; x++) {
            const y = Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0)) + (x > 0 && x < 23 ? -up : 0);
            const k = (x + 40 + n) % 4;
            if (x > 19 && !standing(x, y))
                continue;
            if (isBody(x, y) === front)
                sheet.set(x, y, k === 3 ? 'd' : k === 0 ? 'W' : 'a');
            if (isBody(x, y + 1) === front)
                sheet.set(x, y + 1, k === 3 ? 'e' : 'c');
        }
    }
    return sheet;
});
const CLOSER = [0, 1, 1, 2, 2, 2, 1, 1];
// Step by step: it is dragged along a little, and swings back at him.
const SWINGS = [0, 0, 0, 1, 1, 2, 2, 2, 1, 0, -1, -1, 0, 1, 1, 0, 0, 1, 2, 2, 1, -1, 0, 0];
const slips = c => fights(c) ? c.step & 3 : c.lively ? c.step >> 1 & 3 : 0;
const toCrescent = captive({
    left: 8, right: 8,
    // It strains away from the blade with all it has, and is torn back to it.
    fight: {
        aside: [0, 1, 2, 2, 3, 2, 3, 3, 2, -1, -3, -2, -1, 0, 0, 1, 2, 3, 3, 2, 3, -2, -3, -1],
        up: '001010110120000010110120',
        does: 'sBBBBBBBBsAAsddsbabaBsAA',
        shut: '.....xx...xx.......x..x.',
    },
    behind(c) {
        const near = c.lively === 2 ? CLOSER[c.step % 8] : c.lively ? SWINGS[beat(c)] : 0;
        const n = c.lively === 2 ? c.step * 2 % 20 : c.lively ? c.step % 12 * 1.5 : -1;
        const ink = crescentInk(c);
        if (held(c))
            c.layer(crescent(near, n > 14 ? -1 : n).flat, ink, {to: 'ground', y: Math.round(c.loose * c.loose * 22), alpha: 1 - c.loose * 0.7});
        paint(c, lashes(false, slips(c), c.lively === 2 ? 1 : 0, c.rows.join('|')), ink, 'floor');
    },
    skin: wounded.skin,
    front(c) {
        const ink = crescentInk(c);
        paint(c, lashes(true, slips(c), c.lively === 2 ? 1 : 0, c.rows.join('|')), ink, 'floor');
        // The blade hits it.
        for (const from of [10, 22])
            bits(c, [ink.W.colour, ink[7].colour, ink[8].colour], {from, at: [2, 15], way: 0, count: 6, lasts: 5, fast: 1.6});
    },
    ...wounds,
});

// ---- swallowed by the new moon -------------------------------------------------

const DARK_MOON = {
    2: '#d97757', 7: '#cc0f17', 8: '#99080f', 9: '#69050d', W: '#dfe0e6', b: '#9092a4', n: '#10111d',
    l: '#3b4176', u: '#3d3560', U: '#2a2547',
};
const darkInk = inks(DARK_MOON);
const DISC = {y: 16, r: 11};
// The black disc, behind and in front of it. x: where its middle is.
const disc = kept((front, cx, rows) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const sheet = new Sheet();
    for (let y = 0; y < 26; y++) {
        for (let x = -6; x < 39; x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - DISC.y);
            if (d > DISC.r || isBody(x, y) !== front)
                continue;
            const rim = d > DISC.r - 1;
            sheet.set(x, y, front ? (rim ? 'W' : !isBody(x, y - 1) ? 'l' : y > 18 ? 'U' : 'u')
                : rim ? (x < cx ? 'W' : 'b') : noise(x, y, 3) > 0.94 ? 'l' : 'n');
        }
    }
    return sheet;
});
// Its shadow has it already around the belly and at the legs.
const ARMS = [[[[11, 19], [6, 19.4], [2, 20.6], [-1.4, 23], [-4, 25.6]], 3.2], [[[12, 25], [5, 25], [0, 25.4], [-3, 25.8]], 2.4]];
const shadows = kept((front, cx, n, up, rows, head) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const down = Number(head) * 2;
    const all = new Sheet();
    ARMS.forEach(([points, wide], k) => all.tongue(
        points.map(([x, y], i) => [x, y + (n >= 0 ? wave(n / 12 + i * 0.3 + k * 0.4) * (up ? 0.9 : 1.9) * (i ? 1 : 0) : 0) - (k ? 0 : up)]),
        u => wide * (1 - u * 0.6) + up * 0.4, q => q > 0.3 ? 'l' : q > -0.4 ? 'u' : 'U', 50));
    return all.where((x, y) => {
        const isEye = (x >> 1 === 3 || x >> 1 === 8) && y >= 12 + down && y < 16 + down;
        return !isEye && Math.hypot(x + 0.5 - cx, y + 0.5 - DISC.y) > DISC.r - 1 && isBody(x, y) === front;
    });
});
// Where it is, step by step: it gives way a little, and takes another bite.
// (One of its eyes always stays free.)
const BITES = [20, 20, 20, 19.6, 19, 19, 19, 19.4, 19, 18.8, 19.8, 19, 20, 20.6, 21, 20.6, 20, 19, 18.6, 18.8, 19.8, 20, 19, 19.6];
function discAt(c) {
    // (It does not move with him.)
    const x = c.lively === 2 ? 18.4 + 1.2 * wave(c.step / 10) : fights(c) ? BITES[beat(c)] - c.aside : 20.8;
    return Math.round((x + c.loose * c.loose * 20) * 5) / 5;
}
const swallowed = captive({
    left: 8, right: 9,
    // It crawls out of it, inch by inch, and is sucked in again.
    fight: {
        aside: [0, -1, -1, -2, -2, -3, -2, -3, -3, 0, 1, 0, 0, -1, -2, -2, -3, -3, -2, 0, 1, 1, 0, 0],
        up: '010101010020010101002000',
        does: 'sAsAAsAAAsBBsAsAsAAsBBdd',
        shut: '....x..x.........x......',
        look: -1,
    },
    behind(c) {
        const [x, rows, n] = [discAt(c), c.rows.join('|'), c.lively ? c.step % 12 : -1];
        const ink = darkInk(c);
        if (held(c))
            c.layer(disc(false, x, rows).flat, ink, {to: 'floor', alpha: 1 - c.loose});
        paint(c, shadows(false, x, n, c.lively === 2 ? 2 : 0, rows, c.headRow), ink, 'floor');
    },
    skin: wounded.skin,
    front(c) {
        if (!held(c))
            return;
        const [x, rows, n] = [discAt(c), c.rows.join('|'), c.lively ? c.step % 12 : -1];
        const ink = darkInk(c);
        c.layer(disc(true, x, rows).flat, ink, {to: 'floor', alpha: 1 - c.loose});
        // Its eyes shine out of the dark.
        for (const [ex, ey] of c.where.eyes) {
            for (let i = 0; i < 8; i++) {
                const [px, py] = [ex + i % 2, ey + (i >> 1)];
                if (Math.hypot(px + 0.5 - x, py + c.where.head + 0.5 - DISC.y) < DISC.r - 1)
                    c.dot(ink.W.colour, px, py, 1, 1, 1 - c.loose);
            }
        }
        paint(c, shadows(true, x, n, c.lively === 2 ? 2 : 0, rows, c.headRow), ink, 'floor');
        // Silver runs along its edge.
        if (c.lively) {
            const w = c.step / 14 * 2 * Math.PI;
            c.dot(shine, x + Math.cos(w) * 10.4 - 0.5, DISC.y + Math.sin(w) * 10.4 - 0.5, 2, 1, 1, 'floor');
        }
    },
    ...wounds,
});

// ---- in a block of ice -------------------------------------------------------

const BLOCK = {
    Q: '#1a1f2c', W: '#ffffff', a: '#d6f3fc', b: '#93cfe9', c: '#5fa8cf', d: '#4288b4', D: '#336f9a',
    e: '#1f4a70', A: '#d6f3fc59', B: '#7cc4e82b', C: '#3f8fc44d', w: '#ffffffb8',
};
const blockInk = inks(BLOCK);
const [L, R, T, U] = [-3, 26, 3, 25];
const isInBlock = (x, y) => x >= L && x <= R && y >= T && y <= U && x - L + y - T > 1 && R - x + y - T > 3 &&
    !(R - x + U - y < 1) && !(x - L + U - y < 1);
const CRACKS = [[[2, 4], [5, 8], [3, 12], [6, 17]], [[24, 6], [20, 10], [22, 15], [18, 19], [20, 25]], [[12, 4], [10, 9]]];
// The block behind it, and (over: see-through) the ice in front of it.
// n: a band of light wanders through (-1: where it is drawn).
const block = kept((over, n, cracks, grown) => {
    const sheet = new Sheet();
    const at = n < 0 ? 0 : n * 3 - 12;
    for (let y = T; y <= U; y++) {
        for (let x = L; x <= R; x++) {
            if (!isInBlock(x, y))
                continue;
            const q = x + y * 0.8 - at;
            const band = (q > 6 && q < 8.6) || (q > 10 && q < 11);
            if (over) {
                if (standing(x, y))
                    sheet.set(x, y, band ? 'w' : !standing(x, y - 1) ? 'A' : y > 18 ? 'C' : 'B');
                continue;
            }
            sheet.set(x, y, !isInBlock(x - 1, y) || !isInBlock(x, y - 1) ? 'W'
                : !isInBlock(x + 1, y) || !isInBlock(x, y + 1) ? 'e'
                    : y === T + 1 || x === L + 1 ? 'a' : R - x + y - T < 7 ? 'b' : band ? 'a'
                        : y > 19 || x > 22 ? 'D' : y < 7 ? 'c' : 'd');
        }
    }
    if (!over) {
        for (const [x, y] of [[22, 20], [23, 21], [21, 21], [22, 22], [-1, 23], [0, 22]])
            sheet.set(x, y, 'b');
        // It grows: small crystals shoot up at its feet.
        const facet = q => q < -0.3 ? 'W' : q < 0.4 ? 'b' : 'D';
        for (const [x, tip, high] of grown ? [[-3, -5, 6], [27, 29, 7], [-1.5, -5, 3], [25.5, 29.5, 3]] : [])
            sheet.blade(x, 26.5, tip, 26 - high * grown / 4 - 1, 3, facet, 0.3);
    }
    CRACKS.slice(0, cracks).forEach(points => points.slice(1).forEach(([x, y], i) =>
        line(...points[i], x, y, (px, py) => standing(px, py) === over && sheet.set(px, py, 'W'))));
    return sheet;
});
// Frost that stays on its body.
const FROSTBITES = {W: '#ffffff', a: '#dcecf5', b: '#abcada', c: '#7ba3ba', g: '#e9b7a4', 4: '#a4533b'};
const frostbitten = figure({
    colours: FROSTBITES, flesh: '4',
    skin: [
        '....WWaWWaaWWWaaWWaW....',
        '....aggaa..g.agga.ga....',
        '....ag....4......ggb....',
        '....a..............b....',
        '....................a...',
        '...................b....',
        'WWaa................aWWW',
        'agg................4.gab',
        'ag.....4.............4gb',
        'aa4..................bbb',
        '....g...........4..b....',
        '....a...4..........b....',
        '....ag............bb....',
        '....aa..g......g.abb....',
        '....a.........b...b.....',
        '....a..a......b..bb.....',
        '....aa.a......bb..b.....',
        '....ab.ba.....bb.bb.....',
    ],
});
// Its water: it drips off, while the ice melts.
const WATER = [[0.55, 0.80, 0.93], [0.37, 0.62, 0.82]];
function thaws(c) {
    if (c.pose.held !== false)
        return;
    specks(c, WATER, {
        count: 3, lasts: 20, seed: 31, place: (i, k) => [[2, 7, 12, 17, 21][Math.floor(noise(i, k, 3) * 5)], 18],
        moves: age => [0, age * age * 9],
    });
    for (const [x, w, a] of [[3, 7, 0.55], [13, 9, 0.45]])
        c.dot(WATER[1], x, 25, w, 1, a * Math.min(1, (c.pose.freed ?? 99) / 12), 'ground');
}
const frozen = captive({
    left: 8, right: 9,
    // It cannot move: it stands as it was caught.
    frame: pose => (pose.held ?? true) || (pose.freed ?? 99) < 6 ? 'stand' : null,
    // It shakes with cold, and rams the wall: on the right, then on the left.
    fight: {
        aside: [0, 1, 0, -1, 0, 1, -1, -2, 3, 3, 2, 1, 0, -1, 0, 1, 0, -1, 1, 2, -3, -3, -2, -1],
        up: '000000001000000000001000',
        does: 'ssssssssssssssssssssssss',
        shut: '........xx..........xx..',
    },
    pulls: c => c.loose ? 0 : c.lively === 2 ? [0, 1, 0, -1][c.step % 4] : fights(c) ? c.pose.aside : 0,
    behind(c) {
        // (The whole block jumps when it is hit.)
        const [x, y] = fights(c) ? {8: [1, -1], 9: [1, 0], 20: [-1, -1], 21: [-1, 0]}[beat(c)] ?? [0, 0] : [0, 0];
        const sheet = block(false, ...frozenBy(c));
        if (held(c))
            c.layer(c.loose ? sheet.falling(c.loose, 10).layer() : sheet.flat, blockInk(c), {to: 'ground', x, y});
    },
    skin(c) {
        if (c.loose > 0.3)
            frostbitten.skin(c);
        if (held(c))
            c.layer(block(true, ...frozenBy(c)).flat, blockInk(c), {to: 'floor', alpha: 1 - c.loose});
    },
    eyes(c) {
        // They look around, wide open: that is all it can do.
        const aside = c.lively === 2 && held(c) ? [0, 0, 1, 1, 0, -1, -1, 0][(c.step >> 2) % 8] : c.look;
        const ink = blockInk(c).Q.colour;
        for (const x of [6, 16])
            c.dot(ink, x + aside, 12 + (c.shut ? 2 : 0), 2, c.shut ? 2 : 4);
    },
    front(c) {
        if (c.lively) {
            const at = c.step % (c.lively === 2 ? 7 : 13);
            const [x, y] = [[-2, 6], [25, 12], [8, 4], [24, 22], [-2, 17]][Math.floor(c.step / 13) % 5];
            glint(c, [1, 1, 1], x, y, at / 7, 'ground');
        }
        const ice = ['W', 'a', 'b'].map(letter => blockInk(c)[letter].colour);
        bits(c, ice, {from: 8, at: [27, 14], way: 1, count: 8, lasts: 7, fast: 1.2, reach: 4});
        bits(c, ice, {from: 20, at: [-4, 14], way: -1, count: 8, lasts: 7, fast: 1.2, reach: 4});
        thaws(c);
    },
});
// How far the ice is broken, and how far it has grown at the feet, step by
// step: when it rams it, it cracks, and then it freezes over again.
const BROKEN = [2, 2, 1, 1, 0, 0, 0, 0, 1, 3, 3, 3, 2, 2, 1, 1, 0, 0, 0, 0, 1, 3, 3, 3];
const GROWN = [1, 1, 2, 2, 3, 3, 4, 4, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 0, 0, 0, 0];
// Which picture of the block it is just now.
const frozenBy = c => [
    c.lively === 2 ? c.step % 18 : c.lively ? c.step % 12 * 1.5 : -1,
    c.loose ? 3 : c.lively === 2 ? 1 + (c.step >> 1) % 3 : fights(c) ? BROKEN[beat(c)] : 0,
    c.lively === 2 ? 4 : fights(c) ? GROWN[beat(c)] : 0,
];

// ---- half frozen ---------------------------------------------------------------

const HALF = {
    w: '#ffffffb8',
    2: '#d97757', 3: '#c26648', W: '#ffffff', a: '#d6f3fc', b: '#93cfe9', d: '#4288b4', D: '#336f9a',
    e: '#1f4a70', g: '#f3c3ae', B: '#7cc4e859', C: '#3f8fc473',
};
const halfInk = inks(HALF);
const RIDGE = [21, 19, 18, 18, 17, 18, 19, 19, 20, 19, 18, 18, 19, 20, 20, 19, 19, 18, 19, 20, 19, 18, 17, 16, 15, 16, 17, 18, 20, 22];
// The ice around its legs. up: how far it has grown; rows: its body.
const socket = kept((over, n, up, rows) => {
    const isBody = bodyOf({rows: rows.split('|')});
    const isIn = (x, y) => x >= L && x <= R && y <= 25 && y >= RIDGE[x - L] - up;
    const at = n < 0 ? 0 : n * 3 - 8;
    const sheet = new Sheet();
    for (let y = 10; y <= 25; y++) {
        for (let x = L; x <= R; x++) {
            if (!isIn(x, y))
                continue;
            const q = x + y * 0.8 - at;
            const [band, top] = [q > 15.4 && q < 17.4, !isIn(x, y - 1)];
            if (over) {
                if (isBody(x, y))
                    sheet.set(x, y, top ? 'W' : band ? 'w' : y > 21 ? 'C' : 'B');
            } else {
                sheet.set(x, y, top || !isIn(x - 1, y) ? 'W' : !isIn(x + 1, y) || y === 25 ? 'e'
                    : !isIn(x, y - 2) ? 'b' : band ? 'a' : y > 22 || x > 22 ? 'D' : 'd');
            }
        }
    }
    return sheet;
});
const halfBody = figure({
    colours: HALF, flesh: '23',
    skin: [
        '....WWWWWWWWWWWWWWWW....',
        '....a22aagga2ggggagg....',
        '....2g2ggg2222222222....',
        '....2222222222222222....',
        '....22..22222222..22....',
        '....22..22222222..22....',
        'WWWW22..22222222..22WWWW',
        '333322..22222222..223W33',
        '33333222222222222223WBW3',
        '3W33332222222222223WBBBW',
        '....333WW33333W333WB....',
        '....W3WBBW33WWBW3WBB....',
        '....BWBBBBWWBBBBWBBB....',
        '....BBBBBBBBBBBBBBBB....',
        '....CC..CC....CC..CC....',
        '....CC..CC....CC..CC....',
        '....CC..CC....CC..CC....',
        '....CC..CC....CC..CC....',
    ].map((row, y) => [...row].map((letter, x) =>
        // (Without the ice: that is painted by itself.)
        y + 8 >= RIDGE[x + 3] ? '.' : letter).join('')),
    crown: [[
        '...WWWWW........',
        '.WWWWaaaWWWWWa..',
        'WWWaaWWaaaWWaaab',
    ], 4, 6],
});
const DRIPPING = [['left', new Sheet().art(['b', 'b', 'W'], 1, 18).layer()], ['hand', new Sheet().art(['b', 'W'], 22, 18).layer()]];
const halfFrozen = captive({
    left: 8, right: 8,
    // Its legs are stuck.
    frame: pose => (pose.held ?? true) && pose.frame?.startsWith('walk') ? 'stand' : null,
    // The ice climbs, and it shakes. Then it throws its arms about, until the
    // ice breaks, and it begins again.
    fight: {
        aside: [0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, -1, -2, -3, -1, 2, 3, 1, -2, -3, 0, 2, 1, 0],
        up: '000000000000010010010000',
        does: 'ssssssssssssAAABBBAAABBs',
        shut: '......xx.....x..x..x....',
    },
    pulls: c => c.loose ? 0 : c.lively === 2 ? [0, 1, 1, 0, -1, -1][c.step % 6] : fights(c) ? c.pose.aside : 0,
    behind(c) {
        paint(c, socket(false, ...stuckIn(c)), halfInk(c), 'ground', 6);
        for (const [to, layer] of DRIPPING)
            c.layer(layer, halfInk(c), {to});
    },
    skin(c) {
        halfBody.skin(c);
        if (held(c))
            c.layer(socket(true, ...stuckIn(c)).flat, halfInk(c), {to: 'ground', alpha: 1 - c.loose});
    },
    front(c) {
        halfBody.front(c);
        if (c.lively) {
            // Its breath is seen in the cold.
            specks(c, [[0.86, 0.94, 0.98]], {
                count: c.lively === 2 ? 5 : 6, lasts: 12, seed: 41, place: i => [i % 2 ? 21 : 2, 13],
                moves: (age, i) => [(i % 2 ? 1 : -1) * age * 7, -age * 5], to: 'head',
            });
            const at = c.step % 11;
            const [x, y] = [[-2, 21], [21, 16], [25, 22], [8, 20]][Math.floor(c.step / 11) % 4];
            glint(c, [1, 1, 1], x, y, at / 7, 'ground');
        }
        const ice = ['W', 'a', 'b', 'd'].map(letter => halfInk(c)[letter].colour);
        for (const [from, x] of [[13, 1], [16, 22], [19, 3]])
            bits(c, ice, {from, at: [x, 18], count: 7, lasts: 6, fast: 2});
        thaws(c);
    },
});
// How high it has climbed, step by step.
const CLIMBS = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0];
const stuckIn = c => [
    c.lively === 2 ? c.step % 16 : c.lively ? c.step % 12 * 4 / 3 : -1,
    c.lively === 2 ? 2 + [0, 1, 2, 1][(c.step >> 1) % 4] : fights(c) ? CLIMBS[beat(c)] : 0,
    c.rows.join('|'),
];

export const CAPTIVES = {
    ablaze, chained, toAshes, onThreads, toCrescent, swallowed, frozen, halfFrozen,
};
