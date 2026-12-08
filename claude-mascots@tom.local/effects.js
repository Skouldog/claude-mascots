// SPDX-License-Identifier: GPL-3.0-or-later

/* The pictures for how a mascot comes and goes:
 *
 *   - the two ways a new mascot turns up: out of a portal, or from one
 *     orange dot that whirls and grows into it
 *   - the burst when its window is closed: blood and pieces fly, fall to
 *     the ground and fade
 *
 * This file only draws. extension.js puts the pictures into the top bar and
 * moves the mascots to match; dev/preview-effects.js draws them into a
 * picture file.
 *
 * All sizes here are in pixels of a 100 % screen. `px` is how many real
 * pixels that is (2 on a 200 % screen).
 */
import Cairo from 'cairo';

import {BODY, drawSprite} from './sprites.js';

function fraction(x) {
    return x - Math.floor(x);
}

// Fills a list of squares [x, y, x, y, ...] in one colour.
function fillSquares(cr, squares, size, colour, alpha = 1) {
    if (squares.length === 0)
        return;
    for (let i = 0; i < squares.length; i += 2)
        cr.rectangle(squares[i], squares[i + 1], size, size);
    cr.setSourceRGBA(...colour, alpha);
    cr.fill();
}

// ---- the portal -----------------------------------------------------------

export const PORTAL = {
    seconds: 1.55,      // from the first spark until it is closed again
    stepOutAt: 0.34,    // when the mascot starts to come out
    stepOutFor: 0.66,   // how long that takes
};

const PORTAL_OPENS = 0.3;       // seconds
const PORTAL_CLOSES = 0.3;
const PORTAL_RX = 11;           // half its width and height
const PORTAL_RY = 13;
const PORTAL_COLORS = [
    [0.04, 0.01, 0.10],     // the hole in the middle
    [0.13, 0.05, 0.30],     // the deep
    [0.36, 0.17, 0.72],
    [0.60, 0.38, 0.96],
    [0.82, 0.68, 1.00],     // the rim
    [0.55, 0.93, 1.00],     // sparks
    [1.00, 1.00, 1.00],     // the flash when something comes through
];

// How far open the portal is at `t` seconds, 0 to 1 (a bit more than 1 for
// a moment, when it has just sprung open).
function portalOpen(t) {
    if (t < PORTAL_OPENS) {
        const p = t / PORTAL_OPENS - 1;
        return 1 + 2.2 * p * p * p + 1.2 * p * p;
    }
    const left = PORTAL.seconds - t;
    if (left < PORTAL_CLOSES)
        return Math.max(0, left / PORTAL_CLOSES) ** 1.5;
    return 1;
}

/* Draws the portal, `t` seconds after it began to open: a whirl that turns
 * around a dark hole and throws its sparks outwards.
 *   cx, cy   its middle on the drawing surface
 */
export function drawPortal(cr, cx, cy, px, t) {
    const open = portalOpen(t);
    if (open <= 0.05)
        return;

    const rx = PORTAL_RX * open;
    const ry = PORTAL_RY * open;
    const squares = PORTAL_COLORS.map(() => []);
    cx = Math.round(cx);
    cy = Math.round(cy);

    // It turns fastest when it has just opened and while the mascot comes.
    const turned = t * 1.5 + 0.5 * Math.min(1, t / PORTAL.stepOutAt) ** 2;
    // The hole lights up for a moment when the mascot comes through.
    const flash = 1 - Math.abs(t - PORTAL.stepOutAt - 0.04) / 0.13;

    for (let y = -Math.ceil(ry); y < ry; y++) {
        for (let x = -Math.ceil(rx); x < rx; x++) {
            const u = (x + 0.5) / rx;
            const v = (y + 0.5) / ry;
            const r = Math.hypot(u, v);
            if (r > 1)
                continue;
            const turn = Math.atan2(v, u) / (2 * Math.PI);
            let colour;
            if (r > 0.86) {
                // The rim shimmers.
                colour = fraction(turn * 7 - turned * 1.4) < 0.5 ? 4 : 3;
            } else if (r < 0.2) {
                colour = flash > 0 && r < 0.2 * flash + 0.06 ? 6 : 0;
            } else if (r < 0.28) {
                // A ring of light around the hole.
                colour = fraction(turn * 3 - turned * 2) < 0.6 ? 3 : 2;
            } else {
                // Three arms that wind out of the middle, tighter the
                // nearer they are to it, like water around a drain.
                const arm = fraction(turn * 3 - 1.25 * Math.log(r) - turned * 1.6);
                if (arm < 0.36)
                    colour = 1;
                else if (arm < 0.7)
                    colour = 2;
                else
                    colour = r > 0.62 && arm > 0.86 ? 4 : 3;
            }
            squares[colour].push(cx + x * px, cy + y * px);
        }
    }

    // Sparks are thrown out of it, in a bend.
    for (let i = 0; i < 9; i++) {
        const life = fraction(t * 1.5 + i * 0.37);
        const far = 0.3 + 1.05 * life;
        const turn = i * 0.61 + turned * 0.35 + 0.42 * life;
        const x = Math.round(Math.cos(turn * 2 * Math.PI) * rx * far);
        const y = Math.round(Math.sin(turn * 2 * Math.PI) * ry * far);
        if (life < 0.85)
            squares[5].push(cx + x * px, cy + y * px);
    }

    cr.setAntialias(Cairo.Antialias.NONE);
    squares.forEach((list, i) => fillSquares(cr, list, px, PORTAL_COLORS[i]));
}

/* Draws the picture of a mascot bent like in a whirl: turned around the
 * middle of its body, and wound up further the nearer to that middle.
 *   grid        its picture (spriteGrid in sprites.js)
 *   left, top   where the top left corner of its drawing surface is, on this
 *               (bigger) drawing surface
 *   bend        size     how big it is (1: as big as it will be)
 *               twist    how far all of it is turned back, in turns
 *               twirl    how much further its middle is wound up, in turns
 *               light    how much lighter than itself it is, 0 to 1
 *               alpha    how well it can be seen, 0 to 1
 *               within   only what is this near to the middle is there yet,
 *                        in pixels
 *               lobes    how much the edge of that is pulled out into two
 *                        arms, like a pinwheel (0: it is round)
 *               arms     how strong the two arms of light are that wind
 *                        through it, 0 to 1
 *               turned   how far the pinwheel and the arms have turned, in
 *                        turns
 * Without any of these it is the plain picture.
 */
const TWIRL_REACH = 15;         // pixels: further out nothing is wound up

function drawWound(cr, grid, left, top, px, bend) {
    const {
        size = 1, twist = 0, twirl = 0, light = 0, alpha = 1,
        within = Infinity, lobes = 0, arms = 0, turned = 0,
    } = bend;
    left = Math.round(left);
    top = Math.round(top);

    // The middle of the body, which everything turns around.
    const mx = BODY.width / 2;
    const my = BODY.top + BODY.height / 2;
    const reach = Math.ceil(Math.min(within * (1 + lobes), size * Math.hypot(
        Math.max(mx, grid.width - mx), Math.max(my, grid.height - my))));

    cr.setAntialias(Cairo.Antialias.NONE);
    for (let y = -reach; y < reach; y++) {
        for (let x = -reach; x < reach; x++) {
            const out = Math.hypot(x + 0.5, y + 0.5);
            const around = Math.atan2(y + 0.5, x + 0.5);
            if (out > within * (1 + lobes * Math.cos(2 * (around - turned * 2 * Math.PI))))
                continue;

            // Where in the plain picture this pixel comes from.
            const far = out / size;
            const wound = Math.max(0, 1 - far / TWIRL_REACH) ** 2;
            const angle = around + (twist + twirl * wound) * 2 * Math.PI;
            const col = Math.floor(mx + far * Math.cos(angle));
            const row = Math.floor(my + far * Math.sin(angle));
            if (col < 0 || col >= grid.width || row < 0 || row >= grid.height)
                continue;
            const i = (row * grid.width + col) * 4;
            const seen = grid.data[i + 3];
            if (seen <= 0)
                continue;

            let lighter = light;
            if (arms > 0 && fraction(around / Math.PI + 0.55 * Math.log(out + 0.5) - turned * 2) < 0.42)
                lighter += (1 - light) * 0.5 * arms;
            cr.rectangle(left + (mx + x) * px, top + (my + y) * px, px, px);
            cr.setSourceRGBA(
                grid.data[i] + (1 - grid.data[i]) * lighter,
                grid.data[i + 1] + (1 - grid.data[i + 1]) * lighter,
                grid.data[i + 2] + (1 - grid.data[i + 2]) * lighter,
                seen * alpha);
            cr.fill();
        }
    }
}

/* Draws a mascot on its way out of the portal: small and wound up around
 * its middle like something a black hole has swallowed, only backwards. It
 * unwinds while it grows, turning the way the portal turns.
 *   grid, left, top   see drawWound
 *   p           how far out it is, 0 to 1. At 1 it is its plain picture.
 */
export function drawEmerging(cr, grid, left, top, px, p) {
    p = Math.max(0, Math.min(1, p));
    drawWound(cr, grid, left, top, px, {
        // It grows, a little too big at the end, and settles.
        size: Math.max(0.08, p ** 0.75 + 0.5 * p * p * (1 - p) * (p > 0.5 ? 1 : 0.4)),
        twist: 1.25 * (1 - p) ** 1.7,
        twirl: 1.1 * (1 - p) ** 1.3,
        // It comes out of the light: nearly white at first.
        light: 0.8 * (1 - p) ** 4,
        alpha: Math.min(1, p / 0.1),
    });
}

// ---- the dot ----------------------------------------------------------------

export const DOT = {
    gathers: 0.6,       // seconds: the dot blinks and draws specks into itself
    seconds: 1.55,      // by then it has grown into the whole mascot
};

const SPECKS = 7;
const SPECK_FALLS = 0.34;       // seconds one speck takes to fall into the dot
const SPECK_FROM = 10;          // pixels: how far out the specks start

/* Draws a new mascot that starts as one orange dot, `t` seconds after it
 * began. First the dot blinks, and specks circle into it as if it swallowed
 * them. Then it grows: a whirl that turns, with arms of light, and what
 * grows out of it is the mascot, wound up at first. It unwinds while it
 * grows, and at DOT.seconds it is its plain picture.
 *   grid, left, top   see drawWound
 *   colour      the colour of the dot (the mascot's body)
 */
export function drawDot(cr, grid, colour, left, top, px, t) {
    const growing = (t - DOT.gathers) / (DOT.seconds - DOT.gathers);
    if (growing >= 0) {
        const p = Math.min(1, growing);
        const far = Math.hypot(grid.width, grid.height);
        drawWound(cr, grid, left, top, px, {
            // Slowly at first, so the dot is a blob for a while.
            within: p >= 1 ? Infinity : 1.3 + 15 * p ** 1.25 + far * p ** 6,
            lobes: 0.34 * (1 - p) ** 0.8,
            arms: (1 - p) ** 0.7,
            turned: 1.7 * t,
            twist: 0.9 * (1 - p) ** 1.6,
            twirl: 1.5 * (1 - p) ** 1.3,
            light: 0.3 * (1 - p) ** 3,
        });
        return;
    }

    left = Math.round(left);
    top = Math.round(top);
    const mx = BODY.width / 2;
    const my = BODY.top + BODY.height / 2;
    const pale = colour.map(v => v + (1 - v) * 0.55);
    cr.setAntialias(Cairo.Antialias.NONE);

    // The specks, each a bit later than the one before. They fall faster and
    // circle faster the nearer they are.
    const starts = (DOT.gathers - SPECK_FALLS - 0.04) / (SPECKS - 1);
    let fed = false;
    for (let i = 0; i < SPECKS; i++) {
        const fallen = (t - i * starts) / SPECK_FALLS;
        if (fallen < 0)
            continue;
        if (fallen >= 1) {
            fed ||= fallen < 1.25;
            continue;
        }
        const out = 1 + (SPECK_FROM - 1) * (1 - fallen) ** 1.4;
        const angle = (i * 0.38 + 0.95 * fallen ** 1.6) * 2 * Math.PI;
        const x = Math.floor(mx + out * Math.cos(angle));
        const y = Math.floor(my + out * Math.sin(angle));
        fillSquares(cr, [left + x * px, top + y * px], px, colour, Math.min(1, fallen * 5));
    }

    // The dot. It lights up when it has swallowed a speck.
    fillSquares(cr, [left + (mx - 1) * px, top + (my - 1) * px], 2 * px, fed ? pale : colour);
}

// ---- the burst ------------------------------------------------------------

export const BURST = {
    seconds: 2.3,       // until the last drop has faded
    landed: 0.75,       // by then nearly everything lies on the ground
    reach: 60,          // how far to each side the drops fly, about
};

const FLASH = 0.07;             // the mascot is white for a moment first
const FADE = 0.7;               // the last seconds, when the mess fades
const GRAVITY = 520;            // pixels per second, per second
const DROPS = 42;
const PIECES = 11;
const BLOOD_COLORS = [
    [0.86, 0.08, 0.10],
    [0.68, 0.04, 0.07],
    [0.96, 0.20, 0.18],
];
const WHITE = {body: [1, 1, 1], eye: [1, 1, 1]};

/* Make up a burst for a mascot.
 *   pose     how the mascot stood when it happened
 *   colors   its colours (the pieces have the colour of its body)
 * Everything in it is measured from the top left corner of the mascot's
 * drawing surface.
 */
export function makeBurst(pose, colors) {
    const bits = [];
    const fling = (speedMin, speedMax, size, colour) => {
        // Up and to the sides, hardly ever straight down.
        const turn = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.55;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        bits.push({
            x: 3 + Math.random() * (BODY.width - 6 - size),
            y: BODY.top + 2 + Math.random() * (BODY.height - 6),
            vx: Math.cos(turn) * speed,
            vy: Math.sin(turn) * speed,
            size,
            colour,
        });
    };

    const dark = colors.body.map(v => v * 0.78);
    for (let i = 0; i < PIECES; i++)
        fling(40, 105, 2, i % 3 === 0 ? dark : colors.body);
    for (let i = 0; i < DROPS; i++) {
        fling(35, 165, Math.random() < 0.3 ? 2 : 1,
            BLOOD_COLORS[Math.floor(Math.random() * BLOOD_COLORS.length)]);
    }

    // When and where each of them lands.
    for (const bit of bits) {
        const fall = BODY.ground - bit.size - bit.y;
        bit.lands = (-bit.vy + Math.sqrt(bit.vy * bit.vy + 2 * GRAVITY * fall)) / GRAVITY;
        // Not all of it flies that far: some of it stays where it happened.
        bit.vx *= Math.min(1, BURST.reach / Math.max(1, Math.abs(bit.vx * bit.lands)));
    }

    return {pose, bits};
}

/* Draws a burst, `t` seconds after it happened.
 *   left, top   where the top left corner of the mascot's drawing surface
 *               was, on this (bigger) drawing surface
 */
export function drawBurst(cr, burst, left, top, px, t) {
    left = Math.round(left);
    top = Math.round(top);

    if (t < FLASH) {
        // Its body alone, without the prop.
        cr.save();
        cr.translate(left, top);
        drawSprite(cr, BODY.width * px, (BODY.ground + BODY.cell) * px,
            burst.pose, WHITE);
        cr.restore();
        return;
    }

    const flown = t - FLASH;
    const alpha = Math.max(0, Math.min(1, (BURST.seconds - t) / FADE));
    cr.setAntialias(Cairo.Antialias.NONE);
    for (const bit of burst.bits) {
        const s = Math.min(flown, bit.lands);
        const x = Math.round(bit.x + bit.vx * s);
        const y = Math.round(bit.y + bit.vy * s + GRAVITY * s * s / 2);
        cr.rectangle(left + x * px, top + y * px, bit.size * px, bit.size * px);
        cr.setSourceRGBA(...bit.colour, alpha);
        cr.fill();
    }
}
