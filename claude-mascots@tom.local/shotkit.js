// SPDX-License-Identifier: GPL-3.0-or-later

/* What the kills of the looks with a scenery are drawn with (whirl.js,
 * boulders.js, sunlock.js, blades.js, freeze.js; see extras.js for how a shot
 * is played).
 *
 * Everything on a stage is drawn as if it came from the left. x is measured
 * from the middle of the one that is hit, y from the top of its picture; the
 * ground is at y = GROUND. A stage puts it in its place, and mirrors it.
 */
import Cairo from 'cairo';

import {BODY} from './sprites.js';

export const GROUND = BODY.ground;
export const WHITE = [1, 1, 1];

export const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));
// How much of `long` seconds is over, `from` being when they began: 0 to 1.
export const part = (t, from, long) => within((t - from) / long);
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const between = (a, b, k) => a + (b - a) * k;
// A number from 0 to 1 that looks like chance, always the same for the same
// numbers.
export const speck = (a, b = 0) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
};
export const paint = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
// {letter: '#rrggbb'} as colours that a stage can paint with.
export const paints = colours => Object.fromEntries(
    Object.entries(colours).map(([letter, s]) => [letter, paint(s)]));

// How far it is from the one that kills to the other one, along the bar.
export const acrossOf = shot => Math.abs(shot.to[0] - shot.from[0]);

export class Stage {
    constructor(cr, shot, px) {
        this._cr = cr;
        this._shot = shot;
        cr.save();
        cr.setAntialias(Cairo.Antialias.NONE);
        cr.translate(Math.round(shot.to[0] * px), Math.round((shot.floor - GROUND) * px));
        cr.scale(shot.way * px, px);
    }

    end() {
        this._cr.restore();
    }

    dot(colour, x, y, w = 1, h = 1, alpha = 1) {
        if (alpha <= 0 || !colour)
            return;
        this._cr.setSourceRGBA(...colour, Math.min(1, alpha));
        this._cr.rectangle(Math.round(x), Math.round(y), w, h);
        this._cr.fill();
    }

    /* A picture that was worked out (Sheet.layer() in scenery.js), moved by
     * dx and dy. `colours`: letter -> colour. Nothing of it is seen below the
     * ground. */
    layer(picture, colours, dx, dy, alpha = 1) {
        const cr = this._cr;
        dx = Math.round(dx);
        dy = Math.round(dy);
        for (const [letter, list] of picture) {
            if (!colours[letter] || alpha <= 0)
                continue;
            for (let i = 0; i < list.length; i += 4) {
                const y = list[i + 1] + dy;
                const high = Math.min(list[i + 3], GROUND - y);
                if (high > 0)
                    cr.rectangle(list[i] + dx, y, list[i + 2], high);
            }
            cr.setSourceRGBA(...colours[letter], Math.min(1, alpha));
            cr.fill();
        }
    }

    // The pixels of the one that is hit, [x, y, colour, alpha], once the shot
    // shows it itself (see `takes` in extras.js). Those of one colour are
    // next to each other.
    get victim() {
        const {victim, way, to} = this._shot;
        if (!victim)
            return [];
        if (!victim.spots) {
            const {grid: {width, height, data}, at} = victim;
            const left = Math.round(at[0] - to[0]);
            victim.spots = [];
            for (let i = 0; i < width * height; i++) {
                const [r, g, b, alpha] = data.slice(i * 4, i * 4 + 4);
                if (alpha <= 0)
                    continue;
                const x = left + i % width;
                victim.spots.push([way > 0 ? x : -1 - x, Math.floor(i / width), [r, g, b], alpha]);
            }
            const key = ([, , [r, g, b]]) => r * 65536 + g * 256 + b;
            victim.spots.sort((a, b) => key(a) - key(b));
        }
        return victim.spots;
    }

    // Paints that one. change(x, y, colour) says where a pixel is seen, and in
    // which colour: [x, y] or [x, y, colour, alpha], or null.
    paintVictim(change = (x, y) => [x, y]) {
        this.spots(this.victim, change);
    }

    // The same for any pixels: [[x, y, colour, alpha], ...].
    spots(list, change) {
        const cr = this._cr;
        let last = null;
        for (const [x, y, colour, alpha] of list) {
            const seen = change(x, y, colour);
            if (!seen)
                continue;
            const [toX, toY, c = colour, solid = 1] = seen;
            const now = [...c, alpha * solid];
            if (last && now.some((v, i) => v !== last[i])) {
                cr.setSourceRGBA(...last);
                cr.fill();
            }
            last = now;
            cr.rectangle(Math.round(toX), Math.round(toY), 1, 1);
        }
        if (last) {
            cr.setSourceRGBA(...last);
            cr.fill();
        }
    }
}
