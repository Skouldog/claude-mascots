// SPDX-License-Identifier: GPL-3.0-or-later

/* The end of one of the shadow king's people: the vines that held him crush
 * him, in two pulls, and he bursts (the usual burst, see effects.js). Then
 * they spring open, bloody, and sink into the ground. If mascots do not burst
 * (that is a setting), the vines pull him down into the ground instead, and
 * no blood is seen.
 *
 * It is a picture of its own, like a shot (see extras.js): from its first
 * moment on it shows him, and the mascot itself is no longer seen.
 */
import Cairo from 'cairo';

import {drawBurst, makeBurst} from './effects.js';
import {noise, painter, part, smooth, within} from './painter.js';
import {BODY, MASCOT_COLORS, PROPS, spriteGrid} from './sprites.js';

export const CRUSH = {
    bursts: 0.8,        // seconds: until he bursts (or is under the ground)
    sinks: 0.95,        // from then on the vines sink into the ground,
    sunk: 1.65,         // and now they are gone: the others may move up
    seconds: 3.1,       // until the last drop has faded
    room: 68,           // so far to each side of his body the picture reaches
};

// How tight they are after t seconds: a first pull, he holds against it, and
// a second one.
function squeezed(t, bursts) {
    if (t < 0.26)
        return 0.42 * smooth(t / 0.26);
    if (t < 0.46)
        return 0.42 + 0.03 * Math.sin(t * 70);
    if (t < CRUSH.bursts)
        return 0.42 + 0.58 * ((t - 0.46) / (CRUSH.bursts - 0.46)) ** 1.6;
    if (!bursts)
        return 1;
    // They spring open, a little too far, and hang there.
    const open = part(t, CRUSH.bursts, CRUSH.bursts + 0.16);
    return 1 - 1.55 * smooth(open) + 0.25 * part(t, CRUSH.sinks, CRUSH.sinks + 0.3);
}

/* Plan it.
 *   design   what he wears: his vines
 *   pose     how he stood
 *   gore     how many the vines have killed before him
 *   bursts   false: he is pulled into the ground instead
 */
export function makeCrush(design, pose, gore, bursts = true) {
    const held = {...pose, frame: 'armsUp', lift: 0, look: 0, eyesClosed: false, calls: false, busy: false, held: true, freed: 0};
    // (Without the vines and the raven: those are painted around him.)
    const bare = {...design, raven: undefined};
    return {
        design, gore, bursts, pose: held,
        eyes: [false, true].map(eyesClosed => spriteGrid({...held, eyesClosed, grown: 0, bound: 0}, MASCOT_COLORS, bare)),
        burst: bursts && makeBurst({frame: 'armsUp', lift: 0}, MASCOT_COLORS, false),
    };
}

// They crush his middle first. What was in there goes up into his head: that
// swells, and gets red (`red`: how much). `down`: so far he is in the ground
// already.
function drawSqueezed(cr, grid, q, t, red, down) {
    const middle = grid.left + BODY.width / 2;
    const shakes = q > 0.3 && Math.floor(t * 24) % 2 ? 1 : 0;
    const tall = 1 + 0.16 * q;
    for (let y = 0; y < BODY.ground - down; y++) {
        const from = Math.floor(BODY.ground - (BODY.ground - y - 0.5) / tall);
        if (from < 0)
            continue;
        const waist = Math.cos(within((y - 19) / 9, -1, 1) * Math.PI / 2) ** 0.8;
        const wide = (1 + 0.1 * q) * (1 - 0.68 * q * waist);
        for (let x = -20; x < 20; x++) {
            const col = Math.floor(middle + (x + 0.5) / wide);
            if (col < 0 || col >= grid.width)
                continue;
            const i = (from * grid.width + col) * 4;
            if (grid.data[i + 3] <= 0)
                continue;
            const k = red * 0.6 * (noise(x >> 1, from >> 1, 5) < 0.3 + q * 0.5 ? 1 : 0.3);
            cr.setSourceRGBA(...[0.55, 0.05, 0.06].map((v, j) => grid.data[i + j] + (v - grid.data[i + j]) * k), grid.data[i + 3]);
            cr.rectangle(BODY.width / 2 + x + shakes, y + down, 1, 1);
            cr.fill();
        }
    }
}

/* Draws it, `t` seconds after it began.
 *   left, top   where his body begins and where the top of his picture is, in
 *               real pixels
 *   time        counts up in steps, for what moves by itself
 */
export function drawCrush(cr, crush, left, top, px, t, time = 0) {
    if (t < 0 || t >= CRUSH.seconds)
        return;
    cr.setAntialias(Cairo.Antialias.NONE);
    const gone = t >= CRUSH.bursts;
    const {costume} = PROPS[crush.design.prop];
    const q = squeezed(t, crush.bursts);
    const grown = 1 - within((t - CRUSH.sinks) / (CRUSH.sunk - CRUSH.sinks), 0, 1) ** 1.3;
    cr.save();
    cr.translate(Math.round(left), Math.round(top));
    cr.scale(px, px);
    const add = (x, y, w, h, colour, alpha = 1) => {
        cr.setSourceRGBA(...colour, alpha);
        cr.rectangle(x, y, w, h);
        cr.fill();
    };
    if (grown > 0) {
        const pose = {...crush.pose, time, grown, bound: grown, drag: 0, crush: q || 0.001, gore: crush.gore + (gone && crush.bursts ? 1 : 0)};
        const c = painter(add, {head: 0, hand: 0, left: 0, lift: 0, eyes: []}, pose, crush.design.accent ?? [0.35, 0.7, 0.9]);
        costume.behind(c);
        if (!gone) {
            const down = crush.bursts ? 0 : Math.round(20 * part(t, 0.42, CRUSH.bursts) ** 1.5);
            drawSqueezed(cr, crush.eyes[t > 0.24 && t < 0.5 ? 1 : 0], crush.bursts ? q : Math.min(q, 0.5), t, crush.bursts ? q : 0, down);
        }
        costume.front(c);
    }
    cr.restore();
    if (gone && crush.burst)
        drawBurst(cr, crush.burst, left, top, px, t - CRUSH.bursts);
}
