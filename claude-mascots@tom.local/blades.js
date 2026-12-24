// SPDX-License-Identifier: GPL-3.0-or-later

/* How the golden gates kill (a shot from afar, see extras.js): he raises his
 * sword, and gates open all over the bar, one after the other. Out of each of
 * them a sword flies at the other one. Then a large gate opens above it, and
 * out of that one falls a sword as high as the bar. In the end the gates shut,
 * and the swords turn to gold dust.
 */
import {GOLDEN} from './legends.js';
import {Sheet, kept} from './scenery.js';
import {GROUND, Stage, WHITE, acrossOf, between, mix, paints, part, speck, within} from './shotkit.js';

const INK = paints(Object.fromEntries(Object.entries(GOLDEN).map(([letter, s]) => [letter, s.slice(0, 7)])));
// In seconds. SPEED is in pixels per second.
const TIMES = {aims: 0.4, wave: 0.42, opens: 0.14, first: 0.62, rain: 0.62, waits: 0.36, falls: 0.1, stays: 0.95, after: 1.75};
const SPEED = 720;
const ROOM = 230;               // so far behind the two there are gates
const EVERY = 36;               // from one gate to the next
const NEAR = 6;                 // gates close to the other one
const MOST = 20;                // gates on the rest of the bar, at most
const CIRCLE = 4.5;
const MIDDLE = 13;              // the row of a sheet that is meant by 0
const LONG = 13;                // how long a sword is
const TURN = 10;                // degrees from one picture of it to the next

// A gate, `wide` (0 to 3) open; `n`: how far the waves on it have run.
const gate = kept((wide, n) => {
    const all = [1.4, 2.6, 3.8, CIRCLE][wide];
    return new Sheet().round(0, MIDDLE, (r, w) => {
        const lit = w > -120 && w < 60;
        const wave = Math.cos((r / 2.7 - n / 6) * 2 * Math.PI);
        return r > all + 0.9 ? null : r > all ? 'x' : r > all - 1 ? (lit ? 'A' : 'B') : wave > 0.5 ? 'C' : wave > -0.3 ? 'D' : 'T';
    }).layer();
});
/* A sword that flies in direction `turn` (times TURN degrees, 0 is to the
 * right, 9 down). Its tip is at 0, 0, and `inside` pixels of it are not seen. */
const sword = kept((turn, inside) => {
    const w = turn * TURN * Math.PI / 180;
    const [dx, dy] = [Math.cos(w), Math.sin(w)];
    const sheet = new Sheet();
    for (let y = -MIDDLE; y < MIDDLE; y++) {
        for (let x = -LONG - 3; x < LONG + 3; x++) {
            const [px, py] = [x + 0.5, y + 0.5];
            const u = -px * dx - py * dy;
            const s = Math.abs(dx) < 0.1 ? px : (px * -dy + py * dx) * Math.sign(dx);
            if (u < inside || u > LONG)
                continue;
            const isHilt = u > LONG - 4.2;
            if (isHilt && u < LONG - 3)
                sheet.set(x, y + MIDDLE, Math.abs(s) < 2.6 ? (s < 0 ? 'B' : 'C') : null);
            else if (isHilt)
                sheet.set(x, y + MIDDLE, Math.abs(s) < 0.75 ? (u > LONG - 1 ? 'B' : 'l') : null);
            else if (Math.abs(s) <= Math.min(1.3, u * 0.7))
                sheet.set(x, y + MIDDLE, s < -0.65 ? 'W' : s < 0.13 ? 'a' : s < 0.78 ? 'b' : 'c');
        }
    }
    return sheet.layer();
});
// The sword that falls in the end. Its tip is at the bottom.
const GREAT = new Sheet().art([
    '......BC......',
    '.....BCCD.....',
    '......lL......',
    '......lL......',
    '......lL......',
    'AB...BCCD...CD',
    'ABBBBBCCCCCCDE',
    '.DDDWWabbcEEE.',
    '....WWabbc....',
    ...Array(14).fill('....WWabbc....'),
    '....WWabbc....',
    '.....Wabc.....',
    '.....Wabc.....',
], -7, 0).layer();
const HIGH = 26;
// The gate above: we look at it from below.
const above = kept((wide, n) => {
    const sheet = new Sheet();
    const half = [5, 9, 13, 14][wide];
    for (let y = -4; y < 4; y++) {
        for (let x = -half; x < half; x++) {
            const r = Math.hypot((x + 0.5) / half, (y + 0.5) / 3.6);
            const wave = Math.cos((r * 1.9 - n / 6) * 2 * Math.PI);
            sheet.set(x, y + MIDDLE, r > 1 ? null : r > 0.8 ? 'A' : wave > 0.3 ? 'C' : wave > -0.4 ? 'D' : 'T');
        }
    }
    return sheet.layer();
});

// Plans it: the rest of what makeShot() returns.
export function planBlades(shot) {
    const far = acrossOf(shot);
    const random = Math.random;
    shot.flies = TIMES.aims;
    shot.takes = shot.flies + TIMES.first;
    shot.falls = shot.takes + TIMES.rain + TIMES.waits;
    shot.hits = shot.falls + TIMES.falls;
    shot.lowers = shot.falls;
    shot.room = ROOM;
    shot.seconds = shot.hits + TIMES.after;

    // Where the gates are: some on both sides of the other one, and the rest
    // all over the bar, but not in front of him.
    const near = Array.from({length: NEAR}, (_, i) => (i % 2 ? 1 : -1) * (19 + 12 * (i >> 1) + random() * 4));
    const rest = [];
    const every = Math.max(EVERY, (far + 2 * ROOM) / MOST);
    for (let x = -far - ROOM + 12; x < ROOM - 8; x += every)
        rest.push(x + (random() - 0.5) * 16);
    const places = rest.filter(x => Math.abs(x) > 60).sort((a, b) => Math.abs(a) - Math.abs(b));
    const last = Math.max(...places.map(x => Math.abs(x + far)), 1);
    shot.gates = [...near, ...places].filter(x => Math.abs(x + far) > 34).map((x, i, all) => {
        const y = (Math.abs(x) < 30 ? 3 : 4) + random() * 5;
        // Where it hits: somewhere on the body. The sword points there.
        const [toX, toY] = [(random() - 0.5) * 13 + Math.sign(x) * 2, 11 + random() * 9];
        const turn = Math.round(Math.atan2(toY - y, toX - x) * 180 / Math.PI / TURN);
        const lands = shot.takes + TIMES.rain * i / Math.max(1, all.length - 1);
        const flight = within(Math.hypot(toX - x, toY - y) / SPEED, 0.05, 0.5);
        const leaves = lands - flight;
        // They open one after the other, beginning with him.
        const opens = Math.min(shot.flies + TIMES.wave * Math.abs(x + far) / last, leaves - 0.2);
        return {x, y, toX, toY, turn, opens, leaves, lands, shuts: shot.hits + 0.15 + 0.6 * random(), n: Math.floor(random() * 6)};
    });
    // The swords that went past, or fell out of it: they stick in the ground.
    shot.stuck = Array.from({length: 7}, (_, i) => {
        const side = i % 2 ? 1 : -1;
        return {x: side * (9 + 4.5 * (i >> 1) + random() * 3), turn: 9 - side * Math.round(random() * 3), goes: random() * 0.45};
    });
    return shot;
}

export function drawBlades(cr, shot, px, t) {
    const stage = new Stage(cr, shot, px);
    const gold = shot.colour ?? INK.C;
    const colours = shot.accent ? {...INK, A: mix(gold, WHITE, 0.72), B: mix(gold, WHITE, 0.36), C: gold,
        D: mix(gold, [0, 0, 0], 0.3), E: mix(gold, [0, 0, 0], 0.5)} : INK;
    const halo = {...colours, x: gold};
    const step = Math.floor(t * 14);
    const after = t - shot.hits;

    // The gates, and the swords that come out of them.
    for (const g of shot.gates) {
        const open = part(t, g.opens, TIMES.opens) - part(t, g.shuts, TIMES.opens);
        if (open <= 0)
            continue;
        const flash = t > g.leaves && t < g.leaves + 0.08;
        stage.layer(gate(Math.round(open * 3), (step + g.n) % 6), flash ? {...halo, T: colours.C, D: colours.B, C: colours.A} : halo, g.x, g.y - MIDDLE);
        const [dx, dy] = [Math.cos(g.turn * TURN * Math.PI / 180), Math.sin(g.turn * TURN * Math.PI / 180)];
        if (t < g.leaves && open > 0.9) {
            // Its tip looks out of the gate.
            const out = 1 + 5 * part(t, g.opens + TIMES.opens, 0.2);
            for (let i = 0; i < out; i++) {
                stage.dot(INK.W, g.x + dx * i, g.y + dy * i);
                if (i < out - 2)
                    stage.dot(INK.b, g.x + dx * i - dy, g.y + dy * i + 1);
            }
        }
    }
    // The one that is hit shakes with every sword.
    const hit = shot.gates.filter(g => t >= g.lands);
    if (t >= shot.takes && after < 0) {
        const newest = hit.reduce((a, b) => b.lands > a.lands ? b : a, hit[0]);
        const shakes = newest && t - newest.lands < 0.06 ? Math.sign(newest.toX - newest.x) : 0;
        stage.paintVictim((x, y) => [x + shakes, y]);
        for (const g of hit) {
            stage.layer(sword(g.turn, 4), colours, g.toX + shakes, g.toY - MIDDLE);
            const age = t - g.lands;
            for (let i = 0; i < 4 && age < 0.14; i++) {
                const w = speck(i, g.x) * 2 * Math.PI;
                stage.dot(i % 2 ? WHITE : colours.B, g.toX + Math.cos(w) * age * 70, g.toY + Math.sin(w) * age * 70, 1, 1, 1 - age * 5);
            }
        }
    }

    for (const g of shot.gates) {
        if (t < g.leaves || t >= g.lands)
            continue;
        const u = part(t, g.leaves, g.lands - g.leaves);
        const [x, y] = [between(g.x, g.toX, u), between(g.y, g.toY, u)];
        // A line of light behind it.
        for (let i = 1; i < 9; i++) {
            const back = u - i * 5 / Math.hypot(g.toX - g.x, g.toY - g.y);
            if (back > 0)
                stage.dot(i < 4 ? colours.A : colours.C, between(g.x, g.toX, back) - 1, between(g.y, g.toY, back), 3, 1, 0.8 - i * 0.085);
        }
        stage.layer(sword(g.turn, 0), colours, x, y - MIDDLE);
    }

    // The large gate, and what falls out of it.
    const opens = part(t, shot.takes + 0.25, 0.3);
    const shuts = part(after, 0.5, 0.25);
    if (opens > 0 && shuts < 1) {
        if (after < 0) {
            const wide = Math.round(9 * opens);
            stage.dot(colours.B, -wide, 0, 2 * wide, GROUND, 0.16 * opens);
            stage.dot(colours.A, -wide + 3, 0, 2 * wide - 6, GROUND, 0.16 * opens);
        }
        stage.layer(above(Math.round((opens - shuts) * 3), step % 6), colours, 0, 1 - MIDDLE);
    }
    const falls = part(t, shot.falls, TIMES.falls);
    if (falls > 0 && after < 0)
        stage.layer(GREAT, colours, 0, between(-HIGH - 4, GROUND - HIGH + 1, falls * falls));
    if (after >= 0) {
        const goes = part(after, TIMES.stays, 0.45);
        const dust = (x, y, high, k, seed) => {
            for (let i = 0; i < high / 2; i++) {
                const u = k * 1.3 - speck(i, seed) * 0.3;
                if (u > 0 && u < 1) {
                    stage.dot([colours.A, colours.B, colours.C][i % 3], x + (speck(i, seed + 1) - 0.5) * 8 + Math.sin(u * 5 + i) * 2,
                        y - high * speck(i, seed + 2) - u * 9, 1, 1, 1 - u);
                }
            }
        };
        const shakes = after < 0.16 ? (Math.floor(after * 30) % 2 ? 1 : -1) : 0;
        stage.layer(GREAT, colours, shakes, GROUND - HIGH + 3, 1 - goes);
        dust(0, GROUND, 24, goes, 3);
        for (const [i, s] of shot.stuck.entries()) {
            const lands = part(after, 0, 0.12 + 0.03 * i);
            const gone = part(after, TIMES.stays - 0.35 + s.goes, 0.4);
            const y = between(GROUND - 13, GROUND + 3, lands * lands);
            stage.layer(sword(s.turn, 0), colours, s.x * (0.5 + 0.5 * lands), y - MIDDLE, 1 - gone);
            dust(s.x, GROUND, 9, gone, 11 + i);
        }
        // Light and dust along the ground, away from where it struck.
        const k = part(after, 0, 0.35);
        for (let i = 0; i < 16 && k < 1; i++) {
            const side = i % 2 ? 1 : -1;
            stage.dot(i % 3 ? colours.C : colours.A, side * (5 + k * (12 + 22 * speck(i, 5))), GROUND - 1 - speck(i, 6) * 6 * Math.sin(k * Math.PI), 2, 1, 1 - k);
        }
        const flash = 1 - part(after, 0, 0.14);
        stage.dot(WHITE, -30 * flash, GROUND - 2, 60 * flash, 1, flash);
    }
    stage.end();
}
