// SPDX-License-Identifier: GPL-3.0-or-later

/* The king and his raven.
 *
 * A chat that starts other chats (a "master chat", which hands out the work)
 * is the king: its mascot wears a big crown for as long as one of those
 * chats is there. The crown itself is a prop, see `king` in sprites.js.
 * Whenever one of them begins to work, a raven leaves the king, drops a
 * letter on that chat's mascot and sits down on its arm. It stays there for
 * as long as the mascot works and flies home to the king when that is done:
 * so the ravens show who is still working.
 *
 * This file works out the flights and draws them, and the raven that sits.
 * extension.js decides when.
 *
 * All sizes are in pixels of a 100 % screen, `px` is how many real pixels
 * that is.
 */
import Cairo from 'cairo';

import {birdFlies, birdSits} from './ravens.js';

// Black feathers. Only their edges catch the light, so that the raven can be
// seen on a dark bar.
const COLOURS = {
    P: [0.36, 0.39, 0.55],      // where the light falls on it
    p: [0.165, 0.175, 0.26],
    k: [0.115, 0.115, 0.175],
    K: [0.10, 0.10, 0.145],
    e: [1.00, 0.84, 0.35],      // its eye
    B: [0.80, 0.78, 0.74],      // its beak
    b: [0.50, 0.47, 0.46],
    W: [1.00, 0.98, 0.90],      // the letter
    w: [0.88, 0.82, 0.68],
    v: [0.64, 0.55, 0.42],
};

// The raven, flying to the right: wings up, half way, and down.
const UP = [
    '..PP...............',
    '..PPPPk............',
    '...PPpPpk..........',
    '....PPppppk........',
    '.....PPpppkk.PPp...',
    'Pk....PPpppkPPpep..',
    'pPpk...PPpppPpppBBB',
    '.kppPPPPppppppppbb.',
    '..KkpppppppppppK...',
    '....KkkpppppkkK....',
    '.......KKKKK.......',
    '...................',
    '...................',
    '...................',
];
const HALF = [
    '...................',
    '...................',
    '...................',
    'PPPPPPPkk..........',
    '.kPPPPpppkk..PPp...',
    'Pk..PPPpppkkPPpep..',
    'pPpk..PPppppPpppBBB',
    '.kppPPPPppppppppbb.',
    '..KkpppppppppppK...',
    '....KkkpppppkkK....',
    '.......KKKKK.......',
    '...................',
    '...................',
    '...................',
];
const DOWN = [
    '...................',
    '...................',
    '...................',
    '...................',
    '.............PPp...',
    'Pk..........PPpep..',
    'pPpk..PPPPPPPpppBBB',
    '.kppPPPPpppppppbbb.',
    '..KkpPPppppppppK...',
    '....PPppppppkkK....',
    '...PPppppkkKK......',
    '...PPpppk..........',
    '..PPppk............',
    '..PPk..............',
];
// Sitting, and calling.
const SITS = [
    '.........PPPp..',
    '........PPppep.',
    '........PppppBB',
    '......PPPppkbb.',
    '....PPPpppppk..',
    '...PPppkppppk..',
    '..PPppkkpppk...',
    '.Pppkk.ppkk....',
    'Ppkk...B.B.....',
];
const CALLS = [
    '.........PPPpBB',
    '........PPppeB.',
    '........Pppppb.',
    '......PPPppk.bb',
    ...SITS.slice(4),
];
// `S` and `s` are the seal, in the colour of the king's chat.
const LETTER = [
    'WWWWWWw',
    'WvWWWvw',
    'WWvWvWw',
    'WWWSSWw',
    'wwwSsvv',
];
// A small feather, as it sways: it points to one side, then to the other.
export const FEATHERS = [
    ['..P', '.Pp', 'kp.'],
    ['...', 'PPp', '.kk'],
    ['P..', 'pP.', '.pk'],
    ['...', 'pPP', 'kk.'],
];

const BEAT = [UP, UP, HALF, DOWN, DOWN, HALF];
const BEATS = 14;               // pictures of its wings in a second
const SPEED = 330;              // pixels in a second
const LEAST = 1.0;              // seconds it is on its way, at least
const MOST = 2.6;               // and at most
const HIGH = 1;                 // how far from the top of the bar it flies
const BODY_AT = [9, 7];         // the middle of its body in its picture
const CLAWS_AT = [6, 10];       // where the letter hangs in it
const FALLS = 0.32;             // seconds the letter falls
const OPENS = 0.55;             // and how long its light is seen

const SEAL = [0.80, 0.16, 0.19];
const within = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = s => s * s * (3 - 2 * s);

// ---- the raven that sits ------------------------------------------------------

// So much room it needs to the left of the body, in pixels.
export const RAVEN_ROOM = 8;
const STEP = 0.11;              // seconds between two steps
const FEET_AT = 7;              // where its feet are in its picture

// What it does after `time` steps: 1 it calls, 0 it sits.
export function ravenStep(time) {
    const n = Math.floor(time) % 58;
    return n < 2 || (n >= 4 && n < 6) ? 1 : 0;
}

// Its picture after `time` steps as a list of squares (see spriteParts in
// sprites.js): it sits at x, on what begins at y.
//   bird    of which kind it is (see ravens.js), or nothing for the plain one
//   base    the colour of the king's chat, or null
//   landed  since which step it has been there
export function ravenParts(add, x, y, time, bird = null, base = null, landed = 0) {
    const step = ravenStep(time);
    if (bird) {
        const dot = (colour, dx, dy, w, h, alpha) => {
            if (dy >= 0)
                add(Math.round(dx), Math.round(dy), w, h, colour, alpha);
        };
        birdSits(dot, bird, x - FEET_AT, y - bird.SITS.length, step === 1,
            time * STEP, Math.max(0, time - landed) * STEP, base);
        return;
    }
    const art = step ? CALLS : SITS;
    art.forEach((row, r) => [...row].forEach((letter, c) => {
        if (letter !== '.' && y - art.length + r >= 0)
            add(x - FEET_AT + c, y - art.length + r, 1, 1, COLOURS[letter]);
    }));
}

// ---- the raven that flies ------------------------------------------------------

/* Plan a flight.
 *   from, to   [x, y]: where it starts, and where its feet are when it is
 *              there. They may be changed while it flies, if one of the two
 *              mascots walks.
 *   letter     true: it brings a letter
 *   colour     of the king's chat, for the seal (or null)
 *   bird       of which kind it is (see ravens.js), or null for the plain one
 *   base       the colour of the king's chat, for its eyes
 *   lost       true: there is no king any more. It flies up and away, and
 *              `to` only says to which side.
 * Returns, among other things
 *   lands      after so many seconds it is there (and no longer drawn)
 *   seconds    how long all of it takes
 */
export function makeFlight(from, to, {
    letter = false, colour = null, lost = false, random = Math.random, bird = null, base = null,
} = {}) {
    const way = to[0] >= from[0] ? 1 : -1;
    const lands = within(Math.abs(to[0] - from[0]) / SPEED, LEAST, MOST);
    return {
        from, to, letter, lost, way, lands, bird, base,
        colour: colour ?? SEAL,
        seconds: letter ? lands + OPENS : lands,
        // Feathers it loses on the way: when, and how they sway.
        feathers: (bird ? bird.feathers?.at ?? [] : [0.12, 0.45, 0.78]).map(s => ({
            at: lands * (s + 0.1 * random()), phase: Math.floor(random() * 4),
        })),
    };
}

// Where the middle of its body is, `s` (0 to 1) of the way there.
export function wayThere({from, to, lost}, s) {
    const x = from[0] + (to[0] - from[0]) * (0.35 * smooth(s) + 0.65 * s);
    const high = HIGH + BODY_AT[1];
    const start = from[1] - 4;
    const up = within(s * 5, 0, 1);
    let y = start + (high - start) * smooth(up) + 1.6 * Math.sin(s * 11) * up * (1 - s);
    if (lost)
        y -= 26 * smooth(within((s - 0.3) / 0.7, 0, 1));
    else if (s > 0.8)
        y += (to[1] - 4 - y) * smooth((s - 0.8) / 0.2);
    return [x, y];
}

function paintArt(cr, art, x, y, px, mirrored, seal, alpha = 1, colours = COLOURS) {
    for (let r = 0; r < art.length; r++) {
        const row = art[r];
        for (let c = 0; c < row.length;) {
            const letter = row[c];
            let end = c + 1;
            while (end < row.length && row[end] === letter)
                end++;
            if (letter !== '.') {
                const colour = letter === 'S' ? seal
                    : letter === 's' ? seal.map(v => v * 0.65) : colours[letter];
                cr.setSourceRGBA(...colour, alpha);
                cr.rectangle((x + (mirrored ? row.length - end : c)) * px, (y + r) * px,
                    (end - c) * px, px);
                cr.fill();
            }
            c = end;
        }
    }
}

function paintBird(cr, [x, y], t, px, way) {
    const art = BEAT[Math.floor(t * BEATS) % BEAT.length];
    const left = Math.round(x) - (way > 0 ? BODY_AT[0] : art[0].length - 1 - BODY_AT[0]);
    paintArt(cr, art, left, Math.round(y) - BODY_AT[1], px, way < 0);
}

// The top left corner of the letter while the raven at [x, y] carries it.
function letterUnder([x, y], way) {
    const off = CLAWS_AT[0] - BODY_AT[0] + 1;
    return [Math.round(x) + (way > 0 ? off : -off - LETTER[0].length + 1),
        Math.round(y) + CLAWS_AT[1] - BODY_AT[1]];
}

/* Draws the flight as it is after t seconds. Only what flies is drawn, not
 * the mascots. The top left corner of the picture is the top left corner of
 * the bar that `from` and `to` are measured in.
 */
export function drawFlight(cr, flight, px, t) {
    if (t < 0 || t >= flight.seconds)
        return;
    cr.setAntialias(Cairo.Antialias.NONE);
    const {way, lands, to, colour, bird} = flight;
    const plumage = bird?.feathers
        ? {...COLOURS, P: bird.colors[bird.feathers.colors[0]], p: bird.colors[bird.feathers.colors[0]],
            k: bird.colors[bird.feathers.colors[1]]}
        : COLOURS;
    const paper = bird
        ? {...COLOURS, W: bird.letter[0], w: bird.letter[1], v: bird.letter[1]} : COLOURS;

    // The feathers it lost.
    for (const {at, phase} of flight.feathers) {
        const age = t - at;
        if (age < 0 || age > 1.3)
            continue;
        const [x, y] = wayThere(flight, at / lands);
        const step = Math.floor(age * 5) + phase;
        paintArt(cr, FEATHERS[step % 4], Math.round(x - 6 * way + 2.5 * Math.sin(age * 6 + phase)),
            Math.round(y + 2 + age * 13), px, false, colour, age > 1 ? 0.45 : 1, plumage);
    }

    // The letter: under the bird, then it falls on the head of the mascot.
    const [headX, headY] = [Math.round(to[0]) + 12, Math.round(to[1]) + 3];
    const drops = lands - FALLS;
    if (flight.letter && t < lands) {
        const [x, y] = letterUnder(wayThere(flight, Math.min(t, drops) / lands), way);
        const s = within((t - drops) / FALLS, 0, 1);
        paintArt(cr, LETTER, Math.round(x + (headX - 3 - x) * s),
            Math.round(y + (headY - y) * s * s), px, false, colour, 1, paper);
    }

    // The raven itself.
    if (t < lands && bird) {
        const dot = (shade, x, y, w, h, alpha) => {
            cr.setSourceRGBA(...shade, Math.min(1, Math.max(0, alpha)));
            cr.rectangle(Math.round(x) * px, Math.round(y) * px, w * px, h * px);
            cr.fill();
        };
        birdFlies(dot, bird, ...wayThere(flight, t / lands), t, way, t / lands, !flight.letter, flight.base);
    } else if (t < lands) {
        paintBird(cr, wayThere(flight, t / lands), t, px, way);
    }

    // Light where the letter was opened.
    const open = flight.letter ? (t - lands) / OPENS : -1;
    if (open >= 0 && open < 1) {
        const far = 3 + Math.round(9 * (1 - (1 - open) ** 2));
        const pale = colour.map(v => v + (1 - v) * 0.6);
        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            const reach = i % 2 ? far * 0.75 : far;
            const size = open < 0.5 && i % 2 === 0 ? 2 : 1;
            cr.setSourceRGBA(...(i % 2 ? pale : COLOURS.W), open < 0.6 ? 1 : (1 - open) / 0.4);
            cr.rectangle(Math.round(headX + Math.cos(angle) * reach) * px,
                Math.round(headY + Math.sin(angle) * reach) * px, size * px, size * px);
            cr.fill();
        }
    }
}
