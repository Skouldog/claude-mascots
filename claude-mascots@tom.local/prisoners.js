// SPDX-License-Identifier: GPL-3.0-or-later

/* The people of the bone king, the raven king, the fallen king and the golden
 * king, and blood on what holds the others.
 *
 * They are captives like those in captives.js: the usual mascot with wounds,
 * nothing is worn, the face stays free. What holds them:
 *
 *   caged     ribs that grew out of the ground. They close whenever it throws
 *             itself against them.
 *   prey      ravens. Two of them pull its arms apart, one pecks.
 *   pierced   the swords that went through it, and a chain.
 *   gilded    its legs are gold already, and the gold rises.
 *
 * (See captives.js for how they fight.) On all of them there is blood: pose.gore,
 * 0 to 5, is how many have died here before.
 */
import {beat, captive, fights, held} from './captives.js';
import {raw} from './gore.js';
import {BLOOD, noise, palette, within} from './painter.js';
import {blade, limb, line} from './strokes.js';

const STAINS = [
    [2, 5, 0], [3, 5, 1], [4, 4, 0], [5, 4, 0], [6, 4, 1], [7, 4, 0], [9, 2, 1], [9, 1, 0],
    [3, 6, 2], [0, 4, 0], [8, 1, 2], [2, 7, 1], [11, 4, 1], [5, 1, 1], [8, 5, 0],
];
const SIDE = 13;                // so much room there is to each side of its body
const wounded = costume => captive({
    left: SIDE, right: SIDE, tone: [0, 0, 0], dim: () => 0, stains: STAINS,
    drips: [{col: 0, half: 1, every: 24, offset: 3}, {col: 5, half: 0, every: 31, offset: 14}], puddle: [[4, 15]],
    ...costume,
});
// Paints on the costume like on everything else here.
const on = (c, to, alpha = 1) => (colour, x, y, w = 1, h = 1, a = 1) => c.dot(colour, x, y, w, h, a * alpha, to);
// How much of what holds it is red.
const RED = [0, 0.13, 0.24, 0.36, 0.5, 0.64];
const goreOf = c => within(Math.round(c.pose.gore ?? 0), 0, 5);
const isRed = (x, y, red) => noise(x >> 1, y >> 1, 61) < red;
const redAt = (x, y) => BLOOD[noise(x, y, 62) < 0.34 ? 1 : 2];
const bled = (c, x, y, colour, near = 1) => (isRed(x, y, RED[goreOf(c)] * near) ? redAt(x, y) : colour);

// ---- the bone king: in the ribs -----------------------------------------------------

export const BONE = palette({I: '#ece4cc', i: '#c4b795', j: '#8f8268', J: '#574d42', k: '#15110f', G: '#45e08f',
    g: '#1f7d50'});
export const bone = (m, u, lit) => (lit > 0.25 ? BONE.I : lit > -0.35 ? BONE.i : BONE.j);
const caged = wounded({
    fight: {
        aside: [0, -1, -2, -2, 0, 1, 2, 2, 0, -2, 2, -2, 2, 0, 0, -1, -2, 0, 1, 2, 0, 0, 0, 0],
        up: '001100110011110010010000',
        does: 'sAAAsBBBsABABssAAsBBsddd',
        shut: '...x...x..x.x.......xxx.',
    },
    behind(c) {
        if (!held(c))
            return;
        // Behind it is the spine they grew from.
        const paint = (colour, x, y) => c.dot(bled(c, x, y, colour), x, y, 1, 1, 1 - c.loose, 'ground');
        const tight = c.calls ? 1 : fights(c) && Math.abs(c.aside) > 1 ? 1 : 0;
        for (const side of [-1, 1]) {
            const x = v => 12 + side * (v - tight * 1.2);
            limb(paint, [[x(9), 27], [x(15), 21], [x(15.5), 12], [x(11), 4], [x(5), 1]], u => 2.8 - u * 2, bone);
            limb(paint, [[x(15), 27], [x(20.5), 21], [x(21.5), 13], [x(18), 6]], u => 2.8 - u * 2, bone);
        }
    },
    front(c) {
        if (!held(c))
            return;
        const paint = (colour, x, y) => c.dot(bled(c, x, y, colour, 1.2), x, y, 1, 1, 1 - c.loose, 'ground');
        const push = fights(c) ? c.aside : 0;
        const tight = c.calls ? 2 : fights(c) ? Math.abs(push) : 0;
        for (const side of [-1, 1]) {
            const x = v => 12 + side * v;
            // (The ribs give way a little where it throws itself.)
            const out = side * push > 0 ? 1 : 0;
            limb(paint, [[x(16 + out), 17], [x(12 + out), 17.5], [x(7.5), 18.5], [x(4 - tight * 0.8), 19.6]],
                u => 2.6 - u * 1.4, bone);
            limb(paint, [[x(18 + out), 22], [x(13 + out), 22.6], [x(7), 23.4], [x(2.6 - tight * 0.8), 24.2]],
                u => 2.6 - u * 1.4, bone);
            // Its tips dig in.
            c.dot(BLOOD[0], x(4 - tight * 0.8) - (side < 0 ? 0 : 1), 20, 1, 2 + tight);
            c.dot(BLOOD[1], x(6), 20, 1, 2);
        }
    },
});

// ---- the raven king: prey -----------------------------------------------------------

export const CROW = palette({L: '#9a8fd6', l: '#5d528f', p: '#362e5c', k: '#1f1a35', F: '#c8b98a', f: '#7d7050',
    E: '#ffffff', r: '#cc0f17'});
// Small ravens, to the right. Their wings: up, level, down.
const CROWS = [
    ['L.........', 'lL...pp...', 'plL.pkkEF.', '.plLpkkkkF', '..pkkkkp..', 'lppkkpp...', 'l...f.....'],
    ['.....pp...', '....pkkEF.', 'LLLlpkkkkF', '.lllpkkp..', 'lppkkpp...', 'l...f.....'],
    ['.....pp...', '....pkkEF.', '...pkkkkkF', '.lpllkkp..', 'lpllpkp...', '..lLp.....', '..L.......'],
];
/* A small raven at x, y (its middle). way: where it looks; n: which picture (0
 * to 3); prey: what it has in its beak. */
export function crow(dot, x, y, way, n, {alpha = 1, prey = null, red = 0} = {}) {
    const rows = CROWS[[0, 1, 2, 1][((n % 4) + 4) % 4]];
    const top = Math.round(y) - (rows[0][0] === 'L' ? 4 : 2), left = Math.round(x) - 5;
    rows.forEach((row, r) => {
        for (let i = 0; i < row.length; i++) {
            const colour = CROW[row[i]];
            if (colour)
                dot(red && noise(i, r, 63) < red ? raw(colour, BLOOD[1]) : colour, left + (way > 0 ? i : 9 - i), top + r, 1,
                    1, alpha);
        }
    });
    if (prey) {
        const at = left + (way > 0 ? 10 : -2);
        dot(prey, at, y, 2, 2, alpha);
        dot(BLOOD[0], at + (way > 0 ? 0 : 1), y + 2, 1, 1, alpha);
    }
}
const prey = wounded({
    // (So far out are the tips of their wings when they pull.)
    left: 17, right: 17,
    fight: {
        aside: [0, -2, -3, -2, -3, 0, 2, 3, 2, 3, 1, -1, 1, -2, -3, -1, 2, 3, 1, 0, 0, 0, 0, 0],
        up: '012212221010122012100000',
        does: 'sAAAAsBBBBabaAAsBBsddddd',
        shut: '..x.x..x.x....x..x..xx..',
    },
    behind(c) {
        if (!held(c))
            return;
        // Feathers lie around it.
        for (let i = 0; i < 9; i++)
            c.dot(CROW[i % 2 ? 'l' : 'p'], -10 + i * 5 + noise(i, 64) * 3, 25, 2 + i % 2, 1, 1 - c.loose, 'ground');
    },
    front(c) {
        if (!held(c))
            return;
        const red = 0.05 * (c.pose.gore ?? 0);
        const flap = c.lively ? c.step : 1;
        const dot = on(c, 'ground', 1 - c.loose);
        const a = c.aside;
        // (Once it is free they fly off.)
        const far = c.loose * 12;
        // They pull to the left and to the right, and never at the same time.
        const pull = [Math.min(0, -a) - (c.step % 4 < 2 ? 0 : 1), Math.max(0, -a) + (c.step % 4 < 2 ? 1 : 0)];
        const hand = [c.where.left ?? 0, c.where.hand ?? 0];
        crow(dot, -9 + pull[0] + a * 0.4, 12 + hand[0] - far, 1, flap, {red});
        crow(dot, 32 + pull[1] + a * 0.4, 12 + hand[1] - far, -1, flap + 2, {red});
        // The skin they have hold of.
        if (!c.loose) {
            line(-3 + pull[0] + a * 0.4, 13 + hand[0], 1 + a, 15 + hand[0], (x, y) => dot(BLOOD[1], x, y));
            line(26 + pull[1] + a * 0.4, 13 + hand[1], 22 + a, 15 + hand[1], (x, y) => dot(BLOOD[1], x, y));
        }
        // The third one is on its head, and pecks.
        const pecks = c.lively && c.step % 6 < 2;
        crow(on(c, 'head', 1 - c.loose), 12 + (pecks ? 2 : 0), (pecks ? 5 : 3) - far, c.step % 24 < 12 ? 1 : -1,
            pecks ? 2 : c.step >> 1, {red});
        if (pecks) {
            for (let i = 0; i < 3; i++)
                c.dot(BLOOD[i % 2], 14 + (c.step % 24 < 12 ? 3 : -6) + i * 2, 6 - (c.step % 6) * 2 + i % 2, 1, 1);
        }
        c.dot(BLOOD[0], 14, 8, 4, 2);
        c.dot(BLOOD[1], 16, 10, 1, 3);
    },
});

// ---- the fallen king: pierced ---------------------------------------------------------

export const STEEL = palette({M: '#dcd9d4', m: '#a09c9a', n: '#66615f', N: '#3a3736', Y: '#c9a964', y: '#8f7340',
    z: '#5f4a2c', u: '#8d5236', V: '#8f2733', v: '#5c1823', d: '#350f19'});
/* A sword from its point to its hilt; long: with everything. rust: how much
 * of it is blood. */
export function sword(dot, px, py, hx, hy, {wide = 3.4, rust = 0, broken = false, seed = 1, red = null} = {}) {
    const long = Math.hypot(hx - px, hy - py) || 1;
    const [ux, uy] = [(hx - px) / long, (hy - py) / long];
    const g = [hx - ux * 6, hy - uy * 6];
    blade((colour, x, y) => dot(colour, x, y), g[0], g[1], px, py, wide, (q, u, x, y) => {
        if (broken && u > 0.8 + 0.12 * q)
            return null;
        const wet = noise(x, y, seed + 65) < rust * (0.4 + u);
        const steel = q < -0.15 ? STEEL.M : q < 0.35 ? STEEL.m : STEEL.n;
        return wet ? raw(steel, BLOOD[q < 0 ? 0 : 1]) : steel;
    }, broken ? 0.85 : 0.6);
    for (let i = -3; i <= 3; i++)
        dot(Math.abs(i) === 3 ? STEEL.z : i < 0 ? STEEL.Y : STEEL.y, Math.round(g[0] - uy * i), Math.round(g[1] + ux * i));
    line(g[0] + ux, g[1] + uy, hx, hy, (x, y, k) => dot(k > 0.85 ? red ?? STEEL.Y : STEEL.u, x, y));
}
const pierced = wounded({
    fight: {
        aside: [0, -1, -2, -2, -1, -2, 0, 1, 1, 2, 2, 1, 2, 0, 0, -1, 1, -1, 1, 0, 0, 0, 0, 0],
        up: '000110010001101000000000',
        does: 'sAAAAAsBBBBBBsddABABdddd',
        shut: '...x.x...x..x.xx....xxx.',
    },
    behind(c) {
        if (!held(c))
            return;
        // They came from behind: their hilts stand out of its back.
        const rust = 0.25 + 0.12 * (c.pose.gore ?? 0);
        const dot = on(c, 'floor', 1 - c.loose);
        sword(dot, 12, 20, -10, 3, {rust, seed: 2, red: c.base});
        sword(dot, 12, 19, 34, 5, {rust, seed: 3, red: c.base});
        // The chain, to the sword in the ground.
        const still = on(c, 'ground', 1 - c.loose);
        sword(still, 34, 30, 32, 10, {rust, seed: 4, red: c.base});
        limb((_c, x, y) => still((x + y) % 3 === 0 ? STEEL.M : (x + y) % 3 === 1 ? STEEL.n : STEEL.N, x, y),
            [[31, 17], [27, fights(c) && c.aside < 0 ? 18 : 22], [22 + c.aside, 17]], () => 1, () => STEEL.m);
    },
    front(c) {
        if (!held(c))
            return;
        // ... and out of its belly. One went in from above.
        const dot = on(c, 'floor', 1 - c.loose);
        const head = on(c, 'head', 1 - c.loose);
        blade((colour, x, y) => y < 9 && head(colour, x, y), 13, 2, 11.5, 13, 3.4, q => (q < 0 ? STEEL.M : STEEL.m));
        head(STEEL.Y, 10, 2, 6, 1);
        head(STEEL.y, 10, 3, 6, 1);
        head(STEEL.u, 13, 0, 1, 2);
        c.dot(BLOOD[0], 9, 8, 5, 1);
        c.dot(BLOOD[1], 9, 9, 1, 3 + (c.step >> 3) % 3);
        c.dot(BLOOD[1], 13, 9, 1, 2);
        blade(dot, 8, 18, 1, 24, 3, (q, u) => (u < 0.5 ? BLOOD[q < 0 ? 0 : 1] : q < 0 ? STEEL.M : STEEL.m));
        blade(dot, 15, 18, 22, 23, 3, (q, u) => (u < 0.6 ? BLOOD[q < 0 ? 0 : 1] : q < 0 ? STEEL.M : STEEL.m));
        for (const [x, y, h] of [[7, 19, 4], [9, 18, 2], [15, 19, 5], [17, 19, 3]])
            c.dot(BLOOD[h % 2], x, y, 1, h, 1, 'floor');
        // A ring around its neck.
        for (let x = 4; x < 20; x++)
            c.dot(x % 3 ? STEEL.n : STEEL.M, x, 17, 1, 1);
    },
});

// ---- the golden king: touched ---------------------------------------------------------

export const GOLD = palette({W: '#fff6d0', Y: '#ffdd6b', G: '#eeb02f', O: '#bd7c1a', o: '#875112', D: '#51300d'});
export const goldAt = (x, y, t = 0) => {
    const v = 0.42 + (x - 12) * 0.028 + (y - 15) * 0.03 + (noise(x >> 1, y >> 1, 66) - 0.5) * 0.22;
    const s = (x + y * 0.6 - t * 26) % 70;
    return s > -3 && s < 0 ? GOLD.W : v < 0.18 ? GOLD.W : v < 0.4 ? GOLD.Y : v < 0.66 ? GOLD.G : v < 0.84 ? GOLD.O : GOLD.o;
};
const RISES = [0, 0, 1, 2, 3, 4, 3, 1, 0, 1, 2, 3, 4, 5, 4, 2, 1, 0, 1, 2, 3, 3, 2, 1];
const gilded = wounded({
    fight: {
        aside: [0, -1, -2, -1, -2, 0, 1, 2, 1, 2, 1, 0, -1, 1, -1, -2, 0, 2, 1, 0, 0, 0, 0, 0],
        up: '000000000000000000000000',
        does: 'sAAAAsBBBBBssABAAsBBssss',
        shut: '..x.x..x.x..x..x....xx..',
    },
    behind(c) {
        if (!held(c))
            return;
        // The gold it stands in. It is not firm yet.
        const dot = on(c, 'ground', 1 - c.loose);
        for (let x = -9; x < 33; x++) {
            const edge = 21 - Math.abs(x - 12);
            const high = edge > 13 ? 3 : edge > 7 ? 2 : 1;
            for (let k = 0; k < high; k++)
                dot(bled(c, x, 25 - k, k === high - 1 ? GOLD.Y : k ? GOLD.G : GOLD.O, 0.8), x, 25 - k);
        }
        // (Coins lie around.)
        for (const [x, y] of [[-11, 24], [-7, 22], [30, 22], [34, 24]]) {
            dot(GOLD.Y, x, y, 4, 1);
            dot(GOLD.o, x, y + 1, 4, 1);
        }
    },
    front(c) {
        if (!held(c))
            return;
        const rise = c.calls ? 5 + (c.step >> 2) % 2 : fights(c) ? RISES[beat(c)] : 1;
        const t = c.lively ? c.t : 0;
        c.rows.forEach((row, r) => {
            for (let x = 0; x < 24; x++) {
                if ((row[x >> 1] ?? '.') === '.')
                    continue;
                for (const y of [8 + r * 2, 9 + r * 2]) {
                    // It runs up on it in tongues.
                    const at = 20.5 - rise - 2.6 * noise(x >> 1, 67) - (x > 19 ? 4 : 0) + (x < 4 ? 3 : 0);
                    if (y < at - 1)
                        continue;
                    if (row[x >> 1] === 'e')
                        continue;
                    const colour = y < at ? BLOOD[noise(x, 68) < 0.5 ? 0 : 1] : y < at + 1 ? GOLD.W : goldAt(x, y, t);
                    c.dot(y < at + 1 ? colour : bled(c, x, y, colour, 0.8), x, y, 1, 1, 1 - c.loose, 'floor');
                }
            }
        });
        // It drips off its arm.
        const n = (c.step + 5) % 14;
        if (n < 9 && c.lively)
            c.dot(GOLD.Y, 22, Math.min(24, 17 + n * n * 0.14), 1, 2, 1 - c.loose, 'floor');
    },
});

// ---- all of them ------------------------------------------------------------------------

export const PRISONERS = {caged, prey, pierced, gilded};

/* Blood on what holds the captives of the fire king and the ice king: whatever
 * their costume lays over the picture gets it, except around the eyes.
 */
const BY_THE_EYES = (x, y) => y > 9 && y < 17 && x > 3 && x < 20;
const stained = new WeakMap();          // sheet -> for every gore, the red squares on it
function redOn(sheet, gore) {
    if (!stained.has(sheet))
        stained.set(sheet, []);
    const known = stained.get(sheet);
    if (!known[gore]) {
        const seen = new Map();
        for (const [, spots] of sheet) {
            for (let i = 0; i < spots.length; i += 4) {
                for (let x = spots[i]; x < spots[i] + spots[i + 2]; x++) {
                    for (let y = spots[i + 1]; y < spots[i + 1] + spots[i + 3]; y++) {
                        if (!BY_THE_EYES(x, y) && isRed(x, y, RED[gore] * 0.8))
                            seen.set(x * 100 + y, [x, y, redAt(x, y)]);
                    }
                }
            }
        }
        known[gore] = [...seen.values()];
    }
    return known[gore];
}
export function bloody(costume) {
    const wrap = paints => c => {
        const gore = goreOf(c);
        if (!gore || !held(c))
            return paints(c);
        const layer = (sheet, ink, how = {}) => {
            c.layer(sheet, ink, how);
            const {x = 0, y = 0, alpha = 1, to = 'head'} = how;
            if (alpha > 0.6)
                redOn(sheet, gore).forEach(([a, b, red]) => c.dot(red, a + x, b + y, 1, 1, alpha, to));
        };
        return paints(new Proxy(c, {get: (of, key) => (key === 'layer' ? layer : of[key])}));
    };
    return {...costume, behind: wrap(costume.behind), front: wrap(costume.front)};
}
