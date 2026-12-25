// SPDX-License-Identifier: GPL-3.0-or-later

/* What the places in the title bar are made with (places.js, ownplaces.js).
 * All of them are pixels of a 100 % screen, from the top left corner of the
 * room of the place.
 */
import {within} from './painter.js';

export const HEIGHT = 40;           // the room of a place, in pixels
export const GROUND = 35;           // the row where the ground begins

// Chance that is always the same for the same spot: a wall must not look
// different every time it is painted.
export function chance(x, y = 0, k = 0) {
    const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
}

export const mix = (a, b, share) => a.map((v, i) => v + (b[i] - v) * share);
export const shade = (colour, by) => colour.map(v => Math.min(1, v * by));
export const step = (ramp, v) => ramp[within(Math.round(v), 0, ramp.length - 1)];
const soft = v => v * v * (3 - 2 * v);

// A soft line of hills, 0 to 1. `long`: from one hill to the next.
export function hills(x, k, long) {
    const i = Math.floor(x / long);
    const share = soft(x / long - i);
    return chance(i, k) * (1 - share) + chance(i + 1, k) * share;
}

// Which of 16 pixels take the next colour first, where two colours meet.
const WOVEN = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

// Paints into the room of a place, and never beside it.
//   put      paints one pixel: (x, y, colour, alpha)
//   width    how wide the room is
export class Brush {
    constructor(put, width) {
        this._put = put;
        this.width = width;
    }

    dot(x, y, colour, alpha = 1) {
        x = Math.round(x);
        y = Math.round(y);
        if (colour && alpha > 0 && x >= 0 && x < this.width && y >= 0 && y < HEIGHT)
            this._put(x, y, colour, Math.min(1, alpha));
    }

    // `colour` of this and of the others can be a function as well.
    box(x, y, width, height, colour, alpha) {
        for (let j = 0; j < height; j++) {
            for (let i = 0; i < width; i++)
                this.dot(x + i, y + j, typeof colour === 'function' ? colour(i, j) : colour, alpha);
        }
    }

    // Rows of letters, and which colour each of them is.
    art(rows, colours, x, y) {
        rows.forEach((row, j) => [...row].forEach((letter, i) =>
            this.dot(x + i, y + j, colours[letter])));
    }

    // `colour(x, y, share)`: share is 0 in the middle, 1 at the edge. A
    // fourth number in what it returns is how solid it is.
    disc(cx, cy, radius, colour) {
        for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
            for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
                const away = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
                const c = away <= radius ? colour(x, y, away / radius) : null;
                if (c)
                    this.dot(x, y, c.slice(0, 3), c[3]);
            }
        }
    }

    // All below the line `top(x)`. `colour(x, y, deep)`
    hill(top, colour) {
        for (let x = 0; x < this.width; x++) {
            const from = Math.round(top(x));
            for (let y = Math.max(0, from); y < GROUND; y++)
                this.dot(x, y, colour(x, y, y - from));
        }
    }

    // The sky behind a place, `ramp` from top to bottom. It fades at the
    // sides (`side` pixels) and at the top (`top`), so that it is no box. It
    // ends above the row `to`.
    sky(ramp, {side, top, alpha, to = GROUND}) {
        for (let y = 0; y < to; y++) {
            const v = y / (to - 1) * (ramp.length - 1);
            const i = Math.floor(v);
            const share = within((v - i - 0.5) * 2.4 + 0.5, 0, 1);
            const down = 0.25 + 0.75 * within((y + 1) / top, 0, 1);
            for (let x = 0; x < this.width; x++) {
                const next = share > (WOVEN[y & 3][x & 3] + 0.5) / 16 ? 1 : 0;
                const edge = within((Math.min(x, this.width - 1 - x) + 1.5) / side, 0, 1);
                this.dot(x, y, ramp[Math.min(ramp.length - 1, i + next)],
                    Math.round(soft(edge) * down * alpha * 8) / 8);
            }
        }
    }

    // The ground: what grows on it, what is under that, and earth.
    ground(colours) {
        for (let x = 0; x < this.width; x++) {
            const edge = Math.min(x, this.width - 1 - x);
            const deep = edge < 2 ? 2 : edge < 5 ? 3 : edge < 9 ? 4 : 5;
            for (let y = 0; y < deep; y++) {
                const colour = y > 3 ? shade(colours[2], 0.8) : y >= 2 ? colours[2]
                    : y === 0 || chance(x, 1) < 0.5 ? colours[0] : colours[1];
                this.dot(x, GROUND + y, shade(colour, 0.9 + 0.2 * chance(x, y, 3)));
            }
        }
    }

    // Round clouds from `from` to `to`, those at the back first.
    clouds(y, radius, k, ramp, from, to) {
        const puffs = [];
        for (let x = from, n = 0; x < to; n++) {
            const r = radius * (0.55 + 0.95 * chance(x, k + 1));
            puffs.push([x + r * 0.6, r, n % 2]);
            x += r * 0.95;
        }
        puffs.sort((a, b) => a[2] - b[2]);
        for (const [cx, r, front] of puffs) {
            for (let x = Math.max(0, from, Math.floor(cx - r)); x < Math.min(this.width, cx + r); x++) {
                const u = (x + 0.5 - cx) / r;
                if (u * u >= 1)
                    continue;
                const edge = Math.min(3, Math.min(x, this.width - 1 - x) >> 1);
                const end = HEIGHT - [3, 2, 1, 1][edge];
                const top = Math.round(y + (front ? 1.5 : 0) - Math.sqrt(1 - u * u) * r * 0.85);
                for (let j = Math.max(0, top); j < end; j++) {
                    const deep = j - top;
                    this.dot(x, j, ramp[deep < 1 && u > -0.8 && u < 0.45 ? 0
                        : deep < 3 && u < 0.6 ? 1 : deep < 6 && u < 0.85 ? 2 : 3]);
                }
            }
        }
    }

    // Gusts of wind: thin lines that blow across, and fade at the sides.
    gusts(count, {fast, top, high, long, colour, time}) {
        for (let i = 0; i < count; i++) {
            const all = this.width + 12;
            const x = Math.round((chance(i, 6) * all + time * fast) % all) - 10;
            const y = top + chance(i, 7) * high;
            for (let j = 0; j < long + chance(i, 8) * 5; j++) {
                const edge = Math.min(x + j, this.width - 1 - x - j);
                this.dot(x + j, y, colour, 0.35 * within((edge - 1) / 8, 0, 1));
            }
        }
    }
}

/* What a place is painted on. Its pixels are mixed here first, and then painted
 * in stripes, colour by colour: a picture is up to two thousand pixels, one on
 * top of the other, and each by itself would be a lot of work.
 */
const FINE = 255;           // so many shades has a colour,
const ROUGH = 63;           // and one that is see-through: nobody sees the rest
const share = (v, steps) => Math.round(Math.min(1, v) * steps);
export class Sheet {
    constructor() {
        this.width = 0;
    }

    // An empty one, `width` pixels wide. (The same can be used again and again.)
    clear(width) {
        if (this.width === width) {
            this._solid.fill(0);
            return;
        }
        this.width = width;
        this._colours = new Float32Array(3 * width * HEIGHT);
        this._solid = new Float32Array(width * HEIGHT);
    }

    put(x, y, colour, alpha) {
        const at = y * this.width + x;
        const c = this._colours;
        const under = this._solid[at] * (1 - alpha);
        const all = alpha + under;
        this._solid[at] = all;
        for (let k = 0; k < 3; k++)
            c[3 * at + k] = under > 0 ? (colour[k] * alpha + c[3 * at + k] * under) / all : colour[k];
    }

    // `px`: how big one pixel is
    paint(cr, px) {
        const {width, _colours: c, _solid: solid} = this;
        const stripes = new Map();      // colour, as a number -> [[x, y, how long], ...]
        for (let y = 0, at = 0; y < HEIGHT; y++) {
            let last = null;
            let stripe = null;
            for (let x = 0; x < width; x++, at++) {
                if (solid[at] <= 0) {
                    last = null;
                    continue;
                }
                const rough = solid[at] < 0.99;
                const steps = rough ? ROUGH : FINE;
                const colour = ((share(c[3 * at], steps) * 256 + share(c[3 * at + 1], steps)) * 256 +
                    share(c[3 * at + 2], steps)) * 256 + share(solid[at], steps);
                const key = rough ? -colour : colour;
                if (key === last) {
                    stripe[2]++;
                    continue;
                }
                last = key;
                stripe = [x, y, 1];
                const same = stripes.get(key);
                if (same)
                    same.push(stripe);
                else
                    stripes.set(key, [stripe]);
            }
        }
        for (const [key, list] of stripes) {
            const steps = key < 0 ? ROUGH : FINE;
            const part = by => Math.floor(Math.abs(key) / by) % 256 / steps;
            cr.setSourceRGBA(part(2 ** 24), part(2 ** 16), part(2 ** 8), part(1));
            for (const [x, y, long] of list)
                cr.rectangle(x * px, y * px, long * px, px);
            cr.fill();
        }
    }
}
