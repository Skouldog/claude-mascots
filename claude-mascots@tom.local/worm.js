// SPDX-License-Identifier: GPL-3.0-or-later

/* The sandworm of the desert nomad (a shot from afar, see extras.js): a bow
 * wave of sand races along the bar, the worm leaps out of it like a whale,
 * comes down on the other one and is gone in the ground.
 *
 * Everything is drawn as if it came from the left. x is measured from the
 * middle of the one that is hit, y from the top of its picture; drawWorm()
 * puts it in its place, and mirrors it.
 */
import Cairo from 'cairo';

import {BODY} from './sprites.js';

const GROUND = BODY.ground;
const BAR_HEIGHT = 32;
const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));
const mod = (a, b) => ((a % b) + b) % b;

const speck = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
};

const SAND_FLOOR = GROUND + 2;      // the sand lies down to here; nothing is below it

// Pixels are put on a sheet first, and what is next to each other in one
// colour is painted in one go: a big worm is then a few hundred rectangles.
class Sheet {
    // It begins at x = `left`, which can be below 0.
    constructor(left, width) {
        this.left = left;
        this.width = width;
        this.cells = new Array(width * BAR_HEIGHT);
    }

    put(colour, x, y, w = 1, h = 1) {
        x = Math.round(x) - this.left;
        y = Math.round(y);
        for (let r = Math.max(0, y); r < Math.min(SAND_FLOOR, y + h); r++) {
            for (let c = Math.max(0, x); c < Math.min(this.width, x + w); c++)
                this.cells[r * this.width + c] = colour;
        }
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
                cr.rectangle(this.left + x, y, w, 1);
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

// ---- the hunt -------------------------------------------------------------------

const LONG = 150;               // the worm, in pixels
const FAST = 215;               // pixels in a second, while it leaps
const STARTS = 0.35;            // seconds until the sand begins to move
const REACH = 44;               // half as wide is its leap, if there is room

// Plans the hunt: the rest of what makeShot() returns.
export function planWorm(shot) {
    const random = Math.random;
    const far = shot.distance;
    // (It leaps shorter if the two stand close to each other.)
    const reach = within((far - 14) / 2, 22, REACH);
    const path = leapPath(6 - reach, reach, 16.5, 9);
    const out = path[0][0];
    const from = Math.min(out, -far + 10);
    const leaps = STARTS + within((out - from) / 130, 0.35, 1.9);
    // It bites when its mouth has come this far.
    const bites = leaps + path.findIndex(([x]) => x >= -12) / 2 / FAST;
    const over = leaps + (path.length / 2 + LONG) / FAST;
    const waveAt = t => from + (out - from) * within((t - STARTS) / (leaps - STARTS)) ** 1.35;

    const spray = [];
    for (let t = STARTS; t < leaps; t += 0.011) {
        const strong = within((t - STARTS) / 0.6, 0.25);
        spray.push(...fling(random, 1, {from: t, x: [waveAt(t) - 2, waveAt(t) + 9], y: GROUND - 5 * strong,
            vx: [-70, 45], vy: [-95 * strong, -20], colours: GRAINS, big: 0.3, stays: [0, 0.5]}));
    }
    Object.assign(shot, {
        path, start: from, out, leaps, bites, over, waveAt,
        sand: [
            ...spray,
            ...fling(random, 46, {from: leaps, over: 0.2, x: [out - 8, out + 14], y: GROUND - 3, vx: [-80, 60],
                vy: [-130, -40], colours: GRAINS, stays: [0.3, 1.5]}),
            // It runs off its back while it is in the air.
            ...fling(random, 60, {from: leaps + 0.15, over: over - leaps - 0.35, x: [out + 6, -8], y: [10, 18],
                vx: [0, 40], vy: [0, 20], colours: GRAINS, big: 0.15, stays: [0, 0.5]}),
            ...fling(random, 44, {from: bites, over: 0.25, x: [-10, 12], y: GROUND - 3, vx: [-70, 80],
                vy: [-120, -30], colours: GRAINS, stays: [0.3, 1.2]}),
            ...fling(random, 24, {from: over - 0.12, over: 0.12, x: [-8, 8], y: GROUND - 3, vx: [-50, 50],
                vy: [-110, -40], colours: GRAINS, stays: [0.3, 0.9]}),
        ],
        blood: fling(random, 60, {from: bites - 0.02, over: 0.22, x: [-9, 11], y: [GROUND - 9, GROUND - 3],
            vx: [-95, 110], vy: [-125, -15], colours: BLOOD, big: 0.4, stays: [0.8, 1.6]}),
        flies: STARTS + 0.1,
        hits: bites,
        lowers: bites,
        squeezed: true,
        room: 100,
        seconds: over + 1.3,
    });
    return shot;
}

export function drawWorm(cr, shot, px, t) {
    const {path, out, leaps, bites, over, start: from} = shot;
    const left = Math.floor(Math.min(from, out)) - 60;
    const front = new Sheet(left, 100 - left);

    const head = (t - leaps) * FAST;
    if (head > 0 && t < over)
        drawWormLeap(front, path, head, LONG, 8.5, 1, t > bites - 0.05 ? 0.7 : 0);

    // The wave, steep in front, and the furrow it leaves.
    const x = shot.waveAt(t);
    const strong = within((t - STARTS) / 0.6) * (1 - within((t - leaps - 0.1) / 0.5));
    const calm = 1 - within((t - leaps) / 0.8);
    if (t > STARTS && calm > 0) {
        for (let k = from; k < x - 6; k += 9) {
            const age = (x - k) / 90;
            if (age < 1.35)
                drawHeap(front, k + 3 * speck(k, 3), 7, 2.4 * calm * (1 - within(age - 0.35)), {seed: k});
        }
        drawHeap(front, x, 24, 9.5 * strong, {lean: 0.45, seed: 2, slide: -x * 0.8});
        drawHeap(front, x + 13, 11, 4 * strong, {lean: 0.3, seed: 7, slide: -x});
    }
    // Where it comes out and where it goes in.
    const fades = 1 - within((t - shot.seconds + 0.6) / 0.6);
    if (t > leaps) {
        drawHeap(front, out + 4, 20, 4 * within((t - leaps) / 0.1) *
            (1 - 0.6 * within((t - over + 0.3) / 0.5)) * fades, {seed: 6});
    }
    if (t > bites - 0.05) {
        drawHeap(front, 0, 22, 4.4 * within((t - bites + 0.05) / 0.12) *
            (1 - 0.5 * within((t - over) / 0.5)) * fades, {seed: 8, red: 0.85});
    }
    drawTremble(front, 0, 22, t < bites ? within((t - bites + 1.1) / 0.6) : 0, t);
    drawBits(front, shot.sand, t);
    drawBits(front, shot.blood, t);

    cr.save();
    cr.translate(Math.round(shot.to[0] * px), Math.round((shot.floor - GROUND) * px));
    cr.scale(shot.way * px, px);
    front.paint(cr);
    cr.restore();
}
