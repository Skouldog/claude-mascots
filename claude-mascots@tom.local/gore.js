// SPDX-License-Identifier: GPL-3.0-or-later

/* Blood, for what the kings do to their people (see ways.js): how it bursts out,
 * lies there, drips, and sticks to things. All of it only depends on the time and
 * on a number (`seed`). Sizes and places as in waykit.js.
 *
 * Mascots that do not burst (that is a setting) do not bleed, either: whatever is
 * painted in `withoutBlood` is without a drop. For that everything that is blood
 * has to have one of the colours in BLOOD, and nothing else may have them.
 */
import {BLOOD, FLOOR, noise, part} from './painter.js';
import {fast} from './strokes.js';

let dry = false;
export function withoutBlood(paint) {
    dry = true;
    try {
        return paint();
    } finally {
        dry = false;
    }
}
// Is this to be seen at all?
export const isSeen = colour => !dry || !BLOOD.includes(colour);
// Something with blood on it: `red`, or else what it is like without.
export const raw = (colour, red) => (dry ? colour : red);

/* Blood is dark and heavy. It flies in threads, not in balls; what hits
 * something runs down; what lies there becomes a pool with a dark edge. Never
 * bright and never even: that would be paint.
 *
 * gush: it bursts out of him. `gore`: how many have died here before, 0 to 5:
 * each of them makes it more.
 *   x, y    where from, and `wide`: over what width
 *   up      how much of it goes up (1), or to the sides (0)
 *   lasts   seconds until the last of it has gone
 */
const GUSH = 2.6;
export function gush(dot, t, {seed = 1, gore = 0, x = 12, y = 17, wide = 12, up = 0.7, side = 0, lasts = GUSH, floor = FLOOR,
    wall = true, amount = 1} = {}) {
    if (dry || t < 0 || t >= lasts)
        return;
    const fades = 1 - part(t, lasts - 0.7, lasts);
    // On what is behind him: blots, that run down.
    const blots = wall ? Math.round((3 + gore * 4) * amount) : 0;
    for (let i = 0; i < blots; i++) {
        const far = (8 + noise(i, seed, 1) * (18 + gore * 5)) * (i % 2 ? 1 : -1) + side * 8;
        const at = 0.04 + Math.abs(far) / 260;
        if (t < at)
            continue;
        const [bx, by] = [Math.round(x + far), Math.round(2 + noise(i, seed, 2) ** 1.4 * 17)];
        const size = 1 + Math.floor(noise(i, seed, 3) * (gore > 2 ? 3.2 : 2.4));
        const runs = Math.floor((2 + 9 * noise(i, seed, 4)) * fast(part(t, at + 0.12, at + 1.5)) * (size > 1 ? 1 : 0.4));
        for (let r = 0; r < size; r++) {
            const less = size > 2 && (r === 0 || r === size - 1) ? 1 : 0;
            dot(BLOOD[1], bx + less, by + r, size - less, 1, 0.9 * fades);
        }
        dot(BLOOD[2], bx + (size >> 1), by + size, 1, Math.min(runs, 25 - by - size), 0.9 * fades);
        if (runs > 1 && by + size + runs < 26)
            dot(BLOOD[1], bx + (size >> 1), by + size + runs - 1, 1, 1, fades);
        // (Small ones around it, away from where it came from.)
        if (size > 1)
            dot(BLOOD[1], bx + Math.sign(far) * (size + 1), by + (i % 3) - 1, 1, 1, 0.8 * fades);
    }
    // The pool under him.
    const reach = Math.round((5 + gore * 3.4) * amount * fast(part(t, 0.12, 0.9)));
    pool(dot, x + side * 3, reach, {seed, floor, alpha: fades, deep: gore > 2 ? 2 : 1});
    // What flies.
    const drops = Math.round((30 + gore * 17) * amount);
    for (let i = 0; i < drops; i++) {
        const late0 = noise(i, seed, 10) ** 2 * (0.10 + gore * 0.03);
        const s0 = t - late0;
        if (s0 < 0)
            continue;
        const turn = -Math.PI / 2 + (noise(i, seed, 11) - 0.5) * Math.PI * (1.25 - up * 0.6) + side * 0.5;
        const speed = (45 + 150 * noise(i, seed, 12) ** 1.3) * (0.9 + gore * 0.05);
        const [vx, vy] = [Math.cos(turn) * speed * 0.85, Math.sin(turn) * speed];
        const [sx, sy] = [x + (noise(i, seed, 13) - 0.5) * wide, y + (noise(i, seed, 14) - 0.5) * 8];
        const size = noise(i, seed, 15) < 0.26 ? 2 : 1;
        const lands = (-vy + Math.sqrt(vy * vy + 1040 * Math.max(0, floor - 0.5 - sy))) / 1040;
        const shade = BLOOD[noise(i, seed, 16) < 0.3 ? 0 : noise(i, seed, 16) < 0.75 ? 1 : 2];
        if (s0 < lands) {
            // (A thread: it is where it was a moment ago, too.)
            for (let k = size > 1 ? 2 : 1; k >= 0; k--) {
                const s = Math.max(0, s0 - k * 0.016);
                dot(k ? BLOOD[1] : shade, sx + vx * s, sy + vy * s + 520 * s * s, k ? 1 : size, k ? 1 : size, k ? 0.85 : 1);
            }
        } else {
            const [px, wide2] = [sx + vx * lands, size + (noise(i, seed, 17) < 0.5 ? 1 : 0)];
            dot(BLOOD[noise(i, seed, 18) < 0.5 ? 1 : 2], px, floor - (noise(i, seed, 19) < 0.5 ? 1 : 0), wide2, 1,
                0.95 * fades);
        }
    }
}
// A pool on the ground.
export function pool(dot, x, reach, {seed = 1, floor = FLOOR, alpha = 1, deep = 1} = {}) {
    if (dry)
        return;
    for (let i = -reach; i <= reach; i++) {
        const edge = reach - Math.abs(i);
        if (edge < 2 && noise(i, seed, 30) < 0.5)
            continue;
        dot(edge < 2 ? BLOOD[2] : noise(i, seed, 31) < 0.16 ? BLOOD[0] : BLOOD[1], x + i, floor, 1, 1, alpha);
        if (deep > 1 && edge > 3 + noise(i, seed, 32) * 2)
            dot(noise(i, seed, 33) < 0.6 ? BLOOD[2] : BLOOD[1], x + i, floor + 1, 1, 1, alpha);
        if (deep > 2 && edge > 8 + noise(i, seed, 34) * 3)
            dot(BLOOD[2], x + i, floor + 2, 1, 1, alpha);
    }
}
/* So much of something is red after so many deaths: tells of one square of it
 * whether it is, and how. */
const RED = [0, 0.12, 0.23, 0.35, 0.48, 0.62];
export function gory(gore, x, y, near = 1) {
    if (dry || gore <= 0 || noise(x >> 1, y >> 1, 61) >= RED[Math.min(5, Math.round(gore))] * near)
        return null;
    return BLOOD[noise(x, y, 62) < 0.34 ? 1 : 2];
}
// It drips off something at x, y, now and then.
export function drips(dot, x, y, time, {every = 24, offset = 0, floor = FLOOR} = {}) {
    const n = (time + offset) % every;
    if (dry)
        return;
    if (n < 3) {
        dot(BLOOD[1], x, y, 1, n < 2 ? 1 : 2);
        return;
    }
    const fell = n - 3;
    const down = y + 1 + fell * (fell + 1) / 2;
    if (down < floor - 1)
        dot(BLOOD[1], x, down, 1, 2);
    else if (down < floor + 6)
        dot(BLOOD[1], x - 1, floor, 3, 1);
}
