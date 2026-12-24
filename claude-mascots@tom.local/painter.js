// SPDX-License-Identifier: GPL-3.0-or-later

/* What the costumes of the kings and their people (court.js) are painted
 * with.
 */
export const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export const palette = o => Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? hex(v) : v]));
export const within = (v, a, b) => Math.max(a, Math.min(b, v));
// How far v has come from one number to the other: 0 to 1.
export const part = (v, from, to) => within((v - from) / (to - from), 0, 1);
// The same way from 0 to 1, but it starts and stops softly.
export const smooth = s => s * s * (3 - 2 * s);
// Chance that is always the same for the same numbers: 0 to 1.
export const noise = (x, y, k = 0) => {
    const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
    return v - Math.floor(v);
};
export const lit = (colour, k) => colour.map(v => v + (1 - v) * k);
export const dark = (colour, k) => colour.map(v => v * (1 - k));

// Blood, from light to dark: on the mascots, and what drips off them.
export const BLOOD = [[0.80, 0.06, 0.09], [0.60, 0.03, 0.06], [0.41, 0.02, 0.05]];

export const FLOOR = 26;               // nothing is below the feet
const TICK = 0.11;              // seconds between two steps

/* What the layers of a costume paint with.
 *   add      takes the squares (see spriteParts in sprites.js)
 *   where    {head: how far the head is below where it is when the mascot
 *             stands, hand, left: the same for its right and its left hand, lift: how far it is
 *             off the ground, eyes: [[x, y], ...]}
 *   pose     see spriteParts
 *   base     the colour of the chat
 *   figure   {rows: the squares of the body, headRow: where its head begins,
 *             body: its colour, own: true if the chat has no colour,
 *             level: see levels.js}
 */
export function painter(add, where, pose, base, figure = {}) {
    const {head, hand, lift} = where;
    const colours = {A: base, B: lit(base, 0.55), b: dark(base, 0.35), C: dark(base, 0.62)};
    const c = {
        level: 0,
        pose, base, where, ...figure,
        busy: Boolean(pose.busy),
        calls: pose.calls ?? pose.frame === 'armsUp',      // it needs you
        // How much is going on: 0 it rests, 1 Claude works, 2 it needs you, or
        // kills another one.
        lively: pose.kills ? 2 : pose.busy ? 1 : pose.calls ?? pose.frame === 'armsUp' ? 2 : 0,
        // For how many steps Claude has worked so far: for what turns, and
        // stands still when it rests.
        worked: Math.max(0, Math.round(((pose.spin ?? pose.time ?? 0) - (pose.time ?? 0)) / 1.4)),
        look: pose.look ?? 0,
        shut: Boolean(pose.eyesClosed),
        // What holds one of the bound lets go when it is done (see captives.js).
        held: pose.held ?? true,
        // How far that has come: 0 it is held, 1 nothing is left of it.
        loose: pose.held ?? true ? 0 : Math.min(1, (pose.freed ?? 99) / 12),
        aside: 0,
        t: (pose.time ?? 0) * TICK,
        step: Math.floor(pose.time ?? 0),
        glow: lit(base, 0.55),
        walks: pose.frame === 'walkA' || pose.frame === 'walkB',
        // One square. `to`: what it moves with, 'head', 'hand', 'left', 'floor' (the
        // feet) or 'ground': a staff stands there also while he hops.
        dot(colour, x, y, w = 1, h = 1, alpha = 1, to = 'head') {
            const down = to === 'head' ? head : to === 'hand' ? hand : to === 'left' ? where.left :
                to === 'floor' ? -lift : 0;
            const from = Math.max(0, Math.round(y) + down);
            const end = Math.min(to === 'ground' ? FLOOR : FLOOR - lift, Math.round(y) + down + h);
            // (What stands on the ground stays there while he is pulled along.)
            const aside = to === 'ground' ? 0 : c.aside;
            if (end > from && alpha > 0)
                add(Math.round(x) + aside, from, w, end - from, colour, Math.min(1, alpha));
        },
        // A picture made of letters. A, B, b and C are the colour of the
        // chat: as it is, lighter, darker, and very dark.
        art(rows, colors, x, y, {to = 'head', mirrored = false, alpha = 1} = {}) {
            rows.forEach((row, r) => {
                for (let i = 0; i < row.length; i++) {
                    const colour = colours[row[i]] ?? colors[row[i]];
                    if (colour) {
                        c.dot(colour.length > 3 ? colour.slice(0, 3) : colour,
                            x + (mirrored ? row.length - 1 - i : i), y + r, 1, 1,
                            (colour[3] ?? 1) * alpha, to);
                    }
                }
            });
        },
        /* A picture that was worked out before (see scenery.js), in as few
         * strokes as it takes: [[letter, [x, y, w, h, x, y, w, h, ...]], ...].
         *   ink   {letter: {colour, alpha}}
         */
        layer(layer, ink, {to = 'head', x = 0, y = 0, alpha = 1} = {}) {
            const down = y + (to === 'head' ? head : to === 'hand' ? hand : to === 'left' ? where.left :
                to === 'floor' ? -lift : 0);
            const end = to === 'ground' ? FLOOR : FLOOR - lift;
            const aside = x + (to === 'ground' ? 0 : c.aside);
            for (const [letter, spots] of layer) {
                const paint = ink[letter];
                for (let i = 0; paint && i < spots.length; i += 4) {
                    const from = Math.max(0, spots[i + 1] + down);
                    const high = Math.min(end, spots[i + 1] + down + spots[i + 3]) - from;
                    if (high > 0)
                        add(spots[i] + aside, from, spots[i + 2], high, paint.colour, paint.alpha * alpha);
                }
            }
        },
        // Light around something that shines.
        halo(x, y, strength = 1, to = 'hand') {
            for (const [dx, dy, w, h, a] of [[-3, -1, 7, 3, 0.10], [-1, -3, 3, 7, 0.10], [-2, -2, 5, 5, 0.13]])
                c.dot(base, x + dx, y + dy, w, h, a * strength, to);
        },
        // Smoke that rises over a width of w and is gone.
        smoke(x, y, w, colors, {count = 6, high = 14, seed = 1, drift = 3, slow = 1} = {}) {
            for (let i = 0; i < count; i++) {
                const takes = slow * (1.6 + noise(i, seed, 2) * 1.3);
                const age = (c.t / takes + noise(i, seed)) % 1;
                c.dot(colors[i % colors.length],
                    x + noise(i, seed, 5) * w + Math.sin(age * 5 + i) * drift * age,
                    y - age * high, age < 0.55 ? 2 : 1, age < 0.55 ? 2 : 1,
                    0.75 * (1 - age) * Math.min(1, age * 8), 'floor');
            }
        },
    };
    return c;
}

// ---- how the light falls on the body -----------------------------------------

// From the upper left: dark at the bottom, and on the right side.
export const dusk = (from, to) => (r, c) => {
    const side = c >= 9 ? 2.2 : c >= 7 ? 1.1 : c < 3 && r !== 3 ? -1.1 : 0;
    const under = r === 4 && (c < 2 || c >= 10) ? 1.5 : 0;
    return from + (to - from) * within((r * 0.9 + side + under) / 8, 0, 1);
};

// ---- eyes --------------------------------------------------------------------

// Two eyes that shine in the colour of the chat.
export function shiningEyes(c, only = [0, 1]) {
    c.where.eyes.forEach(([x, y], i) => {
        if (!only.includes(i))
            return;
        c.dot(c.base, x, y + 1, 2, 2);
        c.dot(c.glow, x + (i ? 0 : 1), y + 1);
    });
}
