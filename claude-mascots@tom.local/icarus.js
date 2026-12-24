// SPDX-License-Identifier: GPL-3.0-or-later

/* Where the fallen angel lives in the title bar: the fall of Icarus. A small
 * angel with its wings wide open falls from the sun into a charred hell, as
 * far as the usage limit is used up. While Claude rests it hangs in the air
 * and sways; while Claude works the world rushes past and its wings beat.
 *
 * It is not a place with a mascot in it, but one picture that is worked out
 * anew all the time. What it looks like depends on nothing but this:
 *   used    how much of the limit is used up, 0 to 100, also in between
 *   time    in steps of 110 ms; never stops
 *   speed   0 Claude rests, 1 it works, and in between when that changes
 *   way     how much of the world has gone by: `speed`, added up
 *   accent  the colour of the chat, or null
 *   level   what deaths have done to it, 0 to 5 (see levels.js)
 *   blood   how bloody it is, 0 to 5
 *
 * sky() is what stands still (and is painted seldom), life() all the rest.
 */
import {hex, within} from './painter.js';
import {Brush, HEIGHT, chance, hills, mix} from './placekit.js';

const WIDTH = 72;
const SPEED = 3.1;              // pixels that go by in a step while Claude works
const LILAC = hex('#9e85e0');   // the wings in a chat without a colour
const ramp = list => list.split(' ').map(hex);
const mod = (a, n) => ((a % n) + n) % n;
const soft = u => u * u * (3 - 2 * u);
const share = (v, from, to) => within((v - from) / (to - from), 0, 1);

// Nearly all of it is given for five moments, and mixed in between.
const MOMENTS = [0, 37, 62, 82, 97];
function momentOf(used) {
    const i = MOMENTS.findIndex((_, k) => used < MOMENTS[k + 1]);
    return i < 0 ? MOMENTS.length - 1 : i + (used - MOMENTS[i]) / (MOMENTS[i + 1] - MOMENTS[i]);
}
// What a list (of numbers, of colours, or of lists of colours) says for one.
function at(list, moment) {
    const i = Math.min(list.length - 2, Math.floor(moment));
    const between = (a, b) => typeof a === 'number' ? a + (b - a) * (moment - i) : a.map((v, k) => between(v, b[k]));
    return between(list[i], list[i + 1]);
}

const FIRE = ramp('#5c0a12 #b81a14 #f55c1a #ffb838 #fff2b2');
const RED = ramp('#4a0610 #9c0c14 #e02418 #ff6a28 #ffd070');
const PALE = ramp('#8a4a18 #ffb42e #ffe07a #fff6c8 #ffffff');
/* What burns must not have the colour of its wings, or neither can be seen:
 * in a red chat the fire is nearly white, in a yellow one it is red.
 *   burns   the edge of the wings, the closer it comes to hell
 *   kills   the fire of its kills */
function firesOf([r, g, b]) {
    const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
    if (most - least < 0.25 * most || most !== r || b - least > 0.3 * (most - least))
        return {burns: FIRE, kills: RED};
    return (g - least) / (most - least) < 0.62 ? {burns: PALE, kills: PALE} : {burns: RED, kills: RED};
}
const WHITE = hex('#ffffff');
const SKY = ['#4fb0f0 #86cdf6 #bce6fa #e6f5f8 #fff3d2', '#3a80c4 #68a6d8 #a2c8de #ecd8b8 #ffcf88',
    '#222a66 #383e84 #584a8c #80528c #f2a468', '#161430 #2c1a3a #501e38 #7a2a30 #9c422c',
    '#0d0b12 #171017 #25151b #3a1c1e #582820'].map(ramp);
const CLOUD = ['#ffffff #f4fafd #d4e8f4 #a8cce4', '#fff6e8 #f6dcc4 #d8b4b0 #a08eb0', '#ffc49a #d8827a #92546e #583a62',
    '#8c4640 #5a2c36 #3a1e2e #261626', '#46363a #2e2428 #1f181c #151013'].map(ramp);
const SUN = ['#fffef0 #fff0a8 #ffd860', '#fff8dc #ffe08a #ffc048', '#ffe0a0 #ffa850 #f07038',
    '#a04030 #803028 #602424', '#301418 #241014 #180c10'].map(ramp);
const [COAL, FAR] = ['#4e3a3a #241a1c #150f11 #0a0708', '#4a2a2a #351e21 #2b191d #24151a'].map(ramp);

// ---- the brushes -----------------------------------------------------------------

// Everything is put on a sheet first, and each pixel is painted once.
class Sheet {
    constructor() {
        this._spots = new Array(WIDTH * HEIGHT).fill(null);
        this.brush = new Brush((x, y, [r, g, b], alpha) => {
            const i = y * WIDTH + x;
            const below = this._spots[i];
            if (alpha >= 1 || !below) {
                this._spots[i] = [r, g, b, alpha];
                return;
            }
            const rest = below[3] * (1 - alpha);
            const all = alpha + rest;
            this._spots[i] = [r, g, b].map((v, k) => (v * alpha + below[k] * rest) / all).concat(all);
        }, WIDTH);
    }

    onto(b) {
        this._spots.forEach((spot, i) => {
            if (spot)
                b.dot(i % WIDTH, Math.floor(i / WIDTH), spot.slice(0, 3), spot[3]);
        });
    }
}

// The same brush, but `alpha(x, y)` of what it paints.
const through = (b, alpha) => new Brush((x, y, colour, a) => b.dot(x, y, colour, a * alpha(x, y)), b.width);
// Fades at the sides, over n pixels.
const sides = (b, n) => through(b, x => soft(within((Math.min(x, WIDTH - 1 - x) + 1) / n, 0, 1)));
// Fades downwards: nothing in front of the rocks.
const above = (b, y) => through(b, (_x, row) => within((y - row) / 7, 0, 1));

// Light around something, in five steps.
const shine = (b, x, y, radius, colour, alpha) => b.disc(x, y, radius, (i, j, out) => {
    const bright = Math.floor((1 - out) * 5 + ((i + j) & 1) * 0.5) / 5;
    return bright > 0 ? [...colour, bright * alpha] : null;
});

// ---- where it is -------------------------------------------------------------------

// The middle of the angel: down in a bow, and to the right.
function pathOf(used) {
    const u = within(used / 93, 0, 1);
    return [31 + 15 * Math.sin(u * Math.PI / 2) ** 1.1, 15 + 18 * u ** 1.45];
}
const risen = used => soft(share(used, 44, 92));        // how far the ground has come up
const landed = used => soft(share(used, 88, 94));       // and whether it lies on it

// ---- the angel ---------------------------------------------------------------------

// Its left half; the right one is mirrored. l the rim of the wing, m k K its
// feathers, # the body, d its legs, e an eye.
const HALF = [
    'll...........',
    'mmll.........',
    'kkmmll..#....',
    '.kKkmmll#.d..',
    '.lkKkkmmm#d..',
    '..lkKkkkm####',
    '...lkKkkk#e##',
    '.....lkkk#e##',
    '.......ll####',
    '.........####',
    '.........####',
];
const BODY = [];                // [x, y, letter], from its middle
const WINGS = [];               // [x, y, letter, bone, out, ripe]
{
    const wing = [];
    HALF.forEach((row, j) => [...row].forEach((letter, i) => {
        const [x, y] = [i - 13, j - 7];
        if ('#de'.includes(letter))
            BODY.push([x, y, letter], [-1 - x, y, letter]);
        else if (letter !== '.')        // (the bone is what has no feather below it)
            wing.push([x, y, letter, !'lmkK'.includes(HALF[j + 1]?.[i] ?? '.')]);
    }));
    const bones = wing.filter(([, , , bone]) => bone);
    for (const [x, y, letter, bone] of wing) {
        // `out`: 0 at the shoulder, 1 at the tip. `ripe`: what burns last, up
        // to 1; the tips and the ends of the feathers go first.
        const out = within((-x - 4) / 9, 0, 1);
        const deep = Math.min(9, ...bones.map(([a, c]) => Math.hypot(a - x, c - y))) / 4.5;
        for (const right of [0, 1]) {
            WINGS.push([right ? -1 - x : x, y, letter, bone, out,
                within(0.34 * out + 0.42 * Math.min(1, deep) + 0.3 * chance(x, y >> 1, 11 + right), 0, 1)]);
        }
    }
}
const SOLID = new Set(BODY.map(([x, y]) => `${x}/${y}`));
const EYES = new Set(BODY.filter(([, , letter]) => letter === 'e').map(([x, y]) => `${x}/${y}`));
const SOOT = {l: hex('#5e484c'), m: hex('#4e3c42'), k: hex('#33272c'), K: hex('#1d1518')};
const SKIN = [hex('#d97757'), hex('#d17a5e'), hex('#bf7d69'), hex('#a88073'), hex('#91827d')];
const [DARK, EYE, STAIN, FLUSH] = ['#241014', '#211712', '#8c0f16', '#c01c1c'].map(hex);
// Blood on it: [across, down], 0 to 1.
const STAINS = [[], [[0.25, 0.3], [0.6, 0.75]], [[0.25, 0.3], [0.6, 0.75], [0.8, 0.15]],
    [[0.25, 0.3], [0.55, 0.85], [0.8, 0.15], [0.1, 0.6], [0.4, 0.05]]];

// How deep the fire of its kills has eaten into the wings, and how high it is.
// (The first one has to be seen at once, as small as this is.)
const EATEN = [0, 0.33, 0.46, 0.64, 0.82, 1.05];
const BLAZE = [0, 2.3, 2.8, 3.6, 4.5, 5.5];

const feathers = accent => ({
    l: accent.map(v => Math.min(1, v * 1.08 + 8 / 255)), m: accent.map(v => v * 0.68),
    k: accent.map(v => v * 0.46), K: accent.map(v => v * 0.32),
});
const tongue = (x, time) => 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(x * 1.9 + time * 0.9)) *
    (0.5 + 0.5 * Math.sin(x * 0.8 - time * 1.25 + 2)) + 0.5 * chance(x, 3, Math.floor(time / 2));
const glowing = ({time, speed}) => Math.sin(time * (0.09 + 0.16 * speed));

/* Paints it with its middle at [x, y].
 *   beat    how many pixels the tips of its wings are lower than in HALF
 *   lean    how crooked it hangs: pixels down for each to the right
 *   lies    it is on the ground, without legs, its eyes half shut
 *   twitch  its right wing is up by so many pixels
 */
function angel(b, x, y, fall, {beat, lean, lies, twitch}) {
    const {time, speed, level, fires} = fall;
    const moment = momentOf(fall.used);
    [x, y] = [Math.round(x), Math.round(y)];
    const colours = feathers(fall.accent);
    const lost = at([0, 0.06, 0.26, 0.44, 0.5], moment);
    const burns = at([0, 0, 1, 0.8, 0.45], moment);
    const charred = at([0, 0, 0.12, 0.72, 0.95], moment);
    const end = within((moment - 3) / 0.9, 0, 1);
    const glow = 0.65 + 0.35 * glowing(fall);
    const place = (dx, dy, out) => [x + dx,
        y + dy + Math.round((beat - (dx > 0 ? twitch : 0)) * out ** 1.15) + Math.round(lean * (dx + 0.5))];

    // The flames behind the wings, from the top of each column on.
    const high = (at([0, 0, 2.6, 1.6, 0.4], moment) + BLAZE[level]) * (0.85 + 0.25 * speed);
    const tops = new Map();
    for (const [dx, dy, , , out, ripe] of WINGS) {
        if (ripe <= 1 - lost && dy < (tops.get(dx)?.[0] ?? 99))
            tops.set(dx, [dy, out]);
    }
    for (const [dx, [dy, out]] of high > 0.3 ? tops : []) {
        const tall = high * tongue(dx, time) * (0.45 + 0.75 * out);
        for (let i = 1; tall >= 0.7 && i <= Math.ceil(tall); i++) {
            const u = i / (tall + 1);
            const [px, py] = place(dx, dy - i, out);
            const hot = u < 0.35 ? 4 : u < 0.65 ? 3 : u < 0.9 ? 2 : 1;
            b.dot(px + (i > 2 ? Math.round(Math.sin(time * 0.5 + dx)) : 0), py,
                level ? fires.kills[hot > 2 ? hot - 1 : hot] : fires.burns[hot], 0.95);
        }
    }

    for (const [dx, dy, letter, bone, out, ripe] of WINGS) {
        if (!bone && ripe > 1 - lost)
            continue;
        const flicker = chance(dx, dy, Math.floor(time / 2)) - 0.5;
        let colour = mix(colours[letter], mix(SOOT[letter], colours.k, 0.22), bone ? charred * 0.25 : charred);
        // The edge where it burns.
        if (!bone && burns && ripe > 1 - lost - 0.13 && (!end || flicker > 0.55 * end - 0.3))
            colour = fires.burns[Math.round(within(2.1 + flicker * 2.2 - end * 0.6, 0, 4))];
        // Its kills: the fire eats inwards from the tips.
        const heat = ripe + 0.25 * out - (1.12 - EATEN[level]);
        if (level && heat > 0 && !(bone && out < 0.96))
            colour = fires.kills[Math.round(within(1 + heat * 4.2 + flicker * 1.5 - (letter === 'K' ? 0.8 : 0), 0, 4))];
        // In the end only the bones glow, in the colour of the chat.
        if (bone && end > 0)
            colour = mix(colour, mix(colours.l, WHITE, 0.22 * glow), end * (0.45 + 0.55 * glow));
        b.dot(...place(dx, dy, out), colour);
    }

    const skin = mix(mix(at(SKIN, moment), SKIN[0], 0.5), FLUSH, 0.075 * level);
    const lit = within((moment - 1.6) / 2, 0, 1);
    const light = mix(hex('#ff8a3c'), colours.l, 0.55 * end);
    const shut = time % 47 < 2;
    for (const [dx, dy, letter] of BODY) {
        if (lies && dy < -2)
            continue;
        let colour = letter === 'd' ? mix(skin, DARK, 0.32) : skin;
        if (letter === 'e') {
            const upper = !EYES.has(`${dx}/${dy - 1}`);
            if (!shut && !(lies && upper && speed < 0.5))
                colour = EYE;
            else if (shut && !upper)
                colour = mix(skin, DARK, 0.55);
        } else if (lit && !SOLID.has(`${dx}/${dy + 1}`)) {
            colour = mix(colour, light, 0.8 * lit);
        }
        b.dot(x + dx, y + dy, colour);
    }
    for (const [across, down] of STAINS[Math.min(3, fall.blood)])
        b.dot(x + Math.round(across * 7 - 4), y + Math.round(-2 + down * 6), STAIN);
}

// The halo stays behind: it goes up to the sun. It breaks with its kills.
const HALO = [
    ['..YYY..', '.Y...y.', 'Y.....y', '.zz.zz.'],
    ['..Y....', '.Y...y.', 'Y.....y', '..z.zz.'],
    ['..Y..y.', '.Y.....', '.....y.', '.zz....'],
];
const [GOLD, HOT] = [['#fadb73', '#d9a847', '#996b2e'], ['#ff8a50', '#e02418', '#a00f18']].map(all => all.map(hex));
const TURNED = [0, 0.55, 0.65, 0.8, 0.9, 1];
const halo = (b, x, y, level, alpha) => HALO[level > 4 ? 2 : level > 2 ? 1 : 0].forEach((row, j) =>
    [...row].forEach((letter, i) => {
        const k = 'Yyz'.indexOf(letter);
        if (k >= 0)
            b.dot(x + i, y + j, mix(GOLD[k], HOT[k], TURNED[level]), alpha);
    }));

// ---- the sky, and hell -------------------------------------------------------------

function sun(b, x, y, radius, moment) {
    const colours = at(SUN, moment);
    const alpha = at([1, 0.95, 0.85, 0.5, 0], moment);
    if (alpha < 0.03)
        return;
    b.disc(x, y, radius * 2.4, (_x, _y, out) => [...colours[1], Math.round((1 - out) * 6 * alpha) / 10]);
    b.disc(x, y, radius, (_x, _y, out) => [...colours[out < 0.55 ? 0 : out < 0.85 ? 1 : 2], alpha]);
}

function rock(b, x, wide, top, lean, colours) {
    const high = HEIGHT - top;
    for (let y = Math.max(0, Math.floor(top)); y < HEIGHT; y++) {
        const u = (y - top) / high;
        const half = wide * u ** 0.75 * (0.85 + 0.3 * chance(x, y >> 1, 7));
        const middle = x + lean * (1 - u) * high;
        for (let i = Math.round(middle - half); i <= Math.round(middle + half); i++) {
            const across = (i - middle) / Math.max(1, half);
            b.dot(i, y, colours[across < -0.7 ? 0 : across < 0 ? 1 : across < 0.6 ? 2 : 3]);
        }
    }
}

// Rocks come up from below, with a gap where it will lie.
function hell(b, up) {
    const gap = pathOf(100)[0];
    for (let i = 0; i <= 8; i++) {
        const x = i * WIDTH / 8 + 3 * (chance(i, 81) - 0.5);
        const free = within((Math.abs(x - gap) - 6) / 20, 0, 1);
        rock(b, x + 4, 5, HEIGHT - (9 + 17 * chance(i, 82)) * (0.25 + 0.75 * free) * up, 0, FAR);
    }
    for (let i = 0; i <= 8; i++) {
        const x = i * WIDTH / 8 + 4 * (chance(i, 83) - 0.5);
        const free = within((Math.abs(x - gap) - 13) / 12, 0, 1);
        if (free > 0) {
            rock(b, x, 3.5 + chance(i, 85) * 2, HEIGHT - (8 + 21 * chance(i, 84)) * free * up - 2,
                (chance(i, 86) - 0.5) * 0.2, COAL);
        }
    }
    for (let x = 0; x < WIDTH; x++) {
        const top = HEIGHT - Math.round((3 + 2 * hills(x, 5, 6)) * up);
        for (let y = top; y < HEIGHT; y++)
            b.dot(x, y, COAL[y === top ? 1 : 3]);
    }
}

function sky(b, used) {
    const moment = momentOf(used);
    const sheet = new Sheet();
    sheet.brush.sky(at(SKY, moment), {side: 13, top: 4, alpha: 1, to: HEIGHT});
    sun(sheet.brush, 12 - used * 0.02, 9 - 4 * (used / 100) ** 2, 5.5, moment);
    const up = risen(used);
    if (up > 0.02)
        hell(sides(sheet.brush, 9), up);
    sheet.onto(b);
}

// ---- what goes by --------------------------------------------------------------------

const PUFFS = [
    ['...aab....', '.aabbbba..', 'abbbbcbbba', '.cccddccc.', '...dd.....'],
    ['..aa...', 'aabbba.', '.bccccb', '...dd..'],
    ['....aaaa......', '..aabbbbaa.a..', '.abbbbbbbbabaa', 'abbbcbbbccbbbb', '.cccccdccccccc', '...ddd..ddd...'],
    ['.aab..', 'bbbccb', '..dd..'],
];
// The clouds: [which, x, where it begins, how fast]. They rise as it falls.
const BEHIND = [[1, 50, 6, 0.5], [3, 23, 24, 0.55], [0, 56, 33, 0.7], [2, 20, 44, 0.75]];
const BEFORE = [[2, -9, 30, 1.25], [0, 64, 52, 1.35]];
function clouds(b, fall, list, alpha) {
    const moment = momentOf(fall.used);
    const colours = at(CLOUD, moment);
    alpha *= at([1, 1, 0.95, 0.7, 0.4], moment);
    for (const [which, x, from, fast] of list) {
        const y = mod(from - (fall.used * 0.55 + fall.way) * fast + 12, 60) - 12;
        PUFFS[which].forEach((row, j) => [...row].forEach((letter, i) => {
            if (letter !== '.')
                b.dot(x + i, y + j, colours['abcd'.indexOf(letter)], alpha);
        }));
    }
}

const STREAK = ramp('#ffffff #fff4e0 #ffe0c8 #e0a088 #a08880');
function streaks(b, fall, speed) {
    if (speed < 0.05)
        return;
    const colour = at(STREAK, momentOf(fall.used));
    for (let i = 0; i < 13; i++) {
        const x = Math.floor(3 + chance(i, 22) * (WIDTH - 6));
        const y = mod(chance(i, 23) * 60 - fall.way * (1.6 + 1.2 * chance(i, 21)), 60) - 12;
        const long = Math.round((5 + 7 * chance(i, 24)) * speed);
        for (let j = 0; j < long; j++)
            b.dot(x, y + j, colour, 0.6 * speed * (1 - j / long * 0.8));
    }
}

const FEATHER = [['l..', '.m.', '..k'], ['.l.', '.m.', '.k.'], ['..l', '.m.', 'k..'], ['lmk']];
function feather(b, fall, x, y, turn, burns) {
    const colours = feathers(fall.accent);
    FEATHER[mod(Math.floor(turn), 4)].forEach((row, j) => [...row].forEach((letter, i) => {
        if (letter !== '.')
            b.dot(x + i, y + j, burns && letter !== 'l' ? fall.fires.burns[letter === 'm' ? 2 : 1] : colours[letter]);
    }));
}

// Feathers that come off: they stay behind, which is above.
function moult(b, fall, x, y) {
    const moment = momentOf(fall.used);
    for (let i = 0; i < Math.round(at([2, 4, 5, 4, 2], moment)); i++) {
        const long = 30 + 8 * chance(i, 33);
        const far = mod(chance(i, 31) * long + fall.way * (0.45 + 0.3 * chance(i, 34)), long);
        if (y - 3 - far < -4 || far > long - 2)
            continue;
        feather(b, fall, Math.round(x + (chance(i, 32) - 0.5) * 34 + 2.5 * Math.sin(far * 0.25 + i * 2 + fall.time * 0.02)),
            Math.round(y - 3 - far), far * 0.22 + i, chance(i, 35) < moment - 1.5);
    }
}

// Its trail, along the way it came: feathers at first, then smoke and embers,
// and a red band after a kill.
function trail(b, fall) {
    const {used, time, level} = fall;
    const gone = fall.way * 0.1;
    const embers = level ? fall.fires.kills : FIRE;
    for (let i = 30; i >= 0; i--) {
        const far = (i + mod(gone, 1)) / 30;
        const was = used - 2 - far * 64;
        const k = i - Math.floor(gone);
        if (was < 0 || far > 1)
            continue;
        const [x0, y0] = pathOf(was);
        const x = x0 + 2.4 * (chance(k, 1) - 0.5) + far * 3 * Math.sin(k * 1.3 + time * 0.03);
        const y = y0 - 1 - far * 7 + 2.4 * (chance(k, 2) - 0.5);
        const smoke = within((was - 40) / 14, 0, 1);
        const thick = 0.55 * (1 - far * 0.75);
        if (smoke * thick > 0.05) {
            const colour = mix(mix(used > 75 ? hex('#6a5860') : hex('#a894a8'), hex('#40343c'), 0.5 * chance(k, 9)),
                hex('#8c1a18'), 0.14 * level);
            b.disc(x, y, 1.1 + 1.9 * far + 0.9 * chance(k, 3), () => [...colour, thick * smoke]);
        }
        for (let j = 0; level && j < 1 + level; j++) {
            if (chance(k, j, 40) > far * 0.8) {
                b.dot(x + (chance(k, j, 41) - 0.5) * (2 + level), y + (chance(k, j, 42) - 0.5) * (2 + level),
                    embers[far < 0.15 ? 3 : far < 0.5 ? 2 : 1], 0.95 - 0.6 * far);
            }
        }
        if (!level && smoke > 0.3 && k % 2 && far < 0.5)
            b.dot(x + 3 * chance(k, 5) - 1, y + 3 * chance(k, 6) - 2, embers[1 + mod(k, 3)]);
        if (mod(k, 4) === 1 && was < 72) {
            feather(b, fall, Math.round(x - 1 + 5 * (chance(k, 7) - 0.5)), Math.round(y - 2 + 6 * (chance(k, 8) - 0.5)),
                k + far * 5, was > 52);
        }
    }
}

function sparks(b, fall) {
    const embers = fall.level ? RED : FIRE;
    for (let i = 0; i < Math.round(10 * at([0, 0, 0.5, 1, 0.8], momentOf(fall.used))); i++) {
        const y = mod(chance(i, 43) * 44 - fall.way * (0.8 + chance(i, 41)) - fall.time * 0.12, 44) - 3;
        b.dot(3 + chance(i, 42) * (WIDTH - 6) + Math.sin(y * 0.3 + i), y, embers[1 + i % 3], 0.9);
    }
}

// Light behind it, or it would be lost in the dark.
const LIGHT = ramp('#fff4dc #ffe2c0 #f0a0a0 #e0703a #d8603a');
function light(b, fall, x, y, big) {
    const moment = momentOf(fall.used);
    const end = within((moment - 3) / 0.9, 0, 1);
    const colour = mix(mix(at(LIGHT, moment), fall.accent, 0.5 * end), hex('#ff2c14'), fall.level ? 0.3 + 0.05 * fall.level : 0);
    shine(b, x, y, 15 * big * (1 + 0.12 * glowing(fall) * end), colour,
        Math.max(at([0.1, 0.25, 0.55, 0.6, 0.75], moment), fall.level ? 0.3 + 0.05 * fall.level : 0));
}

// The wind that rushes past it: [x, y, how long].
const WIND = [[-16, -12, 9], [15, -14, 11], [-11, -16, 6], [10, -13, 5]];
function wind(b, fall, x, y, strength) {
    const alpha = 0.8 * fall.speed * strength;
    if (alpha < 0.05)
        return;
    WIND.forEach(([dx, dy, long], k) => {
        const up = mod(fall.way * 1.5 + k * 7, 12);
        for (let j = 0; j < long; j++)
            b.dot(x + dx, y + dy + j - up + 6, WHITE, alpha * (0.3 + 0.7 * j / long) * (1 - up / 14));
    });
}

// Where it lies: embers around it, and smoke.
function embers(b, fall, x, y, strength) {
    const {time, speed} = fall;
    const own = mix(fall.accent, WHITE, 0.15);
    const hot = fall.level ? RED : FIRE;
    for (let i = 0; i < 22; i++) {
        const on = 0.5 + 0.5 * Math.sin(time * (0.08 + 0.17 * speed) + i * 2.1);
        if (on * strength >= 0.15) {
            b.dot(x + (chance(i, 51) - 0.5) * 30, y + chance(i, 52) * 3 - 1,
                i % 3 ? mix(own, WHITE, 0.4 * on) : hot[on > 0.6 ? 3 : 2], (0.35 + 0.65 * on) * strength);
        }
    }
    for (let i = 0; i < Math.round((5 + 9 * speed) * strength); i++) {
        const up = mod(chance(i, 53) + time * (0.008 + 0.028 * speed) * (0.7 + 0.6 * chance(i, 54)), 1);
        b.dot(x + (chance(i, 55) - 0.5) * 25.5 + 2 * Math.sin(up * 9 + i), y - 2 - up * 24,
            i % 3 ? own : hot[2], (1 - up) * strength);
    }
}
const SMOKE = ramp('#8a7a80 #5e5058');
function smoke(b, fall, x, from, to, strength) {
    const drift = fall.time * (0.1 + 0.25 * fall.speed);
    for (let y = from; y > to; y--) {
        const u = (from - y) / (from - to);
        const middle = x + 2.6 * Math.sin(u * 7 - drift * 0.6) * Math.sqrt(u);
        const half = 0.2 + 2 * u;
        for (let i = Math.round(middle - half); i <= Math.round(middle + half); i++) {
            if (chance(i, Math.round(y + drift), 31) > u * 0.55)
                b.dot(i, y, SMOKE[i < middle ? 0 : 1], 0.55 * (1 - u * 0.75) * strength);
        }
    }
}

// ---- all of it -----------------------------------------------------------------------

// How its wings beat while Claude works: quickly down, slowly up. Burnt ones
// hardly carry it any more.
const BEAT = [0, -2, -1, 4, 6, 3];
const LIFT = [0, 1, 0, -1, -1, 0];

function life(b, state) {
    const accent = state.accent ?? LILAC;
    const fall = {...state, way: state.way * SPEED, accent, fires: firesOf(accent)};
    const {used, time, speed, level} = fall;
    const sheet = new Sheet();
    const all = sheet.brush;
    const faded = sides(all, 8);
    const moment = momentOf(used);
    const [x, y] = pathOf(used);
    const up = risen(used);
    const down = landed(used);
    const free = above(faded, HEIGHT + 6 - 16 * up);

    if (down < 1) {
        clouds(free, fall, BEHIND.slice(0, used > 70 ? 3 : 4), 0.95 * (1 - down));
        streaks(free, fall, speed * (1 - down));
    }
    for (let i = 0; up > 0.4 && i < 9; i++) {
        const [px, py] = [Math.floor(3 + chance(i, 87) * 66), Math.floor(HEIGHT - 2 - chance(i, 88) * 9 * up)];
        const on = 0.5 + 0.5 * Math.sin(time * 0.08 + i * 2);
        for (let j = 0; j < 3 && Math.abs(px - 46) > 14; j++)
            faded.dot(px + (j & 1), py - j, FIRE[on > 0.7 && !j ? 2 : 1], up * (0.4 + 0.5 * on));
    }
    light(all, fall, x, y + down, 1 + 0.15 * down);
    trail(faded, fall);
    if (down < 0.9)
        moult(faded, fall, x, y);

    // The angel: it sways, and its wings beat.
    const strength = at([1, 1, 0.85, 0.6, 0.5], moment);
    const n = Math.floor(time / 2) % BEAT.length;
    const beat = speed * BEAT[n] * strength + (1 - speed) * 0.9 * Math.sin(time * 0.07);
    const lift = speed * LIFT[n] * strength;
    const [dx, dy] = [1.2 * Math.sin(time * 0.045), 1.1 * Math.sin(time * 0.07)];
    const lean = 0.1 * Math.sin(time * 0.05 + 1) + 0.05 * speed * Math.sin(time * 0.7);
    const away = share(used, 2, 48);
    if (away < 1) {
        halo(all, Math.round(x + dx - 3 - 24 * away), Math.round(y + dy * 0.7 - 12 - 5 * away - lift * (1 - away)),
            level, 1 - away ** 4);
    }
    angel(all, x + dx * (1 - down), y + (dy - lift) * (1 - down), fall, {
        beat: beat * (1 - down) + 8 * down,
        lean: (lean + 0.06) * (1 - down),
        lies: down > 0.6,
        twitch: down > 0.9 && speed > 0.5 && Math.floor(time / 3) % 7 < 2 ? 2 : 0,
    });

    if (used < 74)
        clouds(free, fall, BEFORE, 0.95);
    sparks(faded, fall);
    wind(all, fall, x, y, 1 - down);
    if (down > 0.3) {
        embers(all, fall, x, 36, down);
        smoke(all, fall, x + 4, Math.round(y) - 4, 4, down);
    }
    sheet.onto(b);
}

/* As in ownplaces.js, but it paints its angel itself:
 *   sky      what stands still, for `used`
 *   life     all that moves, see above
 *   middle   where the angel is, for a place that is cut
 */
export const ICARUS = {name: 'Icarus', width: WIDTH, at: 24, sky, life, middle: used => pathOf(used)[0]};
