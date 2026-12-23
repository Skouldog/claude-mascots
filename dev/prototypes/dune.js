/* Prototypes: a mascot of the desert, and what comes out of the sand for it.
 * (See make.js for how to look at them.)
 */
import Cairo from 'cairo';

import {
    AIMING, BAR_HEIGHT, FILM_FPS, FLOOR, GROUND, SCARED, TICKS, TOP,
    bloodied, dice, drawMascot, poseAt, poses, walkPose,
} from './kit.js';
import {
    CHAT_COLORS, MASCOT_COLORS, PROPS, spriteGrid,
} from '../../claude-mascots@tom.local/sprites.js';

const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));
const mod = (a, b) => ((a % b) + b) % b;

// ---- what it wears ----------------------------------------------------------

const SAND = {
    S: [0.96, 0.86, 0.64],
    s: [0.84, 0.70, 0.47],
    d: [0.65, 0.50, 0.33],
    D: [0.45, 0.33, 0.24],
    K: [0.20, 0.13, 0.12],
};
// The part of the face the cloth leaves free, and eyes that are blue all over.
const FACE = {
    o: MASCOT_COLORS.body,
    O: [0.62, 0.31, 0.23],
    E: [0.55, 0.90, 1.00],
    e: [0.13, 0.47, 1.00],
    f: [0.05, 0.22, 0.72],
};

// Pictures that differ from `art` in whole rows: {row: 'letters'}.
const withRows = (art, rows) => art.map((row, r) => rows[r] ?? row);

const HOOD = [
    '...........SSss.........',
    '........SSSssssdd.......',
    '......SSssssddsssd......',
    '.....SSsssddssssssd.....',
    '....SSsssdsssssssssd....',
    '...SSsssdssssssssssdD...',
    '...SssdddDDDDDDdddsdD...',
    '..SSsdDKKKKKKKKKKDddD...',
    '..SsdDKKKKKKKKKKKKDdD...',
    '..SsdKOOOOOOOOOOOOKdD...',
    '..SsdKEeOOOOOOOOEeKdD...',
    '..SsdKeeooooooooeeKdD...',
    '..SsdKeeooooooooeeKdD...',
    '..SsdKffooooooooffKdD...',
    '..SsdIIIIIIIiiiiiijdD...',
    '..SsIIiiiiiiiiiiijjdDi..',
    '...sIiijjjiiiiiijjijiij.',
    '....IiiiiijjjjjjiiijJjJ.',
    '.....iijiiiiiiiijjJ..j..',
    '.......jjjiiijjJ........',
];
// The loose end of the cloth blows about at its shoulder.
const HOOD_ENDS = [
    {15: '..SsIIiiiiiiiiiiijjdDIii', 16: '...sIiijjjiiiiiijjijiijj',
        17: '....IiiiiijjjjjjiiijJj..', 18: '.....iijiiiiiiiijjJ.....'},
    {14: '..SsdIIIIIIIiiiiiijdD.Ii', 15: '..SsIIiiiiiiiiiiijjdDIij',
        16: '...sIiijjjiiiiiijjijiij.', 17: '....IiiiiijjjjjjiiijJ...',
        18: '.....iijiiiiiiiijjJ.....'},
    {15: '..SsIIiiiiiiiiiiijjdDIi.', 16: '...sIiijjjiiiiiijjijiijj',
        17: '....IiiiiijjjjjjiiijJ.jJ', 18: '.....iijiiiiiiiijjJ.....'},
];
const HOOD_BLINK = {
    10: '..SsdKOOOOOOOOOOOOKdD...', 11: '..SsdKOOooooooooOOKdD...',
};

PROPS.protoHood = {
    name: 'Desert nomad',
    on: 'head',
    colors: {...SAND, ...FACE, i: [0.25, 0.42, 0.62]},
    accent: 'i',
    tints: {I: 0.32, j: -0.3, J: -0.52},
    sink: 14,
    art: HOOD,
    frames: [
        ...[0, 1, 2, -1, 0, 1, 2, -1, 0, 1, 2].map(n => (n < 0 ? HOOD : withRows(HOOD, HOOD_ENDS[n]))),
        withRows(HOOD, HOOD_BLINK),
    ],
    every: 3,
};

const TURBAN = [
    '.........TTTTtt.........',
    '......TTTtttuuttuu......',
    '....TTtttuuTTTuuttuU....',
    '...TttuuTTTttttTuuttU...',
    '..TtuuTTtttuuttttTuutU..',
    '..TuTTtttuuYYuuttttTuU..',
    '..TTtttuuTYccyTuuttttU..',
    '..TttuuTTtycCzttTuuttU..',
    '..uuuTTtttuzzuttttTuuU..',
    '...UUUuuuUOooOUUuuuUUTt.',
    '....OOOOoooooooOOOOOUTtu',
    '....ooooooooooooooooUTtu',
    '....ooEeooooooooEeooTttu',
    '....ooeeooooooooeeooTtu.',
    '....ooeeooooooooeeooTtu.',
    '....ooffooooooooffooTttu',
    '....................UTtu',
    '....................UTtu',
    '....................yYyz',
    '....................z.z.',
];
const TURBAN_ENDS = [
    {15: '....ooffooooooooffooTtu.', 16: '....................Ttu.', 17: '....................Tttu',
        18: '....................Yyyz', 19: '.....................z.z'},
    {13: '....ooeeooooooooeeooTttu', 14: '....ooeeooooooooeeooUTtu', 15: '....ooffooooooooffooUTtu',
        16: '....................Tttu', 17: '....................Ttu.', 18: '....................Yyz.',
        19: '....................z.z.'},
    {13: '....ooeeooooooooeeooTttu', 14: '....ooeeooooooooeeooUTtu', 16: '....................Tttu',
        17: '....................UTtu', 18: '....................yYyz', 19: '.....................z.z'},
];
PROPS.protoTurban = {
    name: 'Desert prince',
    on: 'head',
    colors: {
        ...FACE, t: [0.12, 0.55, 0.56], c: [0.45, 0.80, 1.00], C: [0.10, 0.38, 0.95],
        Y: [1.00, 0.93, 0.60], y: [0.949, 0.757, 0.306], z: [0.75, 0.52, 0.18],
    },
    accent: 't',
    tints: {T: 0.38, u: -0.3, U: -0.55},
    sink: 12,
    art: TURBAN,
    frames: [
        ...[0, 1, 2, -1, 0, 1, 2, -1, 0, 1, 2].map(n => (n < 0 ? TURBAN : withRows(TURBAN, TURBAN_ENDS[n]))),
        withRows(TURBAN, {12: '....ooooooooooooooooTttu', 13: '....ooOOooooooooOOooTtu.'}),
    ],
    every: 3,
};

/* The cloak: it hangs from the head behind the mascot and streams out to the
 * left. Worked out column by column, like a flag (see cloth.js), but its
 * folds run along it. */
const CLOAK_LEFT = 22;
const CLOAK_STEPS = 8;
const CLOAK_HOOD = [        // from the body's left edge on
    '...........AAaa.........',
    '........AAAabbbbB.......',
    '......AAabbbbbbbbB......',
    '.....AabbbbbbbbbbbB.....',
    '....AabbbBBBBBBBbbbB....',
    '...AabbBCKKKKKKCBbbBC...',
    '..AabbCKKKKKKKKKKCbbBC..',
    '..AabCKKKKKKKKKKKKCbBC..',
    ...Array(5).fill('..AabKKKKKKKKKKKKKKbBC..'),
    ...Array(4).fill('..AabKKKKKKKKKKKKKKbbBC.'),
    ...Array(3).fill('..AabKKKKKKKKKKKKKKbbbBC'),
    ...Array(3).fill('..abbCCCCCCCCCCCCCCbbbBC'),
    '..BBBCCCCCCCCCCCCCCBBBCC',
    '....CCCCCCCCCCCCCCCCCC..',
];
function cloakPicture(n) {
    const rows = CLOAK_HOOD.map(row => [...'.'.repeat(CLOAK_LEFT) + row]);
    const shades = 'AabBC';
    const REACH = CLOAK_LEFT + 4;
    for (let c = 0; c < REACH; c++) {
        const out = 1 - c / REACH;                      // 0 behind the head, 1 at the loose end
        const turn = 2 * Math.PI * (out * 0.95 - n / CLOAK_STEPS);
        const swing = 3.2 * out * Math.sin(turn);
        const top = Math.round(6 + 5 * out ** 0.8 - swing);
        const bottom = Math.round(24 - 1.5 * out ** 2 - Math.max(-1.5, swing * 0.8));
        for (let r = top; r <= Math.min(rows.length - 1, bottom); r++) {
            const down = (r - top) / Math.max(1, bottom - top);
            // Its loose end is cut slantwise, and bends with the wind.
            if (out > 1 - 0.16 * down - 0.05 * (1 + Math.sin(turn + down * 5)))
                continue;
            // Two folds run down from the shoulder to the end, wider and
            // wider. Each is lit above and dark below.
            const fold = mod(down * (3 - out) + 0.55 * out - 0.2 * out * Math.sin(turn + 1), 1);
            let shade = fold < 0.16 ? 1 : fold < 0.8 ? 2 : 3;
            // The wave that goes through it.
            const light = Math.cos(turn) * out;
            if (light > 0.45 && shade > 1)
                shade--;
            else if (light < -0.45)
                shade++;
            if (r === top)
                shade = light < -0.45 ? 1 : 0;
            else if (r === bottom)
                shade = 4;
            rows[r][c] = shades[within(shade, 0, 4)];
        }
    }
    return rows.map(row => row.join(''));
}
PROPS.protoCloak = {
    name: 'Desert rider',
    on: 'back',
    colors: {b: [0.70, 0.17, 0.20], K: [0.17, 0.05, 0.08]},
    accent: 'b',
    tints: {A: 0.36, a: 0.15, B: -0.27, C: -0.52},
    left: CLOAK_LEFT,
    sink: 18,       // (its hem is level with the feet)
    art: cloakPicture(0),
    frames: Array.from({length: CLOAK_STEPS - 1}, (_, n) => cloakPicture(n + 1)),
    every: 2,
};

// ---- a sheet of pixels --------------------------------------------------------

const speck = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
};

const SAND_FLOOR = GROUND + 2;      // the sand lies down to here; nothing is below it

// Pixels are put on a sheet first, and what is next to each other in one
// colour is painted in one go: a big worm is then a few hundred rectangles.
class Sheet {
    constructor(width) {
        this.width = width;
        this.cells = new Array(width * BAR_HEIGHT);
    }

    put(colour, x, y, w = 1, h = 1) {
        x = Math.round(x);
        y = Math.round(y);
        for (let r = Math.max(0, y); r < Math.min(SAND_FLOOR, y + h); r++) {
            for (let c = Math.max(0, x); c < Math.min(this.width, x + w); c++)
                this.cells[r * this.width + c] = colour;
        }
    }

    get(x, y) {
        return this.cells[y * this.width + x];
    }

    paint(cr) {
        const lists = new Map();
        for (let y = 0; y < BAR_HEIGHT; y++) {
            for (let x = 0; x < this.width; x++) {
                const colour = this.cells[y * this.width + x];
                if (!colour)
                    continue;
                const from = x;
                while (x + 1 < this.width && this.cells[y * this.width + x + 1] === colour)
                    x++;
                if (!lists.has(colour))
                    lists.set(colour, []);
                lists.get(colour).push([from, y, x + 1 - from]);
            }
        }
        cr.setAntialias(Cairo.Antialias.NONE);
        for (const [colour, runs] of lists) {
            for (const [x, y, w] of runs)
                cr.rectangle(x, y, w, 1);
            cr.setSourceRGB(...colour);
            cr.fill();
        }
    }
}

// ---- sand and blood -----------------------------------------------------------

const GRAINS = [[0.97, 0.86, 0.62], [0.85, 0.69, 0.45], [0.68, 0.51, 0.33], [0.47, 0.34, 0.24]];
const BLOOD = [[0.90, 0.10, 0.11], [0.70, 0.04, 0.07], [0.45, 0.02, 0.05]];
/* Things that fly and fall. Each is planned once:
 *   from, over   the first one starts at `from` seconds, the last `over` later
 *   x, y         where: a number, or [from, to]
 *   vx, vy       how fast, in pixels a second
 *   stays        how long it lies where it fell, [least, most]
 */
function fling(random, many, {from, over = 0, x, y, vx, vy, colours, big = 0.25, stays = [0.1, 0.6], pull = 330}) {
    const pick = v => (Array.isArray(v) ? v[0] + random() * (v[1] - v[0]) : v);
    return Array.from({length: many}, (_, i) => {
        const bit = {
            born: from + over * (i + random()) / many,
            x: pick(x), y: pick(y), vx: pick(vx), vy: pick(vy), pull,
            size: random() < big ? 2 : 1,
            colour: colours[Math.floor(random() * colours.length)],
            floor: GROUND + Math.floor(random() * 2),
        };
        const fall = Math.max(0, bit.floor - bit.y);
        bit.lands = (-bit.vy + Math.sqrt(bit.vy ** 2 + 2 * pull * fall)) / pull;
        bit.gone = bit.lands + pick(stays);
        return bit;
    });
}

function drawBits(sheet, bits, t) {
    for (const bit of bits) {
        const age = t - bit.born;
        if (age < 0 || age > bit.gone)
            continue;
        const s = Math.min(age, bit.lands);
        const lies = age >= bit.lands;
        sheet.put(bit.colour, bit.x + bit.vx * s, bit.y + bit.vy * s + bit.pull * s * s / 2,
            bit.size, lies ? 1 : bit.size);
    }
}

// A heap of sand: `high` pixels above the floor at its middle, `wide` to
// each side. `lean` moves its top to one side (-1 to 1). `red`: so much of
// its top is bloody (0 to 1).
function drawHeap(sheet, cx, wide, high, {lean = 0, seed = 1, red = 0, slide = 0} = {}) {
    if (high <= 0.2)
        return;
    for (let x = Math.floor(cx - wide); x <= cx + wide; x++) {
        let u = (x + 0.5 - cx) / wide;
        if (Math.abs(u) >= 1)
            continue;
        u = u < lean ? (u - lean) / (1 + lean) : (u - lean) / (1 - lean);
        const tall = Math.round(high * (0.5 + 0.5 * Math.cos(u * Math.PI)) ** 0.8 +
            (high > 2 ? speck(x + Math.round(slide), seed) * 0.9 - 0.3 : 0));
        const top = GROUND - tall;
        for (let y = top; y < SAND_FLOOR - (Math.abs(u) > 0.85 ? 1 : 0); y++) {
            const deep = y - top;
            let shade = deep === 0 ? (u < 0.25 ? 0 : 1) : deep < 3 ? (u < 0.3 ? 1 : 2) : 2;
            if (y >= SAND_FLOOR - 1)
                shade = 3;
            else if (deep > 0 && speck(x + Math.round(slide), y * 3 + seed) < 0.16)
                shade = Math.min(3, shade + 1);
            const bloody = red > 0 && deep < 2 && speck(Math.floor(x / 2), seed + 9) < red * (1 - Math.abs(u));
            sheet.put(bloody ? BLOOD[deep ? 2 : 1] : GRAINS[shade], x, y);
        }
    }
}

// Grains that hop on the trembling ground around cx; `hard`: 0 to 1.
function drawTremble(sheet, cx, wide, hard, t) {
    const n = Math.round(wide * 0.9);
    for (let i = 0; i < n; i++) {
        if (speck(i, 71) > hard * 1.4)
            continue;
        const beat = 0.13 + 0.09 * speck(i, 5);
        const p = mod(t / beat + speck(i, 9), 1);
        const x = cx + (speck(i, 13) * 2 - 1) * wide;
        sheet.put(GRAINS[i % 3], x, GROUND - Math.round(hard * (2 + 5 * speck(i, 21)) * 4 * p * (1 - p)));
    }
}

// ---- the worm --------------------------------------------------------------------

const HIDE = [
    [0.96, 0.82, 0.60], [0.80, 0.62, 0.43], [0.61, 0.44, 0.32], [0.42, 0.29, 0.24], [0.25, 0.16, 0.16],
];
const GULLET = [[0.62, 0.13, 0.14], [0.40, 0.06, 0.09], [0.22, 0.03, 0.06], [0.09, 0.01, 0.04]];
const TOOTH = [[1.00, 0.97, 0.86], [0.80, 0.72, 0.58]];
const EDGE = [0.13, 0.08, 0.09];

/* The worm standing upright out of the ground, seen a little from above, so
 * that its round mouth is seen.
 *   back, front  the sheets behind and in front of what it swallows
 *   rim          the row of the middle of its mouth
 *   open         0 shut, 1 wide open
 *   gulp         how far something big has slid down in it (pixels below the
 *                rim), or null
 *   red          so bloody is its mouth, 0 to 1
 */
function drawWormUp(back, front, cx, rim, open, {gulp = null, red = 0} = {}) {
    rim = Math.round(rim);
    const rx = 13.5 + 2 * open;
    const ry = 0.5 + 5 * open;
    const dome = 9 * (1 - open);
    for (let y = Math.floor(rim - dome - 1); y < SAND_FLOOR; y++) {
        for (let x = Math.floor(cx - 20); x < cx + 20; x++) {
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - rim;
            // How wide it is here: rings, and what it has swallowed.
            const ring = mod(dy - 1, 6);
            let wide = dy < 0 ? rx * Math.sqrt(Math.max(0, 1 - (dy / Math.max(1, dome)) ** 2))
                : rx - 1.5 * within(dy / 5) + (ring > 1 && ring < 5 ? 0.6 : -0.4);
            if (gulp !== null)
                wide += 3.5 * Math.exp(-(((dy - gulp) / 4.5) ** 2));
            const u = dx / Math.max(0.01, wide);
            if (Math.abs(u) > 1)
                continue;
            const round = Math.sqrt(1 - Math.min(1, u * u));
            if (dy < ry * Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2)) && open > 0.15)
                continue;           // (the mouth)
            const q = mod(dy - 4 * round * (0.4 + 0.6 * open), 6);
            let shade = u < -0.86 ? 1 : u < -0.42 ? 0 : u < 0.1 ? 1 : u < 0.55 ? 2 : u < 0.86 ? 3 : 4;
            if (q < 1)
                shade += 2;
            else if (q >= 5)
                shade += 1;
            else if (q < 2 && u > -0.4)
                shade -= 1;
            if (Math.abs(dx) > wide - 1 && u > 0)
                shade = 4;
            front.put(HIDE[within(Math.round(shade), 0, 4)], x, y);
        }
    }
    if (open > 0.15) {
        // The mouth: ring inside ring, down into the dark.
        for (let y = Math.floor(rim - ry - 2); y <= rim + ry + 1; y++) {
            for (let x = Math.floor(cx - rx - 1); x <= cx + rx; x++) {
                const dx = (x + 0.5 - cx) / rx;
                const dy = (y + 0.5 - rim) / ry;
                const far = Math.hypot(dx, dy);
                if (far > 1.12)
                    continue;
                if (far > 0.88) {
                    // The lip.
                    const lit = dx + dy * 0.4 < -0.1;
                    (dy > 0 ? front : back).put(HIDE[lit ? 0 : dx > 0.6 ? 3 : 1], x, y);
                } else {
                    back.put(GULLET[far > 0.68 ? 0 : far > 0.48 ? 1 : far > 0.28 ? 2 : 3], x, y);
                }
            }
        }
        // Small teeth further in.
        for (const [at, many] of [[0.62, 14], [0.36, 8]]) {
            for (let i = 0; i < many; i++) {
                const a = (i + 0.5) / many * 2 * Math.PI;
                back.put(TOOTH[at > 0.5 ? 0 : 1], Math.floor(cx + Math.cos(a) * rx * at),
                    Math.floor(rim + Math.sin(a) * ry * at));
            }
        }
        // The big ones stand around the rim and lean in.
        const many = 16;
        for (let i = 0; i < many; i++) {
            const a = (i + 0.5) / many * 2 * Math.PI;
            const sheet = Math.sin(a) > 0 ? front : back;
            const long = 5;
            for (let k = 0; k <= long; k++) {
                const inward = 1 - (k / long) * (0.12 + 0.5 * (1 - open));
                const x = Math.floor(cx + Math.cos(a) * rx * 0.94 * inward);
                const y = Math.round(rim + Math.sin(a) * ry * 0.94 * inward - k * 0.9);
                const bloody = red > 0 && speck(i, 33) < red && k > 1;
                sheet.put(bloody ? BLOOD[0] : TOOTH[0], x, y);
                if (k < 3)
                    sheet.put(bloody ? BLOOD[1] : TOOTH[1], x + 1, y);
            }
        }
    } else {
        // Shut: the teeth of its jaws lock into each other.
        for (let k = -11; k <= 11; k++) {
            const y = rim - 4 + Math.round((k / 11) ** 2 * 4);
            const x = cx + k;
            front.put(EDGE, x, y - 1, 1, 5);
            const bite = mod(k, 4);
            const bloody = red > 0 && speck(k >> 2, 5) < 0.4;
            const [lit, dark] = bloody ? BLOOD : TOOTH;
            if (bite === 0)
                front.put(lit, x, y - 1, 1, 4);
            else if (bite === 1)
                front.put(dark, x, y - 1, 1, 2);
            else if (bite === 2)
                front.put(lit, x, y + 1, 1, 3);
            else
                front.put(dark, x, y + 2, 1, 2);
        }
        // Blood runs down from it.
        for (let i = 0; i < 6 * red; i++) {
            const k = Math.round((speck(i, 41) * 2 - 1) * 10);
            front.put(BLOOD[i % 2], cx + k, rim + Math.round((k / 11) ** 2 * 4), 1, 2 + (i * 5) % 5);
        }
    }
}

// The way of a worm that leaps: out of the ground at one end, back into it at
// the other. Points one pixel apart: [x, y, direction x, direction y].
function leapPath(middle, reach, high, deep) {
    const points = [];
    let last = null;
    for (let a = 0; a <= Math.PI; a += 0.001) {
        const x = middle - reach * Math.cos(a);
        const y = GROUND + deep - (high + deep) * Math.sin(a) ** 0.85;
        if (!last || Math.hypot(x - last[0], y - last[1]) >= 0.5) {
            if (last) {
                const d = Math.hypot(x - last[0], y - last[1]);
                points.push([x, y, (x - last[0]) / d, (y - last[1]) / d]);
            }
            last = [x, y];
        }
    }
    return points;     // half a pixel apart
}

/* The worm on such a way.
 *   head     how far its mouth has come, in pixels
 *   long     how long it is
 *   open     its mouth, 0 to 1
 */
function drawWormLeap(sheet, path, head, long, thick, open, red = 0) {
    const at = s => path[Math.round(s * 2)];
    for (let s = Math.max(0, head - long); s <= Math.min(head, path.length / 2 - 1); s += 0.5) {
        const point = at(s);
        if (!point)
            continue;
        const [x, y, dx, dy] = point;
        const behind = head - s;
        const q = mod(behind, 6);
        let r = thick * within((long - behind) / 55) ** 0.7;
        r *= behind < 10 ? 1 + 0.12 * open * (1 - behind / 10) : 1;
        r += q > 1 && q < 5 ? 0.4 : -0.5;
        for (let v = -r; v <= r; v += 0.5) {
            // (dy, -dx) points to its back, which is up while it flies.
            const px = Math.floor(x + dy * v);
            const py = Math.floor(y - dx * v);
            if (py >= SAND_FLOOR)
                continue;
            const light = (v / r) * (dy * -0.45 + dx * 0.89);
            let shade = light > 0.72 ? 0 : light > 0.3 ? 1 : light > -0.2 ? 2 : light > -0.65 ? 3 : 4;
            if (q < 1)
                shade += 1;
            else if (q >= 1 && q < 2 && light > -0.2)
                shade -= 1;
            sheet.put(HIDE[within(shade, 0, 4)], px, py);
        }
    }
    const mouth = at(Math.min(head, path.length / 2 - 1));
    if (head > path.length / 2 - 1 || !mouth || open <= 0)
        return;
    // Its mouth, from the side.
    const [x, y, dx, dy] = mouth;
    const r = thick * (1 + 0.12 * open);
    const flat = 1.5 + 3 * open;
    const put = (colour, along, across) => {
        const py = Math.floor(y + dy * along - dx * across);
        if (py < SAND_FLOOR)
            sheet.put(colour, Math.floor(x + dx * along + dy * across), py);
    };
    for (let v = -r; v <= r; v += 0.5) {
        for (let w = -flat; w <= flat; w += 0.5) {
            const far = Math.hypot(v / r, w / flat);
            if (far <= 1)
                put(far > 0.8 ? HIDE[v > 0 ? 0 : 2] : GULLET[far > 0.62 ? 0 : far > 0.4 ? 1 : far > 0.2 ? 2 : 3], w, v);
        }
    }
    // Its teeth stand around the mouth, bent inwards like hooks.
    for (let i = 0; i < 9; i++) {
        const a = (i + 0.5) / 9 * 2 * Math.PI;
        const near = Math.cos(a) > 0 ? 1 : 0;
        const long = 3 + near;
        for (let k = 0; k <= long; k += 0.5) {
            const inward = 1 - 0.34 * (k / long) ** 2;
            const bloody = red > speck(i, 3) && k > 1;
            put(bloody ? BLOOD[0] : TOOTH[near || k > 1.5 ? 0 : 1],
                Math.cos(a) * flat * 0.8 + k, Math.sin(a) * r * 0.95 * inward);
            if (k < 1.5)
                put(bloody ? BLOOD[1] : TOOTH[1], Math.cos(a) * flat * 0.8 + k, Math.sin(a) * r * 0.95 * inward - 1);
        }
    }
}

// ---- kill A: from below ------------------------------------------------------------

const KILLER_AT = 14;
const VICTIM_AT = 238;
const VICTIM = {prop: 'sword', accent: null};
const WIDTH = 296;
const ease = p => 1 - (1 - within(p)) ** 3;

function fromBelow(design) {
    const random = dice(12);
    const cx = VICTIM_AT + 12;
    const T = {bursts: 1.35, up: 1.6, snaps: 1.78, shut: 1.88, sinks: 2.75, gone: 3.2, ends: 4.6};
    const TOP_RIM = 11;
    const thumps = [0.3, 0.62, 0.94];
    const sides = (many, how) => [-1, 1].flatMap(side => fling(random, many, {
        ...how, x: [cx + side * 10, cx + side * 17],
        vx: side < 0 ? [-how.out, -8] : [8, how.out],
    }));
    const sand = [
        ...thumps.flatMap(at => fling(random, 8, {from: at, x: [KILLER_AT, KILLER_AT + 24], y: GROUND - 1,
            vx: [-30, 30], vy: [-50, -20], colours: GRAINS, big: 0, stays: [0, 0.2]})),
        ...sides(34, {from: T.bursts, over: 0.12, y: GROUND - 2, vy: [-125, -40], out: 95, colours: GRAINS,
            stays: [0.2, 1.4]}),
        // What runs off its sides while it stands there.
        ...sides(26, {from: T.bursts + 0.15, over: 0.9, y: [8, 16], vy: [0, 25], out: 14, colours: GRAINS, big: 0.1}),
        ...sides(20, {from: T.sinks + 0.12, over: 0.3, y: GROUND - 2, vy: [-90, -30], out: 60, colours: GRAINS,
            stays: [0.2, 1]}),
    ];
    const blood = [
        ...fling(random, 46, {from: T.shut - 0.03, over: 0.1, x: [cx - 9, cx + 9], y: TOP_RIM - 4,
            vx: [-105, 105], vy: [-75, 0], colours: BLOOD, big: 0.35, stays: [0.8, 2]}),
        ...fling(random, 12, {from: T.shut + 0.26, over: 0.08, x: [cx - 6, cx + 6], y: TOP_RIM - 4,
            vx: [-60, 60], vy: [-45, 0], colours: BLOOD, stays: [0.8, 1.6]}),
    ];
    const after = bloodied(design, 1, 1);
    return {
        width: WIDTH, height: BAR_HEIGHT, seconds: T.ends, fps: FILM_FPS,
        draw(cr, t) {
            const n = t * TICKS;
            // The killer stamps on the ground: that calls it.
            const since = Math.min(...thumps.map(at => (t < at ? at - t : Infinity)));
            const lift = t < thumps.at(-1) ? Math.min(4, Math.round(since * 26)) : 0;
            drawMascot(cr, KILLER_AT, t < T.shut ? {...AIMING, lift, time: n} : poseAt(n),
                t < T.shut ? design : after);

            const back = new Sheet(WIDTH);
            const front = new Sheet(WIDTH);
            const hard = within((t - 0.4) / 0.9) * (t < T.gone ? 1 : 1 - within((t - T.gone) / 0.3));
            const swell = 4 * within((t - 0.85) / 0.5) ** 2;

            // The worm.
            let rim = 40;
            if (t >= T.bursts && t < T.snaps)
                rim = 34 - (34 - TOP_RIM) * ease((t - T.bursts) / (T.up - T.bursts));
            else if (t >= T.snaps && t < T.sinks)
                rim = TOP_RIM + (t < T.shut ? -2 : 0) + ([0.26, 0.55].some(at => Math.abs(t - T.shut - at) < 0.06) ? 1 : 0);
            else if (t >= T.sinks)
                rim = TOP_RIM + 34 * within((t - T.sinks) / (T.gone - T.sinks)) ** 1.7;
            const shake = t > T.bursts && t < T.up || t > T.sinks && t < T.gone ? Math.floor(t * 30) % 2 : 0;
            const open = t < T.snaps ? 1 : 1 - within((t - T.snaps) / (T.shut - T.snaps)) ** 2;
            if (rim < 38) {
                drawWormUp(back, front, cx + shake, rim, open, {
                    gulp: t > T.shut && t < T.sinks + 0.2 ? -3 + 26 * within((t - T.shut - 0.1) / 0.75) : null,
                    red: t >= T.snaps ? 0.75 : 0,
                });
            }

            // The sand it comes through, in front of it.
            const settled = 1 - 0.75 * within((t - T.gone) / 0.7);
            if (t < T.bursts)
                drawHeap(back, cx, 12 + 3 * swell, swell, {seed: Math.floor(t * 15)});
            else
                drawHeap(front, cx, 27, 4.4 * settled * (1 - within((t - T.ends + 0.5) / 0.5)),
                    {seed: 4, red: t > T.shut + 0.2 ? 0.8 : 0});
            drawTremble(front, cx, 26, hard * (t < T.bursts ? 1 : 0.5), t);
            drawBits(front, sand, t);
            drawBits(front, blood, t);

            back.paint(cr);
            if (t < T.snaps + 0.05) {
                // It is thrown up a little and slides down its throat.
                const thrown = t < T.bursts ? -swell * 0.8
                    : -3 - 4 * Math.sin(Math.PI * within((t - T.bursts) / 0.3)) + 12 * within((t - T.up) / 0.2) ** 2;
                cr.save();
                cr.rectangle(0, 0, WIDTH, GROUND);
                cr.clip();
                cr.translate(0, Math.round(thrown));
                drawMascot(cr, VICTIM_AT + (hard > 0.15 ? Math.floor(t * 24) % 2 : 0), t < 0.45 ? poseAt(n) : SCARED, VICTIM);
                cr.restore();
            }
            front.paint(cr);
        },
    };
}

// ---- kill B: the wave ---------------------------------------------------------------

function theWave(design) {
    const random = dice(5);
    const cx = VICTIM_AT + 12;
    const T = {starts: 0.35, leaps: 1.45, bites: 1.86, ends: 4.3};
    const from = KILLER_AT + 34;
    const to = cx - 82;
    const path = leapPath(cx - 38, 44, 16.5, 9);
    const LONG = 150;
    const SPEED = 215;
    const over = T.leaps + (path.length / 2 + LONG) / SPEED;
    const waveAt = t => from + (to - from) * within((t - T.starts) / (T.leaps - T.starts)) ** 1.35;
    const out = path[0][0];
    const spray = [];
    for (let t = T.starts; t < T.leaps; t += 0.011) {
        const strong = within((t - T.starts) / 0.6, 0.25);
        spray.push(...fling(random, 1, {from: t, x: [waveAt(t) - 2, waveAt(t) + 9], y: GROUND - 5 * strong,
            vx: [-70, 45], vy: [-95 * strong, -20], colours: GRAINS, big: 0.3, stays: [0, 0.5]}));
    }
    const sand = [
        ...spray,
        ...fling(random, 46, {from: T.leaps, over: 0.2, x: [out - 8, out + 14], y: GROUND - 3, vx: [-80, 60],
            vy: [-130, -40], colours: GRAINS, stays: [0.3, 1.5]}),
        // It runs off its back while it is in the air.
        ...fling(random, 60, {from: T.leaps + 0.15, over: over - T.leaps - 0.35, x: [out + 6, cx - 8], y: [10, 18],
            vx: [0, 40], vy: [0, 20], colours: GRAINS, big: 0.15, stays: [0, 0.5]}),
        ...fling(random, 44, {from: T.bites, over: 0.25, x: [cx - 10, cx + 12], y: GROUND - 3, vx: [-70, 80],
            vy: [-120, -30], colours: GRAINS, stays: [0.3, 1.5]}),
        ...fling(random, 24, {from: over - 0.12, over: 0.12, x: [cx - 8, cx + 8], y: GROUND - 3, vx: [-50, 50],
            vy: [-110, -40], colours: GRAINS, stays: [0.3, 1]}),
    ];
    const blood = fling(random, 60, {from: T.bites - 0.02, over: 0.22, x: [cx - 9, cx + 11], y: [GROUND - 9, GROUND - 3],
        vx: [-95, 110], vy: [-125, -15], colours: BLOOD, big: 0.4, stays: [1, 2.2]});
    const after = bloodied(design, 1, 1);
    return {
        width: WIDTH, height: BAR_HEIGHT, seconds: T.ends, fps: FILM_FPS,
        draw(cr, t) {
            const n = t * TICKS;
            drawMascot(cr, KILLER_AT, t < T.bites ? {...AIMING, time: n} : poseAt(n), t < T.bites ? design : after);
            // Someone who only stands in between.
            drawMascot(cr, 104, {...poseAt(n + 9), look: t > 0.4 && t < over ? 1 : 0}, {prop: 'wizardHat', accent: null});

            const front = new Sheet(WIDTH);
            const head = (t - T.leaps) * SPEED;
            if (t < T.bites + 0.03) {
                const near = within((t - 1) / 0.4);
                drawMascot(cr, VICTIM_AT + (near > 0 ? Math.floor(t * 22) % 2 : 0), t < 0.6 ? poseAt(n) : SCARED, VICTIM);
            }
            if (head > 0 && t < over)
                drawWormLeap(front, path, head, LONG, 8.5, 1, t > T.bites - 0.05 ? 0.7 : 0);

            // The wave, steep in front, and the furrow it leaves.
            const x = waveAt(t);
            const strong = within((t - T.starts) / 0.6) * (1 - within((t - T.leaps - 0.1) / 0.5));
            const calm = 1 - within((t - T.leaps) / 0.8);
            if (t > T.starts && calm > 0) {
                for (let k = from; k < x - 6; k += 9) {
                    const age = (x - k) / 90;
                    drawHeap(front, k + 3 * speck(k, 3), 7, 2.4 * calm * (1 - within(age - 0.35)), {seed: k});
                }
                drawHeap(front, x, 24, 9.5 * strong, {lean: 0.45, seed: 2, slide: -x * 0.8});
                drawHeap(front, x + 13, 11, 4 * strong, {lean: 0.3, seed: 7, slide: -x});
            }
            // Where it comes out and where it goes in.
            const fades = 1 - within((t - T.ends + 0.6) / 0.6);
            if (t > T.leaps)
                drawHeap(front, out + 4, 20, 4 * within((t - T.leaps) / 0.1) * (1 - 0.6 * within((t - over + 0.3) / 0.5)) * fades, {seed: 6});
            if (t > T.bites - 0.05)
                drawHeap(front, cx, 22, 4.4 * within((t - T.bites + 0.05) / 0.12) * (1 - 0.5 * within((t - over) / 0.5)) * fades,
                    {seed: 8, red: 0.85});
            drawTremble(front, cx, 22, t < T.bites ? within((t - 0.8) / 0.6) : 0, t);
            drawBits(front, sand, t);
            drawBits(front, blood, t);
            front.paint(cr);
        },
    };
}

// ---- kill C: the storm ----------------------------------------------------------------

const BONES = {
    B: [0.96, 0.93, 0.83], b: [0.78, 0.73, 0.62], c: [0.50, 0.44, 0.40], K: [0.12, 0.07, 0.08], r: BLOOD[1],
};
// What is under its skin, arms in the air.
const SKELETON = [
    '.....BBBBBBBBBBBBBb.....',
    'b...BBBBBBBBBBBBBBbb...b',
    'BB..BBBBBBBBBBBBBBbb..Bb',
    '.BBbBBbbbBBBBBBbbbbbbBb.',
    '..bcBKKKKbBBBBBKKKKbcb..',
    '....BKKKKbBBBBBKKKKb....',
    '....BKKKKbBKKBBKKKKb....',
    '....bbKKbBBKKBBbKKbc....',
    '.....bBBBBBBBBBBBbc.....',
    '......BKBKBKBKBKbc......',
    '.......c.c.Bb.c.c.......',
    '......BBBbbBbbbBBb......',
    '......b....Bb....c......',
    '......BBBbbBbbbBBb......',
    '....BBBbbbbBbbbbbbbc....',
    '....Bc..Bc....Bc..bc....',
    '....Bc..Bc....Bc..bc....',
    '...BBc.BBc...BBc.Bbc....',
];
const SKULL_ROWS = 10;

function theStorm(design) {
    const random = dice(9);
    const cx = VICTIM_AT + 12;
    const T = {starts: 0.3, bites: 1.3, bare: 2.35, calm: 2.6, falls: 3.2, ends: 4.7};
    // What the wind carries: [starts, y, speed, length, colour, near]
    const streaks = Array.from({length: 190}, () => ({
        at: random(), y: Math.floor(random() ** 0.8 * 27), speed: 230 + random() * 220,
        long: 2 + Math.floor(random() * 6), colour: GRAINS[Math.floor(random() * 3)], rank: random(),
        wave: random() * 7,
    }));
    const whirl = Array.from({length: 150}, () => ({
        a: random() * 2 * Math.PI, y: random() * 28, turn: 9 + random() * 5, out: 0.75 + random() * 0.4,
        rank: random(), colour: Math.floor(random() * 2),
    }));
    const pose = {...SCARED, look: -1};
    const grid = spriteGrid(pose, MASCOT_COLORS, VICTIM);
    const skin = [];
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
            const i = (y * grid.width + x) * 4;
            if (grid.data[i + 3] > 0) {
                // The wind takes it from the left, in tatters.
                const order = 0.62 * x / grid.width + 0.38 * speck(x >> 1, (y >> 1) + 50) + 0.05 * random();
                skin.push({x, y, colour: [grid.data[i], grid.data[i + 1], grid.data[i + 2]],
                    leaves: T.bites + 0.1 + (T.bare - T.bites - 0.15) * order,
                    speed: 90 + random() * 130, rise: 10 + random() * 40, red: x < 24 && random() < 0.7});
            }
        }
    }
    const splash = fling(random, 26, {from: T.bites + 0.2, over: 0.8, x: [cx - 6, cx + 8], y: [8, 20], vx: [40, 110],
        vy: [-50, 0], colours: BLOOD, big: 0.4, stays: [1, 2.4], pull: 200});
    const bounce = fling(random, 14, {from: T.falls + 0.22, x: [cx - 10, cx + 10], y: GROUND - 1, vx: [-45, 45],
        vy: [-55, -20], colours: GRAINS, big: 0, stays: [0.1, 0.6]});
    const after = bloodied(design, 1, 1);
    return {
        width: WIDTH, height: BAR_HEIGHT, seconds: T.ends, fps: FILM_FPS,
        draw(cr, t) {
            const n = t * TICKS;
            drawMascot(cr, KILLER_AT, t < T.calm ? {...AIMING, time: n} : poseAt(n), t < T.calm ? design : after);
            const back = new Sheet(WIDTH);
            const front = new Sheet(WIDTH);
            const blows = within((t - T.starts) / 0.5) * (1 - within((t - T.calm) / 0.35));
            const thick = within((t - 0.85) / 0.5) * (1 - within((t - T.calm + 0.1) / 0.4));

            // The whirl that grows around it, from the ground up: narrow at
            // its foot, wide at the top. First the side behind the mascot.
            const wideAt = y => (13 + (GROUND - y) * 0.55) * (0.5 + 0.5 * thick);
            const middleAt = y => cx + 2.5 * Math.sin(t * 5 + y * 0.16);
            for (let y = Math.max(0, Math.round(GROUND - 30 * thick)); y < GROUND && thick > 0.05; y++) {
                const wide = wideAt(y);
                for (let x = Math.floor(middleAt(y) - wide); x < middleAt(y) + wide; x++) {
                    const u = (x + 0.5 - middleAt(y)) / wide;
                    // (Its edge is ragged, and bands of sand wind up in it.)
                    if (Math.abs(u) > 1 || Math.abs(u) > 0.72 && speck(x + Math.floor(t * 30) * 7, y) < (Math.abs(u) - 0.72) * 3)
                        continue;
                    const band = mod(y * 0.115 + Math.asin(within(u, -1, 1)) * 0.42 + t * 2.6, 1);
                    back.put(GRAINS[band < 0.16 ? 1 : band < 0.55 ? 2 : 3], x, y);
                }
            }
            for (const grain of whirl) {
                const a = grain.a + grain.turn * t;
                const y = grain.y + 1.6 * Math.sin(a);
                if (grain.rank > thick || y < GROUND - 30 * thick)
                    continue;
                const before = Math.sin(a) > 0;
                if (before && grain.rank > 0.45)
                    continue;           // (not so many in front: it must be seen)
                const long = 1 + Math.round(5 * Math.abs(Math.sin(a)));
                (before ? front : back).put(GRAINS[before ? grain.colour : grain.colour + 1],
                    middleAt(grain.y) + Math.cos(a) * wideAt(grain.y) * grain.out - long / 2, y, long);
            }
            // Streaks of sand all along the bar, most of them where it stands.
            for (const s of streaks) {
                const x = mod(s.at * 400 + s.speed * (t + 2), 330) - 20 + 0;
                const near = within(1 - Math.abs(x - cx) / 60);
                const front_ = KILLER_AT + 24 + 420 * within(t - T.starts);
                if (x < KILLER_AT + 24 || x > front_ || s.rank > blows * (0.22 + 0.5 * near * thick + 0.12 * (s.y > 18)))
                    continue;
                front.put(s.colour, x, s.y + 1.4 * Math.sin(s.wave + x * 0.05), s.long, 1);
            }

            // The one it is about: first skin, then flesh, then bones.
            const left = VICTIM_AT;
            const body = new Sheet(WIDTH);
            const shiver = t > 0.8 && t < T.bare ? Math.floor(t * 26) % 2 : 0;
            if (t >= T.bites) {
                const fall = within((t - T.falls) / 0.22) ** 2;
                const under = Math.round(14 * within((t - T.ends + 0.55) / 0.45));
                SKELETON.forEach((row, r) => {
                    [...row].forEach((letter, c) => {
                        if (!BONES[letter])
                            return;
                        let x = left + c + shiver;
                        let y = TOP + 8 + r;
                        if (r < SKULL_ROWS) {
                            // The skull drops onto the heap, and tilts.
                            if (c < 4 || c > 19) {
                                y = Math.min(GROUND - 1, y + Math.round(16 * fall * 1.4));
                                x += (c < 4 ? -3 : 3) * Math.round(fall * 2);
                            } else {
                                y += Math.round(7 * fall) + (fall >= 1 && c > 13 ? 1 : 0);
                            }
                        } else {
                            y = Math.min(GROUND - 1, y + Math.round(9 * fall));
                            x += Math.round((c - 11.5) * 0.75 * fall);
                        }
                        const wet = speck(c >> 1, (r >> 1) + 64) < 0.13 && letter !== 'K';
                        body.put(wet ? BONES.r : BONES[letter], x, y + under);
                    });
                });
            }
            for (const bit of skin) {
                if (t < bit.leaves) {
                    const raw = bit.x < 24 && t > bit.leaves - 0.17;
                    let colour = bit.colour;
                    if (raw)
                        colour = BLOOD[speck(bit.x, bit.y) < 0.5 ? 0 : 1];
                    body.put(colour, left + bit.x + shiver, TOP + bit.y);
                } else if (t < bit.leaves + 0.5) {
                    const age = t - bit.leaves;
                    if (speck(bit.x, bit.y + 90) < 0.5) {
                        body.put(bit.red ? BLOOD[bit.x % 2] : bit.colour, left + bit.x + bit.speed * age * (1 + age),
                            TOP + bit.y - bit.rise * age + 60 * age * age);
                    }
                }
            }
            // Sand drifts up against its feet.
            const drift = (2 * within((t - 1.4) / 0.8) + 3.2 * within((t - T.falls - 0.1) / 0.3)) *
                (1 - within((t - T.ends + 0.5) / 0.45));
            drawHeap(front, cx - 3, 26, drift, {lean: 0.2, seed: 5, red: 0.3 * within((t - 1.7) / 0.5)});
            drawBits(front, splash, t);
            drawBits(front, bounce, t);

            back.paint(cr);
            if (t < T.bites && t < 0.7)
                drawMascot(cr, VICTIM_AT, poseAt(n), VICTIM);
            else
                body.paint(cr);
            front.paint(cr);
        },
    };
}

// ---- the choice -------------------------------------------------------------------------

const hood = {prop: 'protoHood', accent: null};
const turban = {prop: 'protoTurban', accent: null};
const cloak = {prop: 'protoCloak', accent: null};

const LOOK = 'Desert: look';
const KILL = 'Desert: kill';
export const picks = [
    {id: 'dune-hood', group: LOOK, name: 'A: hood and face cloth', scene: poses(hood),
        note: 'A deep hood, a cloth over the lower face, and only the glowing blue eyes look out. The loose end blows in the wind.'},
    {id: 'dune-turban', group: LOOK, name: 'B: turban', scene: poses(turban),
        note: 'A big wrapped turban with a blue stone. The face stays open, with blue eyes, and a long end hangs down at the side.'},
    {id: 'dune-cloak', group: LOOK, name: 'C: cloak in the wind', scene: poses(cloak),
        note: 'A wide cloak with a hood streams out behind it. This one is on the back, so it keeps its normal dark eyes.'},
    {id: 'dune-hood-colour', group: LOOK, name: 'A in a chat colour', only: true,
        scene: poses({...hood, accent: CHAT_COLORS.green}), note: 'The face cloth takes the colour of the chat.'},
    {id: 'dune-below', group: KILL, name: 'A: worm from below', scene: fromBelow(hood),
        note: 'It stamps on the ground three times. The sand trembles, and a huge round mouth comes up under the other one, swallows it whole and sinks back.'},
    {id: 'dune-wave', group: KILL, name: 'B: the wave', scene: theWave(hood),
        note: 'A wave of sand races along the bar. Then the worm leaps out like a whale, comes down on the other one and dives back in.'},
    {id: 'dune-storm', group: KILL, name: 'C: sandstorm', scene: theStorm(hood),
        note: 'The wind picks up and strips the other one to the bones. They stand for a moment, then fall into a small dune.'},
];
