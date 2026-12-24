// SPDX-License-Identifier: GPL-3.0-or-later

/* The flights of the shadow king's ravens, now that they come in twos (see
 * drawFlight in royal.js for those of the others, and for the way they take).
 *
 *   'sent'    from the king: it gathers out of his smoke
 *   'moves'   from an arm to the branch, or back: it is a raven all the way
 *   'home'    to the king: it goes up in smoke, as before
 */
import {smooth, within} from './painter.js';
import {birdFlies} from './ravens.js';
import {wayThere} from './royal.js';

const SPEED = 330;              // pixels in a second
const LEAST = {sent: 0.9, moves: 0.7, home: 0.8};
const MOST = {sent: 2.0, moves: 2.0, home: 2.0};

/* Plan one. `from`, `to`: where it starts, and where its feet are when it is
 * there, [x, y]; both may change while it flies.
 *   later   so many seconds it is slower than the other one of the two. It
 *           leaves with it and takes its time at the end, until there is an arm.
 *   low     so much deeper it flies in the middle of its way
 *   base    the colour of the king's chat, for its eyes (or null)
 *   lost    there is no king any more: it flies up and away, and `to` only
 *           says to which side
 */
export function planWing(bird, from, to, kind, {later = 0, low = 0, base = null, lost = false} = {}) {
    const far = Math.abs(to[0] - from[0]);
    return {
        bird, from: [...from], to: [...to], kind, low, base, lost,
        way: to[0] >= from[0] ? 1 : -1,
        lands: within(far / SPEED, LEAST[kind], MOST[kind]) + later, slows: later ? 1.8 : 1,
    };
}

// How far along its way it is, 0 to 1.
const along = (wing, t) => 1 - (1 - within(t / wing.lands, 0, 1)) ** wing.slows;

// Where the middle of its body is after t seconds.
export function wingAt(wing, t) {
    const s = along(wing, t);
    const [x, y] = wayThere(wing, s);
    return [x, y + wing.low * smooth(within(s * 4, 0, 1)) * smooth(within((1 - s) * 4, 0, 1))];
}

// `dot(colour, x, y, w, h, alpha)` paints one square.
export function drawWing(dot, wing, t) {
    if (t < 0 || t >= wing.lands)
        return;
    const s = along(wing, t);
    birdFlies(dot, wing.bird, ...wingAt(wing, t), t, wing.way, wing.kind === 'moves' ? 0.5 : s, wing.kind === 'home', wing.base);
}
