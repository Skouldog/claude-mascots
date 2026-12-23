// SPDX-License-Identifier: GPL-3.0-or-later

/* The thunderbolt of Zeus (a shot from afar, see extras.js): he throws it
 * like a spear. Lightning hangs in the air behind it. It sticks in the other
 * one, whose bones light up, and then it goes off: forks to all sides, smoke
 * and burnt ground. A new one falls out of the sky into his hand.
 *
 * Everything is drawn as if he threw to the right. x is measured from the
 * middle of the one that is hit, y from the top of its picture; drawSpear()
 * puts it in its place, and mirrors it.
 */
import Cairo from 'cairo';

import {BODY, PROPS} from './sprites.js';

const WHITE = [1, 1, 1];
const GROUND = BODY.ground;
const MIDDLE = 17;              // the height it flies at

// In seconds: it takes aim for `aims`, sticks for `sticks` before it goes
// off, and `new` later he has another one.
const TIMES = {aims: 0.7, sticks: 0.62, new: 1.0};
const SPEED = 640;

function dot(cr, colour, x, y, w = 1, h = 1, alpha = 1) {
    cr.setSourceRGBA(...colour, alpha);
    cr.rectangle(Math.round(x), Math.round(y), w, h);
    cr.fill();
}

function paintArt(cr, art, colours, x, y) {
    art.forEach((row, r) => {
        for (let c = 0; c < row.length;) {
            const from = c;
            while (++c < row.length && row[c] === row[from])
                ;
            if (colours[row[from]])
                dot(cr, colours[row[from]], x + from, y + r, c - from);
        }
    });
}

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
    paintArt(cr, BONES, {
        k: white ? WHITE : colour.map(v => v * 0.17),
        o: WHITE, s: white ? WHITE : mix(colour, WHITE, 0.45),
    }, x, BODY.top);
}

// The victim while the current is in it: white, bones, white, bones ...
function drawStruck(cr, x, t, colour) {
    const n = Math.floor(t * 15);
    if (n === 0 || n === 3 || n === 7)
        drawBones(cr, x, colour, true);
    else
        drawBones(cr, x + (n % 2 ? 1 : 0), colour);
}

// The thunderbolt in flight, its point to the right.
const SPEAR = Array.from({length: 11}, (_, y) => PROPS.zeus.art.map(row => row[y]).join(''));

// Plans the throw: the rest of what makeShot() returns.
export function planSpear(shot) {
    const random = Math.random;
    const far = shot.distance;
    shot.flight = within(far / SPEED, 0.16, 0.9);
    shot.flies = TIMES.aims;
    shot.takes = shot.flies + shot.flight;
    shot.hits = shot.takes + TIMES.sticks;
    shot.lowers = shot.flies + 0.35;
    shot.gone = [shot.flies, shot.hits + TIMES.new];
    shot.squeezed = true;
    shot.room = 84;
    shot.seconds = shot.hits + 2.3;

    const wake = jagged([-far + 4, MIDDLE - 3], [-10, MIDDLE], 11, 5, random);
    shot.wake = wake.slice(1).map((corner, i) => ({
        blocks: blocksOf([wake[i], corner]), x: corner[0], fades: 0.22 + random() * 0.4,
    }));
    shot.sparks = Array.from({length: Math.min(60, Math.round(far / 7))}, () => ({
        x: -random() * (far - 8), vx: (random() - 0.3) * 40, vy: -10 - random() * 40,
        lives: 0.3 + random() * 0.6,
    }));
    shot.forks = Array.from({length: 9}, (_, i) => {
        const turn = Math.PI * (1.02 + 0.96 * i / 8);
        const long = 28 + random() * 30;
        return blocksOf(jagged([0, MIDDLE], [Math.cos(turn) * long * 1.35,
            MIDDLE + Math.sin(turn) * long * 0.55 + (i % 8 ? 0 : 8)], 7, 4, random));
    });
    shot.arcs = makeArcs(3, 15, 11, random);
    shot.charge = makeArcs(3, 9, 12, random);
    shot.smoke = makeSmoke(14, 28, 1.0, random);
    shot.scorch = makeScorch(40, random);
    shot.falls = blocksOf(jagged([-far + 9, -2], [-far, 12], 5, 3, random));
    return shot;
}

export function drawSpear(cr, shot, px, t) {
    const {way, colour, distance: far} = shot;
    cr.save();
    cr.setAntialias(Cairo.Antialias.NONE);
    cr.translate(Math.round(shot.to[0] * px), Math.round((shot.floor - GROUND) * px));
    cr.scale(way * px, px);

    const since = t - shot.takes;
    const gone = t - shot.hits;
    drawScorch(cr, shot.scorch, 0, gone, 2.3, colour);

    // It crackles in his hand, and later a new one comes down.
    if (t < shot.flies)
        drawArcs(cr, shot.charge, -far - 1, 12, t, colour, part(t, 0.1, 0.5));
    const fresh = t - shot.gone[1];
    if (fresh >= 0 && fresh < 0.25) {
        // (By then he no longer looks to the left: it is in his right hand.)
        cr.save();
        cr.translate(way < 0 ? -28 : 0, 0);
        glowing(cr, shot.falls, colour, 1 - fresh / 0.25, 2);
        cr.restore();
    }

    // Its wake: lightning that hangs in the air and breaks up.
    const flown = part(t, shot.flies, shot.takes);
    if (t >= shot.flies) {
        const passed = x => shot.flies + shot.flight * within(1 + x / far);
        for (const w of shot.wake) {
            const age = (t - passed(w.x)) / w.fades;
            if (age >= 0 && age < 1)
                glowing(cr, w.blocks, colour, (1 - age) * 0.8);
        }
        for (const s of shot.sparks) {
            const age = t - passed(s.x);
            if (age >= 0 && age < s.lives) {
                dot(cr, age < s.lives / 2 ? WHITE : colour, s.x + s.vx * age,
                    Math.min(GROUND - 1, MIDDLE + s.vy * age + 90 * age * age), 1, 1, 1 - age / s.lives / 2);
            }
        }
    }

    // The other one: run through, and lit from inside.
    if (since >= 0 && gone < 0) {
        drawStruck(cr, -BODY.width / 2, since, colour);
        drawArcs(cr, shot.arcs, 0, MIDDLE, t, colour);
    }
    if (t >= shot.flies && gone < 0) {
        const pale = mix(colour, WHITE, 0.5);
        paintArt(cr, SPEAR, Math.floor(t * 30) % 3
            ? {W: WHITE, Y: pale, y: colour, z: colour.map(v => v * 0.7)}
            : {W: WHITE, Y: WHITE, y: pale, z: colour}, -far - 16 + (far + 4) * flown, MIDDLE - 5);
    }

    // It goes off: forks to all sides, and smoke.
    if (gone >= 0 && gone < 0.4) {
        shot.forks.forEach((blocks, i) => {
            if (gone < 0.1 || (gone > 0.15 && (i + Math.floor(gone * 15)) % 2))
                glowing(cr, blocks, colour, 1 - gone / 0.45, gone < 0.1 ? 2 : 1);
        });
    }
    if (gone >= 0)
        drawSmoke(cr, shot.smoke, 0, GROUND, gone);
    // A flash, brightest where it hit.
    const light = since >= 0 && since < 0.06 ? 0.16
        : gone >= 0 ? (gone < 0.07 ? 0.26 : 0.13 * (1 - gone / 0.28)) : 0;
    if (light > 0) {
        for (let wide = 150; wide > 0; wide -= 10)
            dot(cr, mix(colour, WHITE, 0.6), -wide / 2, -8, wide, 48, light / 4);
    }
    cr.restore();
}
