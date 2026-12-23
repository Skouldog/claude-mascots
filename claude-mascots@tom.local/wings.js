// SPDX-License-Identifier: GPL-3.0-or-later

/* How the fallen angel kills (a shot from afar, see extras.js): black feathers
 * leave its wings and race along the bar. Around the other one they become two
 * wings that grow out of the ground, and close. For a moment there is only
 * light in the gap between them. Then they are torn open, and the feathers
 * sail down on what is left.
 *
 * Everything is drawn as if it came from the left. x is measured from the
 * middle of the one that is hit, y from the top of its picture; drawWings()
 * puts it in its place, and mirrors it.
 */
import Cairo from 'cairo';

import {BODY} from './sprites.js';

const GROUND = BODY.ground;
const WHITE = [1, 1, 1];
const BLACK = [0.10, 0.08, 0.14];
const DARK = [0.17, 0.14, 0.24];
const GREY = [0.29, 0.25, 0.38];

// In seconds. SPEED is in pixels per second.
const TIMES = {aims: 0.35, rises: 0.32, waits: 0.12, shuts: 0.16, holds: 0.5, bursts: 0.3, after: 1.9};
const SPEED = 620;

const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));
const part = (t, from, long) => within((t - from) / long);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const speck = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
};

function dot(cr, colour, x, y, w = 1, h = 1, alpha = 1) {
    if (alpha <= 0)
        return;
    cr.setSourceRGBA(...colour, Math.min(1, alpha));
    cr.rectangle(Math.round(x), Math.round(y), w, h);
    cr.fill();
}

// A feather, turned in eight steps. g: its edge, k: the rest, v: its tip.
const FEATHER = [
    ['.ggg.', 'vkkkg'], ['vk...', '.kkg.', '..kkg'], ['.v.', 'kk.', 'kkg', '.kg'], ['..v', '.kk', 'gkk', 'gk.'],
    ['gkkkv', '.ggg.'], ['gkk..', '.gkk.', '...kv'], ['gk.', 'gkk', '.kk', '.v.'], ['.kg', 'kkg', 'kk.', 'v..'],
];
function feather(cr, x, y, turn, colour, alpha = 1) {
    const art = FEATHER[((Math.floor(turn) % 8) + 8) % 8];
    const colours = {g: GREY, k: DARK, v: colour};
    art.forEach((row, r) => [...row].forEach((letter, i) => {
        if (colours[letter])
            dot(cr, colours[letter], x + i - 2, y + r - 1, 1, 1, alpha);
    }));
}

/* The two wings around the other one.
 *   grown   how much of them is out of the ground, 0 to 1
 *   open    1: spread, 0: closed; more than 1: torn open
 *   tight   pixels they press inwards
 *   gone    0 to 1: how much of them has fallen apart already
 */
function drawPair(cr, colour, {grown = 1, open = 0, tight = 0, gone = 0}) {
    const edge = mix(BLACK, colour, 0.6);
    for (let y = 1; y < GROUND; y++) {
        if (y < GROUND - grown * GROUND)
            continue;
        const height = (GROUND - y) / GROUND;
        const round = 15.5 * Math.sqrt(Math.max(0, 1 - ((y - 16) / 15.5) ** 2));
        const inner = Math.round(open * (7 + 9 * height ** 1.5));
        const wide = Math.round(round * (1 - 0.3 * Math.min(1, open)) - tight) + (y % 4 === 1 ? 2 : y % 4 === 2 ? 1 : 0);
        for (let i = 0; i < wide; i++) {
            const x = inner + i;
            if (gone > 0 && speck(x, y) < gone)
                continue;
            // Rows of feathers, one over the other; the long ones are outside.
            const along = y + i * 0.55;
            const inRow = along % 5;
            const row = Math.floor(along / 5);
            const c = i === wide - 1 ? GREY : inRow > 4 ? edge : inRow > 3 ? BLACK
                : (Math.floor(i / 3) + row) % 2 ? DARK : inRow < 1 ? GREY : DARK;
            dot(cr, c, x, y);
            dot(cr, c, -1 - x, y);
        }
    }
}

// Plans it: the rest of what makeShot() returns.
export function planWings(shot) {
    const random = Math.random;
    const far = shot.distance;
    const flight = within(far / SPEED, 0.28, 0.95);
    shot.flies = TIMES.aims;
    shot.there = shot.flies + flight;
    shot.shut = shot.there + TIMES.rises + TIMES.waits + TIMES.shuts;
    shot.hits = shot.shut + TIMES.holds;
    shot.lowers = shot.there;
    shot.squeezed = true;
    shot.room = 84;
    shot.seconds = shot.hits + TIMES.after;

    shot.stream = Array.from({length: 18}, (_, i) => ({
        from: shot.flies - 0.22 + 0.4 * random(), lasts: flight * (0.8 + 0.3 * random()),
        x: -far + (random() - 0.7) * 14, y: 4 + random() * 16, to: (i % 2 ? 1 : -1) * (4 + random() * 10),
        lands: 10 + random() * 14, sway: 1.5 + random() * 3, turns: random() * 8, spin: 9 + random() * 9,
    }));
    shot.flung = Array.from({length: 26}, () => {
        const turn = Math.PI * (1 + random());
        const fast = 30 + random() * 75;
        return {
            x: Math.cos(turn) * 6, y: 14 + (random() - 0.5) * 10, vx: Math.cos(turn) * fast,
            vy: Math.sin(turn) * fast * 0.55, sway: 2 + random() * 4, slow: 3 + random() * 3,
            turns: random() * 8, spin: 3 + random() * 5, falls: 9 + random() * 10,
        };
    });
    return shot;
}

export function drawWings(cr, shot, px, t) {
    const {way, distance: far, colour} = shot;
    cr.save();
    cr.setAntialias(Cairo.Antialias.NONE);
    cr.translate(Math.round(shot.to[0] * px), Math.round((shot.floor - GROUND) * px));
    cr.scale(way * px, px);

    // They come: a dark streak, with feathers in it.
    for (const f of shot.stream) {
        const s = (t - f.from) / f.lasts;
        if (s <= 0 || s >= 1 || t > shot.shut)
            continue;
        const k = s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) ** 2;
        const x = f.x + (f.to - f.x) * k;
        const y = f.y + (f.lands - f.y) * k + Math.sin(s * 9 + f.turns) * f.sway;
        for (let i = 1; i < 5; i++)
            dot(cr, i < 3 ? DARK : BLACK, x - i * 3 * Math.min(1, far / 200), y + (i % 2), 3, 1, 0.6 - i * 0.12);
        feather(cr, x, y, f.turns + t * f.spin, colour);
    }

    const since = t - shot.hits;
    if (t >= shot.there && since < 0) {
        const grown = 1 - (1 - part(t, shot.there, TIMES.rises)) ** 2;
        const shuts = part(t, shot.shut - TIMES.shuts, TIMES.shuts) ** 2;
        const held = part(t, shot.shut, TIMES.holds);
        // Light on the ground under them, and out of the gap once they are shut.
        dot(cr, colour, -16, GROUND, 32, 1, 0.5 * grown);
        const beats = held > 0 ? Math.sin(held * Math.PI * 4) ** 2 : 0;
        drawPair(cr, colour, {grown, open: 1 - shuts, tight: Math.round(beats * 1.4 + held)});
        if (held > 0) {
            const wide = held > 0.7 ? 2 : 1;
            for (let y = 3; y < GROUND; y++) {
                const flickers = 0.55 + 0.45 * speck(y >> 1, Math.floor(t * 18));
                dot(cr, colour, -wide - 1, y, 2 * wide + 2, 1, 0.35 * flickers * held);
                dot(cr, mix(colour, WHITE, 0.6), -(wide >> 1), y, wide, 1, flickers * (0.4 + 0.6 * held));
            }
        }
    }

    // Torn open.
    if (since >= 0) {
        const s = since / TIMES.bursts;
        if (s < 1) {
            for (let wide = 30; wide > 0; wide -= 6)
                dot(cr, mix(colour, WHITE, 0.35), -wide / 2, 0, wide, GROUND + 1, 0.22 * (1 - s));
            drawPair(cr, colour, {open: 0.5 + s * 1.5, gone: 0.25 + 0.75 * s});
        }
        for (const f of shot.flung) {
            // Flung out, and then they sail down, from side to side.
            const slows = (1 - Math.exp(-f.slow * since)) / f.slow;
            const x = f.x + f.vx * slows + Math.sin(since * 4 + f.turns) * f.sway * Math.min(1, since);
            const y = Math.min(GROUND - 1, Math.max(1, f.y + f.vy * slows + f.falls * since * Math.min(1, since)));
            const lies = y >= GROUND - 1;
            feather(cr, x, y, lies ? 0 : f.turns + since * f.spin, colour, within((TIMES.after - since) / 0.5));
        }
    }
    cr.restore();
}
