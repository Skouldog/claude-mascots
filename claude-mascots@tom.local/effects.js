// SPDX-License-Identifier: GPL-3.0-or-later

/* The pictures for how a mascot comes and goes:
 *
 *   - the two ways a new mascot turns up: out of a portal, or from one
 *     orange dot that whirls and grows into it
 *   - and a third one, for the fallen angel alone: it falls out of the sky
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

import {paintFilm} from './films.js';
import PORTAL_FILM from './films/portal.js';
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
    seconds: 1.9,       // from the first spark until it is closed again
    stepOutAt: 0.62,    // when the mascot starts to come out: the portal
                        // has turned for a moment by then
    stepOutFor: 0.66,   // how long that takes
};

const PORTAL_OPENS = 0.3;       // seconds
const PORTAL_CLOSES = 0.3;
const PORTAL_SPEED = 1.4;       // how much faster it turns than the film runs
// How far above the ground the middle of the whirl is. It opens from there.
const PORTAL_MIDDLE = 12.7;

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

/* Draws the portal, `t` seconds after it began to open: a whirl of light in
 * a ring, which throws sparks. It is a film (films/portal.js, made from the
 * "Portal" of pixelfx).
 *   cx       where its middle is on the drawing surface
 *   ground   where it stands: the feet of the mascot that comes out of it
 *   accent   [r, g, b]: its colour (the colour of the chat), or null for
 *            its own purple
 */
export function drawPortal(cr, cx, ground, px, t, accent = null) {
    const open = portalOpen(t);
    if (open <= 0.05)
        return;

    // It opens from its middle: flat at first, like a slit.
    const middle = PORTAL_MIDDLE * px;
    const how = {
        accent,
        grow: open,
        squash: Math.min(1, 0.35 + 0.65 * open),
        alpha: Math.min(1, open * 1.6),
    };
    const n = t * PORTAL_FILM.fps * PORTAL_SPEED;
    const y = ground - middle + middle * open;
    paintFilm(cr, PORTAL_FILM, n, cx, y, px, how);

    // It lights up for a moment when the mascot comes through.
    const flash = 1 - Math.abs(t - PORTAL.stepOutAt - 0.04) / 0.13;
    if (flash > 0) {
        cr.setOperator(Cairo.Operator.ADD);
        paintFilm(cr, PORTAL_FILM, n, cx, y, px, {...how, alpha: 0.9 * flash});
        cr.setOperator(Cairo.Operator.OVER);
    }
}

/* Draws the picture of a mascot bent like in a whirl: turned around the
 * middle of its body, and wound up further the nearer to that middle.
 *   grid        its picture (spriteGrid in sprites.js)
 *   left, top   where the top left corner of its drawing surface is, on this
 *               (bigger) drawing surface. (Its body begins grid.left pixels
 *               to the right of that.)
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
    const mx = grid.left + BODY.width / 2;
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
    const mx = grid.left + BODY.width / 2;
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

// ---- the fall -------------------------------------------------------------

/* A fallen angel does not step out of a portal. It falls: a star comes
 * down across the bar, burning white and gold, and where it hits the ground
 * there is a flash, light stands over the spot for a moment, dust runs off
 * to both sides, and black feathers fly up and sail down. Then the angel is
 * there. (The picture is in front of the mascots, not behind them like the
 * portal.)
 *   lands     seconds: it comes down for so long
 *   seconds   by then the last feather lies still and is gone
 *   from      pixels: where it starts, measured from where it lands: so far
 *             to the side, and so far above the top of the bar
 *   room      the picture reaches this far to each side of the body
 */
export const FALL = {
    lands: 0.55,
    seconds: 2.75,
    from: [150, 26],
    room: 160,
};

const FALL_TAIL = 64;           // pixels: so long is the tail of the star
const FALL_FEATHERS = 15;
const STAR = [1, 0.97, 0.86];
const STAR_GOLD = [1, 0.76, 0.28];
const STAR_RED = [0.95, 0.38, 0.16];
const FALL_DUST = [0.62, 0.60, 0.64];
// (The sheen on the wings of the fallen angel, if its chat has no colour.)
const FALL_FEATHER = [0.62, 0.52, 0.88];

/* Make up a fall.
 *   way      1: it comes from the left, -1: from the right
 *   accent   the colour of the chat, or null: the feathers have it
 *   random   where chance comes from
 */
export function makeFall(way, accent = null, random = Math.random) {
    return {
        way,
        colour: accent ?? FALL_FEATHER,
        feathers: Array.from({length: FALL_FEATHERS}, () => ({
            x: (random() - 0.5) * 20,
            vx: (random() - 0.5) * 190 + way * 22,
            vy: -(30 + random() * 58),
            sway: random() * 2 * Math.PI,
            lit: random() < 0.55,
        })),
        rubble: Array.from({length: 10}, () => ({
            vx: (random() - 0.5) * 130,
            vy: -(40 + random() * 75),
        })),
    };
}

/* Draws a fall, `t` seconds after it began.
 *   cx       where the middle of the mascot is on the drawing surface
 *   ground   where it stands
 */
export function drawFall(cr, fall, cx, ground, px, t) {
    cr.setAntialias(Cairo.Antialias.NONE);
    const {way, colour} = fall;
    const dark = colour.map(v => v * 0.45);
    // Everything is worked out in pixels of a 100 % screen, from where it
    // lands: the middle of the mascot, on the ground.
    const dot = (x, y, size, c, alpha = 1) => {
        cr.rectangle(Math.round(cx + (x - size / 2) * px), Math.round(ground + (y - size / 2) * px),
            Math.round(size * px), Math.round(size * px));
        cr.setSourceRGBA(...c, Math.max(0, Math.min(1, alpha)));
        cr.fill();
    };
    const high = ground / px;       // how far the top of the bar is above the ground
    const aim = [0, -9];
    const start = [-way * FALL.from[0], -high - FALL.from[1]];
    const at = s => [start[0] + (aim[0] - start[0]) * s, start[1] + (aim[1] - start[1]) * s];

    if (t < FALL.lands) {
        // The star: faster and faster, with a long tail that cools down
        // behind it, from white over gold to the colour of the feathers,
        // and thins out.
        const s = (t / FALL.lands) ** 1.6;
        const long = Math.hypot(aim[0] - start[0], aim[1] - start[1]);
        for (let back = FALL_TAIL; back >= 0; back--) {
            const here = s - back / long;
            if (here < 0)
                continue;
            const [x, y] = at(here);
            const cool = back / FALL_TAIL;
            const flutter = back > 8 ? Math.sin(back * 0.9 + t * 46) * (0.4 + 1.6 * cool) : 0;
            dot(x, y + flutter, cool < 0.12 ? 5 : cool < 0.3 ? 4 : cool < 0.55 ? 3 : cool < 0.8 ? 2 : 1,
                cool < 0.1 ? STAR : cool < 0.45 ? STAR_GOLD : cool < 0.7 ? STAR_RED : colour,
                1 - 0.85 * cool);
        }
        const [x, y] = at(s);
        dot(x, y, 11, STAR_GOLD, 0.16);
        dot(x, y, 9, STAR_GOLD, 0.3);
        dot(x, y, 7, STAR_GOLD, 0.7);
        dot(x, y, 5, STAR);
        // Sparks come off it and are left behind.
        for (let n = 0; n < 12; n++) {
            const born = (n + 0.5) / 12;
            const age = (s - born) * FALL.lands;
            if (age < 0 || age > 0.22)
                continue;
            const [sx, sy] = at(born);
            dot(sx, sy + (n % 2 ? -1 : 1) * (2 + 26 * age), 1, STAR_GOLD, 1 - age / 0.22);
        }
        return;
    }

    const u = t - FALL.lands;
    // Light stands over where it landed for a moment, from the sky down.
    if (u < 0.45) {
        const alpha = (1 - u / 0.45) ** 1.5;
        for (const [wide, strength] of [[18, 0.14], [10, 0.25], [4, 0.55]]) {
            cr.rectangle(Math.round(cx - wide / 2 * px), 0, Math.round(wide * px), Math.round(ground));
            cr.setSourceRGBA(...STAR, strength * alpha);
            cr.fill();
        }
    }
    // The flash where it lands.
    if (u < 0.18) {
        const reach = 6 + 110 * u;
        const squares = [];
        for (let y = -Math.ceil(reach); y <= reach; y++) {
            for (let x = -Math.ceil(reach); x <= reach; x++) {
                if (Math.hypot(x, y * 1.5) <= reach && aim[1] + y < 0)
                    squares.push(Math.round(cx + x * px), Math.round(ground + (aim[1] + y) * px));
            }
        }
        fillSquares(cr, squares, px, STAR, 0.9 * (1 - u / 0.18));
    }
    // Dust runs off along the ground, to both sides.
    if (u < 0.7) {
        const out = 14 + 70 * (1 - (1 - u / 0.7) ** 2);
        const alpha = 0.7 * (1 - u / 0.7);
        for (const side of [-1, 1]) {
            dot(side * out, -2.5, 5, FALL_DUST, alpha);
            dot(side * (out - 5), -2, 4, FALL_DUST, alpha);
            dot(side * (out + 3), -5, 3, FALL_DUST, alpha * 0.7);
            dot(side * (out - 10), -1, 2, FALL_DUST, alpha * 0.8);
            dot(side * (out - 14), -0.5, 1, FALL_DUST, alpha * 0.6);
        }
    }
    // Bits of the ground fly up and fall back.
    for (const bit of fall.rubble) {
        const y = bit.vy * u + 240 * u * u;
        if (y < 0)
            dot(bit.vx * u, y - 0.5, 1, FALL_DUST);
    }
    // Feathers: thrown up, then they sail down, this way and that, and
    // lie there for a moment.
    const left = Math.min(1, (FALL.seconds - t) / 0.5);
    for (const feather of fall.feathers) {
        let y = aim[1] - 3 + feather.vy * (1 - Math.exp(-3 * u)) / 3 + 24 * u;
        let x = feather.x + feather.vx * (1 - Math.exp(-2.4 * u)) / 2.4;
        const lies = y >= -1;
        let turned = false;
        if (lies) {
            y = -1;
        } else {
            const swing = Math.sin(feather.sway + u * 5.5);
            x += 2.5 * swing;
            turned = swing > 0;
        }
        const c = feather.lit ? colour : dark;
        dot(x + (turned ? 1 : 0), y - (lies ? 0 : 1), 1, c, left);
        dot(x + (turned ? 0 : 1), y, 1, lies ? c : dark, left);
    }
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
 *   flash    false: it is not white for a moment first (bones have squeezed
 *            it thin already)
 *   leaves   what is special about what is left of it: {high: all of it
 *            comes from so many pixels further up, pieces: the colours of
 *            the pieces, if they are not those of its body}
 * Everything in it is measured from the top left corner of the mascot's
 * drawing surface.
 */
export function makeBurst(pose, colors, flash = true, {high = 0, pieces = null} = {}) {
    const bits = [];
    const fling = (speedMin, speedMax, size, colour) => {
        // Up and to the sides, hardly ever straight down.
        const turn = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.55;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        bits.push({
            x: 3 + Math.random() * (BODY.width - 6 - size),
            y: BODY.top + 2 + Math.random() * (BODY.height - 6) - high,
            vx: Math.cos(turn) * speed,
            // (From up there most of it just falls.)
            vy: Math.sin(turn) * speed * (high ? 0.3 : 1),
            size,
            colour,
        });
    };

    const dark = colors.body.map(v => v * 0.78);
    for (let i = 0; i < PIECES; i++)
        fling(40, 105, 2, pieces ? pieces[i % pieces.length] : i % 3 === 0 ? dark : colors.body);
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

    return {pose, bits, flash};
}

/* Draws a burst, `t` seconds after it happened.
 *   left, top   where the top left corner of the mascot's drawing surface
 *               was, on this (bigger) drawing surface
 */
export function drawBurst(cr, burst, left, top, px, t) {
    left = Math.round(left);
    top = Math.round(top);

    if (burst.flash && t < FLASH) {
        // Its body alone, without the prop.
        cr.save();
        cr.translate(left, top);
        drawSprite(cr, BODY.width * px, (BODY.ground + BODY.cell) * px,
            burst.pose, WHITE);
        cr.restore();
        return;
    }

    const flown = t - (burst.flash ? FLASH : 0);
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
