/* Prototypes: looks that change with the number of kills.
 *
 * The wings are painted here and not by drawSprite, so that every picture can
 * be another one; the mascot in front of them is the real one, with its blood.
 */
import {
    BAR_HEIGHT, FILM_FPS, GROUND, SCARED, TICKS, bloodied, burstOf, dice, dot, drawArt, drawMascot, poseAt,
} from './kit.js';
import {PROPS} from '../../claude-mascots@tom.local/sprites.js';

const ANGEL = PROPS.fallenAngel;
const LEFT = ANGEL.left;                // the wings begin so far left of the body
const HALF = 12;                        // so wide is one wing
const WIDE = 36;
const LOOP = 120;                       // ticks: everything here repeats after that
const LOOP_SECONDS = LOOP / TICKS;
const TAU = Math.PI * 2;

const mix = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);
const clamp = v => Math.max(0, Math.min(1, v));
const tickOf = t => Math.floor(t * TICKS + 1e-6);

// Chance for a place and a time: 0 to 1, always the same.
function noise(x, y, n = 0) {
    let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(n + 13, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- colours ---------------------------------------------------------------

const SHEEN = ANGEL.colors.l;
const BLOOD = [[0.80, 0.06, 0.09], [0.60, 0.03, 0.06], [0.41, 0.02, 0.05]];
const WINGS = {
    l: SHEEN, m: SHEEN.map(v => v * 0.5), k: SHEEN.map(v => v * 0.3), K: SHEEN.map(v => v * 0.18),
    B: [0.93, 0.91, 0.82], b: [0.70, 0.66, 0.60], c: [0.42, 0.38, 0.40],
    r: BLOOD[0], q: BLOOD[1], Q: BLOOD[2],
};
const HALO = {Y: ANGEL.colors.Y, y: ANGEL.colors.y, z: ANGEL.colors.z};
// (Loose feathers are lighter than the wings: the bar behind them is black.)
const FEATHER = {l: mix(SHEEN, [1, 1, 1], 0.25), m: SHEEN.map(v => v * 0.62), w: [0.93, 0.90, 0.96]};
const RED_FEATHER = {l: [0.92, 0.16, 0.18], m: BLOOD[2], w: [1, 0.72, 0.68]};
const FAR_FEATHER = {l: SHEEN.map(v => v * 0.72), m: SHEEN.map(v => v * 0.38), w: SHEEN};
const FIRE = [[0.36, 0.04, 0.07], [0.72, 0.10, 0.08], [0.96, 0.36, 0.10], [1, 0.72, 0.22], [1, 0.95, 0.70]];

// ---- feathers --------------------------------------------------------------

// A feather on its way down swings like a boat: left end up, flat, right end up.
const TILTED = ['ll....', 'mlll..', '.mmmlw'];
const FLAT = ['l....w', 'mllll.', '.mmm..'];
const LYING = [['.lll..', 'mmmmlw'], ['..ll..', 'wlmmmm'], ['.lllw', 'mmmm.']];

function drawFalling(cr, x, y, swing, colours, alpha = 1) {
    if (Math.abs(swing) < 0.35)
        drawArt(cr, FLAT, colours, Math.round(x) - 3, Math.round(y) - 1, {alpha});
    else
        drawArt(cr, TILTED, colours, Math.round(x) - 3, Math.round(y) - 1, {alpha, mirrored: swing > 0});
}

const drawLying = (cr, x, y, kind, colours, alpha = 1) =>
    drawArt(cr, LYING[kind % LYING.length], colours, Math.round(x) - 3, Math.round(y) - 1, {alpha});

// ---- the wings -------------------------------------------------------------

const leftOf = art => art.map(row => row.slice(0, HALF));
const mirror = art => art.map(row => [...row].reverse().join(''));
const WHOLE = leftOf(ANGEL.art);
const TORN = mirror(ANGEL.art.map(row => row.slice(-HALF)));
const RING = ANGEL.art.slice(0, 8).map(row => `${'.'.repeat(HALF)}${row.slice(HALF, 24)}`);

// The bones that are left when the feathers are gone.
const BONES = [
    '..BB........',
    '.BBbBB......',
    'BBc.cbBB....',
    'Bb....cbBB..',
    'Bbc.....cbBB',
    '.Bb.b....cbb',
    '.Bc.Bc..b.cc',
    'Bb..Bb..Bc..',
    'Bc..Bc..Bb..',
    'Bb..bb..Bc..',
    'Bc...B...B..',
    'bb...Bc..Bc.',
    '.B...bc..bc.',
    '.Bc...B...b.',
    '.bc...B...bc',
    '..B...bc..c.',
    '..bc...b....',
    '..kb...c....',
    '..mk..mk....',
    '.lmk..mkk...',
    '.lmk..lmk...',
    '..mk...lm...',
    '..lk....l...',
    '...l........',
    '............',
    '............',
];
const lay = (under, over) => under.map((row, r) =>
    [...row].map((c, x) => over[r][x] === '.' ? c : over[r][x]).join(''));
// Only the ends of the bones: they stick out of what is left of the feathers.
const SPIKES = BONES.map((row, r) => r < 9 ? '.'.repeat(HALF) : row);
// Cuts a wing off below the row `ends[column]`, the last pixels lighter.
function cut(art, ends) {
    return art.map((row, r) => [...row].map((c, x) => {
        if (c === '.' || r > ends[x])
            return '.';
        return r === ends[x] ? 'l' : r === ends[x] - 1 && c === 'K' ? 'k' : c;
    }).join(''));
}

// Option A: [left wing, right wing] after so many kills.
const TORN_WINGS = [
    [WHOLE, TORN],
    [cut(WHOLE, [23, 22, 21, 9, 17, 19, 18, 8, 20, 21, 20, 18]), cut(TORN, [21, 23, 18, 8, 13, 15, 14, 7, 19, 21, 20, 18])],
    [cut(WHOLE, [20, 21, 17, 8, 12, 14, 13, 7, 18, 20, 17, 14]), cut(TORN, [16, 18, 15, 7, 9, 11, 10, 7, 15, 17, 15, 12])],
    [cut(WHOLE, [16, 18, 14, 7, 10, 12, 10, 6, 15, 17, 14, 11]), lay(cut(TORN, [10, 13, 9, 5, 7, 9, 7, 5, 11, 13, 11, 9]), SPIKES)],
    [lay(cut(WHOLE, [11, 13, 10, 5, 7, 9, 7, 5, 11, 13, 11, 9]), SPIKES), lay(cut(TORN, [7, 9, 6, 3, 5, 7, 5, 4, 8, 10, 9, 7]), SPIKES)],
    [BONES, BONES],
].map(([a, b]) => a.map((row, r) => row + '.'.repeat(HALF) + mirror(b)[r]));

function drawWings(cr, x, art, colours, bloody = 0) {
    art.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            let colour = colours[row[c]];
            if (!colour)
                continue;
            if (bloody && noise(c, r) < bloody)
                colour = BLOOD[noise(r, c) < 0.6 ? 0 : 1];
            dot(cr, colour, x - LEFT + c, r);
        }
    });
}

const poseOf = n => poseAt(n, n % LOOP >= LOOP / 2);
const bare = kills => bloodied({prop: null, accent: null}, kills);

// ---- A: it moults ----------------------------------------------------------

const RAIN = [1, 2, 4, 7, 11, 18];      // so many feathers are on their way
const HEAP = [0, 2, 5, 9, 15, 24];      // and so many lie around its feet
const chanceA = dice(11);
const RAINING = Array.from({length: 18}, (_, i) => ({
    // From the one wing and the other in turn.
    x: i % 2 ? -8 + chanceA() * 8 : 24 + chanceA() * 8,
    y: 3 + chanceA() * 9,
    every: [40, 30, 40, 24][i % 4],
    offset: Math.floor(chanceA() * 40),
    phase: chanceA() * TAU,
    far: chanceA() < 0.35,
    red: chanceA(),
}));
const HEAPED = Array.from({length: 24}, (_, i) => {
    const side = i % 2 ? -1 : 1;
    const out = 2 + ((i * 7) % 17);
    return {x: 12 + side * out, kind: Math.floor(chanceA() * 3), up: i / 24 * (out > 9 ? 5 : 2), red: chanceA()};
});

function rain(cr, x, n, kills, front) {
    for (let i = 0; i < RAIN[kills]; i++) {
        const f = RAINING[i];
        if (f.far === front)
            continue;
        const every = kills ? f.every : 60;
        const step = (n + f.offset) % every;
        const falls = Math.min(every - 4, 22);
        const colours = f.red < [0, 0, 0, 0.15, 0.3, 0.5][kills] ? RED_FEATHER : f.far ? FAR_FEATHER : FEATHER;
        const s = step / falls;
        const swing = Math.sin(f.phase + step * 0.55);
        const px = x + f.x + 3 * swing;
        if (s < 1)
            drawFalling(cr, px, f.y + (GROUND - f.y) * s, swing, colours);
        else
            drawLying(cr, x + f.x + 3 * Math.sin(f.phase + falls * 0.55), GROUND, i, colours, step > every - 3 ? 0.5 : 1);
    }
}

function heap(cr, x, kills) {
    // What lies below the others is dark.
    for (let c = -9; c < 33 && kills >= 3; c++) {
        const out = Math.abs(c - 11.5);
        const tall = Math.round((kills - 2) * (out > 9 ? 1.5 - Math.abs(out - 14) * 0.2 : 0.6));
        for (let i = 0; i < tall; i++)
            dot(cr, noise(c >> 1, i) < 0.5 ? WINGS.m : WINGS.k, x + c, GROUND + 1 - i);
    }
    for (let i = 0; i < HEAP[kills]; i++) {
        const f = HEAPED[i];
        drawLying(cr, x + f.x, GROUND + 1 - Math.floor(f.up), f.kind,
            f.red < [0, 0, 0, 0.15, 0.3, 0.45][kills] ? RED_FEATHER : i % 3 ? FEATHER : FAR_FEATHER);
    }
}

// Its halo loses its light, then a piece, and at the end it breaks.
function dullHalo(cr, x, n, kills, working) {
    const colours = {};
    for (const [letter, colour] of Object.entries(HALO)) {
        const grey = colour[0] * 0.55;
        colours[letter] = mix(colour, [grey, grey, grey * 1.1], [0, 0.15, 0.3, 0.45, 0.6, 0.6][kills]);
    }
    if (working && Math.floor(n / 3) % 2 && kills < 5)
        colours.Y = mix(colours.Y, [1, 1, 1], 0.6);
    RING.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            if (!colours[row[c]] || kills >= 3 && c > 18 && c < 21 && r > 3 || kills >= 4 && c < 14 && r < 4)
                continue;
            dot(cr, colours[row[c]], x - LEFT + c, r + (kills === 5 && c > 18 ? 2 : 0));
        }
    });
}

function moult(cr, x, n, kills) {
    const pose = poseOf(n);
    rain(cr, x, n, kills, false);
    dullHalo(cr, x, n, kills, pose.busy);
    drawWings(cr, x, TORN_WINGS[kills], WINGS, [0, 0, 0, 0.04, 0.10, 0.16][kills]);
    drawMascot(cr, x, pose, bare(kills));
    heap(cr, x, kills);
    rain(cr, x, n, kills, true);
}

// ---- B: it burns -----------------------------------------------------------

const BOTH = ANGEL.art.map(row => row.slice(0, HALF) + '.'.repeat(HALF) + row.slice(-HALF));
// How far every pixel of the wings is from their edge.
const DEPTH = BOTH.map((row, r) => [...row].map((c, x) => {
    if (c === '.')
        return 0;
    let best = 9;
    for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
            const px = x + dx;
            const inside = px >= HALF - 1 && px <= WIDE - HALF;  // (its back is no edge)
            if (!inside && (BOTH[r + dy]?.[px] ?? '.') === '.')
                best = Math.min(best, Math.abs(dx) * 1.3 + Math.abs(dy) * 0.7);
        }
    }
    return best;
}));
const GLOW = [0, 1.3, 1.8, 2.7, 4, 6.4];      // so deep the fire has eaten
const FLAMES = [0, 0, 0, 2.5, 5, 9];        // so high it burns
const EMBERS = [0, 2, 5, 9, 14, 22];
const LOWER = [0, 0, 0, 1, 2, 3];           // the wings sink to give it room

const chanceB = dice(5);
const EMBER = Array.from({length: 22}, (_, i) => ({
    x: (i % 2 ? -1 : 25) + (chanceB() - 0.5) * 15,
    every: [20, 15, 24, 12][i % 4],
    offset: Math.floor(chanceB() * 24),
    from: 12 + chanceB() * 12,
    phase: chanceB() * TAU,
}));

// The tongues of a fire along a row of columns: how high it is at c.
function tongue(c, n) {
    const a = Math.sin(c * 1.9 + n * 0.9) * 0.5 + 0.5;
    const b = Math.sin(c * 0.8 - n * 1.25 + 2) * 0.5 + 0.5;
    return 0.2 + 0.5 * a * b + 0.45 * noise(c, 3, Math.floor(n / 2));
}
const heatColour = h => FIRE[Math.max(0, Math.min(FIRE.length - 1, Math.floor(h)))];

function fireWings(cr, x, n, level) {
    const kills = Math.floor(level);
    const part = level - kills;
    const of = list => list[kills] + ((list[kills + 1] ?? list[kills]) - list[kills]) * part;
    const deep = of(GLOW);
    const high = of(FLAMES);
    const down = Math.round(of(LOWER));
    // The flames behind the wings.
    if (high) {
        for (let c = -4; c < WIDE + 4; c++) {
            const col = Math.max(0, Math.min(WIDE - 1, c));
            const top = BOTH.findIndex(row => row[col] !== '.');
            if (top < 0)
                continue;
            const beside = Math.abs(c - col);
            const foot = beside ? 23 - beside * 2 : top + down;
            const tall = beside ? high * 2.2 * (1 - beside / 5) * (0.35 + tongue(c * 2, n)) : high * tongue(c, n);
            for (let i = 0; i <= tall; i++) {
                const s = i / (tall + 1);
                if (foot - i >= 0)
                    dot(cr, heatColour(beside ? 3.6 - beside * 0.6 - 2.4 * s : 3.9 - 3.2 * s), x - LEFT + c, foot - i);
            }
        }
    }
    BOTH.forEach((row, r) => {
        const y = r + down;
        if (y >= GROUND)
            return;
        for (let c = 0; c < WIDE; c++) {
            if (row[c] === '.')
                continue;
            const flicker = noise(c, r, Math.floor(n / 2)) - 0.5;
            // (After the first kill only the tips glow.)
            const heat = (kills === 1 && r < 15 ? 0 : deep) - DEPTH[r][c] + (deep ? flicker * 1.1 : 0);
            let colour = WINGS[row[c]];
            if (deep && heat > 0) {
                // The dark lines between the feathers stay darker.
                const line = row[c] === 'K' ? 0.9 : 0;
                colour = heatColour(Math.min(4, 0.9 + heat * (kills >= 5 ? 0.5 : 0.8) - line));
            }
            dot(cr, colour, x - LEFT + c, y);
        }
    });
}

function embers(cr, x, n, kills) {
    for (let i = 0; i < EMBERS[kills]; i++) {
        const e = EMBER[i];
        const s = ((n + e.offset) % e.every) / e.every;
        const y = e.from * (1 - s) - 1;
        const c = FIRE[s < 0.35 ? 4 : s < 0.6 ? 3 : s < 0.85 ? 2 : 1];
        const px = x + e.x + 2 * Math.sin(e.phase + s * 7);
        dot(cr, c, px, y, 1, i % 3 === 0 && s < 0.6 ? 2 : 1);
    }
}

// The halo cracks and turns red.
const BROKEN = [
    '...oY.......',
    '.YYor...Yo..',
    'Yor......Yo.',
    'or........or',
    'ror.....oor.',
    '.rro..rrr...',
];
function redHalo(cr, x, n, kills) {
    if (kills === 5) {
        const hot = Math.floor(n / 3) % 2;
        drawArt(cr, BROKEN, {Y: FIRE[hot ? 4 : 3], o: FIRE[hot ? 3 : 2], r: [0.90, 0.14, 0.12]}, x + 6, 0);
        return;
    }
    const red = [0, 0.15, 0.4, 0.75, 1][kills];
    const hot = {Y: [1, 0.45, 0.30], y: [0.90, 0.14, 0.12], z: [0.70, 0.06, 0.09]};
    const beat = kills >= 4 && Math.floor(n / 3) % 2;
    RING.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            const letter = row[c];
            if (!HALO[letter])
                continue;
            // (The cracks.)
            if (kills >= 2 && c === 15 && r > 3 || kills >= 3 && (c === 21 && r < 4 || c === 20 && r > 4) ||
                kills >= 4 && c === 16)
                continue;
            let colour = mix(HALO[letter], hot[letter], red);
            if (beat)
                colour = mix(colour, [1, 0.8, 0.5], letter === 'Y' ? 0.6 : 0.25);
            dot(cr, colour, x - LEFT + c, r);
        }
    });
}

function burn(cr, x, n, kills) {
    if (kills === 5)
        drawSpread(cr, x, HALF_OPEN, 'fire', n);
    else
        fireWings(cr, x, n, kills);
    redHalo(cr, x, n, kills);
    drawMascot(cr, x, poseOf(n), bare(kills));
    embers(cr, x, n, kills);
}

// ---- C: the whirl ----------------------------------------------------------

// Rings of feathers around it: [height, half width, half depth, how many].
// In front they pass below the eyes.
const RINGS = [
    [],
    [[20, 17, 3, 2]],
    [[21, 17, 3, 4]],
    [[23, 14, 2, 3], [18, 20, 3, 4]],
    [[24, 12, 1, 3], [21, 17, 2, 4], [17, 22, 3, 5]],
    [[25, 9, 1, 3], [22, 13, 1, 4], [18, 17, 2, 5], [13, 20, 2, 5], [8, 23, 2, 6], [3, 26, 2, 7]],
];
const TRAIL = [0, 6, 8, 12, 16, 22];    // so long is the wind behind a feather
// Nothing of it flies over the eyes.
const onFace = (x, px, py) => py > 9 && py < 17 && px > x + 2 && px < x + 21;
const EDGE_ON = ['.lw', 'mm.'];
const WIND = SHEEN.map(v => v * 0.72);
const FLYING = ['.llllw', 'mmmmm.'];

function whirl(cr, x, n, kills, front) {
    const at = n % LOOP;
    // It turns twice as fast while Claude works. (All of it in whole turns.)
    const turned = (at < LOOP / 2 ? at : at * 2 - LOOP / 2) / (LOOP * 1.5) * (kills >= 4 ? 15 : 9);
    RINGS[kills].forEach(([y, wide, deep, count], ring) => {
        const place = a => [x + 12 + wide * Math.cos(a), y + deep * Math.sin(a)];
        for (let i = 0; i < count; i++) {
            const a = (i / count + turned + ring * 0.13) * TAU;
            const up = kills < 4 ? i % 3 - 1 : 0;
            // The wind behind it.
            for (let back = 3; back < TRAIL[kills]; back++) {
                const b = a - back / wide * 1.05;
                if ((Math.sin(b) > 0) !== front)
                    continue;
                const [px, py] = place(b);
                if (front && onFace(x, px, py + up))
                    continue;
                const s = back / TRAIL[kills];
                const shades = front ? [SHEEN, WIND, WINGS.m] : [WIND, WINGS.m, WINGS.k];
                dot(cr, shades[s < 0.35 ? 0 : s < 0.7 ? 1 : 2], px, py + up, 1, s < 0.4 && kills >= 4 ? 2 : 1);
            }
            if ((Math.sin(a) > 0) !== front)
                continue;
            const across = Math.abs(Math.sin(a));
            const [px, py] = place(a);
            if (front && onFace(x, px, py + up))
                continue;
            const colours = kills >= 4 && i % 4 === 1 ? RED_FEATHER : front ? FEATHER : FAR_FEATHER;
            const art = across < 0.45 ? EDGE_ON : FLYING;
            drawArt(cr, art, colours, Math.round(px) - 3, Math.round(py) - 1 + up, {mirrored: front});
        }
    });
}

// Its halo goes dark: at the end it is an eclipse.
function darkHalo(cr, x, n, kills) {
    const s = [0, 0.2, 0.45, 0.7, 1, 1][kills];
    const dark = {Y: WINGS.l, y: WINGS.m, z: WINGS.k};
    RING.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            if (HALO[row[c]])
                dot(cr, mix(HALO[row[c]], dark[row[c]], s), x - LEFT + c, r);
        }
    });
}

function storm(cr, x, n, kills) {
    whirl(cr, x, n, kills, false);
    darkHalo(cr, x, n, kills);
    // At the end its wings have gone up in the whirl.
    if (kills < 5)
        drawWings(cr, x, BOTH, WINGS, kills === 4 ? 0.03 : 0);
    drawMascot(cr, x, poseOf(n), bare(kills));
    whirl(cr, x, n, kills, true);
}

// ---- the moment of the 5th kill -------------------------------------------

/* A wing spread wide, as [x, y, how far out on its feather, 0 or 1 or 2 across
 * it, which feather]: x is measured from the shoulder, outwards; y in the bar. */
const ARM = [[0, 14], [7, 8], [13, 4], [18, 3]];
function spreadWing(open) {
    const pixels = [];
    const count = 11;
    for (let i = count - 1; i >= 0; i--) {
        const along = i / (count - 1) * (ARM.length - 1);
        const j = Math.min(ARM.length - 2, Math.floor(along));
        const [x0, y0] = mix(ARM[j], ARM[j + 1], along - j);
        // The outer feathers point outwards, the inner ones down.
        const turn = Math.PI * (0.5 - 0.47 * open * (i / (count - 1)) ** 1.2);
        const long = 8 + 7 * Math.sin((i + 2) / (count + 2) * Math.PI * 0.8);
        for (let s = 0; s <= long; s += 0.5) {
            const px = x0 * (0.5 + 0.5 * open) + Math.cos(turn) * s;
            const py = y0 + Math.sin(turn) * s;
            const flat = turn < Math.PI / 4;
            for (let w = 0; w < (s > long - 1.5 ? 1 : 3); w++)
                pixels.push([Math.round(px + (flat ? 0 : -w)), Math.round(py + (flat ? w : 0)), s / long, w, i]);
        }
    }
    return pixels;
}
const armPixels = open => {
    const pixels = [];
    for (let i = 0; i <= 40; i++) {
        const along = i / 40 * (ARM.length - 1);
        const j = Math.min(ARM.length - 2, Math.floor(along));
        const [px, py] = mix(ARM[j], ARM[j + 1], along - j);
        pixels.push([Math.round(px * (0.5 + 0.5 * open)), Math.round(py)]);
    }
    return pixels;
};
const [HALF_OPEN, OPEN] = [0.45, 1].map(open => ({feathers: spreadWing(open), arm: armPixels(open)}));

// kind: 'feathers', 'bones' or 'fire'
function drawSpread(cr, x, {feathers, arm}, kind, n = 0) {
    for (const side of [-1, 1]) {
        const put = (colour, px, py, h = 1) => {
            if (py >= 0 && py < GROUND)
                dot(cr, colour, side < 0 ? x + 4 - px : x + 19 + px, py, 1, h);
        };
        for (const [px, py, out, w, i] of feathers) {
            if (kind === 'feathers') {
                put(w === 0 ? (out > 0.75 ? WINGS.l : WINGS.m) : w === 1 ? WINGS.k : WINGS.K, px, py);
            } else if (kind === 'bones') {
                if (w === 0 && i % 3 === 1 && out < 0.85)
                    put(out > 0.6 ? WINGS.c : WINGS.b, px, py);
            } else {
                const flicker = noise(i, side, Math.floor(n / 2));
                if (out < 0.7 + 0.3 * flicker)
                    put(heatColour(4.6 - 3.6 * out - w * 0.5 + (flicker - 0.5) * 0.8), px, py);
            }
        }
        for (const [px, py] of arm) {
            if (kind === 'fire')
                put(FIRE[4], px, py, 2);
            else if (kind === 'bones')
                put(WINGS.B, px, py), put(WINGS.b, px, py + 1);
            else
                put(WINGS.l, px, py), put(WINGS.m, px, py + 1);
        }
    }
}

const HERE = 74;                        // where the angel stands
const VICTIM = 142;
const HIT = 0.1;
const lastKill = burstOf(SCARED);
const calm = t => ({...poseAt(tickOf(t)), eyesClosed: false});

function victim(cr, t) {
    if (t < HIT)
        drawMascot(cr, VICTIM, SCARED, {prop: 'sword', accent: null}, true);
    lastKill.draw(cr, VICTIM, t - HIT);
}
const soaked = t => bare(t < HIT + 0.3 ? 4 : 5);

const chanceM = dice(21);
const BURSTING = Array.from({length: 44}, (_, i) => {
    const side = i % 2 ? -1 : 1;
    return {
        x: 12 + side * (9 + chanceM() * 20), y: 4 + chanceM() * 12,
        vx: side * (15 + chanceM() * 135), vy: -30 + chanceM() * 45,
        phase: chanceM() * TAU, down: 11 + chanceM() * 9, red: chanceM() < 0.35, far: chanceM() < 0.3,
    };
});

const moultMoment = {
    width: 172, height: BAR_HEIGHT, seconds: 4, fps: FILM_FPS,
    draw(cr, t) {
        const n = tickOf(t);
        const SPREAD = 0.8, OFF = 1.1, FOLD = 1.75;
        victim(cr, t);
        if (t < SPREAD) {
            // It trembles.
            const shake = t > 0.4 ? Math.floor(t * 20) % 2 : 0;
            dullHalo(cr, HERE + shake, n, 4, false);
            drawWings(cr, HERE + shake, TORN_WINGS[4], WINGS, 0.1);
            drawMascot(cr, HERE, t > 0.4 ? {...calm(t), eyesClosed: true} : calm(t), soaked(t));
            heap(cr, HERE, 4);
            return;
        }
        const u = t - OFF;
        dullHalo(cr, HERE, n, t < OFF ? 4 : 5, false);
        if (t < SPREAD + 0.08)
            drawSpread(cr, HERE, HALF_OPEN, 'feathers');
        else if (t < OFF)
            drawSpread(cr, HERE, OPEN, 'feathers');
        else if (t < FOLD)
            drawSpread(cr, HERE, OPEN, 'bones');
        else if (t < FOLD + 0.1)
            drawSpread(cr, HERE, HALF_OPEN, 'bones');
        else
            drawWings(cr, HERE, TORN_WINGS[5], WINGS, 0.16);
        drawMascot(cr, HERE, t < FOLD ? {frame: 'armsUp', lift: t < OFF ? 0 : 2, time: n} : calm(t), bare(5));
        heap(cr, HERE, t < 2.6 ? 4 : 5);
        if (u < 0)
            return;
        for (const f of BURSTING) {
            const px = HERE + f.x + f.vx * (1 - Math.exp(-3.2 * u)) / 3.2;
            const py = f.y + f.vy * (1 - Math.exp(-4 * u)) / 4 + f.down * Math.max(0, u - 0.1) * (0.6 + 0.4 * Math.min(1, u));
            const colours = f.red ? RED_FEATHER : f.far ? FAR_FEATHER : FEATHER;
            const swing = Math.sin(f.phase + u * 5);
            if (py < GROUND)
                drawFalling(cr, px + 2.5 * swing * Math.min(1, u * 2), Math.max(1, py), swing, colours);
            else
                drawLying(cr, px, GROUND + 1, Math.floor(f.phase), colours);
        }
        // A white flash in the first pictures.
        if (u < 0.1) {
            for (const f of BURSTING)
                dot(cr, [1, 1, 1], HERE + 12 + (f.x - 12) * (1 + u * 6), f.y, 3, 1);
        }
    },
};

const SHARDS = Array.from({length: 16}, (_, i) => ({
    x: 6 + i * 0.8, vx: (chanceM() - 0.5) * 150, vy: -8 - chanceM() * 45, big: i % 3 === 0,
}));
const SPARKS = Array.from({length: 46}, (_, i) => ({
    x: 12 + (i % 2 ? -1 : 1) * (4 + chanceM() * 34), y: 6 + chanceM() * 18,
    vx: (chanceM() - 0.5) * 34, rise: 10 + chanceM() * 26, born: chanceM() * 0.9, lives: 0.5 + chanceM() * 0.7,
}));

const fireMoment = {
    width: 172, height: BAR_HEIGHT, seconds: 4, fps: FILM_FPS,
    draw(cr, t) {
        const n = tickOf(t);
        const BREAK = 0.85, FOLD = 1.9;
        const u = t - BREAK;
        victim(cr, t);
        // Red light stands over it, from the ground up.
        if (u >= 0 && u < 0.7) {
            const s = (1 - u / 0.7) ** 1.2;
            for (const [wide, strength] of [[46, 0.16], [30, 0.28], [14, 0.5]])
                dot(cr, [0.95, 0.10, 0.10], HERE + 12 - wide / 2, 0, wide, GROUND, strength * s);
        }
        if (u < 0) {
            fireWings(cr, HERE, n, 4);
        } else if (u < 0.08 || u >= FOLD - BREAK && u < FOLD - BREAK + 0.1) {
            drawSpread(cr, HERE, HALF_OPEN, 'fire', Math.floor(t * 15));
        } else if (t < FOLD) {
            drawSpread(cr, HERE, OPEN, 'fire', Math.floor(t * 15));
        } else {
            drawSpread(cr, HERE, HALF_OPEN, 'fire', n);
        }
        if (u < 0) {
            // The halo gets hotter and hotter, and shakes.
            const s = clamp((t - 0.35) / 0.4);
            redHalo(cr, HERE + (s > 0 ? Math.floor(t * 24) % 2 : 0), n, 4);
            RING.forEach((line, r) => [...line].forEach((letter, c) => {
                if (HALO[letter])
                    dot(cr, [1, 0.95, 0.8], HERE - LEFT + c, r, 1, 1, s);
            }));
        } else if (t > FOLD) {
            redHalo(cr, HERE, n, 5);
        }
        const up = u >= 0 && t < FOLD;
        drawMascot(cr, HERE, up ? {frame: 'armsUp', lift: 2, time: n} : calm(t), soaked(t));
        if (u < 0) {
            embers(cr, HERE, n, 4);
            return;
        }
        if (u < 0.1) {
            const wide = 16 + Math.round(u * 160);
            dot(cr, [1, 0.97, 0.88], HERE + 12 - wide / 2, 3, wide, 2);
            dot(cr, [1, 0.97, 0.88], HERE + 12 - wide / 4, 1, wide / 2, 6);
        }
        // What is left of the halo flies off,
        for (const p of SHARDS) {
            const y = 4 + p.vy * u + 110 * u * u;
            if (y < GROUND)
                dot(cr, FIRE[u < 0.2 ? 4 : u < 0.4 ? 3 : 2], HERE + p.x + p.vx * u, y, p.big ? 3 : 2, 1);
        }
        // a wave of fire runs off along the ground,
        if (u < 0.6) {
            const s = u / 0.6;
            const out = 12 + 58 * (1 - (1 - s) ** 2);
            for (const side of [-1, 1]) {
                for (let i = 0; i < 16; i++) {
                    const tall = Math.round((1 - s) * (8 - i * 0.4) * (0.4 + noise(i, side, Math.floor(t * 15))));
                    for (let k = 0; k < tall; k++)
                        dot(cr, heatColour(4 - i * 0.12 - 3 * k / tall), HERE + 12 + side * (out - i), GROUND - k);
                }
            }
        }
        // and sparks rise.
        for (const p of SPARKS) {
            const age = u - p.born;
            if (age < 0 || age > p.lives)
                continue;
            const s = age / p.lives;
            dot(cr, FIRE[s < 0.4 ? 4 : s < 0.65 ? 3 : s < 0.85 ? 2 : 1], HERE + p.x + p.vx * age, p.y - p.rise * age);
        }
        if (t > FOLD)
            embers(cr, HERE, n, 5);
    },
};

// ---- other looks -----------------------------------------------------------

const SWORD = PROPS.sword;
const RED = {r: BLOOD[0], q: BLOOD[1], Q: BLOOD[2], R: [1, 0.36, 0.34], e: [0.30, 0.02, 0.06]};
// Drops run down the blade and fall from its guard.
const run = (x, side, hilt) => [
    [[x, hilt - 5, 'R']], [[x, hilt - 3, 'R']], [[x, hilt - 1, 'R']],
    [[side, hilt + 1, 'r']], [[side, hilt + 2, 'r'], [side, hilt + 3, 'r']], [[side, hilt + 6, 'r'], [side, hilt + 7, 'r']],
];
PROPS.protoSwordRed = {
    ...SWORD, name: 'Sword, 3 kills', colors: {...SWORD.colors, ...RED},
    art: [
        '...r...', '..Rrq..', '..Rrq..', '..Rrq..', '..Rrq..', '..Rrq..', '..Rrq..', '..Srq..', '..Rsq..',
        '..Rsd..', '..Ssq..', '..Ssd..', 'YYYryyz', '.zyqyz.', '...B...', '...b...', '...B...', '..yYz..',
        '.......', '.......',
    ],
    frames: [...run(2, 0, 12), ...run(4, 6, 12)], every: 2, rest: 8,
};
PROPS.protoSwordSoaked = {
    ...SWORD, name: 'Sword, 5 kills', colors: {...SWORD.colors, ...RED}, x: 19, grip: 15,
    art: [
        '....R....', '...Rrq...', '..eRrqe..', '..RRrqqe.', '...Rrqe..', '..eRrqq..', '..RRrqqe.', '..eRrqe..', '...Rrqq..',
        '..RRrqqe.', '..eRrqe..', '..RRrqq..', 'YYrrYrqyz', 'q.zyryz.q', '....q....', '....b....', '....q....', '...yRz..',
        '.........', '.........',
    ],
    frames: [...run(3, 0, 12), ...run(5, 8, 12), ...run(4, 1, 12)], every: 1, rest: 1,
};
function swordScene(cr, x, n, kills) {
    drawMascot(cr, x, poseOf(n), bloodied({prop: {0: 'sword', 3: 'protoSwordRed', 5: 'protoSwordSoaked'}[kills], accent: null}, kills));
}

const GHOST = {G: [0.80, 1, 0.84], g: [0.38, 0.95, 0.48], h: [0.20, 0.55, 0.30], K: [0.03, 0.12, 0.06]};
const GHOST_FAR = {G: GHOST.g, g: [0.22, 0.62, 0.32], h: [0.12, 0.34, 0.18], K: GHOST.K};
const SOUL = [['.GGg.', 'GKGKg', 'GGGGg', 'gGGgh', 'g.g.h'], ['.GGg.', 'GKGKg', 'GGGGg', 'gGGgh', '.g.h.']];
const SOULS = {0: 0, 3: 3, 5: 5};      // one for every kill

function souls(cr, x, n, kills, front) {
    const count = SOULS[kills];
    const at = n % LOOP;
    const turned = (at < LOOP / 2 ? at : at * 2 - LOOP / 2) / (LOOP * 1.5) * (kills === 5 ? 6 : 4);
    for (let i = 0; i < count; i++) {
        const a = (i / count + turned) * TAU;
        if ((Math.sin(a) > 0) !== front)
            continue;
        const px = x + 24 + (kills === 5 ? 13 : 11) * Math.cos(a);
        const py = 5 + (kills === 5 ? 4 : 3) * Math.sin(a) + (i % 2);
        drawArt(cr, SOUL[Math.floor(n / 3 + i) % 2], front ? GHOST : GHOST_FAR, Math.round(px) - 2, Math.round(py) - 2,
            {mirrored: front});
    }
}
function staffScene(cr, x, n, kills) {
    souls(cr, x, n, kills, false);
    if (kills === 5) {
        // The skull burns.
        for (let c = -3; c < 10; c++) {
            const foot = 11 - Math.max(0, Math.abs(c - 3) - 3);
            const tall = Math.round((14 - 1.5 * Math.abs(c - 3)) * (0.45 + tongue(c, n)));
            for (let i = 0; i < tall && foot - i >= 0; i++)
                dot(cr, i < tall * 0.5 ? GHOST_FAR.g : GHOST.h, x + 20 + c, foot - i);
        }
    }
    drawMascot(cr, x, poseOf(n), bloodied({prop: 'necroStaff', accent: null}, kills));
    if (kills === 5) {
        // Its eyes stay lit.
        for (const c of [1, 4])
            dot(cr, [0.05, 0.72, 0.24], x + 20 + c, 5, 2, 2);
    }
    souls(cr, x, n, kills, true);
}

const HELMET = PROPS.darkHelmet;
// Without its horns and its crest: those are painted here.
PROPS.protoHelmetBare = {
    ...HELMET, name: 'Dark helmet, 5 kills', frames: undefined,
    art: HELMET.art.map(line => [...line].map((c, i) => 'Bbc'.includes(c) ? '.' : i > 9 && i < 14 && 'Rrq'.includes(c) ? 'k' : c).join('')),
};
const HORN_3 = ['.R....', 'Rr....', 'Rr....', 'Bbr...', '.Bbc..', '..Bbc.', '...Bbc', '....cc'];
const HORN_5 = ['...R....', '..Rr....', '.RRr....', '.Rrq....', 'RBrq....', 'BBbr....', 'BBbbr...', '.BBbbbc.', '..BBbbbc', '...cbbcc', '.....cc.'];
const HORN = {...RED, B: HELMET.colors.B, b: HELMET.colors.b, c: HELMET.colors.c};
function helmetScene(cr, x, n, kills) {
    const pose = poseOf(n);
    if (!kills) {
        drawMascot(cr, x, pose, {prop: 'darkHelmet', accent: null});
        return;
    }
    drawMascot(cr, x, pose, bloodied({prop: 'protoHelmetBare', accent: null}, kills));
    const horn = kills === 5 ? HORN_5 : HORN_3;
    const wide = horn[0].length;
    drawArt(cr, horn, HORN, x + 4 - wide + (kills === 5 ? 1 : 2), 0);
    drawArt(cr, horn, HORN, x + 20 - (kills === 5 ? 1 : 2), 0, {mirrored: true});
    // Its crest is a fire now.
    const reach = kills === 5 ? 6 : 2.5;
    for (let c = Math.ceil(12 - reach); c < 12 + reach; c++) {
        const side = Math.abs(c + 0.5 - 12) / reach;
        const foot = Math.round(kills === 5 ? 10 - side * 5 : 10 - side * 2);
        const tall = Math.round((kills === 5 ? 13 : 11) * (1 - side * 0.75) * (0.45 + 0.8 * tongue(c * 1.4, n)));
        for (let i = 0; i < tall && foot - i >= 0; i++)
            dot(cr, heatColour(4.7 - side * 1.3 - 3.6 * i / tall), x + c, foot - i);
    }
    // And something looks out from under its brow.
    for (const c of [6, 15])
        dot(cr, kills === 5 ? FIRE[3] : BLOOD[0], x + c, 11, 3, 1);
}

// ---- side by side ----------------------------------------------------------

function row(paint, list, apart) {
    return {
        width: apart * list.length, height: BAR_HEIGHT, seconds: LOOP_SECONDS, fps: TICKS,
        draw(cr, t) {
            const n = tickOf(t) % LOOP;
            list.forEach((kills, i) => paint(cr, apart * i + Math.round(apart / 2) - 12, n, kills));
        },
    };
}
const ALL = [0, 1, 2, 3, 4, 5];

export const picks = [
    {id: 'kills-angel-moult', group: 'Fallen angel: kills', name: 'A: it loses its feathers',
        note: 'Feathers fall and pile up at its feet, more with every kill, some of them bloody. After the fifth only the bones of its wings are left.',
        scene: row(moult, ALL, 60)},
    {id: 'kills-angel-burn', group: 'Fallen angel: kills', name: 'B: its wings burn',
        note: 'The tips of its wings start to glow, then the fire eats its way in, and the halo cracks and turns red. After the fifth it has open wings of pure fire.',
        scene: row(burn, ALL, 60)},
    {id: 'kills-angel-storm', group: 'Fallen angel: kills', name: 'C: the dark whirl',
        note: 'The feathers do not fall, they circle it, faster and more with every kill, and the halo goes dark. After the fifth its wings are gone and it stands inside a whirlwind of feathers.',
        scene: row(storm, ALL, 60)},
    {id: 'kills-fifth-feathers', group: 'Fallen angel: the moment of the 5th kill', name: 'A: all feathers at once',
        note: 'It trembles, throws its wings wide open, and every feather flies off at once. They sail down and lie around it. Goes with A.',
        scene: moultMoment},
    {id: 'kills-fifth-fire', group: 'Fallen angel: the moment of the 5th kill', name: 'B: the halo breaks',
        note: 'The halo gets white hot and shatters, red light shoots up, and its wings burst into flames. Goes with B.',
        scene: fireMoment},
    {id: 'kills-sword', group: 'Other looks: kills', only: true, name: 'Sword',
        note: 'After 3 kills the blood runs down the blade. After 5 the whole blade is red, jagged and dripping.',
        scene: row(swordScene, [0, 3, 5], 60)},
    {id: 'kills-souls', group: 'Other looks: kills', only: true, name: 'Necromancer',
        note: 'One soul for every kill circles the skull. After 5 the skull stands in green fire.',
        scene: row(staffScene, [0, 3, 5], 70)},
    {id: 'kills-helmet', group: 'Other looks: kills', only: true, name: 'Dark helmet',
        note: 'After 3 kills its crest starts to burn and the horns have red tips. After 5 the horns are bigger and the whole top is on fire.',
        scene: row(helmetScene, [0, 3, 5], 60)},
];
