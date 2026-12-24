// SPDX-License-Identifier: GPL-3.0-or-later

/* Looks from the chests that have a scenery: the wind rose, the stone wreath,
 * the sun wheel and the golden gates (legendary), and the frost stag (epic).
 * See scenery.js for what they are made with, and for how much may move when.
 * Each of them kills in a way of its own: whirl.js, boulders.js, sunlock.js,
 * blades.js and freeze.js.
 */
import {FLOOR, noise} from './painter.js';
import {
    Sheet, along, figure, glint, inks, kept, specks, step,
} from './scenery.js';
import {hangIcicles} from './elements.js';

const wave = turns => Math.sin(turns * 2 * Math.PI);
const WHITE = [1, 1, 1];
// A wheel that turns by one notch, a little too far, and comes to rest.
const notch = u => u >= 1 ? 1 : 1 - (1 - u) ** 2 * Math.cos(u * 7);

// ---- the wind rose -----------------------------------------------------------

export const WIND = {
    0: '#ffb88f', 2: '#d97757', 3: '#c26648', W: '#ffffff', a: '#e2f2ec', b: '#b3d9d2', c: '#7cb4b4',
    d: '#4a868e', e: '#2b5b68', F: '#0f262f', G: '#ffe08a', g: '#dba23a', u: '#8f5f1e', r: '#e0463a',
    s: '#a3262b',
};
const windBody = figure({
    colours: WIND,
    flesh: '0234',
    skin: [
        '....0000000000000000....',
        '....2222222222222222....',
        '....2222222222222222....',
        '....2222222222222222....',
        '....22bW22222222Wb22....',
        '....22WW22222222WW22....',
        '000022WW22222222WW220000',
        '333322Wb22222222bW223333',
        '333332222222222222233333',
        '333333222222222222333333',
        '....3333333333333333....',
        '....3333333333333333....',
        '....3333333333333333....',
        '....3333333333333333....',
        '....33..33....33..33....',
        '....33..33....33..33....',
        '....33..33....33..33....',
        '....33..33....33..33....',
    ],
    crown: [[
        '.......WW.......',
        '......GWbg......',
        '.......Wb.......',
        'Wb....WWbb....Wb',
        'Wb.Wb.WWbb.Wb.Wb',
        'WWbWWbWWbbWWbWbb',
        'GGGGGGGWaGGGGGGg',
        'uuuuuuucduuuuuuu',
    ], 4, 1],
    bands: [[
        'Wa',
        'bd',
        'Wa',
        'bd',
    ], 1, 14],
    lines: ['F', 'F'],
});
const ROSE = {cx: 12, cy: 13};
// Its rays, by where they point (0 is up): how long they are, how wide. (What
// would leave the bar is short, and hidden behind him.)
const LONG = [[0, 9], [30, 13], [60, 25.6], [90, 27.4], [120, 25.6], [145, 13], [180, 9]];
const BROAD = [[0, 4], [30, 4.4], [60, 5.6], [90, 6.6], [120, 5.6], [180, 5.6]];
const BELLY = [[0, 0.42], [60, 0.42], [90, 0.45], [120, 0.42], [180, 0.42]];
const SMALL = [[0, 9], [15, 9], [42, 18.6], [75, 21], [105, 21], [138, 18.6], [160, 13], [180, 9]];
const BIG_AT = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150, 180];
// The small ones are not quite in the middle between them.
const SMALL_AT = [-165, -138, -105, -75, -42, -15, 15, 42, 75, 105, 138, 165];
const turned = degrees => (degrees + 540) % 360 - 180;
const NOTCH = 30;
const FINE = 10;                // pictures of one notch
// What deaths do to it, level by level: its needles grow, the small ones
// follow, and there is a second ring. And there is more and more blood on the
// ice (see below).
const NEEDLES = [0, 3, 6, 8];
const SMALL_ONES = [0, 0, 5, 9];
const isFree = far => far > 48 && far < 132;
// Its long needles, `n` tenths of a notch further, those in front last:
// draw(which, degrees, how long, how wide, belly).
function needles(n, level, draw) {
    const order = at => Math.abs(turned(at + NOTCH * n / FINE) + 90 * (at < 0 ? 1 : -1));
    for (const from of [...BIG_AT].sort((a, b) => order(b) - order(a))) {
        const at = turned(from + NOTCH * n / FINE);
        const far = Math.abs(at);
        if (along(LONG, far) > 13)
            draw(from, at, along(LONG, far) + (isFree(far) ? NEEDLES[level] : 0), along(BROAD, far) + level * 0.3, along(BELLY, far));
    }
}
// The rose, `n` tenths of a notch further.
const rose = kept((n, level) => {
    const {cx, cy} = ROSE;
    const sheet = new Sheet(level ? 23 : 15).round(cx, cy, r => r < 13 ? 'F' : null);
    const swap = {a: 'd', d: 'a', W: 'c', c: 'W', e: 'c'};
    SMALL_AT.forEach((from, i) => {
        const to = i === SMALL_AT.length - 1 ? 195 : SMALL_AT[i + 1];
        const at = turned(from + (to - from) * n / FINE);
        const right = at > 0;
        if (along(SMALL, Math.abs(at)) > 13) {
            const more = isFree(Math.abs(at)) ? SMALL_ONES[level] : 0;
            sheet.ray(cx, cy, at, 9, along(SMALL, Math.abs(at)) + more, 3.4, (q, u) => {
                if (more && u > 0.8)
                    return q < 0 ? 'G' : 'g';
                const letter = q < 0 ? 'c' : 'e';
                return right ? swap[letter] : letter;
            }, 0.2);
        }
    });
    needles(n, level, (_which, at, long, wide, belly) => {
        const right = at > 0;
        sheet.ray(cx, cy, at, 8, long, wide, (q, u) => {
            const letter = q < 0 ? (u > 0.72 || level > 2 ? 'W' : 'a') : u > 0.72 || level > 2 ? 'c' : 'd';
            return right ? swap[letter] : letter;
        }, belly);
    });
    return sheet.round(cx, cy, (r, w) => {
        const t = (w - NOTCH / 2 * n / FINE + 360 + 15) % 15;
        if (level > 1 && r >= 15.4 && r < 16.4 && (w * 8 / 360 + (n / FINE)) % 1 < 0.72)
            return 'G';
        return r >= 12.2 && r < 13.1 ? 'G' : r >= 13.1 && r < 13.9 ? 'u' : r >= 10.6 && r < 11.5 && t < 5 ? 'g' : null;
    }).layer();
});

// The blood on its ice.
//   k thick   n its dark rim   o wet, where the light falls on it
//   h where it hangs in the air   i a film that the ice shows through
const GORE = {k: '#a30f18', n: '#5e0810', o: '#d8323a', h: '#c01a22', i: '#a30f1870'};
const goreInk = inks(GORE);
const KINDS = 4;                // so many needles have different blood on them
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// `n`: tenths of a notch, for KINDS notches. Returns the picture, and where it
// drips from: [[x, y], ...].
const goreOf = kept((n, level) => {
    const {cx, cy} = ROSE;
    const ice = new Sheet(23);
    const blood = new Sheet(23);
    const runs = [];
    needles(n % FINE, level, (from, at, long, wide, belly) => {
        const which = (from / NOTCH - Math.floor(n / FINE) + 24) % KINDS;
        ice.ray(cx, cy, at, 8, long, wide, () => 'x', belly);
        const [s, c] = [-Math.sin(Math.abs(at) * Math.PI / 180), -Math.cos(at * Math.PI / 180)];
        const spot = u => {
            const [x, y] = [Math.floor(cx + s * (8 + (long - 8) * u)), Math.floor(cy + c * (8 + (long - 8) * u))];
            return [at > 0 ? 23 - x : x, y];
        };
        // It lies on the upper edge (q > 0), thick and thin, and runs down from
        // there.
        const reach = [0, 0.56, 0.7, 0.86][level];
        const deep = u => 0.62 - 0.75 * noise(which, Math.floor(u * 9), 5) - level * 0.05;
        blood.ray(cx, cy, at, 8, long, wide, (q, u) => u > 1 - reach && u < 0.97 && q > deep(u) ? 'k' : '.', belly);
        for (let i = 0; i < 1 + level; i++)
            runs.push([...spot(0.92 - (i + noise(which, i, 9) * 0.7) * reach / (1.4 + level)), which * 8 + i]);
    });
    // (What is behind him is not seen.)
    const seen = (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) >= 14 && ice.get(x, y);
    blood.map((letter, x, y) => seen(x, y) ? letter : null);

    // Runnels: straight down over the ice, and out below it.
    const drips = [];
    for (const [x, y, k] of runs) {
        if (!seen(x, y))
            continue;
        for (let up = y; ice.get(x, up) && blood.get(x, up) !== 'k'; up--)
            blood.set(x, up, 'k');
        const thick = noise(k, 21) < 0.45;
        let end = y;
        while (ice.get(x, end)) {
            blood.set(x, end, 'k');
            if (thick && ice.get(x + 1, end) && noise(k, end, 23) < 0.8)
                blood.set(x + 1, end, 'k');
            end++;
        }
        const long = Math.min(1 + Math.floor(noise(k, 22) * (1.6 + level)), FLOOR - 1 - end);
        for (let i = 0; i < long; i++)
            blood.set(x, end + i, 'h');
        if (long > 0 && end + long < FLOOR - 3)
            drips.push([x, end + long]);
    }

    // It is darker at its rim, wet on top, and thin around that.
    const has = (x, y) => 'kh'.includes(blood.get(x, y) ?? '-');
    const drawn = new Sheet(23);
    for (const [x, y, letter] of blood.spots()) {
        const isRim = letter === 'k' && NEXT.some(([i, j]) => !has(x + i, y + j) && ice.get(x + i, y + j));
        const isWet = letter === 'k' && !has(x, y - 1) && noise(x, y, 14) < 0.4;
        drawn.set(x, y, isWet ? 'o' : isRim && noise(x, y, 15) < 0.75 ? 'n' : letter);
        for (const [i, j] of letter === 'k' ? NEXT : []) {
            if (seen(x + i, y + j) && !blood.get(x + i, y + j) && noise(x + i, y + j, 16) < 0.45)
                drawn.set(x + i, y + j, 'i');
        }
    }
    return {layer: drawn.layer(), drips};
});
// It drips: a drop gathers, gets heavy, falls and lands. While the rose turns
// none does (they would jump), but some is thrown off its needles.
function gore(c, n, turning) {
    const ink = goreInk(c);
    const level = c.level;
    const notches = Math.floor(c.worked / TURN) % KINDS;
    const {layer, drips} = goreOf(notches * FINE + n, level);
    c.layer(layer, ink, {to: 'floor'});
    const many = Math.min(drips.length, [0, 2, 4, 6][level]);
    const every = [44, TURN, 14][c.lively];
    for (let i = 0; i < many && !turning; i++) {
        const [x, y] = drips[Math.floor((i + 0.5) * drips.length / many)];
        const age = c.lively === 1 ? c.worked % TURN - 9 - i * 7 % 5 : (c.step + i * 17) % every - (c.lively ? 0 : 4);
        const far = age - 3;
        const down = y + 1 + far * (far + 1) / 2;
        if (age >= 0 && far < 0)
            c.dot(ink.h.colour, x, y, 1, age > 1 ? 2 : 1, 1, 'floor');
        else if (far >= 0 && down < FLOOR - 2)
            c.dot(ink.o.colour, x, down, 1, 2, 1, 'ground');
        else if (far >= 0 && far < 11 && !c.walks)
            c.dot(ink.k.colour, x - 1, FLOOR - 1, 3, 1, 1, 'ground');
    }
    for (let i = 0; i < level * 2 && turning; i++) {
        const age = c.worked % TURN;
        const w = (i % 2 ? 60 : -120) + 60 * noise(i, notches, 31);
        const [s, k] = [Math.sin(w * Math.PI / 180), -Math.cos(w * Math.PI / 180)];
        const [x, y] = [12 + s * (15 + age) - k * age * 1.2, 13 + k * (15 + age) + s * age * 1.2 + age * age * 0.12];
        const room = windRose.reach[level][0];
        if (x >= -room && x < 23 + room && y < FLOOR && (x < 0 || x > 23))
            c.dot(ink.o.colour, x, y, 1, 1, 1 - age / 12, 'floor');
    }
}
const windInk = inks(WIND);
const scarfInk = inks(WIND, 'rs');
const FLAPS = 12;
// His scarf, that the wind pulls to the right. how: 0 there is a light breeze,
// 1 it blows, 2 it storms.
const scarf = kept((how, n) => {
    const sheet = new Sheet();
    const flies = (points, high) => points.map(([x, y], i) => [x + (how && i ? wave(n / FLAPS + i * 0.2) * 0.7 : 0),
        y + (i ? wave(n / FLAPS - (how ? i * 0.27 : 0)) * high * [0.8, 1.7, 2.2][how] * (i / 3) : 0) - (how === 2 ? i * 1.2 : 0)]);
    const tone = q => q < 0 ? 'r' : 's';
    sheet.tongue(flies([[17, 19], [21, 20.4], [25, 19], [29, 20.6], [33, 19.4]], 0.8), u => 3 * (1 - u * 0.55), tone, 60);
    sheet.tongue(flies([[17, 20], [20, 22], [24, 21.6], [27, 23]], 0.7), u => 2 * (1 - u * 0.5), tone, 60);
    sheet.art(['rrrrrrrrrrrrrrrs', 'srrrrrrrsrrrrrss', '.ssssssssssssss.'], 4, 17);
    return sheet.art(['Gg', 'gu'], 17, 18).layer();
});
const TURN = 22;                // steps from one notch to the next
const windRose = {
    left: 15, right: 15, hops: 0.4, rests: 3,
    reach: [[15, 15], [18, 18], [21, 21], [23, 23]],
    behind(c) {
        // It turns while he works, notch by notch. In a storm it shakes, and
        // when he kills it spins.
        const u = c.worked % TURN / 9;
        const n = c.pose.kills ? c.step * 4 % FINE : c.lively === 1 ? Math.round(notch(u) * FINE) % FINE : c.lively ? [0, 1, 0, -1][(c.step >> 1) % 4] : 0;
        const turning = c.lively === 1 && u < 1;
        const now = c.lively === 1 && !turning ? 0 : n;
        c.layer(rose(now, c.level), windInk(c), {to: 'floor'});
        if (c.level)
            gore(c, now, turning || c.pose.kills);
        windBody.seam(c);
    },
    skin: windBody.skin,
    eyes: windBody.eyes,
    front(c) {
        windBody.front(c);
        const [how, every] = [c.lively, [6, 2, 1][c.lively]];
        c.layer(scarf(how, Math.floor(c.step / every) % FLAPS), scarfInk(c));
        // Gusts: short strokes that fly by. From the second level on the wind
        // never rests.
        if (c.lively || c.level > 1) {
            const wide = 16 + c.level * 2.5;
            const room = windRose.reach[c.level][0];
            for (let i = 0; i < 4 + c.level * 2; i++) {
                const long = (11 + i % 4 * 3) * (c.lively ? 1 : 2.6);
                const life = c.step / long + noise(i, 4);
                const x = -wide + (life % 1) * (24 + wide * 2);
                const y = 2 + noise(i, Math.floor(life), 6) * 20;
                const w = 5 - i % 3 + c.level;
                if ((x < -3 || x > 25 || y < 5) && (!c.level || (x >= -room && x + w <= 24 + room)))
                    c.dot(windInk(c).a.colour, x, y, w, 1, 0.6 + c.level * 0.1, 'floor');
            }
        }
        if (!c.lively) {
            glint(c, WHITE, 11, 2, (c.step + 40) % 56 / 8);
        }
    },
};

// ---- the stone wreath ----------------------------------------------------------

export const STONE = {
    2: '#d97757', 3: '#c26648', 4: '#a4533b', A: '#d8cdb0', B: '#b0a589', C: '#857b67', D: '#5c5449',
    E: '#3b3631', F: '#221f1e', o: '#5b8f36', O: '#38632b', W: '#ffffff', y: '#d6ff9a', Y: '#7fe25c',
};
const stoneBody = figure({
    colours: STONE,
    skin: [
        '....2222222222222222....',
        '....2222222222222222....',
        '....2222222222222222....',
        '....2222222222222222....',
        '....22yW22222222Wy22....',
        '....22WW22222222WW22....',
        '333222WW22222222WW222333',
        '333322Yy22222222yY223333',
        '333332222222222222233333',
        '333333222222222222333333',
        '....3333333333333333....',
        '....3333333333333333....',
        '....3333333333333333....',
        '....3333333333333333....',
        '....33..33....33..33....',
        '....33..33....33..33....',
        '....44..44....44..44....',
        '....DD..DD....DD..DD....',
    ],
    crown: [[
        '.......AD.......',
        '......ABDE......',
        '..A...ABDE...A..',
        '.ABD..ABDE..ABD.',
        'ABDEAAABDEBAABDE',
        'ABDDABBYYDDDABDE',
        'BBBBBBBYyBBBBBBD',
        'EEEEEEEooEEEEEEF',
    ], 4, 1],
    belt: [[
        'BBBBBBCyYCBBBBCD',
        'EEEEEEDYoDEEEEEF',
    ], 4, 18],
    bands: [[
        '.AB.',
        'ABBD',
        'BDDE',
    ], 0, 13],
    lines: ['F', 'F'],
    tints: {eyes: 'yY', front: 'yYo'},
});
const WREATH = {cx: 12, cy: 16};
// The rocks: [where, from, to, how wide], and three small ones.
const ROCKS = [[-118, 15.4, 24, 4.6], [-96, 16, 27.2, 6], [-74, 16.4, 27, 6.2], [-53, 16, 25, 5.4], [-34, 15.6, 19.6, 4.4]];
const PEBBLES = [[['.AB.', 'ABDE', '.DE.'], -15, 1], [['AB', 'DE'], -15, 24], [['AB', 'DE'], -8, 1]];
const AROUND = 24;
/* n: how far the light has run around the ring (-1: it does not); how: 0 the
 * rocks hang still, or one of them sinks a little, 1 they float, 2 they are
 * thrown out and pulled back, 3 they are gone (see boulders.js).
 * What deaths do to it, by level: the light runs all through the rocks; it
 * bursts out of them, and the ring is double; in the end they are crystals. */
const PUSHED = [0, 0.6, 2.4, 3];
const GROWN = [0, 2.6, 5.4, 7.4];
const wreath = kept((how, n, level) => {
    const {cx, cy} = WREATH;
    const lit = n < 0 ? 0 : n / AROUND * 360 - 180;
    const sheet = new Sheet(level ? 23 : 15).round(cx, cy, (r, w) => {
        if (level > 1 && r > 16.2 && r < 17.2)
            return level > 2 ? 'y' : 'Y';
        const bright = how && (how >= 2 ? n % 4 < 2 : Math.abs(turned(w - lit)) < 34 || Math.abs(turned(w - lit - 180)) < 34);
        return r > 13.4 && r < 14.4 ? (bright ? 'W' : 'Y') : r > 12.6 && r <= 13.4 ? (bright ? 'Y' : 'O')
            : r >= 14.4 && r < 15.2 ? (bright ? 'y' : 'o') : null;
    });
    for (const right of how === 3 ? [] : [false, true]) {
        sheet.mirrored = right;
        const floats = i => how === 1 ? Math.round(1.4 * wave(n / AROUND * 2 + i * 0.37 + (right ? 0.5 : 0)))
            : how ? 0 : n > 0 && (i + (right ? 2 : 0)) % 5 === n - 1 ? 1 : 0;
        const out = how === 2 ? [0, 1, 2, 1][n % 4] : 0;
        const tone = level > 2 ? (q, u) => q < -0.5 ? 'W' : q < 0.05 ? (u > 0.6 ? 'W' : 'y') : q < 0.55 ? 'Y' : 'O'
            // (Light breaks out where they are cracked.)
            : level > 1 ? (q, u) => {
                const off = Math.abs(q - 0.35 * Math.sin(u * 13));
                return off < 0.3 ? 'W' : off < 0.62 ? 'Y' : q < 0 ? 'A' : u > 0.5 ? 'O' : 'E';
            }
                : q => q < -0.5 ? 'A' : q < 0.05 ? 'B' : q < 0.55 ? 'D' : 'E';
        ROCKS.forEach(([turn, from, to, w], i) =>
            sheet.blade(...spoke(turn, from + out + PUSHED[level], floats(i)), ...spoke(turn, to + out + (i < 4 ? GROWN[level] : 0), floats(i)), w + level * 0.3, tone, 0.34));
        // Light runs through the big ones like a vein.
        (level ? [0, 1, 2, 3] : [1, 2, 3]).forEach(i => {
            for (let r = 17.6; r < (level === 1 ? 26 : 21.4) && level < 2; r += 0.5) {
                const [x, y] = spoke(ROCKS[i][0], r + out, floats(i));
                const beats = how && (n + i * 5) % 12 < 5;
                sheet.set(Math.floor(x), Math.floor(y), beats ? 'W' : r > 20.6 ? 'Y' : 'y');
                if (level)
                    sheet.set(Math.floor(x), Math.floor(y) + 1, 'Y');
            }
        });
        PEBBLES.forEach(([art, x, y], i) => sheet.art(level > 2 ? art.map(row => row.replace(/[AB]/g, 'y').replace(/[DE]/g, 'Y')) : art,
            x - Math.round(GROWN[level] * 0.9), y + floats(i + 2)));
    }
    return sheet.layer();
});
function spoke(turn, r, down) {
    const w = turn * Math.PI / 180;
    return [WREATH.cx + Math.sin(w) * r, WREATH.cy - Math.cos(w) * r + down];
}
const stoneInk = inks(STONE, 'yYoO');
const stoneWreath = {
    left: 16, right: 16, hops: 0.35, rests: 3,
    reach: [[16, 16], [19, 19], [22, 22], [23, 23]],
    behind(c) {
        // At rest one rock after the other sinks by a pixel, for a while.
        const n = c.lively ? (c.lively === 2 ? c.step : c.step >> 1) % AROUND : c.step % 40 < 14 && c.step >= 40 ? 1 + Math.floor(c.step / 40) % 5 : 0;
        c.layer(wreath(c.lively, n, c.level), stoneInk(c), {to: 'floor'});
        stoneBody.seam(c);
    },
    skin: stoneBody.skin,
    eyes: stoneBody.eyes,
    front(c) {
        stoneBody.front(c);
        if (c.lively || c.level > 1) {
            // Dust trickles off the rocks, and sparks rise from the ring.
            const ink = stoneInk(c);
            specks(c, [ink.B.colour, ink.D.colour], {
                count: 6, lasts: 12, seed: 14,
                place: (i, k) => [noise(i, k, 8) < 0.5 ? -13 + noise(i, k, 3) * 10 : 27 + noise(i, k, 3) * 10, 12 + noise(i, k, 4) * 6],
                moves: age => [0, age * age * 10],
            });
            specks(c, [ink.y.colour, ink.Y.colour], {
                count: 6, lasts: 12, seed: 17, place: (i, k) => [-2 + noise(i, k, 3) * 27, 7],
                moves: (age, i) => [Math.sin(age * 5 + i), -age * 8],
            });
        }
    },
};
// While his rocks are away only the ring is left.
stoneWreath.bare = {
    ...stoneWreath,
    behind(c) {
        c.layer(wreath(3, c.step % 4, c.level), stoneInk(c), {to: 'floor'});
        stoneBody.seam(c);
    },
};

// ---- the sun wheel -----------------------------------------------------------

export const SUN = {
    2: '#d97757', 3: '#c26648', A: '#fff8d0', G: '#ffe27a', g: '#f2b73a', u: '#b3741c', U: '#6e4312',
    W: '#ffffff', p: '#2b1230', P: '#45193a', r: '#d9432f', o: '#f5852a', k: '#0a0410',
};
const sunBody = figure({
    colours: SUN,
    skin: [
        '....AAAAAAAAAAAAAAAA....',
        '....G22222222222222G....',
        '....G22222222222222G....',
        '....G22222222222222G....',
        '....G2GA22222222AG2G....',
        '....G2WW22222222WW2G....',
        'AAAA22WW22222222WW22AAAA',
        'G22222AG22222222GA22222G',
        'G3222222222222222222223G',
        'G3322222222222222222233G',
        '....G22222222222222G....',
        '....G22222222222222G....',
        '....G32222222222223G....',
        '....G33333333333333G....',
        '....GG..GG....GG..GG....',
        '....GG..GG....GG..GG....',
        '....33..33....33..33....',
        '....uu..uu....uu..uu....',
    ],
    crown: [[
        '.......AG.......',
        '.......Gg.......',
        '.A...A.Gg.A...A.',
        '.Gg.AGgGgAGg.Gg.',
        'AGgAGGgGgAGGgGgu',
        'AGGGGGGrrGGGgggu',
        'uuuuuuurruuuuuuU',
    ], 4, 2],
    belt: [[
        'AGGGGGGWrGGggggu',
        '......grru......',
        '.......gu.......',
    ], 4, 18],
    bands: [[
        'AG',
        'gu',
    ], 1, 14],
    lines: ['p', 'p'],
    tints: {front: 'r'},
});
const WHEEL = {cx: 12, cy: 14.4};
// Its rays and the thin lines between them, by where they are: each goes on
// to the next place. How long and wide they are there, and what is on them.
const RAYS_AT = [-172, -145, -118, -90, -62, -36, -12, 12, 36, 62, 90, 118, 145, 172];
const RAY_LONG = [[0, 14], [12, 14], [36, 18], [62, 25.6], [90, 27], [118, 24], [145, 14], [180, 14]];
const RAY_WIDE = [[0, 3], [36, 3.6], [62, 5.6], [90, 6.4], [118, 5.2], [180, 5]];
const RAY_BELLY = [[0, 0.4], [36, 0.4], [62, 0.42], [180, 0.42]];
const CORE_LONG = [[36, 16.4], [62, 21.4], [90, 22], [118, 20.6], [145, 19]];
const CORE_WIDE = [[36, 1.4], [62, 2], [90, 2.4], [118, 1.8], [145, 1.8]];
const LINES_AT = [-179, -161, -143, -125, -107, -91, -73, -55, -38, -21, -4, 13, 38, 55, 73, 91, 107, 125, 143, 161];
const GOES = 12;                // pictures from one place to the next
const onward = (list, i, u) => {
    const to = i === list.length - 1 ? list[0] + 360 : list[i + 1];
    return turned(list[i] + (to - list[i]) * u);
};
// What deaths do to it, by level: flames come out between the rays; they
// grow and turn red, and so do the rays; in the end it is a black sun, with a
// white rim and all of the fire behind it.
const RAY_MORE = [0, 1.5, 4, 7];
const FLAMES = [0, 23, 28, 31];
// n: how far it has turned; flare: 0 to 2, its rays grow; licks: 0 to 2, how
// the flames stand.
const wheel = kept((n, flare, level, licks) => {
    const {cx, cy} = WHEEL;
    const sheet = new Sheet(level ? 23 : 15);
    const u = n / GOES;
    for (let i = 0; i < 22 && level; i++) {
        const at = turned(i * 360 / 22 + 8 + u * 16);
        const far = Math.abs(at);
        if (far < 34 || far > 140)
            continue;
        const long = (FLAMES[level] + 2 * ((i * 7 + licks * 5) % 3)) * (far < 58 || far > 122 ? 0.82 : 1);
        sheet.ray(cx, cy, at, 12, long, 5.4 + level * 0.5, (_q, v) => level > 2
            ? v < 0.3 ? 'A' : v < 0.52 ? 'G' : v < 0.76 ? 'o' : 'r' : v < 0.4 ? 'o' : 'r', 0.25);
    }
    LINES_AT.forEach((_, i) => {
        const at = onward(LINES_AT, i, u);
        const far = Math.abs(at);
        if (far < 30 || far > 135)
            return;
        sheet.mirrored = at > 0;
        const w = -far * Math.PI / 180;
        for (let r = 14; r < 26; r += 0.5)
            sheet.set(Math.floor(cx + Math.sin(w) * r), Math.floor(cy - Math.cos(w) * r), r < 19 - flare ? 'u' : 'U');
        sheet.mirrored = false;
    });
    const rays = RAYS_AT.map((_, i) => onward(RAYS_AT, i, u)).filter(at => Math.abs(at) > 24 && Math.abs(at) < 150);
    for (const at of rays) {
        const far = Math.abs(at);
        sheet.ray(cx, cy, at, 13.6, along(RAY_LONG, far) + (far < 55 ? 0 : flare * 0.8 + RAY_MORE[level]), along(RAY_WIDE, far) + flare * 0.7,
            q => level > 2 ? (q < 0 ? 'W' : 'A') : q < 0 ? (flare > 1 ? 'A' : 'G') : flare ? 'G' : 'g', along(RAY_BELLY, far));
    }
    for (const at of rays) {
        const far = Math.abs(at);
        if (far > 46)
            sheet.ray(cx, cy, at, 16.4, along(CORE_LONG, far) + RAY_MORE[level] * 0.8, along(CORE_WIDE, far) + flare * 0.3 + (level > 1 ? 0.8 : 0), () => 'r', 0.42);
    }
    return sheet.round(cx, cy, (r, w) => {
        const s = Math.abs((((w / 18 - u) % 1) + 1) % 1 - 0.5) > 0.4;
        if (level > 2)
            return r < 11.6 ? 'k' : r < 13.4 ? 'W' : r < 14.6 ? 'A' : null;
        return r < 9.6 ? 'P' : r < 12.4 ? (s && r > 10.4 ? 'g' : 'p') : r < 13.3 ? 'A' : r < 14.2 ? 'g' : null;
    }).layer();
});
const sunInk = inks(SUN, 'r');
const sunWheel = {
    left: 16, right: 16, hops: 0.35, rests: 3,
    reach: [[16, 16], [18, 18], [21, 21], [23, 23]],
    behind(c) {
        const flare = c.lively === 2 ? [0, 1, 2, 2, 1, 0][c.step % 6] : 0;
        const licks = c.level ? Math.floor(c.step / [6, 2, 1][c.lively]) % 3 : 0;
        c.layer(wheel(Math.floor(c.worked / 3) % GOES, flare, c.level, licks), sunInk(c), {to: 'floor'});
        sunBody.seam(c);
        // A light runs around its rim, rarely.
        const every = [60, 15, 6][c.lively];
        const s = (c.step + every - 8) % every / [10, 15, 6][c.lively];
        for (let k = 0; k < 4 && s < 1; k++) {
            const w = (-150 + 300 * s - k * 6) * Math.PI / 180;
            c.dot(WHITE, WHEEL.cx - 0.5 + Math.sin(w) * 12.9, WHEEL.cy - 0.5 - Math.cos(w) * 12.9, 1, 1, 1 - k * 0.22, 'floor');
        }
    },
    skin: sunBody.skin,
    eyes: sunBody.eyes,
    front(c) {
        sunBody.front(c);
        if (c.lively || c.level > 1) {
            const ink = sunInk(c);
            specks(c, [ink.A.colour, ink.G.colour], {
                count: 7, lasts: 14, seed: 23,
                place: (i, k) => {
                    const w = (noise(i, k, 3) * 2 - 1) * 2.1;
                    return [11.5 + Math.sin(w) * 15, 14 - Math.cos(w) * 15];
                },
                moves: (age, i) => [(i % 2 ? 1 : -1) * age * 4, -age * 5],
            });
        }
    },
};
// While his wheel is away: the dark disc it turned around, and its rim.
const disc = kept(isBlack => new Sheet().round(WHEEL.cx, WHEEL.cy, r => r < 9.6 ? (isBlack ? 'k' : 'P')
    : r < 12.4 ? (isBlack ? 'k' : 'p') : r < 13.2 ? 'U' : null).layer());
sunWheel.bare = {
    ...sunWheel,
    behind(c) {
        c.layer(disc(c.level > 2), sunInk(c), {to: 'floor'});
        sunBody.seam(c);
    },
};

// ---- the golden gates ----------------------------------------------------------

export const GOLDEN = {
    1: '#f0966f', 2: '#d97757', 3: '#c26648', 6: '#c4694b', Q: '#1a1010', A: '#fff6c4', B: '#ffdf78',
    C: '#f0b93a', D: '#c98a1e', E: '#8d5a14', T: '#6e4510', W: '#ffffff', a: '#dfe8f2', b: '#a3b2c6',
    c: '#667690', x: '#f0b93a55', l: '#8a5a36', L: '#5f3b24', m: '#3d2517', q: '#e2c17d', p: '#efd89c',
    y: '#cda565', Y: '#ab8049', z: '#80592f',
};
const warrior = figure({
    colours: GOLDEN, flesh: '1236',
    skin: [
        '....1111111111111111....',
        '....2222222222222222....',
        '....2222222222222222....',
        '....2222222222222222....',
        '....22QQ22222222QQ22....',
        '....22QQ22222222QQ22....',
        '111122QQ22222222QQ221111',
        '333322QQ22222222QQ223333',
        '333332222222222222233333',
        '333333222222222222333333',
        '....3333333333333333....',
        '....3333333333333333....',
        '....3333333333333333....',
        '....3333333333333333....',
        '....33..33....33..33....',
        '....33..33....33..33....',
        '....33..33....33..33....',
        '....33..33....33..33....',
    ],
});
const goldInk = inks(GOLDEN);
const gateInk = inks(GOLDEN, 'ABCDx');
// The gates, once around him from the lower left: the middle of each, and from
// there the tip of the blade that is stuck in it.
const GATES = [[-7.5, 15.5, -5, -6.5], [-3, 5.5, -4.8, -5.9], [27, 5.5, 4.8, -5.9], [31.5, 15.5, 5, -6.5]];
// What deaths do to it, by level: there are two gates more; the gates rise,
// and swords stick in the ground around him; in the end there are twice as many
// of them, all of gold, and the gates never stop shining.
const WIDE_GATES = [...GATES, [-17, 9, -5.6, -5.8], [41, 9, 5.6, -5.8]];
const HIGH_GATES = [[-17.2, 5.6, -5.6, -5.4], [-10.2, 9.6, -5, -6.5], [-2.8, 5.2, -4.8, -5.6],
    [26.8, 5.2, 4.8, -5.6], [34.2, 9.6, 5, -6.5], [41.2, 5.6, 5.6, -5.4]];
const gatesOf = level => [GATES, WIDE_GATES, HIGH_GATES, HIGH_GATES][level];
// [where it sticks in the ground, how far it leans, how long it is, from which level on].
const STUCK = [[-20, 0.12, 8, 3], [-10, -0.06, 10, 3], [33, 0.06, 10, 3], [43, -0.12, 8, 3],
    [-15, -0.16, 8, 2], [-5, -0.14, 7, 2], [28, 0.16, 7, 2], [38, 0.16, 8, 2]];
const stuck = kept(level => {
    const sheet = new Sheet(23);
    for (const [x, lean, long, from] of STUCK) {
        for (let i = 0; i < long + 4 && level >= from; i++) {
            const at = Math.round(x + lean * i);
            const row = i < long ? (level > 2 ? 'ABC' : 'Wac') : i === long ? 'EBBCE' : i === long + 3 ? 'BC' : 'lL';
            sheet.art([row], at - (i === long ? 1 : 0), 25 - i);
        }
    }
    return sheet.layer();
});
const CIRCLE = 4.5;
const BLADE = ['W', 'a', 'b', 'c'];
/* Paints a gate with its blade.
 *   bright   how bright it is, 0 to 2
 *   n        waves run over it, from the blade outwards: 0 to 5, or -1 for none
 */
function gate(sheet, [cx, cy, tx, ty], bright, n = -1) {
    // (The light falls from the upper left on all of them.)
    for (let y = Math.max(0, Math.floor(cy - 6)); y < Math.min(26, cy + 6); y++) {
        for (let x = Math.floor(cx - 6); x < cx + 6; x++) {
            const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
            const lit = x + y < cx + cy;
            const wave = Math.cos((r / 2.7 - n / 6) * 2 * Math.PI);
            sheet.set(x, y, r > CIRCLE + 0.9 ? null : r > CIRCLE ? 'x' : r > CIRCLE - 1 ? (lit || bright ? 'A' : 'C')
                : n >= 0 ? (wave > 0.5 ? (bright ? 'A' : 'B') : wave > -0.4 ? (bright > 1 ? 'B' : 'D') : bright > 1 ? 'D' : 'T')
                    : r > CIRCLE - 2 ? (bright > 1 ? 'D' : 'T') : r > CIRCLE - 3 ? (lit ? 'B' : 'D') : bright > 1 ? 'D' : 'E');
        }
    }
    const long = Math.hypot(tx, ty);
    const [dx, dy] = [tx / long, ty / long];
    for (let y = 0; y < 26; y++) {
        for (let x = Math.floor(cx - 10); x < cx + 10; x++) {
            const [px, py] = [x + 0.5 - cx, y + 0.5 - cy];
            const u = px * dx + py * dy;
            const s = px * -dy + py * dx;
            if (u >= 0 && u <= long && Math.abs(s) <= Math.min(1.3, (long - u) * 0.9))
                sheet.set(x, y, BLADE[s < -0.65 ? 0 : s < 0.13 ? 1 : s < 0.78 ? 2 : 3]);
        }
    }
}
const stillGate = kept((i, bright, n, level) => {
    const sheet = new Sheet(level ? 23 : 15);
    gate(sheet, gatesOf(level)[i], bright, n);
    return sheet.layer();
});
// A ring that runs outwards from a gate, as on water.
const ripple = kept((i, r, level) => {
    const [cx, cy] = gatesOf(level)[i];
    return new Sheet(level ? 23 : 15).round(cx, cy, far => Math.abs(far - r) < 0.5 ? 'A' : null).layer();
});

// Gold runs outwards from the blades, and the gates light up one after the
// other. The blades stay where they are.
const A_ROUND = 24;             // steps until every gate had its turn
function waves(c, ink) {
    const all = gatesOf(c.level);
    all.forEach((_place, i) => {
        // How long ago it had its turn. (At rest that is rare, and slow.)
        const turn = c.lively ? A_ROUND : A_ROUND * 6;
        const age = c.lively === 2 ? c.step % 8
            : (c.step + (c.lively ? 0 : 33) + turn - i * turn / all.length) % turn / (c.lively ? 1 : 3);
        const bright = !c.lively || age >= 8 ? (c.level > 2 ? 1 : 0) : age < 4 ? 2 : 1;
        for (const late of age < (c.lively ? 14 : 10) ? [0, 4] : []) {
            const r = CIRCLE + 0.5 + (age - late) * 0.6;
            if (age >= late && r < 11)
                c.layer(ripple(i, Math.round(r * 2) / 2, c.level), ink, {to: 'floor', alpha: (c.lively ? 0.75 : 0.35) * (1 - (r - CIRCLE) / 7)});
        }
        c.layer(stillGate(i, bright, c.lively ? c.step % 6 : age < 10 ? Math.floor(age) % 6 : -1, c.level), ink, {to: 'floor'});
    });
}

const goldenGates = {
    left: 15, right: 15, hops: 0.45, rests: 3,
    reach: [[15, 15], [23, 23], [23, 23], [23, 23]],
    behind(c) {
        waves(c, gateInk(c));
        c.layer(stuck(c.level), gateInk(c), {to: 'ground'});
    },
    skin: warrior.skin,
    eyes: warrior.eyes,
    front(c) {
        const ink = goldInk(c);
        c.layer(HAIR.flat, ink);
        c.layer(BAND.flat, ink, {to: 'left'});
        c.layer(BELT.flat, ink);
        c.layer(SWORD.flat, gateInk(c), {to: 'hand'});
        // Light runs down his sword.
        const every = [70, 8, 4][c.lively];
        const at = (c.step + every - 9) % every;
        if (at < 5)
            c.dot(WHITE, 21, 16 + at * 1.8, 3, 2, 0.9, 'hand');
        if (c.lively) {
            // Golden dust rises.
            const gold = gateInk(c);
            specks(c, [gold.A.colour, gold.C.colour, gold.B.colour], {
                count: 9, lasts: 14, seed: 33,
                place: (i, k) => [noise(i, k, 8) < 0.5 ? -14 + noise(i, k, 3) * 14 : 24 + noise(i, k, 3) * 14, 22 - noise(i, k, 4) * 6],
                moves: (age, i) => [Math.sin(age * 5 + i), -age * 14],
            });
        }
    },
};
const HAIR = new Sheet().art([
    '.......ppqq.ppq.',
    '..ppqqyYpqqyypqy',
    'ppqqyYppqqyYpqyY',
    'YyyYpqqyyYpqqyYz',
    'Yz666YyY66YyY6zz',
    'Y6...666..666.6z',
    '6..............6',
], 4, 5);
const BAND = new Sheet().art([
    'lL',
    'Lm',
], 1, 15);
const BELT = new Sheet().art([
    'lllll...........',
    'LLLLLlBCll......',
    '.....LDELLlllll.',
    '..........LLLLLl',
    'mLLLLLLLLLLLLLLm',
], 4, 17);
const SWORD = new Sheet().art([
    '..BC..',
    '..lL..',
    '..lL..',
    '......',
    'ABBCDE',
    '.DWaE.',
    '.WWab.',
    '.WWab.',
    '.WWab.',
    '.WWab.',
    '.WWab.',
    '.WWab.',
    '.WWbc.',
    '..Wb..',
], 20, 11);

// ---- the frost stag ------------------------------------------------------------

export const FROST = {
    1: '#f0966f', 2: '#d97757', 3: '#c26648', Q: '#1a1010', q: '#5a4238', W: '#ffffff', a: '#dcecf5',
    b: '#abcada', c: '#7ba3ba', g: '#e9b7a4', h: '#8b7768', H: '#5f4f48',
};
const ANTLER = [
    'W...W..',
    'a..Wa.W',
    'ha.ah.a',
    '.hahhah',
    '..hHHh.',
    '....hH.',
    '....Hh.',
];
const stagBody = figure({
    colours: FROST, flesh: '1234g',
    skin: [
        '....WWWWWWWWWWWWWWWW....',
        '....aaggaaaaagaaaaag....',
        '....a11gg222g22gggab....',
        '....111222222222ba3b....',
        '....a1Qq22222222qQ3b....',
        '....a1QQ22222222QQ3b....',
        'WWWW22QQ22222222QQ33WWWW',
        'aggg22QQ22222222QQ33aaaa',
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
});
const frostInk = inks(FROST);
const antlerInk = inks(FROST, 'hHa');
const antlers = [new Sheet().art(ANTLER, 0, 2), new Sheet().art(ANTLER, 17, 2, true)];
// The spots of an antler from its foot to its tips, to run light up on it.
const upwards = antlers.map(sheet => sheet.spots().sort((a, b) => b[1] - a[1]));
const frostStag = {
    left: 6, right: 6, hops: 0.6, rests: 2,
    behind(c) {
        // His icicles grow while he works.
        hangIcicles(c, frostInk(c), c.lively ? [0, 1, 2, 3, 2, 1][(c.step >> 2) % 6] / 2 : 0);
    },
    skin: stagBody.skin,
    eyes: stagBody.eyes,
    front(c) {
        for (const sheet of antlers)
            c.layer(sheet.flat, antlerInk(c));
        // Light runs up his antlers: that is where he keeps the cold.
        const every = [64, 14, 7][c.lively];
        upwards.forEach((spots, side) => {
            const at = (c.step + side * (c.lively === 1 ? 7 : 0)) % every;
            for (const [x, y] of spots) {
                const off = 9 - y - at * (c.lively === 2 ? 1.6 : 0.9);
                if (at < 11 && off <= 0 && off > -2)
                    c.dot(WHITE, x, y);
            }
        });
        // His breath: seen now and then, in clouds while he works.
        const breath = [48, 16, 10][c.lively];
        const s = c.step % breath / 12;
        if (s < 1 && c.step >= 12) {
            for (let i = 0; i < 4; i++) {
                const x = 20 + i + s * 7;
                for (const px of c.lively ? [x, 23 - x] : [x])
                    c.dot(BREATH, px, 16 - i % 2 * 2 - s * 4 + i * 0.6, 2, i % 2 ? 1 : 2, 0.55 * (1 - s) * Math.min(1, s * 6 + 0.2), 'head');
            }
        }
        // Rime comes off his antlers.
        if (c.lively) {
            specks(c, [WHITE, frostInk(c).b.colour], {
                count: 10, lasts: 15, seed: 27,
                place: (i, k) => [noise(i, k, 8) < 0.5 ? -4 + noise(i, k, 3) * 10 : 18 + noise(i, k, 3) * 10, 3 + noise(i, k, 4) * 5],
                moves: (age, i) => [Math.sin(age * 5 + i) * 2 + (i % 2 ? 2 : -2) * age, age * 17],
            });
        }
    },
};
const BREATH = [0.86, 0.93, 0.97];

export const LEGENDS = {windRose, stoneWreath, sunWheel, goldenGates, frostStag};
