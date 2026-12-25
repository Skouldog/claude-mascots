// SPDX-License-Identifier: GPL-3.0-or-later

/* What each king does with those who work for him: what he sends, how they come
 * and die, and what waits at the right end of the bar until you have been there.
 * flow.js says when something happens, shadowstage.js shows it. For one king more
 * his way only has to be added below. (Without one he would have his people around
 * him at work and at rest: see _sendRavens in extension.js.)
 *
 * What holds them while they work is what they wear (see `court` in court.js).
 *
 * A way is
 *   times               if it is slower or faster: see TIMES in flow.js
 *   lands               [x, y] where what he sends arrives, from the left edge
 *                       of the body of the man
 *   plan(from, to, kind, {seed, base})
 *                       a flight, with `lands`: how many seconds it takes. kind:
 *                       'sent', 'moves', 'back' or 'home' (see waykit.js)
 *   draw(dot, flight, t)
 *   come                {whole: from then on he himself is seen, seconds: until
 *                       it is over}
 *   makeCome({design, seed, way, room}), drawCome(dot, come, t)
 *                       way: 1 if it came from the left, -1 from the right
 *   spreads             true: it reaches so far to the sides then that it has to
 *                       know how much room there is. `room`, there and in the
 *                       flight that brings him (see flow.js), or null
 *   die                 {bursts, gone: he is not there any more, seconds,
 *                       leaves: when his sign, what is left of him, goes to its
 *                       place, from: [x, y] where from}
 *   makeDeath({design, pose, gore, seed}), drawDeath(dot, death, t)
 *                       gore: how many have died before him, and he, 1 to 5
 *   place               where the signs wait: {row: so many have a name each,
 *                       room: from the edge to the first one, wide: how wide one
 *                       is, close: with many of them, tip: what goes on after
 *                       the last one, hangs: true if all of it hangs from the
 *                       upper edge of the bar, moves: true if something in it
 *                       moves by itself}
 *   seatY               so far down a sign is there
 *   drawPlace(dot, reach, {list, gore, t})
 *                       what they hang on, or lie on. x: from the edge, to the
 *                       left (below 0); list: [{x}] of those who are there
 *   drawSign(dot, x, {t, age, seed, gore, base})
 *                       x: its middle, from the edge
 *
 * In every scene x is measured from the left edge of his body, y from the top of
 * his picture, and t is in seconds. `dot(colour, x, y, w, h, alpha)` paints one
 * square. `base` is the colour of the king's chat, or null.
 *
 * The shadow king has some of this in a form of his own (see wayshadow.js).
 */
import {RISEN} from './waybone.js';
import {PIERCED} from './wayfallen.js';
import {BALL} from './wayfire.js';
import {COIN} from './waygold.js';
import {LANCE} from './wayice.js';
import {seatsOf} from './waykit.js';
import {CRASH} from './waymoon.js';
import {SWARM} from './wayraven.js';
import {SHADOW} from './wayshadow.js';

// They are a little slower than the shadow king: there is more to see.
const TIMES = {apart: 0.22, crowd: 1.0, wave: 0.35};
// Very many signs move closer still, so they never take more room than this.
const MOST = 216;

/* Fills in what follows from the rest. In `place` that is
 *   hit, name    how far to each side of its middle a sign can be clicked, and
 *                where its name begins
 *   closeOf(count), full(count)   with many of them: how wide each one is, and
 *                how much room they need at the most
 *   seats(count, names)   {list: [{x, y, above}], reach, width}: where each of
 *                them is (above: over others), how far what they are on reaches
 *                (one number, or one for each part of it), and all of it
 */
function whole(way) {
    const {place, die, seatY} = way;
    const closeOf = count => Math.min(place.close, MOST / count);
    return {
        times: TIMES, ...way,
        // (The others move up when his sign is gone, too.)
        die: {...die, free: Math.min(die.seconds, Math.max(die.gone, die.leaves + 0.3))},
        place: {
            ...place, hit: place.wide / 2, name: place.wide / 2, closeOf, full: count => count * closeOf(count) + 40,
            seats(count, names) {
                const {list, reach} = seatsOf({...place, close: closeOf(count)}, count, names);
                return {list: list.map(({x}) => ({x, y: seatY, above: false})), reach: [reach], width: reach};
            },
        },
        drawPlace: (dot, [reach], more) => way.drawPlace(dot, Math.round(reach), more),
    };
}

export const WAYS = {
    shadowKing: SHADOW,
    fireKing: whole(BALL),
    iceKing: whole(LANCE),
    moonKing: whole(CRASH),
    boneKing: whole(RISEN),
    ravenKing: whole(SWARM),
    fallenKing: whole(PIERCED),
    king: whole(COIN),
};

// The way of this king, as flow.js knows him. (The shadow king, if it is not
// said who he is.)
export const wayFor = lord => WAYS[lord?.look] ?? WAYS.shadowKing;
