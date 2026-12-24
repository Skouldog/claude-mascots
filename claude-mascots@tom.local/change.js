// SPDX-License-Identifier: GPL-3.0-or-later

/* How one of the shadow king's people comes to be: a raven of his comes down,
 * and turns into him. It folds up into a heap of feathers, the heap swells
 * and rises, two eyes open in it, and then the plumage comes off from the
 * head down: under it is he. The feathers sail to the ground, into the shadow
 * he stands in, and that is where the vines come from (see bound.js).
 *
 * Nothing is faded in: every pixel is a feather until that feather falls.
 */
import Cairo from 'cairo';

import {noise, part, smooth} from './painter.js';
import {FEATHERS} from './royal.js';
import {BODY, MASCOT_COLORS, spriteGrid} from './sprites.js';

export const CHANGE = {
    seconds: 1.15,      // by then he is there, and the last feather lies
    whole: 0.95,        // from now on he is seen himself
    perch: 0.8,         // his left arm is free: the other raven may land
    room: 26,           // so far to each side of his body the picture reaches
    lands: [12, 19],    // where the middle of the raven is when it begins
};
const MIDDLE = BODY.width / 2;
const BIRD_AT = [9, 7];         // the middle of its body in its picture

/* Plan it.
 *   bird     what kind of raven it is (see ravens.js)
 *   design   what he wears
 *   way      1 if it comes from the left, -1 from the right
 */
export function makeChange(bird, design, way, random = Math.random) {
    return {
        bird, way,
        grid: spriteGrid({frame: 'stand', lift: 0, look: 0, eyesClosed: false, time: 0, held: true, grown: 0, bound: 0}, MASCOT_COLORS, {...design, raven: undefined}),
        // The feathers that fall: where from, when, and how they sail.
        feathers: Array.from({length: 18}, (_, i) => {
            const row = 8 + i;
            const side = i % 2 ? 1 : -1;
            return {
                x: MIDDLE + side * (3 + random() * 9), y: row, at: sheds(row, random()) - 0.03,
                vx: side * (14 + random() * 30), vy: -(12 + random() * 34), phase: Math.floor(random() * 4),
            };
        }),
    };
}
// When the feather on this row of him falls: from the head down.
const sheds = (row, chance) => 0.46 + 0.36 * (row - 8) / 18 + 0.12 * chance;

/* Draws it, `t` seconds after the raven came down.
 *   left, top   where his body begins and where the top of his picture is, in
 *               real pixels
 */
export function drawChange(cr, change, left, top, px, t) {
    if (t < 0 || t >= CHANGE.seconds)
        return;
    const {bird, grid, way} = change;
    const {H, h, d, D} = bird.colors;
    cr.setAntialias(Cairo.Antialias.NONE);
    const dot = (colour, x, y, w = 1, high = 1, alpha = 1) => {
        if (alpha <= 0 || y >= BODY.ground + 1)
            return;
        cr.setSourceRGBA(...colour, Math.min(1, alpha));
        cr.rectangle(Math.round(left) + Math.round(x) * px, Math.round(top) + Math.round(y) * px, w * px, high * px);
        cr.fill();
    };

    // The shadow it falls into, and he stands in.
    const pool = smooth(part(t, 0.05, 0.4)) * (1 - 0.35 * part(t, 0.8, CHANGE.seconds));
    const wide = Math.round(5 + 12 * pool);
    const seen = t >= CHANGE.whole;         // (he is there himself: only what is around him)
    for (let x = -wide; x < wide; x++) {
        const edge = wide - Math.abs(x + 0.5);
        if (pool > 0 && !(seen && x >= -8 && x < 8) && (edge > 2 || noise(x, Math.floor(t * 9), 4) < 0.6))
            dot(edge > 5 ? D : d, MIDDLE + x, BODY.ground - 1, 1, edge > 6 ? 2 : 1, 0.95 * Math.min(1, pool * 2));
    }

    // How big the heap is by now, compared to him.
    const rises = smooth(part(t, 0.1, 0.52));
    const tall = 0.36 + 0.72 * rises - 0.08 * smooth(part(t, 0.52, 0.72));
    const broad = 0.62 + 0.38 * smooth(part(t, 0.08, 0.4));
    // (His arms come out of it last, and push the feathers away.)
    const arms = Math.round(4 * smooth(part(t, 0.5, 0.7)));
    const round = 1.7 + 14 * part(t, 0.34, 0.6) ** 2;
    const there = part(t, 0.06, 0.2);       // the heap gathers around the bird
    const from = (x, y) => {
        const row = Math.floor(BODY.ground - (BODY.ground - y - 0.5) / tall);
        const col = Math.floor(MIDDLE + (x + 0.5 - MIDDLE) / broad);
        if (row < BODY.top || row >= BODY.ground || col < 4 - arms || col >= 20 + arms)
            return null;
        // (A heap is round. He is not.)
        const across = Math.abs(col + 0.5 - MIDDLE) / 8.5;
        const above = (15.5 - row) / 8;
        if (above > 0 && across < 1 && t < 0.6 && across ** round + above ** round > 1)
            return null;
        const i = (row * grid.width + grid.left + col) * 4;
        return grid.data[i + 3] > 0 || (row > 21 && t < sheds(row, noise(col >> 1, row >> 1, 7))) ? [col, row, i] : null;
    };
    const feathered = (col, row) => t < sheds(row, noise(col >> 1, row >> 1, 7));
    const ruffled = 1 - part(t, 0.62, 0.9);
    for (let y = 0; y < BODY.ground && !seen; y++) {
        for (let x = -4; x < 28; x++) {
            const spot = from(x, y);
            if (spot) {
                const [col, row, i] = spot;
                if (!feathered(col, row)) {
                    dot([0, 1, 2].map(k => grid.data[i + k]), x, y);
                } else if (noise(x, y, 11) <= there * 1.2) {
                    // Its feathers lie like tiles, each with some light on its tip.
                    const [across, down] = [(x + 64 + (Math.floor(row / 3) % 2) * 2) % 4, row % 3];
                    const tip = across === 1 || across === 2 ? 2 : 1;
                    const soon = !(t + 0.06 < sheds(row, noise(col >> 1, row >> 1, 7)));
                    const light = !from(x - 1, y) || !from(x, y - 1);
                    dot(soon || light ? H : down === tip ? h : down > tip ? D : d, x, y);
                }
                continue;
            }
            // At its edge they stand on end.
            const side = x < MIDDLE ? 1 : -1;
            for (let k = 1; k <= 3 && ruffled > 0; k++) {
                const root = from(x + side * k, y + k);
                if (root && feathered(root[0], root[1]) && noise(x + side * k, y + k, 13) < 0.42 * ruffled * there && k <= 1 + 2.4 * rises) {
                    dot(k > 1 ? H : h, x, y);
                    break;
                }
            }
        }
    }

    // Something looks out of it, with the eyes of the raven.
    if (t > 0.3 && t < 0.62) {
        const open = part(t, 0.3, 0.38);
        for (const [col, row] of [[6, 12], [16, 12]]) {
            const y = BODY.ground - (BODY.ground - row) * tall;
            if (feathered(col, row + 1))
                dot(bird.colors.e, MIDDLE + (col - MIDDLE) * broad, y + 1, 2, open < 1 ? 1 : 2);
        }
    }

    // The raven itself: it brakes, comes down and folds up into the heap.
    if (t < 0.4) {
        const art = t < 0.06 ? bird.UP : t < 0.13 ? bird.HALF : bird.DOWN;
        const goes = part(t, 0.16, 0.4);
        const down = 3 * smooth(part(t, 0, 0.16)) - 6 * rises;
        art.forEach((row, r) => [...row].forEach((letter, c) => {
            if (letter === '.' || noise(c, r, 21) < goes)
                return;
            const x = CHANGE.lands[0] + (way > 0 ? c - BIRD_AT[0] : BIRD_AT[0] - c);
            const y = CHANGE.lands[1] + r - BIRD_AT[1] + down;
            if (y < BODY.ground)
                dot(bird.colors[letter], x, y);
        }));
    }

    // The feathers sail down, this way and that, and lie there.
    for (const f of change.feathers) {
        const age = t - f.at;
        if (age < 0)
            continue;
        const k = (1 - Math.exp(-3.4 * age)) / 3.4;
        const y = f.y + f.vy * k + 26 * age;
        const lies = y >= BODY.ground - 3;
        const x = f.x + f.vx * k + (lies ? 0 : 1.6 * Math.sin(age * 9 + f.phase));
        const alpha = 1 - part(t, CHANGE.seconds - 0.15, CHANGE.seconds);
        if (lies) {
            dot(h, x, BODY.ground - 1, 3, 1, alpha);
            continue;
        }
        FEATHERS[(Math.floor(age * 7) + f.phase) % 4].forEach((row, r) => [...row].forEach((letter, c) => {
            if (letter !== '.')
                dot(letter === 'P' ? H : letter === 'p' ? h : d, x - 1 + c, y - 1 + r, 1, 1, alpha);
        }));
    }
}
