// SPDX-License-Identifier: GPL-3.0-or-later

/* Rock from the moon: boulders with craters, small pieces, one that glows where it
 * was hit, and the dust, splinters and light around them. For what the moon king
 * does with his people (waymoon.js).
 *
 * Sizes and places as in waykit.js.
 */
import {gory, raw} from './gore.js';
import {BLOOD, hex, noise, palette, part, within} from './painter.js';
import {TAU, WHITE, cloud, disc, fast, line, mix} from './strokes.js';
import {GROUND} from './waykit.js';

export const SILVER = palette({W: '#ffffff', w: '#e8eaf4', a: '#c9cdee', b: '#9ea3c4', c: '#6f7494', d: '#484c69',
    e: '#2c2f47'});
export const ROCK = palette({W: '#ffffff', w: '#ececf2', a: '#cfd1de', b: '#a9adc2', c: '#7b809b', d: '#50556f',
    e: '#343850'});

export function glow(dot, cx, cy, r, alpha, colour = SILVER.a) {
    disc(cx, cy, r + 4, (x, y, _dx, _dy, d) => d > r && dot(colour, x, y, 1, 1, alpha * (d < r + 1.6 ? 0.34 : 0.13)));
}
const LIGHT = [WHITE, SILVER.w, SILVER.a, SILVER.b];

/* A piece of the moon: never round, with craters, lit from the upper left.
 *   sx, sy   how wide and how high it is, compared to r
 *   roll     how far it has turned
 *   crack    0 to 1: how far it has cracked through the middle
 *   half     -1 only its left half, 1 only its right one */
const PITS = [[-0.38, -0.22, 0.27], [0.3, 0.2, 0.32], [-0.12, 0.56, 0.2], [0.42, -0.5, 0.19], [-0.72, 0.3, 0.16]];
const edgeOf = (r, y, seed) => (cloud(y * 0.45, seed, 83) - 0.5) * Math.min(5, r * 0.5);
export function rock(dot, cx, cy, r,
    {sx = 1, sy = 1, seed = 1, roll = 0, gore = 0, crack = 0, half = 0, alpha = 1, white = 0} = {}) {
    const [co, si] = [Math.cos(roll), Math.sin(roll)];
    for (let y = Math.floor(cy - r * sy - 1); y <= cy + r * sy + 1; y++) {
        for (let x = Math.floor(cx - r * sx - 1); x <= cx + r * sx + 1; x++) {
            const [p, q] = [(x + 0.5 - cx) / (r * sx), (y + 0.5 - cy) / (r * sy)];
            const [u, v] = [p * co + q * si, q * co - p * si];
            const turn = Math.atan2(v, u) / Math.PI * 4 + 8;
            const facet = Math.floor(turn), k = turn - facet;
            const out = 1 - 0.27 * (noise(facet % 8, seed, 84) * (1 - k) + noise((facet + 1) % 8, seed, 84) * k);
            const d = Math.hypot(p, q) / out;
            if (d > 1)
                continue;
            const split = x + 0.5 - cx - edgeOf(r, y, seed);
            if (half && split * half < 0)
                continue;
            let lit = -(p + q * 1.15) * 0.62 + (noise(facet % 8, seed, 85) - 0.5) * 0.22 + 0.12;
            for (const [a, b, s] of PITS) {
                const [e, f] = [u - a, v - b];
                const far = Math.hypot(e, f) / s;
                if (far < 1) {
                    // (In a crater the light falls on the other side.)
                    const [g, h] = [e * co - f * si, f * co + e * si];
                    lit = far > 0.72 ? lit + 0.12 : lit * 0.3 + (g + h) / s * 0.42 - 0.2;
                }
            }
            if (d > 1 - 1.1 / r)
                lit += p + q < -0.3 ? 0.35 : -0.2;
            // (Blood comes from below.)
            const low = 0.35 + 1.25 * within((q + 0.7) / 1.5, 0, 1);
            let ink = lit > 0.5 ? ROCK.W : lit > 0.24 ? ROCK.w : lit > 0 ? ROCK.a : lit > -0.26 ? ROCK.b : lit > -0.55
                ? ROCK.c : ROCK.d;
            ink = gory(gore, Math.floor(u * r) + 60, Math.floor(v * r) + seed, low) ?? ink;
            if (half && Math.abs(split) < 1.4)
                ink = noise(x, y, 86) < 0.5 + gore * 0.08 ? raw(ROCK.d, BLOOD[1]) : ROCK.d;
            if (crack > 0 && Math.abs(split) < 0.4 + crack * 0.6 && (y - cy) / (r * sy) < crack * 2 - 1)
                ink = noise(x, y, 87) < 0.4 ? raw(ROCK.e, BLOOD[0]) : ROCK.e;
            dot(white ? mix(ink, WHITE, white) : ink, x, y, 1, 1, alpha);
        }
    }
}
// Splinters that fly, and dust that is blown to the sides, from where something hit.
export function chips(dot, t, {x = 12, y = GROUND - 2, seed = 1, count = 14, wide = 14, up = 90, out = 90, lasts = 0.9,
    tint = [ROCK.W, ROCK.a, ROCK.b]} = {}) {
    for (let i = 0; i < count; i++) {
        const s = t - 0.03 * noise(i, seed, 88);
        if (s < 0 || s > lasts)
            continue;
        const vx = (noise(i, seed, 89) - 0.5) * 2 * out;
        const h = y - up * (0.35 + 0.65 * noise(i, seed, 90)) * s + 230 * s * s;
        const size = noise(i, seed, 91) < 0.35 ? 2 : 1;
        dot(tint[i % tint.length], x + (noise(i, seed, 92) - 0.5) * wide + vx * Math.min(s, 0.5), Math.min(GROUND - size, h),
            size, size, 1 - part(s, lasts * 0.6, lasts));
    }
}
export function dust(dot, t, {x = 12, seed = 1, reach = 30, high = 7, lasts = 0.8, count = 22, floor = GROUND,
    alpha = 0.85} = {}) {
    if (t < 0 || t > lasts)
        return;
    for (let i = 0; i < count; i++) {
        const side = i % 2 ? 1 : -1;
        const far = (4 + reach * noise(i, seed, 93)) * fast(part(t, 0, lasts * 0.8));
        const h = high * noise(i, seed, 94) * Math.sin(Math.PI * part(t, 0, lasts) ** 0.7);
        const size = t < lasts * 0.5 ? 3 - i % 2 : 2 - i % 2;
        dot(LIGHT[i % 4], x + side * far, floor - size - h, size, size, alpha * (1 - part(t, lasts * 0.4, lasts)));
    }
}
// Light that trails behind something.
export function trail(dot, t, at, {seed = 1, count = 14, lasts = 0.35, wide = 6, high = 6, tint = LIGHT} = {}) {
    for (let i = 0; i < count; i++) {
        const age = i / count * lasts;
        if (t < age)
            break;
        const [x, y] = at(t - age);
        if (noise(i, Math.floor(t * 16), seed) < 0.75)
            dot(tint[Math.min(tint.length - 1, i >> 2)], x + (noise(i, seed, 95) - 0.5) * wide,
                y + (noise(i, seed, 96) - 0.5) * high, 1, 1, 1 - age / lasts * 0.8);
    }
}
// The ground around where something big came down: it is pressed down, with a rim.
export function drawCrater(dot, k, seed, fades = 1, wide = 17) {
    for (let x = -14; x < 38; x++) {
        const far = Math.abs(x + 0.5 - 12) / (wide * k + 0.01);
        if (far < 0.8)
            dot(noise(x, seed, 131) < 0.5 ? ROCK.c : ROCK.d, x, GROUND, 1, 1, fades);
        else if (far < 1.25) {
            const high = 1 + Math.round(2.4 * (1 - Math.abs(far - 1) / 0.25) * noise(x, seed, 132));
            dot(ROCK.W, x, GROUND - high, 1, 1, fades);
            dot(ROCK.a, x, GROUND - high + 1, 1, high, fades);
        }
    }
}

// ---- where it is hit, it glows -------------------------------------------------

export const EDGE = hex('#23263a');
export const HEAT = palette({W: '#fff6dc', Y: '#ffdc94', O: '#ffa552', o: '#e0692f', r: '#8f3a22'});
// How rock glows where something hit it: 1 white, then yellow, then red, 0 not at all.
const glows = k => HEAT[k > 0.8 ? 'W' : k > 0.6 ? 'Y' : k > 0.42 ? 'O' : k > 0.25 ? 'o' : 'r'];
export const heated = (c, x, y, k) => (k + (noise(x, y, 161) - 0.5) * 0.24 > 0.14 ? glows(k + (noise(x, y, 162) - 0.5) * 0.2)
    : c);

// A small piece of the moon, with a dark edge, so that it stands out from the others.
export function chunk(dot, x, y, r, {seed = 1, roll = 0, heat = 0, far = 0} = {}) {
    if (r < 0.8)
        return;
    rock((_c, a, b) => b <= GROUND && dot(EDGE, a, b), x, y, r + 1, {seed, roll});
    rock((c, a, b) => b < GROUND && dot(heated(far ? mix(c, EDGE, far) : c, a, b, heat), a, b), x, y, r, {seed, roll});
}
/* The lump it grows to. sx, sy: how wide and high; heat: how much all of it
 * glows; hits: where it was hit, [{dx, dy: from its middle, 1 is its edge,
 * k: how much that glows}]; crack, half: see rock(). */
export function lump(dot, cx, cy, r, {sx = 1.2, sy = 1, roll = 0, hits = [], heat = 0, crack = 0, half = 0, white = 0} = {}) {
    rock((c, a, b) => {
        if (b >= GROUND)
            return;
        let k = heat;
        for (const h of hits)
            k = Math.max(k, h.k * (1.2 - Math.hypot(a + 0.5 - cx - h.dx * r * sx,
                b + 0.5 - cy - h.dy * r * sy) / (2 + r * 0.26)));
        // (Light comes out of the crack.)
        dot(c === BLOOD[0] || c === ROCK.e ? HEAT.W : c === BLOOD[1] ? HEAT.O : heated(c, a, b, k), a, b);
    }, cx, cy, r, {seed: 8, sx, sy, roll, crack, half, white});
}
// A blow: a star of light where it hit, for a moment.
export function flash(dot, x, y, age, size = 7) {
    if (age < 0 || age > 0.075)
        return;
    const k = 1 - age / 0.09;
    for (let i = 0; i < 8; i++) {
        const w = i / 8 * TAU + 0.2, long = size * k * (i % 2 ? 0.6 : 1);
        line(x, y, x + Math.cos(w) * long, y + Math.sin(w) * long,
            (a, b, u) => b < GROUND + 1 && dot(u < 0.5 ? WHITE : HEAT.Y, a, b, u < 0.4 ? 2 : 1, u < 0.4 ? 2 : 1));
    }
}
