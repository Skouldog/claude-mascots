// SPDX-License-Identifier: GPL-3.0-or-later

/* The fallen angel, and what every death by it does to it.
 *
 * With every mascot that dies by it its wings burn a little more (see
 * levels.js): first only the tips glow, then the fire eats inwards, and its
 * halo cracks and turns red. At the fifth the halo breaks, and from then
 * on it has open wings of fire.
 *
 * sprites.js paints it with fireParts() behind the body and emberParts() in
 * front of it. The fifth is a scene of its own (FIFTH and fifthParts),
 * which extension.js plays over the mascot.
 *
 * All of it is a list of squares: add(x, y, width, height, colour, alpha), in
 * pixels of a 100 % screen. x is measured from the left edge of the body, y
 * from the top of its picture, for a mascot that stands.
 */
const LEFT = 6;                 // the wings begin so far left of the body
const HALF = 12;                // so wide is one wing
const WIDE = 36;
const GROUND = 26;
const TAU = Math.PI * 2;
const RED = [0.90, 0.14, 0.12];
const FIRE = [[0.36, 0.04, 0.07], [0.72, 0.10, 0.08], [0.96, 0.36, 0.10], [1, 0.72, 0.22], [1, 0.95, 0.70]];

// How much room the fire needs at each side of the body, by its level (see
// levels.js).
export const FIRE_ROOM = [6, 12, 12, 12, 12, 18];

const mix = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);
const clamp = v => Math.max(0, Math.min(1, v));

function dot(add, colour, x, y, w = 1, h = 1, alpha = 1) {
    add(Math.round(x), Math.round(y), w, h, colour, alpha);
}

// Chance for a place and a time: 0 to 1, always the same.
function noise(x, y, n = 0) {
    let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(n + 13, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Chance, but always the same: () => 0 to 1.
let seed = 5;
function chance() {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// The feathers that do not burn yet, in the colour of the chat.
const shadesOf = base => ({
    l: base, m: base.map(v => v * 0.5), k: base.map(v => v * 0.3), K: base.map(v => v * 0.18),
});

// How far every pixel of the wings is from their edge.
const depthOf = BOTH => BOTH.map((row, r) => [...row].map((c, x) => {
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
const EMBERS = [0, 2, 5, 9, 14, 22];    // so many embers rise
const LOWER = [0, 0, 0, 1, 2, 3];           // the wings sink to give it room

const EMBER = Array.from({length: 22}, (_, i) => ({
    x: (i % 2 ? -1 : 25) + (chance() - 0.5) * 15,
    every: [20, 15, 24, 12][i % 4],
    offset: Math.floor(chance() * 24),
    from: 12 + chance() * 12,
    phase: chance() * TAU,
}));

// The tongues of a fire along a row of columns: how high it is at c.
function tongue(c, n) {
    const a = Math.sin(c * 1.9 + n * 0.9) * 0.5 + 0.5;
    const b = Math.sin(c * 0.8 - n * 1.25 + 2) * 0.5 + 0.5;
    return 0.2 + 0.5 * a * b + 0.45 * noise(c, 3, Math.floor(n / 2));
}
const heatColour = h => FIRE[Math.max(0, Math.min(FIRE.length - 1, Math.floor(h)))];

function fireWings(add, art, base, n, level) {
    const kills = Math.floor(level);
    const part = level - kills;
    const of = list => list[kills] + ((list[kills + 1] ?? list[kills]) - list[kills]) * part;
    const deep = of(GLOW);
    const high = of(FLAMES);
    const down = Math.round(of(LOWER));
    const {both: BOTH, depth: DEPTH} = art;
    const WINGS = shadesOf(base);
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
                    dot(add, heatColour(beside ? 3.6 - beside * 0.6 - 2.4 * s : 3.9 - 3.2 * s), c - LEFT, foot - i);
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
            // (After the first one only the tips glow.)
            const heat = (kills === 1 && r < 15 ? 0 : deep) - DEPTH[r][c] + (deep ? flicker * 1.1 : 0);
            let colour = WINGS[row[c]];
            if (deep && heat > 0) {
                // The dark lines between the feathers stay darker.
                const line = row[c] === 'K' ? 0.9 : 0;
                colour = heatColour(Math.min(4, 0.9 + heat * (kills >= 5 ? 0.5 : 0.8) - line));
            }
            dot(add, colour, c - LEFT, y);
        }
    });
}

function embers(add, n, kills) {
    for (let i = 0; i < EMBERS[kills]; i++) {
        const e = EMBER[i];
        const s = ((n + e.offset) % e.every) / e.every;
        const y = e.from * (1 - s) - 1;
        const c = FIRE[s < 0.35 ? 4 : s < 0.6 ? 3 : s < 0.85 ? 2 : 1];
        const px = e.x + 2 * Math.sin(e.phase + s * 7);
        dot(add, c, px, y, 1, i % 3 === 0 && s < 0.6 ? 2 : 1);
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
function redHalo(add, art, n, kills) {
    if (kills === 5) {
        const hot = Math.floor(n / 3) % 2;
        const colours = {Y: FIRE[hot ? 4 : 3], o: FIRE[hot ? 3 : 2], r: RED};
        BROKEN.forEach((row, r) => [...row].forEach((letter, c) => {
            if (colours[letter])
                dot(add, colours[letter], 6 + c, r);
        }));
        return;
    }
    const red = [0, 0.15, 0.4, 0.75, 1][kills];
    const hot = {Y: [1, 0.45, 0.30], y: [0.90, 0.14, 0.12], z: [0.70, 0.06, 0.09]};
    const beat = kills >= 4 && Math.floor(n / 3) % 2;
    const {ring: RING, gold: HALO} = art;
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
            dot(add, colour, c - LEFT, r);
        }
    });
}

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

function drawSpread(add, {feathers, arm}, n = 0) {
    for (const side of [-1, 1]) {
        const put = (colour, px, py, h = 1) => {
            if (py >= 0 && py < GROUND)
                dot(add, colour, side < 0 ? 4 - px : 19 + px, py, 1, h);
        };
        for (const [px, py, out, w, i] of feathers) {
            const flicker = noise(i, side, Math.floor(n / 2));
            if (out < 0.7 + 0.3 * flicker)
                put(heatColour(4.6 - 3.6 * out - w * 0.5 + (flicker - 0.5) * 0.8), px, py);
        }
        for (const [px, py] of arm)
            put(FIRE[4], px, py, 2);
    }
}

// What is worked out once from the picture of the wings in sprites.js.
let known = null;
function artOf(prop) {
    if (!known) {
        const both = prop.art.map(row => row.slice(0, HALF) + '.'.repeat(HALF) + row.slice(-HALF));
        known = {
            both,
            depth: depthOf(both),
            ring: prop.art.slice(0, 8).map(row => `${'.'.repeat(HALF)}${row.slice(HALF, 24)}`),
            gold: {Y: prop.colors.Y, y: prop.colors.y, z: prop.colors.z},
        };
    }
    return known;
}

/* The wings and the halo after so many deaths (1 to 5).
 *   prop   the fallen angel in PROPS
 *   base   the sheen on its feathers: the colour of the chat
 *   n      counts up, for the fire
 */
export function fireParts(add, prop, base, n, kills) {
    const art = artOf(prop);
    if (kills >= 5)
        drawSpread(add, HALF_OPEN, n);
    else
        fireWings(add, art, base, n, kills);
    redHalo(add, art, n, Math.min(5, kills));
}

export function emberParts(add, n, kills) {
    embers(add, n, Math.min(5, kills));
}

// ---- the fifth death ---------------------------------------------------------

/* The halo gets white hot and breaks, red light shoots up, fire runs off
 * along the ground, and the wings open and are all fire. In seconds:
 *   breaks   the halo
 *   folds    the wings come down a little, and stay like that
 *   room     so many pixels to each side of the body are needed
 */
export const FIFTH = {breaks: 0.75, folds: 1.8, seconds: 2.7, room: 64};

const SHARDS = Array.from({length: 16}, (_, i) => ({
    x: 6 + i * 0.8, vx: (chance() - 0.5) * 150, vy: -8 - chance() * 45, big: i % 3 === 0,
}));
const SPARKS = Array.from({length: 46}, (_, i) => ({
    x: 12 + (i % 2 ? -1 : 1) * (4 + chance() * 34), y: 6 + chance() * 18,
    vx: (chance() - 0.5) * 34, rise: 10 + chance() * 26, born: chance() * 0.9, lives: 0.5 + chance() * 0.7,
}));

// How it stands meanwhile.
export function fifthPose(t) {
    return t >= FIFTH.breaks && t < FIFTH.folds
        ? {frame: 'armsUp', lift: 2} : {frame: 'stand', lift: 0};
}

/* What is behind its body t seconds after it, and what is in front of
 * it (`front`).
 */
export function fifthParts(add, prop, base, t, front) {
    const art = artOf(prop);
    const n = Math.floor(t * 9);
    const quick = Math.floor(t * 15);
    const u = t - FIFTH.breaks;
    const open = FIFTH.folds - FIFTH.breaks;
    if (!front) {
        // Red light stands over it, from the ground up.
        if (u >= 0 && u < 0.7) {
            const s = (1 - u / 0.7) ** 1.2;
            for (const [wide, strength] of [[46, 0.16], [30, 0.28], [14, 0.5]])
                dot(add, [0.95, 0.10, 0.10], 12 - wide / 2, 0, wide, GROUND, strength * s);
        }
        if (u < 0)
            fireWings(add, art, base, n, 4);
        else if (u < 0.08 || u >= open && u < open + 0.1)
            drawSpread(add, HALF_OPEN, quick);
        else if (u < open)
            drawSpread(add, OPEN, quick);
        else
            drawSpread(add, HALF_OPEN, n);

        if (u < 0) {
            // The halo gets hotter and hotter, and shakes.
            const s = clamp((t - 0.25) / 0.4);
            const aside = s > 0 ? Math.floor(t * 24) % 2 : 0;
            redHalo((x, ...rest) => add(x + aside, ...rest), art, n, 4);
            art.ring.forEach((line, r) => [...line].forEach((letter, c) => {
                if (s > 0 && art.gold[letter])
                    dot(add, [1, 0.95, 0.8], c - LEFT + aside, r, 1, 1, s);
            }));
        } else if (u > open) {
            redHalo(add, art, n, 5);
        }
        return;
    }

    if (u < 0) {
        embers(add, n, 4);
        return;
    }
    if (u < 0.1) {
        const wide = 16 + Math.round(u * 160);
        dot(add, [1, 0.97, 0.88], 12 - wide / 2, 3, wide, 2);
        dot(add, [1, 0.97, 0.88], 12 - wide / 4, 1, wide / 2, 6);
    }
    // What is left of the halo flies off,
    for (const p of SHARDS) {
        const y = 4 + p.vy * u + 110 * u * u;
        if (y < GROUND)
            dot(add, FIRE[u < 0.2 ? 4 : u < 0.4 ? 3 : 2], p.x + p.vx * u, y, p.big ? 3 : 2, 1);
    }
    // a wave of fire runs off along the ground,
    if (u < 0.6) {
        const s = u / 0.6;
        const out = 12 + 58 * (1 - (1 - s) ** 2);
        for (const side of [-1, 1]) {
            for (let i = 0; i < 16; i++) {
                const tall = Math.round((1 - s) * (8 - i * 0.4) * (0.4 + noise(i, side, quick)));
                for (let k = 0; k < tall; k++)
                    dot(add, heatColour(4 - i * 0.12 - 3 * k / tall), 12 + side * (out - i), GROUND - k);
            }
        }
    }
    // and sparks rise.
    for (const p of SPARKS) {
        const age = u - p.born;
        if (age < 0 || age > p.lives)
            continue;
        const s = age / p.lives;
        dot(add, FIRE[s < 0.4 ? 4 : s < 0.65 ? 3 : s < 0.85 ? 2 : 1], p.x + p.vx * age, p.y - p.rise * age);
    }
    if (u > open)
        embers(add, n, 5);
}
