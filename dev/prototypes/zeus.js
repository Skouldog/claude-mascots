/* Zeus, the god of lightning: three looks, and three ways he kills.
 *
 * Everything is worked out from t alone. What needs chance is made up once,
 * with dice(), when a scene is made.
 */
import {BURST, drawBurst, makeBurst} from '../../claude-mascots@tom.local/effects.js';
import {SHOT_HITS} from '../../claude-mascots@tom.local/extras.js';
import {drawBolt, makeBolt} from '../../claude-mascots@tom.local/fate.js';
import {BODY, CHAT_COLORS, MASCOT_COLORS, PROPS, canvasSize} from '../../claude-mascots@tom.local/sprites.js';
import {
    BAR_HEIGHT, FILM_FPS, GROUND, SCARED, TICKS, TOP, bloodied, dice, dot, drawArt, drawMascot,
    poseAt, poses,
} from './kit.js';

const WHITE = [1, 1, 1];
const SKY = [0.45, 0.78, 1.00];         // the light of the laurel's spark
const AMBER = [1.00, 0.75, 0.16];       // the thunderbolt, and the cloud's lightning

// ---- the looks ------------------------------------------------------------------

PROPS.protoZeusLaurel = {
    name: 'Zeus (laurel)',
    on: 'head',
    colors: {
        Y: [1.00, 0.93, 0.60], y: [0.949, 0.757, 0.306], z: [0.75, 0.52, 0.18], Z: [0.50, 0.32, 0.13],
        c: SKY, w: WHITE,
    },
    accent: 'c',
    tints: {C: 0.55, k: -0.35},
    sink: 6,
    art: [
        '......Y.....wCC..Y......',
        '.....YYy...wCc..Yyz.....',
        '.Y...Yyy..wCc...Yyz...Y.',
        '.YYy.YyyzwCCCCcYyyz.Yyz.',
        '.YyyyZyyz..wCc.YyyZYyyz.',
        '..yyyZyz...Cc...yyZyyz..',
        'Y..yyzZz..Cc....yZzyz..z',
        'YYy.zzyzY.k....YyzzZ.Yyz',
        'YyyyZyyyyYYYYYyyyyyZYyyz',
        '.yyyyZzyyyyyyyyyzzZyyyz.',
        '..zzzz.zzzzzzzzzz.zzzz..',
        'Yyy..................Yyz',
        '.yyz................Yyz.',
        '..z..................z..',
    ],
    // The bolt over his brow leaps from leaf to leaf.
    frames: [
        [[12, 0, 'w'], [13, 0, 'w'], [14, 0, 'w'], [11, 1, 'w'], [12, 1, 'w'], [13, 1, 'w'], [10, 2, 'w'], [11, 2, 'w'], [12, 2, 'w'], [9, 3, 'w'], [10, 3, 'w'], [11, 3, 'w'], [12, 3, 'w'], [13, 3, 'w'], [14, 3, 'w'], [11, 4, 'w'], [12, 4, 'w'], [13, 4, 'w'], [11, 5, 'w'], [12, 5, 'w'], [10, 6, 'w'], [11, 6, 'w'], [10, 7, 'w']],
        [[9, 3, 'w'], [9, 2, 'C'], [8, 1, 'w'], [14, 3, 'w'], [15, 2, 'C'], [15, 1, 'w'], [16, 0, 'C'], [10, 3, 'w'], [11, 3, 'w'], [12, 3, 'w'], [13, 3, 'w']],
        [[7, 0, 'w'], [8, 0, 'C'], [9, 1, 'w'], [10, 1, 'C'], [14, 1, 'C'], [15, 0, 'w'], [16, 0, 'w'], [12, 3, 'w']],
        [[6, 0, 'w'], [5, 1, 'C'], [17, 0, 'w'], [18, 1, 'C'], [1, 2, 'w'], [22, 2, 'w']],
    ],
    every: 1,
    rest: 13,
    twinkle: {c: 'C', k: 'c'},
};

PROPS.protoZeusCloud = {
    name: 'Zeus (storm cloud)',
    on: 'head',
    colors: {
        L: [0.80, 0.84, 0.94], l: [0.60, 0.64, 0.79], m: [0.43, 0.46, 0.63],
        d: [0.30, 0.32, 0.48], D: [0.19, 0.20, 0.33],
        c: AMBER, w: WHITE,
    },
    accent: 'c',
    tints: {C: 0.6, k: -0.3},
    sink: 6,
    art: [
        '.......LLLLl............',
        '.....LLLlllllm.LLll.....',
        '..LLLLllllllmmLLlllm....',
        '.LLlllllmllmmLlllllmmm..',
        'LlllllmmmmmmlllllmmmmmdD',
        'lllmmmmmmdmmmmmmmdmmmddD',
        'mmmmmdddmmddmmmdddmmdddD',
        '.DddddDDDddddDDDDddddDD.',
        '...DD...........DD..wCc.',
        '.....................Cc.',
        '...................wCCCc',
        '....................Cc..',
        '....................Cck.',
        '....................ck..',
    ],
    // It flickers inside, and a second bolt licks down on the other side.
    frames: [
        [[4, 4, 'C'], [5, 4, 'C'], [6, 4, 'c'], [3, 5, 'C'], [4, 5, 'w'], [5, 5, 'w'], [6, 5, 'C'], [7, 5, 'c'],
            [3, 6, 'c'], [4, 6, 'C'], [5, 6, 'C'], [3, 7, 'k'], [4, 7, 'c']],
        [[4, 4, 'C'], [3, 5, 'C'], [4, 5, 'w'], [5, 5, 'C'], [3, 6, 'w'], [4, 6, 'w'], [3, 7, 'w'], [4, 7, 'C'],
            [3, 8, 'w'], [4, 8, 'C'], [2, 9, 'w'], [3, 9, 'C'], [1, 10, 'w'], [2, 10, 'w'], [3, 10, 'C'],
            [4, 10, 'c'], [2, 11, 'C'], [3, 11, 'c'], [1, 12, 'C'], [2, 12, 'c'], [1, 13, 'c']],
        [[3, 8, 'c'], [2, 9, 'k'], [2, 10, 'c'], [3, 10, 'k'], [15, 4, 'c'], [16, 4, 'C'], [17, 4, 'c'],
            [15, 5, 'C'], [16, 5, 'w'], [17, 5, 'w'], [18, 5, 'C'], [16, 6, 'C'], [17, 6, 'C'], [18, 6, 'w']],
        [[20, 8, 'w'], [21, 8, 'w'], [22, 8, 'w'], [20, 9, 'w'], [21, 9, 'w'], [20, 10, 'w'], [21, 10, 'w'],
            [22, 10, 'w'], [21, 11, 'w'], [22, 11, 'w'], [20, 12, 'w'], [21, 12, 'w'], [20, 13, 'w'],
            [18, 5, 'c'], [18, 6, 'C']],
    ],
    every: 2,
    rest: 18,
    twinkle: {c: 'C', k: 'c'},
};

PROPS.protoZeusBolt = {
    name: 'Zeus (thunderbolt)',
    on: 'hand',
    colors: {y: AMBER, w: WHITE},
    accent: 'y',
    tints: {W: 0.85, Y: 0.42, z: -0.28, Z: -0.5},
    x: 20,
    grip: 11,
    art: [
        '.......YYYz.',
        '......YWYyz.',
        '......YWyz..',
        '.....YWYyz..',
        '.....YWyz...',
        '....YWYyz...',
        '....YWyz....',
        '...YWYyYYYz.',
        '...YWWWWyz..',
        '..YYYYWYyz..',
        '..zzzYWyz...',
        '....YWYz....',
        '....YWyz....',
        '...YWWYYYz..',
        '...YYYWyz...',
        '...zzYWz....',
        '....YWz.....',
        '....YYz.....',
        '...YYz......',
        '...Yz.......',
        '...z........',
    ],
    // It crackles.
    frames: [
        [[3, 1, 'Y'], [4, 2, 'W'], [3, 3, 'Y'], [4, 4, 'y'], [10, 11, 'Y'], [9, 12, 'W'], [10, 13, 'y']],
        [[2, 2, 'y'], [3, 4, 'W'], [2, 5, 'Y'], [11, 9, 'Y'], [10, 10, 'W'], [11, 11, 'Y'], [10, 12, 'y'],
            [8, 17, 'Y'], [7, 16, 'W']],
        [[11, 3, 'Y'], [10, 4, 'W'], [11, 5, 'Y'], [10, 6, 'y'], [8, 16, 'W'], [9, 17, 'Y'], [8, 18, 'y'],
            [1, 14, 'Y'], [2, 15, 'W'], [1, 16, 'y']],
        [[11, 2, 'y'], [11, 4, 'W'], [2, 16, 'Y'], [1, 17, 'W'], [2, 18, 'Y']],
    ],
    every: 1,
    rest: 9,
    twinkle: {y: 'Y', z: 'y'},
};

const LAUREL = {prop: 'protoZeusLaurel', accent: null};
const CLOUD = {prop: 'protoZeusCloud', accent: null};
const BOLT_LOOK = {prop: 'protoZeusBolt', accent: null};

// The three looks at work, in the colours of three chats.
function coloursScene() {
    const looks = [LAUREL, CLOUD, BOLT_LOOK];
    const colours = [CHAT_COLORS.red, CHAT_COLORS.green, CHAT_COLORS.purple];
    const all = looks.flatMap(look => colours.map(accent => ({...look, accent})));
    const wide = canvasSize(BOLT_LOOK).width + 8;
    return {
        width: 12 + wide * all.length, height: BAR_HEIGHT, seconds: 8, fps: TICKS,
        draw(cr, t) {
            const n = Math.floor(t * TICKS + 1e-6);
            all.forEach((design, i) => drawMascot(cr, 8 + wide * i, poseAt(n + i * 5, true), design));
        },
    };
}

// ---- what the kills share ---------------------------------------------------------

const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));
const part = (t, from, to) => within((t - from) / (to - from));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// A jagged way from one spot to another, as a list of corners.
function jagged(from, to, step, sway, random) {
    const [ax, ay] = from;
    const [bx, by] = to;
    const far = Math.hypot(bx - ax, by - ay);
    const count = Math.max(2, Math.round(far / step));
    let side = random() < 0.5 ? -1 : 1;
    const corners = [[Math.round(ax), Math.round(ay)]];
    for (let i = 1; i < count; i++) {
        const k = (i + (random() - 0.5) * 0.5) / count;
        const off = side * sway * (0.4 + 0.6 * random());
        side = -side;
        corners.push([Math.round(ax + (bx - ax) * k - (by - ay) / far * off),
            Math.round(ay + (by - ay) * k + (bx - ax) / far * off)]);
    }
    corners.push([Math.round(bx), Math.round(by)]);
    return corners;
}

/* What is lit of a jagged line, as little blocks [x, y, w, h]: runs along the
 * way it mostly goes, so a steep one is made of upright pieces. */
function blocksOf(corners) {
    const blocks = [];
    for (let i = 1; i < corners.length; i++) {
        const [ax, ay] = corners[i - 1];
        const [bx, by] = corners[i];
        const steep = Math.abs(by - ay) > Math.abs(bx - ax);
        const long = Math.max(1, Math.abs(steep ? by - ay : bx - ax));
        let last = null;
        for (let n = 0; n <= long; n++) {
            const x = Math.round(ax + (bx - ax) * n / long);
            const y = Math.round(ay + (by - ay) * n / long);
            if (last && (steep ? last[0] === x : last[1] === y)) {
                if (steep) {
                    last[1] = Math.min(last[1], y);
                    last[3]++;
                } else {
                    last[0] = Math.min(last[0], x);
                    last[2]++;
                }
            } else {
                last = [x, y, 1, 1];
                blocks.push(last);
            }
        }
    }
    return blocks;
}

// Lightning along such blocks: a glow, and a white core `fat` pixels wide.
function glowing(cr, blocks, colour, bright = 1, fat = 1) {
    if (bright <= 0)
        return;
    const paint = (grow, c, alpha) => {
        for (const [x, y, w, h] of blocks)
            cr.rectangle(x - grow, y - grow, w + fat - 1 + 2 * grow, h + 2 * grow);
        cr.setSourceRGBA(...c, within(alpha));
        cr.fill();
    };
    if (fat > 1)
        paint(fat, colour, 0.22 * bright);
    paint(1, colour, 0.5 * bright);
    paint(0, mix(colour, WHITE, 0.85), bright);
}

// Little arcs that jump around a mascot: another set 15 times a second.
function makeArcs(count, wide, high, random) {
    return Array.from({length: 12}, () => Array.from({length: count}, () => {
        const turn = random() * 2 * Math.PI;
        const x = Math.cos(turn) * wide;
        const y = Math.sin(turn) * high;
        const on = turn + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.5);
        return blocksOf(jagged([x, y], [Math.cos(on) * wide * 1.15, Math.sin(on) * high * 1.15],
            3, 2.5, random));
    }));
}
function drawArcs(cr, arcs, x, y, t, colour, bright = 1) {
    cr.save();
    cr.translate(Math.round(x), Math.round(y));
    for (const blocks of arcs[Math.floor(t * 15) % arcs.length])
        glowing(cr, blocks, colour, bright);
    cr.restore();
}

// Smoke that rises: puffs of a few square pixels, that grow and thin out.
function makeSmoke(count, wide, lasts, random) {
    return Array.from({length: count}, () => ({
        x: (random() - 0.5) * wide, from: random() * lasts, lives: 0.7 + random() * 0.7,
        rise: 12 + random() * 12, drift: (random() - 0.3) * 9, big: 2 + Math.floor(random() * 3),
        grey: 0.26 + random() * 0.24, up: random() * 5,
    }));
}
function drawSmoke(cr, smoke, x, ground, t) {
    for (const s of smoke) {
        const age = (t - s.from) / s.lives;
        if (age < 0 || age >= 1)
            continue;
        const size = s.big + Math.floor(age * 3);
        const px = x + s.x + s.drift * age;
        const py = ground - s.up - size - s.rise * age;
        const alpha = 0.7 * (1 - age);
        const c = [s.grey, s.grey, s.grey * 1.12];
        // (A block without its corners, with light on its upper left.)
        dot(cr, c, px + 1, py, size, size + 2, alpha);
        dot(cr, c, px, py + 1, 1, size, alpha);
        dot(cr, c, px + size + 1, py + 1, 1, size, alpha);
        dot(cr, c.map(v => v * 1.6), px + 1, py, Math.ceil(size / 2), 1, alpha);
    }
}

// Burnt ground that glows, cools down and fades. `t` since it was struck.
function makeScorch(wide, random) {
    return Array.from({length: wide}, (_, i) => {
        const near = 1 - Math.abs(i - (wide - 1) / 2) / (wide / 2);
        return {x: i - Math.floor(wide / 2), there: near + random() * 0.5 > 0.35,
            deep: near + random() * 0.4 > 0.6, hot: near * 0.7 + random() * 0.5};
    });
}
function drawScorch(cr, scorch, x, t, seconds, colour) {
    if (t < 0 || t >= seconds)
        return;
    const alpha = within((seconds - t) / 0.6);
    for (const s of scorch) {
        if (!s.there)
            continue;
        const heat = within(s.hot * 1.5 - t * 0.75);
        const c = heat > 0.75 ? mix(colour, WHITE, 0.6) : heat > 0.45 ? colour
            : heat > 0.15 ? [0.78, 0.24, 0.08] : [0.24, 0.19, 0.19];
        dot(cr, c, x + s.x, GROUND, 1, 1, alpha);
        if (s.deep)
            dot(cr, heat > 0.45 ? [0.78, 0.24, 0.08] : [0.17, 0.13, 0.14], x + s.x, GROUND + 1, 1, 1, alpha);
    }
}

function flash(cr, wide, colour, alpha) {
    if (alpha > 0)
        dot(cr, colour, 0, 0, wide, BAR_HEIGHT, alpha);
}

// What is inside a mascot with its arms up. k: its shadow, o: bone.
const BONES = [
    '....kkkkkkkkkkkkkkkk....',
    '....kkoooooooooooskk....',
    'kkkkkoooooooooooooskkkkk',
    'koskkookkkoooskkkoskkosk',
    'kkoskookkkoooskkkoskoskk',
    'kkkoookkkkokkskkkkosskkk',
    '....koooooskkoooookk....',
    '....kkkooooooooosskk....',
    '....kkkokokookoksskk....',
    '....kkkkkkkoskkkkkkk....',
    '....kkoooooooooooskk....',
    '....kkkkkkkoskkkkkkk....',
    '....kkkooooooooookkk....',
    '....kkkkkkoooskkkkkk....',
    '....ko..ok....ko..ok....',
    '....ko..ok....ko..ok....',
    '....ko..ok....ko..ok....',
    '....os..os....os..os....',
];
function drawBones(cr, x, colour, white = false) {
    drawArt(cr, BONES, {
        k: white ? WHITE : colour.map(v => v * 0.17),
        o: WHITE, s: white ? WHITE : mix(colour, WHITE, 0.45),
    }, x, TOP + BODY.top);
}

// The victim while the current is in it: white, bones, white, bones ...
function drawStruck(cr, x, t, colour) {
    const n = Math.floor(t * 15);
    if (n === 0 || n === 3 || n === 7)
        drawBones(cr, x, colour, true);
    else
        drawBones(cr, x + (n % 2 ? 1 : 0), colour);
}

function burstWith(body, seed) {
    const chance = Math.random;
    Math.random = dice(seed);
    const burst = makeBurst({frame: 'armsUp', lift: 0}, {...MASCOT_COLORS, body}, false);
    Math.random = chance;
    return (cr, x, t) => {
        if (t >= 0 && t < BURST.seconds)
            drawBurst(cr, burst, x, TOP, 1, t);
    };
}

// His eyes, full of light. (With his arms up, looking right.)
function drawLitEyes(cr, x, lift, colour, alpha = 1) {
    const y = BODY.top - lift + 4;
    for (const eye of [8, 18]) {
        dot(cr, colour, x + eye - 1, y, 4, 4, 0.45 * alpha);
        dot(cr, WHITE, x + eye, y, 2, 4, alpha);
    }
}

const shiver = t => (Math.floor(t * 20) % 2 ? 1 : 0);

// ---- A: the sky answers ---------------------------------------------------------

function judgementScene() {
    const width = 480;
    const zeus = 96;
    const other = 212;
    const victim = 330;
    const middle = victim + SHOT_HITS[0];
    const [rises, darkens, calls] = [0.35, 0.4, 1.15];
    const bolt = makeBolt(width, BAR_HEIGHT, [middle, TOP + SHOT_HITS[1]], dice(12));
    const hits = calls + bolt.hits;
    const bursts = hits + 0.36;
    const burst = burstWith(MASCOT_COLORS.body, 5);
    const arcs = makeArcs(2, 15, 10, dice(6));
    const smoke = makeSmoke(16, 26, 1.3, dice(8));
    const scorch = makeScorch(46, dice(9));
    const loot = {prop: 'sword', accent: null};
    const after = bloodied(LAUREL, 1);
    return {
        width, height: BAR_HEIGHT, seconds: 4.8, fps: FILM_FPS,
        draw(cr, t) {
            const n = t * TICKS;
            const dark = 0.62 * part(t, darkens, 1.05) * (1 - part(t, bursts + 0.35, bursts + 1.2));
            const since = t - hits;

            drawMascot(cr, other, t > 1.05 && t < bursts + 0.9 ? {frame: 'loaf', lift: 0, look: 0,
                eyesClosed: t > calls} : poseAt(n + 9), {prop: 'archerHat', accent: null});
            if (t < hits) {
                drawMascot(cr, victim + (t > calls ? shiver(t) : 0),
                    t > 0.8 ? SCARED : {...poseAt(n + 20), look: -1}, loot);
            }
            drawScorch(cr, scorch, middle, since, 2.6, SKY);
            // Night falls over all of them, but not over him.
            flash(cr, width, [0.01, 0.015, 0.06], dark);

            if (t >= calls && t < calls + bolt.seconds)
                drawBolt(cr, bolt, 1, t - calls);
            if (since >= 0 && t < bursts)
                drawStruck(cr, victim, since, SKY);
            burst(cr, victim, t - bursts);
            drawSmoke(cr, smoke, middle, GROUND, t - bursts);
            flash(cr, width, [0.78, 0.88, 1], since < 0 ? 0 : since < 0.07 ? 0.55 : 0.3 * (1 - since / 0.3));

            // He floats up, and the storm is in his eyes.
            const up = t >= rises && t < bursts + 0.5;
            const lift = up ? Math.round(4 * part(t, rises, 0.75) * (1 - part(t, bursts + 0.3, bursts + 0.5))) : 0;
            if (up) {
                drawMascot(cr, zeus, {frame: 'armsUp', lift, look: 1, twinkle: Math.floor(n) % 2 === 0, time: n},
                    LAUREL);
                const lit = part(t, darkens, 0.9) * (1 - part(t, bursts, bursts + 0.4));
                drawLitEyes(cr, zeus, lift, SKY, lit);
                if (t > 0.6 && t < bursts)
                    drawArcs(cr, arcs, zeus + 12, 16, t, SKY, 0.4 + 0.6 * part(t, 0.6, calls));
            } else {
                drawMascot(cr, zeus, poseAt(n), t < hits ? LAUREL : after);
            }
        },
    };
}

// ---- B: the thunderbolt, thrown -------------------------------------------------

// The thunderbolt in flight, its point to the right.
const SPEAR = Array.from({length: 11}, (_, y) =>
    PROPS.protoZeusBolt.art.map(row => row[y]).join(''));

function spearScene() {
    const width = 310;
    const zeus = 20;
    const victim = 246;
    const middle = victim + 12;
    const [winds, throws, hits] = [0.4, 1.0, 1.36];
    const bursts = hits + 0.62;
    const back = 3.0;          // a new one is in his hand
    const random = dice(21);
    const burst = burstWith(MASCOT_COLORS.body, 15);
    const y = 17;
    const wake = jagged([zeus + 28, y - 3], [victim + 2, y], 11, 5, random);
    const wakeParts = wake.slice(1).map((c, i) => ({
        blocks: blocksOf([wake[i], c]), x: c[0], fades: 0.22 + random() * 0.4,
    }));
    const sparks = Array.from({length: 26}, () => ({
        x: zeus + 40 + random() * (victim - zeus - 40), vx: (random() - 0.3) * 40, vy: -10 - random() * 40,
        lives: 0.3 + random() * 0.6,
    }));
    const forks = Array.from({length: 9}, (_, i) => {
        const turn = Math.PI * (1.02 + 0.96 * i / 8);
        const far = 28 + random() * 30;
        return blocksOf(jagged([middle, y], [middle + Math.cos(turn) * far * 1.35,
            y + Math.sin(turn) * far * 0.55 + (i % 8 ? 0 : 8)], 7, 4, random));
    });
    const arcs = makeArcs(3, 15, 11, random);
    const charge = makeArcs(3, 9, 12, random);
    const smoke = makeSmoke(14, 28, 1.0, random);
    const scorch = makeScorch(40, random);
    const falls = blocksOf(jagged([zeus + 34, -2], [zeus + 25, 12], 5, 3, random));
    const loot = {prop: 'wizardHat', accent: null};
    const after = bloodied(BOLT_LOOK, 1);
    const colours = {W: WHITE, Y: mix(AMBER, WHITE, 0.5), y: AMBER, z: AMBER.map(v => v * 0.7)};
    return {
        width, height: BAR_HEIGHT, seconds: 4.7, fps: FILM_FPS,
        draw(cr, t) {
            const n = t * TICKS;
            const since = t - hits;
            drawScorch(cr, scorch, middle, t - bursts, 2.3, AMBER);

            // He draws back, throws, and catches a new one.
            if (t < winds) {
                drawMascot(cr, zeus, {...poseAt(n), look: 1}, BOLT_LOOK);
            } else if (t < throws) {
                const lean = Math.round(3 * part(t, winds, 0.75));
                drawMascot(cr, zeus - lean, {frame: 'armsUp', lift: 1, look: 1, time: n,
                    twinkle: Math.floor(t * 15) % 2 === 0}, BOLT_LOOK);
                drawArcs(cr, charge, zeus - lean + 24, 12, t, AMBER, part(t, winds, 0.8));
            } else if (t < back) {
                const lean = t < throws + 0.35 ? 4 : 0;
                const waits = t > back - 0.45;
                drawMascot(cr, zeus + lean, waits ? {frame: 'armsUp', lift: 0, look: 1}
                    : lean ? {frame: 'workA', lift: 0, look: 1} : {...poseAt(n), look: 1},
                {...(t < bursts ? BOLT_LOOK : after), away: true});
            } else {
                const fresh = t - back;
                drawMascot(cr, zeus, fresh < 0.3 ? {frame: 'armsUp', lift: 0, look: 1, twinkle: true}
                    : poseAt(n), after);
                if (fresh < 0.25)
                    glowing(cr, falls, AMBER, 1 - fresh / 0.25, 2);
            }

            // Its wake: lightning that hangs in the air and breaks up.
            const flown = part(t, throws, hits);
            const tip = zeus + 30 + (victim + 14 - zeus - 30) * flown;
            if (t >= throws) {
                for (const w of wakeParts) {
                    const passed = throws + (hits - throws) * (w.x - zeus - 20) / (victim - zeus - 20);
                    const age = (t - passed) / w.fades;
                    if (age >= 0 && age < 1)
                        glowing(cr, w.blocks, AMBER, (1 - age) * 0.8);
                }
                for (const s of sparks) {
                    const age = t - throws - (hits - throws) * (s.x - zeus) / (victim - zeus);
                    if (age >= 0 && age < s.lives) {
                        dot(cr, age < s.lives / 2 ? WHITE : AMBER, s.x + s.vx * age,
                            Math.min(GROUND - 1, y + s.vy * age + 90 * age * age), 1, 1, 1 - age / s.lives / 2);
                    }
                }
            }

            // The victim: run through, thrown back, and lit from inside.
            const pushed = Math.round(5 * part(t, hits, hits + 0.08));
            if (since < 0) {
                drawMascot(cr, victim + (t > throws ? shiver(t) : 0), t > 0.7 ? SCARED
                    : {...poseAt(n + 20), look: -1}, loot);
            } else if (t < bursts) {
                drawStruck(cr, victim + pushed, since, AMBER);
                drawArcs(cr, arcs, middle + pushed, y, t, AMBER);
            }
            if (t >= throws && t < bursts) {
                drawArt(cr, SPEAR, Math.floor(t * 30) % 3 ? colours : {W: WHITE, Y: WHITE, y: colours.Y, z: AMBER},
                    Math.min(tip, victim + 15) - 20 + pushed, y - 5);
            }

            // It goes off: forks to all sides, blood, smoke.
            const gone = t - bursts;
            burst(cr, victim + 5, gone);
            if (gone >= 0 && gone < 0.4) {
                forks.forEach((blocks, i) => {
                    if (gone < 0.1 || (gone > 0.15 && (i + Math.floor(gone * 15)) % 2))
                        glowing(cr, blocks, AMBER, 1 - gone / 0.45, gone < 0.1 ? 2 : 1);
                });
            }
            drawSmoke(cr, smoke, middle + 5, GROUND, gone);
            flash(cr, width, [1, 0.93, 0.7], since >= 0 && since < 0.06 ? 0.3
                : gone >= 0 ? (gone < 0.07 ? 0.5 : 0.25 * (1 - gone / 0.28)) : 0);
        },
    };
}

// ---- C: the cloud -----------------------------------------------------------------

/* His cloud when it flies, and grows: the one over his head, more and more of
 * them side by side. As runs [x, y, length, shade], x from its middle. */
const CLOUD_LETTERS = ['L', 'l', 'm', 'd', 'D'];
const CLOUD_SHADES = CLOUD_LETTERS.map(l => PROPS.protoZeusCloud.colors[l]);
const PUFF = PROPS.protoZeusCloud.art.slice(0, 9).flatMap((row, y) =>
    [...row.slice(0, y === 8 ? 18 : 24).matchAll(/L+|l+|m+|d+|D+/g)].map(found =>
        [found.index - 12, y, found[0].length, CLOUD_LETTERS.indexOf(found[0][0])]));
const PUFFS = [[-18, 1], [19, 1], [8, 0], [-7, 0]];

// `grown`: 0 to 1. `lit`: 2 while it strikes, 1 while it only rumbles.
function drawCloud(cr, x, grown, alpha = 1, lit = 0) {
    const shades = CLOUD_SHADES.map((c, i) => {
        if (lit === 2)
            return mix(c, i > 2 ? mix(AMBER, WHITE, 0.35) : WHITE, [0.9, 0.75, 0.6, 0.8, 0.9][i]);
        return lit === 1 && i > 2 ? mix(c, AMBER, 0.75) : c;
    });
    (grown > 0 ? PUFFS : [[0, 0]]).forEach(([px, py], i) => {
        const glows = lit === 2 || (lit === 1 && i === 3);
        for (const [cx, cy, long, shade] of PUFF) {
            dot(cr, (glows ? shades : CLOUD_SHADES)[shade], Math.round(x) + Math.round(px * grown) + cx,
                py * Math.round(grown) + cy, long, 1, alpha);
        }
    });
}

function cloudScene() {
    const width = 330;
    const zeus = 20;
    const victim = 244;
    const middle = victim + 12;
    const [raises, leaves, there] = [0.35, 0.55, 1.2];
    const misses = [[1.36, -24], [1.62, 25]];
    const hits = 1.95;
    const charred = hits + 0.42;
    const bursts = hits + 1.15;
    const random = dice(33);
    const strikes = misses.map(([at, off]) => ({at, x: middle + off,
        blocks: blocksOf(jagged([middle + off * 0.7, 8], [middle + off, GROUND], 5, 4, random)),
        scorch: makeScorch(13, random)}));
    const main = [0, 1].map(() => [-4, 5].map(off =>
        blocksOf(jagged([middle + off, 7], [middle + off / 2, GROUND], 5, 5, random))));
    const legs = [-1, 1].map(way => blocksOf(jagged([middle, GROUND - 1], [middle + way * 44, GROUND - 1], 6, 2,
        random)));
    const sides = [-1, 1].map(way => blocksOf(jagged([middle + way * 14, 8], [middle + way * 22, GROUND], 5, 4,
        random)));
    const rain = Array.from({length: 26}, () => ({x: (random() - 0.5) * 54, at: random(), fast: 2.6 + random()}));
    const smoke = makeSmoke(20, 24, 1.7, random);
    const embers = Array.from({length: 14}, () => ({x: (random() - 0.5) * 30, at: random() * 1.1, up: 14 + random() * 14,
        lives: 0.5 + random() * 0.5}));
    const scorch = makeScorch(54, random);
    const coal = [0.23, 0.19, 0.20];
    const burst = burstWith(coal, 25);
    const loot = {prop: 'crown', accent: null};
    const after = bloodied(CLOUD, 1);
    return {
        width, height: BAR_HEIGHT, seconds: 5.2, fps: FILM_FPS,
        draw(cr, t) {
            const n = t * TICKS;
            const since = t - hits;
            const home = 4.1;       // he has a new cloud

            const aims = t >= raises && t < charred;
            const design = t < bursts ? CLOUD : after;
            drawMascot(cr, zeus, aims ? {frame: 'armsUp', lift: t < there ? 2 : 0, look: 1, time: 0}
                : {...poseAt(n), time: t < raises ? 0 : Math.max(0, (t - home - 0.3) * TICKS), look: t < home ? 1 : 0},
            {...design, away: t >= leaves && t < home + 0.3});
            if (t >= home && t < home + 0.3)
                drawCloud(cr, zeus + 12, 0, Math.ceil(part(t, home, home + 0.3) * 4) / 4);

            drawScorch(cr, scorch, middle, since, 2.9, AMBER);
            strikes.forEach(s => drawScorch(cr, s.scorch, s.x, t - s.at, 2.4, AMBER));

            // The cloud: from his head to the other one, and it grows.
            const way = part(t, leaves, there);
            const eased = way * way * (3 - 2 * way);
            const thin = 1 - part(t, charred + 0.2, charred + 0.9);
            if (t >= leaves && thin > 0) {
                const x = zeus + 12 + (middle - zeus - 12) * eased;
                const strike = [...misses.map(m => m[0]), hits, hits + 0.17].some(at => t >= at && t < at + 0.1);
                const rumble = t > leaves && Math.floor(t * 12) % 5 === 0 && t < hits;
                if (t > there - 0.1 && t < charred + 0.3) {
                    for (const r of rain) {
                        const f = (r.at + t * r.fast) % 1;
                        dot(cr, [0.55, 0.66, 0.88], middle + r.x - f * 3, 9 + f * 16, 1, 2, 0.5);
                    }
                }
                drawCloud(cr, x, eased, thin, strike ? 2 : rumble ? 1 : 0);
            }

            // (After the first blow the lightning is behind the victim: its bones are seen.)
            const again = since >= 0.17;
            const bright = again ? 1 - part(since, 0.24, 0.42) : since < 0.1 ? 1 : 0.25;
            const blow = () => main[again ? 1 : 0].forEach(blocks =>
                glowing(cr, blocks, AMBER, bright, since < 0.07 ? 4 : 3));
            if (since >= 0.07 && since < 0.42)
                blow();

            // The victim: afraid, struck, burnt to coal, in pieces.
            if (since < 0) {
                const jumps = misses.find(([at]) => t >= at && t < at + 0.16);
                const off = t > misses[1][0] ? -2 : t > misses[0][0] ? 3 : 0;
                drawMascot(cr, victim + off + (t > there ? shiver(t) : 0), t > 0.85
                    ? {frame: 'armsUp', lift: jumps ? 3 : 0, look: jumps ? -Math.sign(jumps[1]) : -1}
                    : {...poseAt(n + 20), look: -1}, loot);
            } else if (t < charred) {
                drawStruck(cr, victim, since, AMBER);
            } else if (t < bursts) {
                drawCoal(cr, victim + (t > bursts - 0.25 ? shiver(t) : 0), t - charred, coal);
            }
            burst(cr, victim, t - bursts);

            // The lightning.
            for (const s of strikes) {
                const age = (t - s.at) / 0.2;
                if (age >= 0 && age < 1)
                    glowing(cr, s.blocks, AMBER, 1 - age * age, age < 0.5 ? 2 : 1);
            }
            if (since >= 0 && since < 0.42) {
                if (since < 0.07)
                    blow();
                if (since < 0.1 || (again && since < 0.27))
                    sides.forEach(blocks => glowing(cr, blocks, AMBER, 0.8));
                legs.forEach(blocks => glowing(cr, blocks, AMBER, bright * 0.8));
            }
            flash(cr, width, [1, 0.94, 0.75], since >= 0 ? (since < 0.07 ? 0.55
                : since > 0.17 && since < 0.22 ? 0.3 : 0.2 * (1 - since / 0.4))
                : strikes.some(s => t >= s.at && t < s.at + 0.05) ? 0.14 : 0);

            drawSmoke(cr, smoke, middle, t < bursts ? 13 : GROUND, t - charred - 0.15);
            for (const e of embers) {
                const age = (t - charred - e.at) / e.lives;
                if (age >= 0 && age < 1)
                    dot(cr, age < 0.4 ? AMBER : [0.9, 0.35, 0.1], middle + e.x, GROUND - 1 - e.up * age, 1, 1, 1 - age / 2);
            }
        },
    };
}

// What is left standing: a mascot of coal, with fire in its cracks. It
// blinks once, and that was that.
const CRACKS = [[7, 1], [7, 2], [8, 3], [9, 4], [9, 5], [15, 0], [14, 1], [14, 2], [6, 9], [7, 10], [8, 10],
    [9, 11], [9, 12], [15, 8], [14, 9], [14, 10], [13, 11], [16, 11], [17, 12], [1, 3], [2, 4], [22, 3], [5, 15], [18, 16]];
function drawCoal(cr, x, t, coal) {
    const y = TOP + BODY.top;
    drawShape(cr, x, coal);
    // (Light on its upper left edges.)
    dot(cr, [0.46, 0.41, 0.43], x + 4, y, 16, 1);
    dot(cr, [0.46, 0.41, 0.43], x + 4, y, 1, 14);
    dot(cr, [0.46, 0.41, 0.43], x, y + 2, 4, 1);
    dot(cr, [0.36, 0.31, 0.33], x + 20, y + 2, 4, 1);
    const heat = 1 - t * 0.7;
    CRACKS.forEach(([cx, cy], i) => {
        const h = heat - (i % 4) * 0.12;
        dot(cr, h > 0.75 ? AMBER : h > 0.4 ? [0.95, 0.42, 0.10] : [0.60, 0.16, 0.07], x + cx, y + cy);
    });
    const shut = t > 0.28 && t < 0.38;
    for (const eye of [6, 16])
        dot(cr, WHITE, x + eye, y + (shut ? 6 : 4), 2, shut ? 1 : 4);
}
// The plain shape of a mascot with its arms up.
function drawShape(cr, x, body) {
    const y = TOP + BODY.top;
    dot(cr, body, x + 4, y, 16, 14);
    dot(cr, body, x, y + 2, 24, 4);
    for (const leg of [4, 8, 14, 18])
        dot(cr, body, x + leg, y + 14, 2, 4);
}

// ---- to choose from ---------------------------------------------------------------

export const picks = [
    {id: 'zeus-laurel', group: 'Zeus: look', name: 'A: the golden laurel',
        note: 'The wreath of a god, with a small bolt over his brow that leaps from leaf to leaf.',
        scene: poses(LAUREL)},
    {id: 'zeus-cloud', group: 'Zeus: look', name: 'B: the storm cloud',
        note: 'His own thunderstorm hangs over his head. It flickers inside, and bolts lick down beside him.',
        scene: poses(CLOUD)},
    {id: 'zeus-bolt', group: 'Zeus: look', name: 'C: the thunderbolt',
        note: 'The famous thunderbolt, held in his hand. It never stops crackling.',
        scene: poses(BOLT_LOOK)},
    {id: 'zeus-colours', group: 'Zeus: look', name: 'All three at work, in chat colours', only: true,
        note: 'Red, green and purple chats. On the laurel only the bolt changes, the leaves stay gold.',
        scene: coloursScene()},
    {id: 'zeus-judgement', group: 'Zeus: kill', name: 'A: the sky answers',
        note: 'He rises, the bar goes dark, and lightning from both ends of the bar meets in his victim. ' +
            'This is the lightning you already had. The one in between ducks.',
        scene: judgementScene()},
    {id: 'zeus-spear', group: 'Zeus: kill', name: 'B: he throws the thunderbolt',
        note: 'Like a spear, right through the victim. It crackles there for a moment, then it goes off, ' +
            'and a new one drops into his hand.',
        scene: spearScene()},
    {id: 'zeus-storm', group: 'Zeus: kill', name: 'C: he sends his cloud',
        note: 'His cloud flies over and grows. It misses left, it misses right, and then it does not miss. ' +
            'What is left is coal, for a moment.',
        scene: cloudScene()},
];
