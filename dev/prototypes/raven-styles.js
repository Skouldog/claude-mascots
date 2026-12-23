// SPDX-License-Identifier: GPL-3.0-or-later

/* The king and his raven.
 *
 * A chat that starts other chats (a "master chat", which hands out the work)
 * is the king: its mascot wears a big crown for as long as one of those
 * chats is there. The crown itself is a prop, see `king` in sprites.js.
 * Whenever one of them gets a job, a raven leaves the king and brings that
 * chat's mascot a letter.
 *
 * This file works out the flight and draws it. extension.js decides when,
 * and dev/prototypes shows it on a page.
 *
 * All sizes are in pixels of a 100 % screen, `px` is how many real pixels
 * that is.
 */
import Cairo from 'cairo';

// Black feathers with a blue sheen: light enough to be seen on a dark bar.
const COLOURS = {
    P: [0.48, 0.52, 0.74],      // where the light falls on it
    p: [0.25, 0.26, 0.41],
    k: [0.17, 0.17, 0.29],
    K: [0.13, 0.13, 0.22],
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
const FEATHERS = [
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
const WHIRL = 0.5;              // seconds a whirl of feathers takes
const SITS_FOR = 1.05;

const SEAL = [0.80, 0.16, 0.19];
const within = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = s => s * s * (3 - 2 * s);

export const RAVENS = ['passes', 'lands', 'whirl'];

/* Plan a flight.
 *   from, to   [x, y]: the middle of the top of the king's head, and of the
 *              other one's. They may be changed while it flies, if one of
 *              the two walks.
 *   style      how it brings the letter:
 *                'passes'  it drops it on its way and flies back
 *                'lands'   it sits down on the other one, calls, and leaves
 *                'whirl'   it comes out of a whirl of feathers and is gone
 *                          in another one
 *   colour     of the king's chat, for the seal (or null)
 * Returns, among other things
 *   gives      after so many seconds the letter is there
 *   seconds    how long all of it takes
 */
export function makeFlight(from, to, {style = 'passes', colour = null, random = Math.random} = {}) {
    const way = to[0] >= from[0] ? 1 : -1;
    const there = within(Math.abs(to[0] - from[0]) / SPEED, LEAST, MOST);
    const flight = {from, to, style, way, there, colour: colour ?? SEAL, starts: 0};
    if (style === 'whirl') {
        flight.starts = WHIRL * 0.7;
        flight.leaves = flight.starts + there;
        flight.gives = flight.leaves + FALLS;
        flight.seconds = flight.leaves + Math.max(WHIRL, FALLS + OPENS) + 0.5;
    } else if (style === 'lands') {
        flight.leaves = there + SITS_FOR;
        flight.gives = there + 0.3 + FALLS;
        flight.seconds = flight.leaves + there * 0.85;
    } else {
        flight.leaves = there;
        flight.gives = there + FALLS;
        flight.seconds = Math.max(there * 1.95 + 0.25, flight.gives + OPENS);
    }
    // Feathers it loses on the way: when, and how they sway.
    flight.feathers = [0.12, 0.45, 0.78].map(s => ({
        at: flight.starts + there * (s + 0.1 * random()), phase: Math.floor(random() * 4),
    }));
    flight.specks = Array.from({length: 16}, (_, i) => ({
        turn: i / 16 * 2 * Math.PI + random() * 0.3, far: 5 + random() * 8, phase: i % 4,
    }));
    return flight;
}

// Where it is on its way there: the middle of its body, `s` from 0 to 1.
function wayThere(flight, s) {
    const {from, to, way, style} = flight;
    const sits = style === 'lands';
    // (It ends over the head, a little short of it: the letter hangs behind
    // its middle.)
    const end = to[0] + (sits ? 0 : 3 * way);
    const x = from[0] + (end - from[0]) * (0.35 * smooth(s) + 0.65 * s);
    const high = HIGH + BODY_AT[1];
    const up = within(s * 5, 0, 1);
    let y = from[1] - 1 + (high - from[1] + 1) * smooth(up) + 1.6 * Math.sin(s * 11) * up * (1 - s);
    if (sits && s > 0.8)
        y += (to[1] - 4 - y) * smooth((s - 0.8) / 0.2);
    return [x, y];
}

function paintArt(cr, art, x, y, px, mirrored, seal, alpha = 1) {
    for (let r = 0; r < art.length; r++) {
        const row = art[r];
        for (let c = 0; c < row.length;) {
            const letter = row[c];
            let end = c + 1;
            while (end < row.length && row[end] === letter)
                end++;
            if (letter !== '.') {
                const colour = letter === 'S' ? seal
                    : letter === 's' ? seal.map(v => v * 0.65) : COLOURS[letter];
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
    const {way, there, starts, leaves, style, to, colour} = flight;
    const flown = within((t - starts) / there, 0, 1);

    // The feathers it lost.
    for (const {at, phase} of flight.feathers) {
        const age = t - at;
        if (age < 0 || age > 1.3)
            continue;
        const [x, y] = wayThere(flight, (at - starts) / there);
        const step = Math.floor(age * 5) + phase;
        paintArt(cr, FEATHERS[step % 4], Math.round(x - 6 * way + 2.5 * Math.sin(age * 6 + phase)),
            Math.round(y + 2 + age * 13), px, false, colour, age > 1 ? 0.45 : 1);
    }

    // The letter: under the bird, then it falls.
    const drops = flight.gives - FALLS;
    const sits = style === 'lands' && t >= there && t < leaves;
    if (t >= starts && t < drops && !sits)
        paintArt(cr, LETTER, ...letterUnder(wayThere(flight, flown), way), px, false, colour);
    else if (sits && t < drops)
        paintArt(cr, LETTER, Math.round(to[0]) - 3 + 8 * way, Math.round(to[1]) - 1, px, false, colour);
    else if (t >= drops && t < flight.gives) {
        const s = (t - drops) / FALLS;
        const [x, y] = style === 'lands' ? [to[0] - 3 + 8 * way, to[1] - 1]
            : letterUnder(wayThere(flight, 1), way);
        paintArt(cr, LETTER, Math.round(x + (to[0] - 3 - x) * s),
            Math.round(y + (to[1] + 8 - y) * s * s), px, false, colour);
    }

    // The raven itself.
    if (style === 'whirl') {
        if (t >= starts && t < leaves)
            paintBird(cr, wayThere(flight, flown), t, px, way);
        for (const [when, at] of [[0, wayThere(flight, 0)], [leaves - 0.05, wayThere(flight, 1)]]) {
            const s = (t - when) / WHIRL;
            if (s < 0 || s >= 1)
                continue;
            // It winds in first, and the second one winds out.
            const wide = when === 0 ? 1 - s : s;
            for (const {turn, far, phase} of flight.specks) {
                const angle = turn + (when === 0 ? s : -s) * 5;
                paintArt(cr, FEATHERS[(phase + Math.floor(s * 6)) % 4],
                    Math.round(at[0] - 1 + Math.cos(angle) * (2 + far * wide * 1.5)),
                    Math.round(Math.max(5, at[1]) + 1 + Math.sin(angle) * (1 + far * wide * 0.8)),
                    px, false, colour, when === 0 ? Math.min(1, s * 3) : Math.min(1, (1 - s) * 2.5));
            }
        }
    } else if (t < there) {
        paintBird(cr, wayThere(flight, flown), t, px, way);
    } else if (sits) {
        const age = t - there;
        const calls = (age > 0.12 && age < 0.3) || (age > 0.62 && age < 0.8);
        const art = calls ? CALLS : SITS;
        paintArt(cr, art, Math.round(to[0]) - 7, Math.max(0, Math.round(to[1]) - 8), px, way < 0, colour);
    } else if (t < flight.seconds) {
        // Home again: it turns round, faster without the letter.
        const back = within((t - leaves) / (there * 0.9), 0, 1);
        if (style === 'passes' && t - leaves < 0.16) {
            // (A little further first, then it turns.)
            const [x, y] = wayThere(flight, 1);
            paintBird(cr, [x + way * (t - leaves) * 60, y], t, px, way);
        } else if (back < 1) {
            const [x, y] = wayThere(flight, 1 - back);
            const turned = style === 'passes' ? Math.max(0, 9 - back * 60) * way : 0;
            paintBird(cr, [x + turned, y], t, px, -way);
        }
    }

    // Light where the letter was opened.
    const open = (t - flight.gives) / OPENS;
    if (open >= 0 && open < 1) {
        const [x, y] = [Math.round(to[0]), Math.round(to[1]) + 9];
        const far = 3 + Math.round(9 * (1 - (1 - open) ** 2));
        const pale = colour.map(v => v + (1 - v) * 0.6);
        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            const reach = i % 2 ? far * 0.75 : far;
            const size = open < 0.5 && i % 2 === 0 ? 2 : 1;
            cr.setSourceRGBA(...(i % 2 ? pale : COLOURS.W), open < 0.6 ? 1 : (1 - open) / 0.4);
            cr.rectangle(Math.round(x + Math.cos(angle) * reach) * px,
                Math.round(y + Math.sin(angle) * reach) * px, size * px, size * px);
            cr.fill();
        }
    }
}
