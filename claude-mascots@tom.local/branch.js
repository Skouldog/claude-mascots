// SPDX-License-Identifier: GPL-3.0-or-later

/* The branch at the right end of the bar, where the ravens of the shadow
 * king sit whose work is done. It is dead wood, of the same roots as in
 * bound.js, and reaches in from the edge. It grows with every raven, and
 * gets thicker, and is gone with the last one.
 *
 * With up to BRANCH.row ravens they sit in one row, each with its name next to
 * it. With more it forks, and they sit close together on two limbs.
 *
 * x is measured from the edge it comes from, to the left (so it is below 0),
 * y from the top of the bar.
 */
import {noise} from './painter.js';
import {THORN, bark, strand, through} from './bound.js';

export const BRANCH = {
    row: 6,             // so many ravens have a name each
    room: 13,           // so far from the edge the first one sits
    raven: 16,          // so wide is one,
    close: 14,          // and so wide with many of them
    tip: 7,             // it goes on a little after the last one
};
const LOW = 24.5, HIGH = 13;  // where the two limbs are
const APART = 13;               // pixels between two spots it goes through

// The spots a limb goes through, always the same ones.
function spots(limb, reach) {
    const list = limb ? [[-3, 25], [-9, 21], [-15, 15]] : [[2, 31], [-4, 27], [-11, 25]];
    const from = limb ? 22 : 20;
    for (let i = 0; from + (i - 1) * APART < reach + APART; i++)
        list.push([-from - i * APART, (limb ? HIGH : LOW) + (noise(i, limb, 3) - 0.5) * (limb ? 1.6 : 2.2)]);
    return list;
}
const thick = (x, reach, limb) => (limb ? 1.3 : 1.5) + Math.min(limb ? 1.6 : 2.6, Math.max(0, reach + x) * 0.035);

// Where a raven's feet are at x: on top of a limb.
export function branchTop(x, limb, reach) {
    const line = through(spots(limb, reach), 6);
    let best = line[0];
    for (const spot of line) {
        if (Math.abs(spot[0] - x) < Math.abs(best[0] - x))
            best = spot;
    }
    return Math.round(best[1] - thick(x, reach, limb) / 2);
}

/* Paint it.
 *   reach   how far it reaches into the bar, in pixels: [lower, upper limb]
 */
export function drawBranch(dot, [low, high]) {
    const c = {loose: 0, dot: (colour, x, y, w, h, alpha) => dot(colour, Math.round(x), Math.round(y), w, h, alpha)};
    [low, high].forEach((reach, limb) => {
        if (reach < 3)
            return;
        const points = spots(limb, reach);
        const long = points.at(-1)[0] - points[0][0];
        const at = u => points[0][0] + long * u;
        const wood = bark(limb ? 3 : 1);
        strand(c, points, u => (-at(u) > reach ? 0.6 : thick(at(u), reach, limb)),
            (x, y, m) => (-x > reach ? null : m > 0.75 && noise(x >> 1, 5, 2) < 0.4 ? bark(5)(x, y) : wood(x, y)), {rough: 0.9, seed: 1 + limb});
        // Twigs, and here and there a leaf that is left. (Not where the names
        // are, nor the heads of those below.)
        const down = limb === 0;
        for (let i = 0; i * 23 + 30 < reach - 6; i++) {
            const x = -(i * 23 + 30 + Math.round(noise(i, limb, 8) * 8));
            const far = Math.min(1, (reach + x) / 14);
            const y = branchTop(x, limb, reach) + (down ? 2 : 0);
            const long = (3 + noise(i, limb, 10) * 3) * far;
            strand(c, [[x, y], [x - long * 0.6, y + (down ? long * 0.5 : -long * 0.6)], [x - long * 1.3, y + (down ? long * 0.6 : -long)]],
                u => 1.5 - 0.7 * u, bark(6), {rough: 0.3, seed: 20 + i});
            if (noise(i, limb, 12) < 0.4 && far === 1) {
                for (const [dx, dy] of [[0, 0], [1, 0], [1, 1]])
                    c.dot(THORN.r, x - long * 1.3 + dx, y + (down ? long * 0.6 : -long) + dy, 1, 1, 1);
            }
        }
    });
}

/* Where each of `count` ravens sits, the first one next to the edge:
 * [{x: of its feet, limb}], and how far the limbs reach.
 *   names   how wide each of their names is, with what is around it
 */
export function seats(count, names) {
    if (count > BRANCH.row) {
        // The odd ones sit above the even ones.
        const list = Array.from({length: count}, (_, i) => ({x: -(BRANCH.room + 10 + (i >> 1) * BRANCH.close + (i % 2) * 5), limb: i % 2}));
        const reach = limb => Math.max(0, ...list.filter(s => s.limb === limb).map(s => -s.x)) + BRANCH.tip + 3;
        return {list, reach: [reach(0), reach(1)], width: Math.max(reach(0), reach(1))};
    }
    let x = -BRANCH.room;
    const list = [];
    for (let i = 0; i < count; i++) {
        x -= names[i] + BRANCH.raven - 7;       // (its feet are 7 pixels from its tail)
        list.push({x, limb: 0});
        x -= 7;
    }
    const reach = count ? -x + BRANCH.tip : 0;
    return {list, reach: [reach, 0], width: reach};
}
