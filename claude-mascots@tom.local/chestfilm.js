// SPDX-License-Identifier: GPL-3.0-or-later

/* What you see when a chest is opened, and the plaque with the kills of a
 * legendary look (at the end).
 *
 * The chest shakes, the lid goes up, looks run
 * by on a chain, slower and slower, and the one that was in the chest stops
 * over it. A legendary one gets a longer end.
 *
 * It only shows what was settled before (see chests.js): nothing here decides
 * anything. The looks that run by come with the same chances as the ones in
 * the chests, so nothing looks nearer than it was.
 *
 * All sizes are in pixels of a 100 % top bar; whoever draws scales it up.
 */
import Cairo from 'cairo';

import {IN_CHESTS, TIERS, rollTier} from './chests.js';
import {hex, noise, palette} from './painter.js';
import {SHADOW_BIRD} from './ravens.js';
import {BODY, MASCOT_COLORS, PROPS, bodyLeft, canvasSize, drawSprite} from './sprites.js';

export const FILM = {width: 240, height: 128};

const {width: W, height: H} = FILM;
const TICKS = 1000 / 110;           // the mascots move so many times a second
const MIDDLE = W / 2;
const GROUND = 120;                 // the chest stands here
const STEP = 58;                    // from one look on the chain to the next
const COUNT = 34;                   // so many looks are on it
const AT = COUNT - 3;               // and this one is the one in the chest
const OPENS = 1;                    // seconds until the lid goes up,
const STARTS = 1.5;                 // until the chain runs,
const RUNS = 4.6;                   // and how long it does
const STOPS = STARTS + RUNS;
const STRIKES = 1.5;                // a legendary one: seconds in the dark before it is there
const ENDS = {normal: 3.2, legendary: 6.2};

const C = palette({
    k: '#0d0c13', K: '#17151f', w: '#2b2433', W: '#3b3044', v: '#1e1926', M: '#aab3c6', m: '#6f7890',
    n: '#454c62', N: '#2a2f40', I: '#efe6cc', i: '#bcae8e', j: '#7f725c',
});
const BAR = hex('#131313');
const FLOOR = hex('#1b1a21');
const SKULL = [
    '..IIIIIIi..', '.IIIIIIIii.', 'IIIIIIIIiij', 'IkkkIIkkkij', 'IkkkIIkkkij', 'IkkkIiKkkij', '.IIIkkIiij.', '..IkIkIkj..',
];
const JAW = ['..IkIkIkj..', '..IIIiiij..', '...IIiij...'];
// A small one, for the plaque with the kills.
const SMALL_SKULL = ['.IIIIi.', 'IIIIIij', 'IkkIkkj', 'IkkIkkj', '.IIkIj.', '..IkI..'];

const smooth = s => (s <= 0 ? 0 : s >= 1 ? 1 : s * s * (3 - 2 * s));
const paler = (colour, k) => colour.map(v => v + (1 - v) * k);

function dot(cr, colour, x, y, w = 1, h = 1, alpha = 1) {
    cr.setSourceRGBA(...colour, Math.max(0, Math.min(1, alpha)));
    cr.rectangle(Math.round(x), Math.round(y), w, h);
    cr.fill();
}
function drawArt(cr, rows, x, y) {
    rows.forEach((row, r) => [...row].forEach((letter, i) => {
        if (C[letter])
            dot(cr, C[letter], x + i, y + r);
    }));
}

// Paints `draw` as if through glass.
function faded(cr, alpha, draw) {
    if (alpha <= 0)
        return;
    cr.save();
    if (alpha < 1)
        cr.pushGroup();
    draw();
    if (alpha < 1) {
        cr.popGroupToSource();
        cr.paintWithAlpha(alpha);
    }
    cr.restore();
}

// A mascot with this look; x: the middle of its body, y: its top edge.
function figure(cr, name, x, y, step, zoom = 1, works = false) {
    const design = {prop: name, accent: null};
    const size = canvasSize(design);
    const n = Math.floor(step);
    cr.save();
    cr.translate(x, y);
    cr.scale(zoom, zoom);
    cr.translate(-BODY.width / 2 - bodyLeft(design), 28 - size.height);
    drawSprite(cr, size.width, size.height, {
        frame: works ? (Math.floor(n / 4) % 2 ? 'workB' : 'workA') : 'stand',
        lift: 0, eyesClosed: n % 37 > 34, look: 0, twinkle: works && Math.floor(n / 3) % 2 === 1,
        time: n, spin: works ? n * 2.4 : n, busy: works,
    }, MASCOT_COLORS, design);
    cr.restore();
}

function chain(cr, y, shift) {
    for (let x = -8 - ((shift % 8) + 8) % 8; x < W + 8; x += 8) {
        dot(cr, C.m, x, y, 5, 1);
        dot(cr, C.n, x, y + 2, 5, 1);
        dot(cr, C.m, x, y + 1);
        dot(cr, C.n, x + 4, y + 1);
        dot(cr, C.M, x + 5, y + 1, 3, 1);
        dot(cr, C.M, x + 1, y);
    }
}

function rays(cr, colour, x, y, turn, alpha) {
    const long = 220;
    for (let i = 0; i < 12; i++) {
        const way = i * Math.PI / 6 + turn * 0.35;
        cr.moveTo(x, y);
        cr.lineTo(x + Math.cos(way - 0.09) * long, y + Math.sin(way - 0.09) * long);
        cr.lineTo(x + Math.cos(way + 0.09) * long, y + Math.sin(way + 0.09) * long);
        cr.closePath();
        cr.setSourceRGBA(...colour, 0.11 * alpha);
        cr.fill();
    }
}

/* The chest: dark wood, iron, and a skull for a lock.
 *   x, y     the middle of it, and the ground it stands on
 *   open     0 to 1: how far its lid is up
 *   glow     0 to 1: how much light is in it and in the eyes of the skull
 *   colour   of that light
 */
export function drawChest(cr, x, y, open, glow, colour) {
    const left = x - 28;
    const top = y - 19;
    const irons = [left + 1, left + 12, left + 41, left + 52];
    if (open > 0) {
        const high = Math.round(4 + 11 * open);
        dot(cr, C.n, left + 1, top - high, 54, 1);
        dot(cr, C.v, left + 1, top - high + 1, 54, high);
        for (const iron of irons)
            dot(cr, C.N, iron, top - high + 1, 3, high);
        dot(cr, C.k, left + 3, top - 3, 50, 4);
        dot(cr, colour, left + 4, top - 3, 48, 3, 0.35 + 0.5 * glow);
        dot(cr, paler(colour, 0.6), left + 8, top - 2, 40, 1, glow);
    } else {
        const round = [4, 2, 1, 1];
        for (let i = 0; i < 12; i++)
            dot(cr, i < 2 ? C.W : i > 8 ? C.v : C.w, left + (round[i] ?? 0), top - 12 + i, 56 - 2 * (round[i] ?? 0), 1);
        irons.forEach((iron, i) => {
            const less = i % 3 === 0 ? 3 : 0;       // the outer ones: the lid is round there
            dot(cr, C.m, iron, top - 12 + less, 3, 12 - less);
            dot(cr, C.M, iron, top - 9, 1, 8);
            dot(cr, C.n, iron + 2, top - 10, 1, 10);
        });
        dot(cr, C.k, left, top - 1, 56, 1);
    }

    dot(cr, C.w, left, top, 56, 19);
    for (const plank of [6, 12]) {
        dot(cr, C.k, left, top + plank, 56, 1);
        dot(cr, C.W, left, top + plank + 1, 56, 1, 0.5);
    }
    for (const iron of [left, left + 12, left + 41, left + 53]) {
        dot(cr, C.m, iron, top, 3, 19);
        dot(cr, C.M, iron, top, 1, 18);
        dot(cr, C.n, iron + 2, top, 1, 19);
        dot(cr, C.N, iron + 1, top + 4);
        dot(cr, C.N, iron + 1, top + 14);
    }
    dot(cr, C.n, left, top, 56, 2);
    dot(cr, C.M, left + 1, top, 54, 1, 0.6);
    dot(cr, C.N, left, y - 2, 56, 2);

    // Its jaw drops when it opens.
    const drop = open > 0 ? Math.round(3 * Math.min(1, open * 2)) : 0;
    if (drop > 0) {
        dot(cr, C.k, x - 4, top + 4, 8, drop + 1);
        drawArt(cr, JAW, x - 5, top + 3 + drop);
    }
    drawArt(cr, drop > 0 ? SKULL.slice(0, 7) : [...SKULL, ...JAW.slice(1)], x - 5, top - 4);
    for (const eye of [x - 3, x + 2]) {
        dot(cr, colour, eye, top, 2, 2, glow);
        dot(cr, paler(colour, 0.7), eye, top, 1, 1, glow);
    }
}

/* Plans the film of one chest. `found` is what openChest() returned.
 * Returns {seconds, shows, ...}: from second `shows` on, everyone can see
 * what it is. */
export function makeFilm(found, random = Math.random) {
    const pick = list => list[Math.floor(random() * list.length)];
    const looks = Array.from({length: COUNT}, () => pick(IN_CHESTS[rollTier(random)]));
    looks[AT] = found.name;
    const legendary = found.tier === 'legendary';
    return {
        found, looks, legendary,
        shows: STOPS + (legendary ? STRIKES : 0.1),
        seconds: STOPS + (legendary ? ENDS.legendary : ENDS.normal),
    };
}

const colourOf = name => TIERS[PROPS[name].tier].colour;

export function drawFilm(cr, film, t) {
    const {found, looks, legendary} = film;
    const own = colourOf(found.name);
    cr.setAntialias(Cairo.Antialias.NONE);
    dot(cr, BAR, 0, 0, W, H);
    for (let i = 0; i < 40; i++)
        dot(cr, FLOOR, (i * 53) % W, 118 + (i * 7) % 10, 6, 1);

    const n = t * TICKS;
    const after = t - STOPS;
    const open = smooth((t - OPENS) / 0.45);
    const ran = Math.max(0, Math.min(1, (t - STARTS) / RUNS));
    const swing = after > 0 ? Math.sin(after * 7) * 5 * Math.exp(-after * 3) : 0;
    const way = AT * STEP * (1 - (1 - ran) ** 3.6) + swing;
    const dim = after > 0 ? smooth(after / 0.5) : 0;
    const here = looks[Math.max(0, Math.min(COUNT - 1, Math.round(way / STEP)))];
    const colour = after > 0 ? own : colourOf(here);
    // In the dark before a legendary one, the light goes out.
    const light = open * (legendary && after > 0
        ? 1 - smooth(after / 0.35) + smooth((after - STRIKES) / 0.1) : 1);

    if (light > 0) {
        for (let y = 0; y < 98; y++) {
            const wide = Math.round(24 + (98 - y) * 0.13);
            dot(cr, colour, MIDDLE - wide, y, 2 * wide, 1, 0.13 * light * (0.4 + 0.6 * y / 98));
        }
    }
    if (t > OPENS) {
        const alpha = smooth((t - OPENS) / 0.4) * (1 - (legendary ? 1 : 0.8) * dim);
        faded(cr, alpha, () => {
            chain(cr, 8, way);
            looks.forEach((name, i) => {
                const x = MIDDLE + i * STEP - way;
                if (x < -30 || x > W + 30 || (after > 0 && i === AT))
                    return;
                dot(cr, C.M, x, 10, 1, 5);
                dot(cr, C.m, x + 1, 10, 1, 5);
                for (let g = 0; g < 12; g++)
                    dot(cr, colourOf(name), x - 16, 49 - g, 32, 1, 0.22 * (1 - g / 12));
                dot(cr, colourOf(name), x - 16, 50, 32, 2);
                figure(cr, name, x, 22, n + i * 5);
            });
        });
    }

    const waits = legendary && after > 0.2 && after < STRIKES;
    const shakes = t < OPENS ? (t > 0.3 ? Math.sin(t * 55) * 1.4 : 0)
        : legendary && after > STRIKES && after < STRIKES + 0.6 ? Math.sin(after * 60) * 2 : 0;
    drawChest(cr, MIDDLE + Math.round(shakes), GROUND, open,
        t < OPENS ? 0.4 + 0.6 * smooth(t / OPENS) : waits ? 0.25 + 0.5 * noise(Math.floor(t * 12), 1) : 0.9,
        colour);
    if (after <= 0)
        return;

    if (!legendary) {
        const k = smooth(after / 0.6);
        rays(cr, own, MIDDLE, 52, t, k);
        for (let i = 0; i < 22; i++) {
            const far = (24 + noise(i, 2) * 40) * Math.min(after, 1.4);
            const turn = noise(i, 1) * Math.PI * 2;
            dot(cr, own, MIDDLE + Math.cos(turn) * far, 50 + Math.sin(turn) * far + 16 * after * after, 2, 2, 1 - after / 1.4);
        }
        figure(cr, found.name, MIDDLE, 22 + 6 * k, n, 1 + k, after > 0.7);
        return;
    }

    // A legendary one: it gets dark, and only two eyes are left.
    if (after < STRIKES) {
        faded(cr, 1 - dim, () => figure(cr, found.name, MIDDLE, 22, n));
        for (const x of after > 0.45 ? [MIDDLE - 6, MIDDLE + 4] : [])
            dot(cr, own, x, 35, 2, 3, smooth((after - 0.45) / 0.3));
        return;
    }
    // Lightning, ravens, and there it is.
    const since = after - STRIKES;
    const k = smooth(since / 0.35);
    rays(cr, own, MIDDLE, 56, t, k);
    rays(cr, paler(own, 0.5), MIDDLE, 56, -t * 0.7, k);
    for (let i = 0; i < 9; i++) {
        const side = i % 2 ? 1 : -1;
        const flown = since / (1.1 + noise(i, 3) * 0.7);
        if (flown > 0 && flown < 1.2) {
            SHADOW_BIRD.flies((...args) => dot(cr, ...args), SHADOW_BIRD, MIDDLE + side * flown * 150,
                100 - Math.sin(flown * 1.7) * (50 + noise(i, 4) * 45), t + i, side, 0.5, false, own);
        }
    }
    for (let i = 0; i < 50; i++) {
        const fast = (40 + noise(i, 7) * 80) * Math.min(since, 1.8);
        const turn = noise(i, 6) * Math.PI * 2;
        const life = since / 1.8 + noise(i, 9) * 0.3;
        const big = i % 4 ? 1 : 2;
        if (life < 1)
            dot(cr, i % 3 ? own : [1, 1, 0.85], MIDDLE + Math.cos(turn) * fast, 56 + Math.sin(turn) * fast * 0.7 + 14 * since * since, big, big, 1 - life);
    }
    figure(cr, found.name, MIDDLE, 14, n, 3, true);
    if (since < 0.45) {
        let x = MIDDLE;
        for (let y = -2; y < 100; y += 5) {
            const next = MIDDLE + (noise(y, Math.floor(since * 14)) - 0.5) * 22;
            for (let q = 0; q < 5; q++) {
                const at = x + (next - x) * q / 5;
                dot(cr, own, at - 2, y + q, 5, 1, 0.5);
                dot(cr, [1, 1, 0.9], at - 1, y + q, 3, 1);
            }
            x = next;
        }
        dot(cr, [1, 1, 1], 0, 0, W, H, 0.9 * (1 - since / 0.45) ** 2);
    }
}

// ---- the plaque with the kills -----------------------------------------------

/* A legendary look counts whom it kills. When it does, an iron plaque hangs
 * below it for a moment, and the number on it goes up by one. */
export const PLAQUE = {seconds: 2.8, height: 16};

const DIGITS = [
    '###,#.#,#.#,#.#,###', '.#.,##.,.#.,.#.,###', '###,..#,###,#..,###', '###,..#,.##,..#,###', '#.#,#.#,###,..#,..#',
    '###,#..,###,..#,###', '###,#..,###,#.#,###', '###,..#,..#,.#.,.#.', '###,#.#,###,#.#,###', '###,#.#,###,..#,###',
].map(rows => rows.split(','));

export const plaqueWidth = kills => 20 + 8 * String(kills).length;

export function drawPlaque(cr, kills, t) {
    const width = plaqueWidth(kills);
    const height = PLAQUE.height;
    const gold = TIERS.legendary.colour;
    const alpha = Math.min(1, t / 0.15, (PLAQUE.seconds - t) / 0.4);
    const counted = t - 0.4;
    cr.setAntialias(Cairo.Antialias.NONE);
    faded(cr, alpha, () => {
        dot(cr, C.N, 0, 0, width, height);
        dot(cr, C.n, 0, 0, width, 1);
        dot(cr, C.k, 1, 1, width - 2, height - 2);
        dot(cr, gold, 0, height - 1, width, 1, 0.9);
        drawArt(cr, SMALL_SKULL, 4, 5);
        // (The digits are twice as big as they are written down above.)
        const number = String(counted < 0 ? kills - 1 : kills);
        const hops = counted > 0 && counted < 0.3 ? Math.round(Math.sin(counted / 0.3 * Math.PI) * 2) : 0;
        const colour = counted > 0 && counted < 1.2 ? gold : C.I;
        [...number].forEach((digit, i) => DIGITS[digit].forEach((row, y) => [...row].forEach((spot, x) => {
            if (spot === '#')
                dot(cr, colour, width - 4 - 8 * (number.length - i) + 2 * x + 2, 3 + 2 * y - hops, 2, 2);
        })));
    });
}
