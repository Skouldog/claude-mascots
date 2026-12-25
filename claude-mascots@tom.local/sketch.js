// SPDX-License-Identifier: GPL-3.0-or-later

/* A picture that is worked out first, and painted later. So it is known how far
 * it reaches to both sides, and whether it is still the same as the last time:
 * then nothing has to be painted at all.
 *
 *   sketch.draw(paint)     paint(dot): dot(colour, x, y, w, h, alpha) is one
 *                          square, in pixels of a 100 % screen
 *   sketch.from, sketch.to    from the leftmost to the rightmost of them. (With
 *                          nothing on it `to` is below `from`.)
 *   sketch.isNew           true: it is another picture than the one before
 *   sketch.paint(cr, px, left, top)   left, top: where x and y are 0, in real
 *                          pixels
 */
import {isSeen} from './gore.js';

const SPOT = 8;                 // x, y, w, h, alpha, red, green, blue

export class Sketch {
    constructor() {
        this._spots = new Float32Array(SPOT * 256);
        this._last = new Float32Array(SPOT * 256);
        this._end = this._lastEnd = 0;
        this.from = Infinity;
        this.to = -Infinity;
        this.isNew = false;
        this._dot = this._put.bind(this);
    }

    draw(paint) {
        [this._spots, this._last] = [this._last, this._spots];
        this._lastEnd = this._end;
        this._end = 0;
        this.from = Infinity;
        this.to = -Infinity;
        paint(this._dot);
        this.isNew = this._end !== this._lastEnd;
        for (let i = 0; i < this._end && !this.isNew; i++)
            this.isNew = this._spots[i] !== this._last[i];
    }

    _put(colour, x, y, w = 1, h = 1, alpha = 1) {
        if (!(alpha > 0) || w <= 0 || h <= 0 || y + h <= 0 || !isSeen(colour))
            return;
        x = Math.round(x);
        y = Math.round(y);
        this.from = Math.min(this.from, x);
        this.to = Math.max(this.to, x + w);
        alpha = Math.fround(Math.min(1, alpha));
        const [r, g, b] = colour;
        let s = this._spots;
        const i = this._end;
        // (Next to the last one, and the same: that one gets wider.)
        const last = i - SPOT;
        if (i > 0 && s[last + 1] === y && s[last] + s[last + 2] === x && s[last + 3] === h && s[last + 4] === alpha &&
            s[last + 5] === Math.fround(r) && s[last + 6] === Math.fround(g) && s[last + 7] === Math.fround(b)) {
            s[last + 2] += w;
            return;
        }
        if (i + SPOT > s.length) {
            this._spots = new Float32Array(s.length * 2);
            this._spots.set(s);
            s = this._spots;
        }
        s[i] = x;
        s[i + 1] = y;
        s[i + 2] = w;
        s[i + 3] = h;
        s[i + 4] = alpha;
        s[i + 5] = r;
        s[i + 6] = g;
        s[i + 7] = b;
        this._end = i + SPOT;
    }

    // Which colours are in it: 'red,green,blue'.
    colours() {
        const all = new Set();
        for (let i = 0; i < this._end; i += SPOT)
            all.add(this._spots.subarray(i + 5, i + SPOT).join());
        return [...all];
    }

    paint(cr, px, left, top) {
        const s = this._spots;
        for (let i = 0; i < this._end; i += SPOT) {
            // (Squares of the same colour are painted together, if one does not
            // shine through the other.)
            const goes = i > 0 && s[i + 4] === 1 && s[i - 4] === 1 &&
                s[i + 5] === s[i - 3] && s[i + 6] === s[i - 2] && s[i + 7] === s[i - 1];
            if (!goes) {
                if (i > 0)
                    cr.fill();
                cr.setSourceRGBA(s[i + 5], s[i + 6], s[i + 7], s[i + 4]);
            }
            cr.rectangle(left + s[i] * px, top + s[i + 1] * px, s[i + 2] * px, s[i + 3] * px);
        }
        if (this._end > 0)
            cr.fill();
    }
}
