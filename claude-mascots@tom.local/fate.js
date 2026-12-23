// SPDX-License-Identifier: GPL-3.0-or-later

/* Strokes of fate (one of the extras, see extras.js). A mascot that has to
 * go, with nobody there to do it, does not have to burst by itself:
 * something comes for it.
 *
 *   - Dust: the mascot turns to dust. It goes grey and crumbles, grain by
 *     grain, from the side the wind comes from, and the wind carries the
 *     grains off along the bar. No blood, and no sound.
 *   - Lightning: NOT USED AT THE MOMENT. It is kept here for a character to
 *     come, one that kills with lightning. Two bolts feel their way in from
 *     the two ends of the top bar and meet in the mascot. For a moment one
 *     bolt of lightning crosses the whole bar, and the bar lights up. It
 *     strikes twice, then it breaks up and fades. (dev/preview-motion.js
 *     still plays it. In version 0.8, _strikeDown() in extension.js played
 *     it in the bar.)
 *
 * This file makes these up and draws them, like extras.js does for the
 * shots from afar. extension.js decides when, and dev/preview-motion.js
 * plays it on a page.
 *
 * All sizes here are in pixels of a 100 % screen, measured from the left end
 * of the top bar and from its top. `px` is how many real pixels that is (2
 * on a 200 % screen). The bolt is made of pixels that big, like the mascots.
 */
import Cairo from 'cairo';

import {filmFrame, filmSeconds, paintFilm} from './films.js';
import SPARK from './films/spark.js';

// ---- lightning (kept for later, see above) ------------------------------------------------------------------

/* When what happens, in seconds.
 *   leads     the two bolts take so long to find the mascot
 *   seen      after so long the mascot sees them coming
 *   strikes   then the bolt is bright for so long,
 *   dark      nearly gone for so long,
 *   again     bright once more for so long,
 *   fades     and takes so long to break up and fade
 */
export const BOLT = {
    leads: 0.34,
    seen: 0.12,
    strikes: 0.09,
    dark: 0.06,
    again: 0.1,
    fades: 0.5,
};

const STEPS = 9;                // the bolts come nearer in so many jumps
const TIP = 7;                  // so many pixels of their tips are bright
const FINDS = 70;               // from this near on they bend to the mascot
const FORKS = 0.3;              // at so many of its corners a bolt forks

const CORE = [0.95, 0.97, 1];
const GLOW = [0.48, 0.64, 1];
const FLASH = [0.78, 0.84, 1];

const within = (v, least, most) => Math.max(least, Math.min(most, v));

/* A jagged line through these corners ([[x, y], ...], each one further
 * along than the one before, to the left or to the right), as what is lit of
 * it in every column of pixels: [[x, from, to, part], ...] in the order of
 * the corners. `part` counts the stretches between the corners.
 */
function columnsOf(corners) {
    const columns = [];
    for (let i = 1; i < corners.length; i++) {
        const [ax, ay] = corners[i - 1];
        const [bx, by] = corners[i];
        const way = bx >= ax ? 1 : -1;
        const wide = Math.abs(bx - ax);
        // (The last stretch takes its far end as well.)
        const count = i === corners.length - 1 ? wide + 1 : wide;
        for (let n = 0; n < count; n++) {
            const here = Math.round(ay + (by - ay) * n / Math.max(1, wide));
            const next = Math.round(ay + (by - ay) * Math.min(wide, n + 1) / Math.max(1, wide));
            columns.push([ax + way * n, Math.min(here, next), Math.max(here, next), i - 1]);
        }
    }
    return columns;
}

/* One bolt, from an end of the bar to the mascot.
 *   from, to     [x, y]: where it starts, and where it strikes
 *   top, bottom  it stays between these
 * Returns
 *   columns   what is lit of it (see columnsOf), from where it starts
 *   breaks    for every stretch of it: when it is gone while the bolt fades,
 *             0 (first) to 1 (last)
 *   forks     the small bolts that leave it: {columns, after, second}.
 *             `after`: so many columns of the bolt come before it.
 *             `second`: it is seen when the bolt strikes again, not before.
 */
function makeArm(from, to, top, bottom, random) {
    const way = to[0] >= from[0] ? 1 : -1;
    const corners = [[Math.round(from[0]), Math.round(from[1])]];
    let [x, y] = corners[0];
    let up = random() < 0.5 ? -1 : 1;
    while (Math.abs(to[0] - x) > 16) {
        x += way * Math.round(4 + random() * 9);
        // Up, down, up: mostly in turns.
        if (random() < 0.8)
            up = -up;
        y += up * (2 + random() * 9);
        const left = Math.abs(to[0] - x);
        if (left < FINDS)
            y += (to[1] - y) * (1 - left / FINDS) * 0.7;
        y = Math.round(within(y, top, bottom));
        corners.push([x, y]);
    }
    if (to[0] !== x)
        corners.push([to[0], to[1]]);

    const columns = columnsOf(corners);
    const breaks = corners.map(() => 0.2 + 0.8 * random());

    // Forks: a few short stretches that leave a corner, on and away from
    // where the bolt itself goes next.
    const forks = [];
    let after = 0;
    for (let i = 1; i < corners.length - 2; i++) {
        after += Math.abs(corners[i][0] - corners[i - 1][0]);
        if (random() >= FORKS)
            continue;
        const away = corners[i + 1][1] > corners[i][1] ? -1 : 1;
        const fork = [corners[i]];
        let [fx, fy] = corners[i];
        const stretches = 2 + Math.floor(random() * 2);
        for (let n = 0; n < stretches; n++) {
            fx += way * Math.round(3 + random() * 6);
            fy = Math.round(within(fy + away * (1 + random() * 6), top - 2, bottom + 3));
            fork.push([fx, fy]);
        }
        forks.push({columns: columnsOf(fork), after, second: random() < 0.5});
    }
    return {columns, breaks, forks};
}

/* Make up the lightning for a mascot.
 *   length, height   how long and how high the top bar is
 *   hit              [x, y]: where it strikes (the middle of the mascot)
 *   random           where chance comes from
 * Returns what drawBolt needs. In it, in seconds:
 *   seen      when the mascot sees it coming
 *   hits      when it strikes: the mascot bursts
 *   seconds   when all of it is gone
 */
export function makeBolt(length, height, hit, random = Math.random) {
    hit = hit.map(Math.round);
    const top = 2;
    const bottom = Math.max(top + 4, height - 6);
    const arms = [0, Math.round(length)].map(end =>
        makeArm([end, top + 2 + random() * (bottom - top - 4)], hit, top, bottom, random));
    const hits = BOLT.leads;
    return {
        length, height, hit, arms,
        seen: BOLT.seen,
        hits,
        seconds: Math.max(hits + BOLT.strikes + BOLT.dark + BOLT.again + BOLT.fades,
            hits + filmSeconds(SPARK)),
    };
}

/* Paints columns `from` to `to` of a list of them in one colour.
 *   grow    so many pixels more above and below (for a glow)
 *   fat     so many pixels more below alone (for a thick bolt)
 *   keep    part => is this stretch still there?
 */
function light(cr, px, columns, from, to, grow, fat, colour, alpha, keep = null) {
    if (alpha <= 0 || to <= from)
        return;
    for (let i = Math.max(0, from); i < Math.min(to, columns.length); i++) {
        const [x, lo, hi, part] = columns[i];
        if (keep && !keep(part))
            continue;
        cr.rectangle(x * px, (lo - grow) * px, px, (hi - lo + 1 + 2 * grow + fat) * px);
    }
    cr.setSourceRGBA(...colour, Math.min(1, alpha));
    cr.fill();
}

// A whole line of light: its glow, and its core on top. `bright`: 0 to 1.
// `thick`: the bolt itself while it strikes, twice as thick and with more
// of a glow.
function stroke(cr, px, columns, from, to, bright, thick, keep = null) {
    const fat = thick ? 1 : 0;
    if (thick)
        light(cr, px, columns, from, to, 2, fat, GLOW, 0.2 * bright, keep);
    light(cr, px, columns, from, to, 1, fat, GLOW, (thick ? 0.55 : 0.32) * bright, keep);
    light(cr, px, columns, from, to, 0, fat, CORE, bright, keep);
}

/* Draws the lightning, `t` seconds after it began. The drawing surface is
 * the whole top bar.
 */
export function drawBolt(cr, bolt, px, t) {
    cr.setAntialias(Cairo.Antialias.NONE);
    const since = t - bolt.hits;
    const [hx, hy] = bolt.hit;

    if (since < 0) {
        // Two thin bolts feel their way to the mascot, in jumps.
        const reached = Math.floor(t / bolt.hits * STEPS) / STEPS;
        for (const arm of bolt.arms) {
            const count = Math.round(arm.columns.length * reached);
            stroke(cr, px, arm.columns, 0, count - TIP, 0.5, false);
            stroke(cr, px, arm.columns, count - TIP, count, 1, false);
            for (const fork of arm.forks) {
                if (!fork.second && fork.after < count)
                    stroke(cr, px, fork.columns, 0, fork.columns.length, 0.35, false);
            }
        }
        return;
    }

    // It strikes: bright, nearly gone, bright again. Then it breaks up.
    const again = BOLT.strikes + BOLT.dark;
    const fading = again + BOLT.again;
    let bright = 1;
    let thick = true;
    let second = false;
    let keep = null;
    let flash = 0;
    if (since < BOLT.strikes) {
        flash = since < 0.05 ? 0.2 : 0;
    } else if (since < again) {
        bright = 0.22;
        thick = false;
    } else if (since < fading) {
        second = true;
        flash = since < again + 0.04 ? 0.12 : 0;
    } else {
        const gone = (since - fading) / BOLT.fades;
        second = true;
        thick = gone < 0.25;
        bright = Math.max(0, 1 - gone) ** 1.4;
    }

    // (The whole bar lights up.)
    if (flash > 0) {
        cr.setSourceRGBA(...FLASH, flash);
        cr.rectangle(0, 0, bolt.length * px, bolt.height * px);
        cr.fill();
    }
    for (const arm of bolt.arms) {
        if (since >= fading) {
            const gone = (since - fading) / BOLT.fades;
            keep = part => arm.breaks[part] > gone;
        }
        for (const fork of arm.forks) {
            if (fork.second === second)
                stroke(cr, px, fork.columns, 0, fork.columns.length, 0.6 * bright, false);
        }
        stroke(cr, px, arm.columns, 0, arm.columns.length, bright, thick, keep);
    }

    // Sparks fly where it strikes.
    const n = filmFrame(SPARK, since + 0.03);
    if (n !== null)
        paintFilm(cr, SPARK, n, hx * px, hy * px, px, {accent: GLOW});
}

// ---- dust -----------------------------------------------------------------------

/* When what happens, in seconds.
 *   waits     the mascot stands for so long first
 *   crumbles  then it takes so long until the last grain of it has left
 *   greys     a grain is grey for so long before it leaves
 *   drifts    every grain is in the air for so long: [at least, at most]
 * And how the grains fly, in pixels and seconds:
 *   speed     how fast the wind takes them: [at least, at most]
 *   rise      how fast they go up at first: [at least, at most]
 *   reach     further than this none of them gets
 */
export const DUST = {
    waits: 0.3,
    crumbles: 1.25,
    greys: 0.3,
    drifts: [0.55, 1.25],
    speed: [30, 95],
    rise: [4, 20],
    reach: 190,
};

const ASH = [0.63, 0.60, 0.58];

/* Turn a mascot to dust.
 *   grid      its picture (spriteGrid in sprites.js)
 *   way       where the wind blows: 1 to the right, -1 to the left
 *   random    where chance comes from
 * Returns what drawDust needs. In it, in seconds:
 *   gone      when the last grain has left
 *   seconds   when the last grain has faded
 */
export function makeDust(grid, way, random = Math.random) {
    const pick = ([least, most]) => least + random() * (most - least);
    const grains = [];
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
            const i = (y * grid.width + x) * 4;
            if (grid.data[i + 3] <= 0)
                continue;
            // The side the wind comes from goes first, and the top before
            // the feet. (Not in a clean line: some grains hold on.)
            const along = way > 0 ? x / grid.width : 1 - x / grid.width;
            const order = 0.7 * along + 0.3 * y / grid.height + 0.18 * (random() - 0.5);
            grains.push({
                x, y,
                colour: [grid.data[i], grid.data[i + 1], grid.data[i + 2]],
                alpha: grid.data[i + 3],
                leaves: DUST.waits + DUST.crumbles * within(order, 0, 1),
                life: pick(DUST.drifts),
                speed: pick(DUST.speed),
                rise: pick(DUST.rise),
                sway: random() * 2 * Math.PI,
            });
        }
    }
    const gone = DUST.waits + DUST.crumbles;
    return {grid, way, grains, gone, seconds: gone + DUST.drifts[1]};
}

/* Draws a mascot that turns to dust, `t` seconds after it began.
 *   left, top   where the top left corner of its picture is, in real pixels
 */
export function drawDust(cr, dust, left, top, px, t) {
    cr.setAntialias(Cairo.Antialias.NONE);
    left = Math.round(left);
    top = Math.round(top);
    const mix = (colour, ash) => colour.map((v, k) => v + (ASH[k] - v) * ash);

    for (const grain of dust.grains) {
        let {x, y} = grain;
        let alpha = grain.alpha;
        let ash;
        if (t < grain.leaves) {
            // Still part of it. It goes grey before it lets go.
            ash = 0.75 * within(1 - (grain.leaves - t) / DUST.greys, 0, 1);
        } else {
            const age = t - grain.leaves;
            if (age >= grain.life)
                continue;
            const spent = age / grain.life;
            // The wind takes it, faster and faster. It goes up a little
            // first, and sinks.
            x += dust.way * Math.min(DUST.reach, grain.speed * age * (0.55 + 1.1 * age));
            y += -grain.rise * age + 13 * age * age + 1.4 * Math.sin(grain.sway + age * 9);
            alpha *= (1 - spent) ** 1.3;
            ash = 0.75 + 0.25 * spent;
        }
        cr.rectangle(left + Math.round(x) * px, top + Math.round(y) * px, px, px);
        cr.setSourceRGBA(...mix(grain.colour, ash), alpha);
        cr.fill();
    }
}
