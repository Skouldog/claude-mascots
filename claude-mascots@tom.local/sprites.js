// SPDX-License-Identifier: GPL-3.0-or-later

/* Pixel art for the mascots.
 *
 * The mascot itself is a grid of 12 x 9 squares:
 *   '#' = body, 'e' = eye, '.' = empty
 * Change the characters to change the art. Every row must stay 12 wide.
 *
 * Props (hats, and things to hold) are small pictures of their own, further
 * down. Every mascot wears one; it is painted on top of the mascot.
 */
import Cairo from 'cairo';

import {waved} from './cloth.js';
import {FIRE_ROOM, emberParts, fireParts} from './angel.js';
import {filmParts, filmSize, isFine, paintFilm} from './films.js';
import COIN_FILM from './films/coin.js';
import HALO_FILM from './films/halo.js';
import ORB_FILM from './films/orb.js';
import {BIRD_OF, COSTUMES} from './court.js';
import * as DESERT from './desert.js';
import {GEAR} from './gear.js';
import {levelOf} from './levels.js';
import {BLOOD, painter} from './painter.js';
import {RAVEN_ROOM, ravenParts, ravenStep} from './royal.js';

export const COLS = 12;
export const ROWS = 9;

const CELL = 2;         // one square is 2 x 2 pixels on the screen
const ROWS_ABOVE = 4;   // room above the head, for hats and hops
const ROWS_BELOW = 1;   // the feet stand one square above the bottom edge

// Where the body of a mascot is on its drawing surface, in pixels: it starts
// at the left edge and `top` pixels down, and its feet stand on `ground`.
export const BODY = {
    cell: CELL,
    top: ROWS_ABOVE * CELL,
    width: COLS * CELL,
    height: ROWS * CELL,
    ground: (ROWS_ABOVE + ROWS) * CELL,
};

export const FRAMES = {
    // Standing: finished (in the corner).
    stand: [
        '..########..',
        '..########..',
        '..#e####e#..',
        '###e####e###',
        '############',
        '..########..',
        '..########..',
        '..#.#..#.#..',
        '..#.#..#.#..',
    ],
    // Lying on the floor with the legs tucked in: the session is open, but
    // nothing was asked yet (in the corner).
    loaf: [
        '............',
        '............',
        '..########..',
        '..########..',
        '..#e####e#..',
        '###e####e###',
        '############',
        '..########..',
        '..########..',
    ],
    // Typing, left arm up / right arm up. Same height as standing, so the
    // mascots at the left form an even row.
    workA: [
        '..########..',
        '..########..',
        '###e####e#..',
        '###e####e###',
        '..##########',
        '..########..',
        '..########..',
        '..#.#..#.#..',
        '..#.#..#.#..',
    ],
    workB: [
        '..########..',
        '..########..',
        '..#e####e###',
        '###e####e###',
        '##########..',
        '..########..',
        '..########..',
        '..#.#..#.#..',
        '..#.#..#.#..',
    ],
    // Walking: the legs take turns.
    walkA: [
        '..########..',
        '..########..',
        '..#e####e#..',
        '###e####e###',
        '############',
        '..########..',
        '..########..',
        '..#.#..#.#..',
        '..#....#....',
    ],
    walkB: [
        '..########..',
        '..########..',
        '..#e####e#..',
        '###e####e###',
        '############',
        '..########..',
        '..########..',
        '..#.#..#.#..',
        '....#....#..',
    ],
    // Arms in the air: used while hopping for attention.
    armsUp: [
        '..########..',
        '############',
        '###e####e###',
        '..#e####e#..',
        '..########..',
        '..########..',
        '..########..',
        '..#.#..#.#..',
        '..#.#..#.#..',
    ],
};

// The row of the lower square of the right hand in every picture. Things
// to hold are attached there.
const HAND_ROW = {stand: 4, loaf: 6, workA: 4, workB: 3, walkA: 4, walkB: 4, armsUp: 2};

// The row where the head begins in a picture: the top one, except where the
// mascot lies down. Hats always sit on that row, and blood stains move down
// with the body.
function headRow(rows) {
    return Math.max(0, rows.findIndex(row => row.includes('#')));
}

// The colours of the mascot itself.
export const MASCOT_COLORS = {
    body: [0.851, 0.467, 0.341],    // Claude orange, #D97757
    eye: [0.13, 0.09, 0.07],
};

// What the props are made of, each from where the light falls on it to
// where it is in the shade.
const WHITE = [1, 1, 1];
const GOLD_LIT = [1.00, 0.93, 0.60];
const GOLD = [0.949, 0.757, 0.306];
const GOLD_DARK = [0.75, 0.52, 0.18];
const STEEL_LIT = [0.95, 0.97, 1.00];
const STEEL = [0.80, 0.84, 0.90];
const STEEL_MID = [0.60, 0.65, 0.75];
const STEEL_DARK = [0.41, 0.45, 0.56];
const STEEL_DEEP = [0.26, 0.28, 0.38];
const WOOD_LIT = [0.85, 0.65, 0.46];
const WOOD = [0.698, 0.494, 0.337];
const WOOD_DARK = [0.51, 0.34, 0.25];
const WOOD_DEEP = [0.34, 0.22, 0.18];

// The colours a chat can have in Claude Code (/color). The accent of the
// prop takes the colour of its chat.
export const CHAT_COLORS = {
    red: [0.906, 0.298, 0.314],
    orange: [0.965, 0.580, 0.224],
    yellow: [0.953, 0.808, 0.267],
    green: [0.365, 0.722, 0.384],
    cyan: [0.361, 0.839, 0.941],
    blue: [0.325, 0.573, 0.973],
    purple: [0.620, 0.471, 0.925],
    pink: [0.957, 0.522, 0.729],
};

/* Props. Every mascot wears exactly one. They are finer than the mascot:
 * one letter of their pictures is one pixel, not a square of four, and
 * every material has a few shades, with the light from the upper left.
 *
 *   name     what it is called in the menu and in the settings
 *   tier     how rare it is in the chests (see chests.js). Without one it is free
 *            and there from the start.
 *   royal    true: nobody can choose or unlock it, only the king wears it
 *            (see royal.js)
 *   on       'head': a hat, 24 pixels wide like the mascot
 *            'hand': something to hold in the right hand
 *            'back': something on its back, like wings. It is painted
 *            behind the mascot and can be wider than it, to both sides.
 *   colors   which letter is which colour: [r, g, b], or [r, g, b, alpha]
 *            for something see-through
 *   accent   the letter that takes the colour of the chat, if the chat has
 *            one. That is how the mascots can be told apart.
 *   tints    letters that are a shade of the accent: lighter (above 0) or
 *            darker (below 0). They follow the colour of the chat too.
 *   art      its picture
 *
 * For hats:
 *   sink     how many rows at the bottom of the hat cover the top of the head
 *
 * For things on the back:
 *   left     how many pixels of the picture are left of the body
 *   sink     how many rows at its bottom are behind the body, and not above
 *            the head
 *
 * For things to hold:
 *   x        where the left edge of the picture goes, in pixels from the
 *            left edge of the body
 *   grip     the row of the picture that is level with the hand
 *   planted  true: it stands on the ground and does not move with the hand
 *
 * A prop can move a little by itself:
 *   frames   more pictures of it. Each is a whole picture like `art`, or
 *            only what is different from `art`: a list of [x, y, letter].
 *            They are shown one after the other, then `art` again.
 *   every    for how many steps each of them is seen (default 3)
 *   rest     for how many steps `art` is seen before they come again
 *            (default: as long as one of them, so it moves all the time)
 *   wave     its cloth waves in the wind (see cloth.js): {swing, wave,
 *            steps, shades}. `shades` are the letters of the cloth, from
 *            the lightest to the darkest.
 *   twinkle  letters that swap colours while Claude works (a little sparkle)
 *   pace     [at rest, at work]: how fast it moves (see paceOf), for what
 *            moves all the time: so one sees whether Claude works
 *   guards   {from, wide}: what hangs over its arms, and goes up and down
 *            with them: from this row on, so many letters at both sides
 *
 * And it can be worked out anew for every picture instead of being drawn
 * with letters (the magic orb and the halo, which are films: see films.js):
 *   size     [width, height]: how much room it needs, in pixels
 *   magic    the function that makes it (see orbParts and haloParts)
 */
export const PROPS = {
    wizardHat: {
        name: 'Wizard hat',
        on: 'head',
        colors: {p: [0.573, 0.451, 0.902], Y: GOLD_LIT, y: GOLD, z: GOLD_DARK, w: WHITE},
        accent: 'p',
        tints: {P: 0.32, q: -0.24, Q: -0.46},
        sink: 2,
        art: [
            '..............Pp........',
            '.............Pppq.......',
            '...........PPpppq.......',
            '..........PPppppqq......',
            '.........PPpppppqq......',
            '........PPpppppppqq.....',
            '.......YYyyYyyyyyzzz....',
            '......PPpppppppppqqqQ...',
            '.PPPPPpppppppppppppqqqQ.',
            '..QQqqqqqqqqqqqqqqqqQQ..',
        ],
        // A star lights up on it now and then.
        frames: [
            [[13, 4, 'w']],
            [[13, 3, 'w'], [12, 4, 'w'], [13, 4, 'w'], [14, 4, 'w'], [13, 5, 'w']],
            [[13, 4, 'w']],
        ],
        every: 2,
        rest: 38,
        twinkle: {y: 'Y', Y: 'y'},
    },
    archerHat: {
        name: 'Archer hat',
        on: 'head',
        colors: {
            g: [0.365, 0.722, 0.384],
            F: WHITE,
            f: [0.93, 0.88, 0.78],      // the feather
            r: [0.88, 0.30, 0.29],      // its red end
        },
        accent: 'g',
        tints: {G: 0.3, h: -0.25, H: -0.46},
        sink: 2,
        art: [
            '....F...................',
            '...Ff....GGGg...........',
            '..rFf..GGGgggh..........',
            '..rf..GGggggghhh........',
            '.rrf.GGgggggggghhhh.....',
            '..f.GGgggggggggggghhhh..',
            '..HhGGgggggggggggggggghh',
            '...HHHhhhhhhhhhhhhhhHHH.',
        ],
        // The feather sways.
        frames: [
            [[4, 0, '.'], [5, 0, 'F'], [3, 1, '.'], [5, 1, 'F'], [4, 1, 'f']],
        ],
        every: 7,
    },
    crown: {
        name: 'Crown',
        on: 'head',
        colors: {Y: GOLD_LIT, y: GOLD, z: GOLD_DARK, r: [0.898, 0.282, 0.302], w: WHITE},
        accent: 'r',
        tints: {R: 0.4},
        sink: 1,
        art: [
            '....YY.....YY.....YY....',
            '....Yy....YYyy....yz....',
            '....Yyy..YYyyyy..yyz....',
            '....YyyyYYyRryyyyyyz....',
            '....YRryyyyrryyyyRrz....',
            '....zzzzzzzzzzzzzzzz....',
        ],
        // Its stones glint, one after the other.
        frames: [
            [[5, 4, 'w']],
            [[11, 3, 'w']],
            [[17, 4, 'w']],
        ],
        every: 2,
        rest: 30,
    },
    // The crown of the king: the chat that starts other chats (royal.js).
    // Nobody can choose it.
    king: {
        name: 'Golden king',
        royal: true,
        on: 'head',
        colors: {
            Y: [1.00, 0.95, 0.66], y: GOLD, z: [0.80, 0.56, 0.20], Z: [0.55, 0.35, 0.14], w: WHITE,
            r: [0.86, 0.16, 0.24],
        },
        accent: 'r',
        tints: {R: 0.45, q: -0.35},
        sink: 3,
        art: [
            '...........Yy...........',
            'Y....Y.....Yy.....Y....Y',
            'Yy...Yy...YYyz...Yy...yz',
            '.Yy..Yyz..YRrz..YYz..yz.',
            '.Yyy.YYyz.YRrz..Yyz.yyz.',
            '.YYyyYyyzYYrqzzYYyzyyyz.',
            '..YyyyyyyYyrqyzyyyyyyz..',
            '..YYyyyyyyyyyyyyyyyyzz..',
            '..YyRryyyyRrrqyyyyRqyZ..',
            '..YyrqyyyyyrqyyyyyrqzZ..',
            '...ZzzzzzzzzzzzzzzzzZ...',
        ],
        // Its stones glint, one after the other.
        frames: [
            [[4, 8, 'w']],
            [[11, 3, 'w']],
            [[18, 8, 'w']],
        ],
        every: 2,
        rest: 26,
    },
    darkHelmet: {
        name: 'Dark helmet',
        on: 'head',
        colors: {
            B: [0.94, 0.91, 0.83],      // horns
            b: [0.80, 0.75, 0.66],
            c: [0.58, 0.53, 0.47],
            L: [0.56, 0.59, 0.70],      // dark steel
            d: [0.36, 0.38, 0.48],
            k: [0.24, 0.25, 0.34],
            K: [0.14, 0.15, 0.21],
            r: [0.863, 0.200, 0.271],   // crest
        },
        accent: 'r',
        tints: {R: 0.3, q: -0.3},
        sink: 6,
        art: [
            '.B....................B.',
            'Bb....................bc',
            'Bb.........Rr.........bc',
            'Bbc.......RRrq.......Bbc',
            '.Bbc....LLRrrqdd....Bbc.',
            '..Bbc.LLddRrrqdddk.Bbc..',
            '...BbLLdddRrrqddddkbc...',
            '...cLLddddRrrqdddddkc...',
            '...LLdddddRrrqddddddk...',
            '...LddddddRrrqddddddk...',
            '...LdddddddrqdddddddK...',
            '...LdKKKKKKddKKKKKKdK...',
            '...Ld......dd......dK...',
            '...Lk......dk......kK...',
        ],
        // Something glows under its brow now and then.
        frames: [
            [[7, 11, 'r'], [16, 11, 'r']],
            [[6, 11, 'r'], [7, 11, 'R'], [8, 11, 'r'], [15, 11, 'r'], [16, 11, 'R'], [17, 11, 'r']],
            [[7, 11, 'r'], [16, 11, 'r']],
        ],
        every: 3,
        rest: 44,
    },
    staff: {
        name: 'Magic staff',
        on: 'hand',
        colors: {c: [0.361, 0.839, 0.941], w: WHITE, N: WOOD_LIT, n: WOOD_DARK, v: WOOD_DEEP},
        accent: 'c',
        tints: {C: 0.45, k: -0.3},
        x: 20,
        grip: 14,
        planted: true,
        twinkle: {c: 'w', w: 'c', C: 'w'},
        art: [
            '...C...',
            '..CCc..',
            '.CwCcc.',
            '.CCcck.',
            '..cck..',
            '.n.k.n.',
            '.nNnNv.',
            '..NNv..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '..NNnv.',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...nv..',
        ],
        // The light in its stone comes and goes.
        frames: [
            [[2, 2, 'C'], [3, 2, 'w'], [3, 3, 'C']],
            [[2, 2, 'C'], [3, 2, 'w'], [2, 3, 'w'], [3, 3, 'w'], [3, 1, 'w']],
            [[2, 2, 'C'], [3, 2, 'w'], [3, 3, 'C']],
        ],
        every: 3,
        rest: 14,
    },
    sword: {
        name: 'Sword',
        on: 'hand',
        colors: {
            s: STEEL, Y: GOLD_LIT, y: GOLD, z: GOLD_DARK, w: WHITE,
            b: [0.47, 0.30, 0.22], B: [0.62, 0.41, 0.29],
        },
        accent: 's',
        tints: {S: 0.55, d: -0.3},
        x: 20,
        grip: 15,
        art: [
            '...S...',
            '..SSd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            '..Ssd..',
            'YYYyyyz',
            '.zyyyz.',
            '...B...',
            '...b...',
            '...B...',
            '..yYz..',
        ],
        // A glint runs up the blade.
        frames: [
            [[2, 10, 'w'], [2, 9, 'w']],
            [[2, 7, 'w'], [2, 6, 'w'], [3, 7, 'w']],
            [[2, 4, 'w'], [2, 3, 'w'], [3, 4, 'w']],
            [[3, 0, 'w'], [2, 1, 'w']],
        ],
        every: 1,
        rest: 46,
    },
    bow: {
        name: 'Bow',
        on: 'hand',
        colors: {
            b: [0.776, 0.565, 0.353],
            s: [0.78, 0.78, 0.74],      // the string
            l: [0.40, 0.27, 0.21],      // leather around the grip
            L: [0.56, 0.38, 0.28],
        },
        accent: 'b',
        tints: {B: 0.35, d: -0.3},
        x: 19,
        grip: 8,
        art: [
            'sBb...',
            's.Bb..',
            's..Bb.',
            's..Bbd',
            's...bd',
            's...bd',
            's...bd',
            's..LLl',
            's..Lll',
            's..Lll',
            's...bd',
            's...bd',
            's...bd',
            's..Bbd',
            's..Bb.',
            's.Bb..',
            'sBb...',
        ],
    },
    potion: {
        name: 'Potion',
        on: 'hand',
        colors: {
            k: WOOD, K: WOOD_DARK,              // cork
            g: [0.72, 0.82, 0.88, 0.85],        // glass
            G: [0.93, 0.97, 1.00],
            l: [0.925, 0.345, 0.706],           // the potion itself
            w: WHITE,
        },
        accent: 'l',
        tints: {L: 0.4, m: -0.3},
        x: 19,
        grip: 1,
        art: [
            '...kkK...',
            '...GgG...',
            '...Ggg...',
            '..Ggggg..',
            '.GLLLlmg.',
            'GLwLlllmg',
            'GLLlllmmg',
            'gLlllllmg',
            '.gllmmmg.',
            '..ggggg..',
        ],
        // It bubbles.
        frames: [
            [[5, 7, 'w']],
            [[4, 6, 'w'], [6, 7, 'L']],
            [[5, 5, 'w'], [3, 7, 'w']],
            [[3, 6, 'w']],
        ],
        every: 3,
        rest: 6,
    },
    orb: {
        name: 'Magic orb',
        on: 'hand',
        colors: {g: [0.26, 0.52, 0.98]},   // blue, if the chat has no colour
        accent: 'g',
        x: 18,
        grip: 14,
        planted: true,                  // it floats by itself, next to the head
        size: [16, 12],
        magic: orbParts,
        pace: [0.3, 2.4],
    },

    // ---- from here on: looks that are unlocked with coins ----

    torch: {
        name: 'Torch',
        tier: 'common',
        on: 'hand',
        colors: {
            o: [0.965, 0.490, 0.180],
            k: [0.30, 0.31, 0.39], K: [0.50, 0.52, 0.62],   // its iron head
            N: WOOD_LIT, n: WOOD_DARK,
        },
        accent: 'o',
        tints: {y: 0.5, Y: 0.85, r: -0.25},
        x: 20,
        grip: 11,
        art: [
            '...o...',
            '..oo...',
            '..oyo..',
            '.oyyo..',
            '.oyYyo.',
            '.ryYyo.',
            '..ryo..',
            '..kKk..',
            '..kkk..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '...nn..',
        ],
        // The flame flickers.
        frames: [
            [
                '....o..',
                '...oo..',
                '..oyo..',
                '..oyyo.',
                '.oyYyo.',
                '.rYYyo.',
                '..ryo..',
                '..kKk..',
                '..kkk..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...nn..',
            ],
            [
                '.......',
                '...o...',
                '..oyoo.',
                '.oyyyo.',
                '.oyYyo.',
                '.ryYyr.',
                '..ryr..',
                '..kKk..',
                '..kkk..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...Nn..',
                '...nn..',
            ],
        ],
        every: 2,
    },
    mushroomCap: {
        name: 'Mushroom cap',
        tier: 'common',
        on: 'head',
        colors: {
            r: [0.871, 0.255, 0.275],
            w: [0.98, 0.965, 0.925], W: [0.82, 0.79, 0.76],
            g: [0.93, 0.86, 0.74], G: [0.72, 0.64, 0.54],   // its gills
        },
        accent: 'r',
        tints: {R: 0.3, q: -0.25, Q: -0.46},
        sink: 2,
        art: [
            '.........RRRRrr.........',
            '......RRRrrwwrrrrq......',
            '....RRrrrrwwwWrrrrrq....',
            '...RRwwrrrrwWrrrrwrrq...',
            '..RRwwwWrrrrrrrrwwWrrq..',
            '.RRrrwWrrrrrrrrrrwWrrqq.',
            '.RrrrrrrrrwwrrrrrrrrrqqQ',
            'QqqqqqqqqqqqqqqqqqqqqqQQ',
            '...GggGggGggGggGggGgg...',
        ],
    },
    whip: {
        name: 'Whip',
        tier: 'common',
        on: 'hand',
        colors: {l: [0.690, 0.455, 0.275], h: [0.30, 0.21, 0.18], H: [0.46, 0.33, 0.26]},
        accent: 'l',
        tints: {L: 0.35, m: -0.3},
        x: 20,
        grip: 5,
        art: [
            '....LLl....',
            '...L...lm..',
            '..L.....lm.',
            '..L......l.',
            '..Hh.....lm',
            '..Hh.....lm',
            '..hh....lm.',
            '..hh...lm..',
            '......lm...',
            '.....lm....',
            '.....lm....',
            '......lm...',
            '.......lmm.',
            '.........lm',
        ],
        // Its end twitches.
        frames: [
            [[7, 12, '.'], [8, 12, '.'], [9, 12, '.'], [9, 13, '.'], [10, 13, '.'],
                [7, 12, 'l'], [8, 13, 'l'], [9, 13, 'm']],
        ],
        every: 8,
    },
    shield: {
        name: 'Shield',
        tier: 'common',
        on: 'hand',
        colors: {
            S: STEEL_LIT, s: STEEL, d: STEEL_DARK,
            c: [0.325, 0.573, 0.973],
            Y: GOLD_LIT, y: GOLD, w: WHITE,
        },
        accent: 'c',
        tints: {C: 0.3, m: -0.28},
        x: 17,
        grip: 5,
        art: [
            'SSSSSSSSd',
            'SCCCyccmd',
            'SCCcycmmd',
            'SCcyyymmd',
            'SyyyYyyyd',
            'SCcyyymmd',
            'SCccycmmd',
            'sCccycmmd',
            '.sccycmd.',
            '.sscymdd.',
            '..sscdd..',
            '...sdd...',
        ],
        // The light catches its rim.
        frames: [
            [[0, 1, 'w'], [1, 0, 'w'], [0, 0, 'w']],
            [[3, 0, 'w'], [4, 0, 'w'], [1, 1, 'w']],
            [[7, 0, 'w'], [6, 0, 'w']],
        ],
        every: 1,
        rest: 52,
    },
    jesterHat: {
        name: 'Jester hat',
        tier: 'common',
        on: 'head',
        colors: {
            r: [0.871, 0.255, 0.275],
            b: [0.275, 0.490, 0.902], B: [0.50, 0.68, 0.97], D: [0.19, 0.34, 0.66],
            Y: GOLD_LIT, y: GOLD, z: GOLD_DARK,
        },
        accent: 'r',
        tints: {R: 0.3, q: -0.28},
        sink: 2,
        art: [
            '...........YY...........',
            '..........RrbB..........',
            '..RRr....RRrbbB....bbD..',
            '.RRrrr..RRrrbbbB..bbbbD.',
            '.Rr.rrrRRrrrbbbbBbbb.bD.',
            '.yY..rrrrrrrbbbbbbb..yY.',
            '.zy...rrrrrrbbbbbb...zy.',
            '.....qrrrrrrbbbbbbD.....',
            '....YyYyYyYyYyYyYyYy....',
            '....zzzzzzzzzzzzzzzz....',
        ],
        // Its bells swing.
        frames: [
            [[1, 5, '.'], [2, 5, 'r'], [1, 6, 'y'], [2, 6, 'Y'], [1, 7, 'z'], [2, 7, 'y'],
                [21, 5, 'b'], [22, 5, '.'], [21, 6, 'y'], [22, 6, 'Y'], [21, 7, 'z'], [22, 7, 'y'],
                [11, 0, '.'], [12, 0, 'Y'], [13, 0, 'Y']],
        ],
        every: 5,
    },
    axe: {
        name: 'Battle axe',
        tier: 'common',
        on: 'hand',
        colors: {s: STEEL, m: STEEL_MID, N: WOOD_LIT, n: WOOD_DARK, w: WHITE},
        accent: 's',
        tints: {S: 0.55, d: -0.35},
        x: 18,
        grip: 11,
        art: [
            '.....Nn....',
            'Ss...Nn...m',
            'Sss..Nn..mm',
            'SssmsNnsmmd',
            'SssmmNnmmmd',
            'SssmsNnsmmd',
            'Sss..Nn..mm',
            'Ss...Nn...m',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....Nn....',
            '.....nn....',
        ],
        // A glint runs down its edge.
        frames: [
            [[0, 1, 'w'], [0, 2, 'w']],
            [[0, 3, 'w'], [0, 4, 'w'], [1, 4, 'w']],
            [[0, 6, 'w'], [0, 7, 'w']],
        ],
        every: 1,
        rest: 58,
    },
    pistol: {
        name: 'Pistol',
        tier: 'rare',
        on: 'hand',
        colors: {
            S: [0.66, 0.69, 0.78], s: [0.44, 0.47, 0.57], d: [0.29, 0.31, 0.40],
            D: [0.19, 0.20, 0.27],
            a: [0.84, 0.87, 0.93],          // the muzzle
            h: [0.608, 0.404, 0.275],       // the grip
            Y: GOLD, y: GOLD_DARK,
            g: [0.85, 0.85, 0.90, 0.55],    // smoke
            G: [0.85, 0.85, 0.90, 0.3],
        },
        accent: 'h',
        tints: {H: 0.3, k: -0.3},
        x: 21,
        grip: 6,
        art: [
            '..........',
            '..........',
            '..........',
            '.SSSSSSSSa',
            'HsssssssdD',
            'HhhdYy....',
            'Hhh.y.....',
            'hhk.......',
            'hk........',
        ],
        // A wisp of smoke from the muzzle, now and then.
        frames: [
            [[9, 2, 'g']],
            [[9, 1, 'g'], [8, 2, 'G']],
            [[8, 0, 'G'], [9, 1, 'G']],
        ],
        every: 3,
        rest: 70,
    },
    banner: {
        name: 'Banner',
        tier: 'rare',
        on: 'hand',
        colors: {f: [0.871, 0.255, 0.275], Y: GOLD_LIT, y: GOLD, N: WOOD_LIT, n: WOOD_DARK},
        accent: 'f',
        tints: {F: 0.3, e: -0.25, E: -0.45},
        x: 22,
        grip: 14,
        planted: true,
        art: [
            'Yy............',
            'NnFFFFFfff....',
            'NnFffffffffff.',
            'NnfffYfffffffe',
            'NnffYyYffffee.',
            'NnfffYfffffffe',
            'Nnfffffffffee.',
            'Nneeeeeeee....',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
            'Nn............',
        ],
        wave: {swing: 1, wave: 9, steps: 6, shades: 'FfeE'},
        every: 2,
        pace: [0.3, 1.5],
    },
    knightHelmet: {
        name: 'Knight helmet',
        tier: 'rare',
        on: 'head',
        colors: {
            S: STEEL_LIT, s: STEEL, m: STEEL_MID, d: STEEL_DARK, D: STEEL_DEEP,
            r: [0.871, 0.255, 0.275],   // plume
        },
        accent: 'r',
        tints: {R: 0.3, q: -0.28},
        sink: 8,
        art: [
            '............RRr.........',
            '..........RRRrrrq.......',
            '........SSSSSrrrrqq.....',
            '......SSSsssSmmmrrqq....',
            '.....SSsssssSmmmmmrqq...',
            '....SSssssssSmmmmmmd.q..',
            '....SsssssssSmmmmmmdD...',
            '...SSsssssssSmmmmmmmdD..',
            '...SssssssssSmmmmmmmdD..',
            '...SssssssssSmmmmmmmdD..',
            '...SsdssssssSmmmmmdmdD..',
            '...DDDDDDDDDSDDDDDDDDD..',
            '...Ss.......S......mdD..',
            '...Ss.......S......mdD..',
            '...SsmsmsmssSmsmsmsmdD..',
            '....sssssssssmmmmmmdD...',
        ],
        // Its plume sways.
        frames: [
            [[12, 0, '.'], [13, 0, 'R'], [14, 0, 'R'], [15, 0, 'r'], [10, 1, '.'], [17, 1, 'q'],
                [19, 2, 'q'], [20, 3, 'q']],
        ],
        every: 6,
    },
    sunCrown: {
        name: 'Sun crown',
        tier: 'rare',
        on: 'head',
        colors: {y: GOLD},
        accent: 'y',
        tints: {w: 0.82, Y: 0.4, z: -0.3},
        sink: 1,
        art: [
            '...........YY...........',
            '.....Y.....YY.....Y.....',
            '......Y....yy....Y......',
            '.Y.....y.YYYYYY.y.....Y.',
            '..YY....YYYwwYYY....YY..',
            '....yy.YYwwwwwwYY.yy....',
            '.......YwwwwwwwwY.......',
            'YYy...YYwwwwwwwwYY...yYY',
            '......zyyYYYYYYyyz......',
        ],
        // It shimmers: its rays draw in, and then their tips light up.
        frames: [
            [[11, 0, '.'], [12, 0, '.'], [5, 1, '.'], [18, 1, '.'], [1, 3, '.'], [22, 3, '.'],
                [0, 7, '.'], [23, 7, '.']],
            [[11, 0, 'w'], [12, 0, 'w'], [5, 1, 'w'], [18, 1, 'w'], [1, 3, 'w'], [22, 3, 'w'],
                [0, 7, 'w'], [23, 7, 'w']],
        ],
        every: 4,
    },
    halo: {
        name: 'Halo',
        tier: 'epic',
        on: 'head',
        colors: {y: [1.000, 0.850, 0.200]},    // gold, if the chat has no colour
        accent: 'y',
        sink: 4,
        size: [24, 12],
        magic: haloParts,
        pace: [0.25, 1.2],
    },
    fallenAngel: {
        name: 'Fallen angel',
        tier: 'legendary',
        on: 'back',
        colors: {
            l: [0.62, 0.52, 0.88],      // the sheen on its black feathers
            Y: [0.98, 0.86, 0.45],      // its halo: gold that has gone dull
            y: [0.85, 0.66, 0.28],
            z: [0.60, 0.42, 0.18],
            w: WHITE,
        },
        accent: 'l',
        tints: {m: -0.5, k: -0.7, K: -0.82},
        burns: true,
        left: 6,
        sink: 18,
        art: [
            '..ll............................ll..',
            '.lmmll.........YYY............llmml.',
            'lmmmmmll.....YY.....y.......llmmmmml',
            'lmkkmmmmll..Y........yy...llmmmmkkml',
            '.mkkkkmmmml..yy........y.lmmmmkkkkm.',
            '.mkKkkkkmmml...zzz...zz.lmmmkkkkKkm.',
            '.mkkKkKkkkmm......zzz...mmkkkKkKkkm.',
            '.lkkkkkKkKkk............kkKkKkkkkkl.',
            'lmkKmkkKmkkK............KkkmKkkmKkml',
            'mkkKmkkKmkkK............KkkmKkkmKkkm',
            'mkkKmkkKmkkK............KkkmKkkmKkkm',
            'mkkKmkkKmkkK............KkkmKkkmKkkm',
            'mkkKmkkKmkkK............KkkmKkkmKkkm',
            'mkkKmkkKmkkK............KkkmKkkmKkkm',
            'mkkKmkkKmkkK............KkkmKkkm.kkm',
            'mkkKmkkKmkkK............KkkmK.k..kkm',
            'mkkKmkkKmkkK............Kkkm.....kkm',
            'mkk.mkkKmkkK............Kkkm.....kkm',
            'mkk.mkk.mkkK............Kkkm.....kkm',
            'mkk.mkk.lkkK............Kkkl.....kkm',
            'mkk.lk..lkK..............Kkl.....kkm',
            'mkk.l....l................l......kkm',
            'lk................................kl',
            'l..................................l',
            '....................................',
            '....................................',
        ],
        // Now and then it loses a feather, from its torn wing.
        frames: [
            [[31, 16, 'l'], [31, 17, 'm']],
            [[30, 18, 'l'], [31, 19, 'm']],
            [[30, 20, 'l'], [30, 21, 'm']],
            [[31, 22, 'l'], [30, 23, 'm']],
            [[30, 25, 'm'], [31, 25, 'l']],
        ],
        every: 3,
        rest: 70,
        // While Claude works, its halo remembers how to shine.
        twinkle: {Y: 'w', y: 'Y', z: 'y'},
    },
    samurai: {
        name: 'Samurai',
        tier: 'epic',
        on: 'head',
        colors: {
            Y: GOLD_LIT, y: GOLD, z: GOLD_DARK, w: WHITE,
            L: [0.56, 0.59, 0.70],      // dark steel
            d: [0.36, 0.38, 0.48],
            k: [0.24, 0.25, 0.34],
            K: [0.14, 0.15, 0.21],
            r: [0.84, 0.18, 0.20],      // the cords its plates are laced with
        },
        accent: 'r',
        tints: {R: 0.3, q: -0.3},
        sink: 6,
        art: [
            '..Yy................zy..',
            '...Yy..............zy...',
            '...YYy...LLLddd...zyy...',
            '....YYyLLddddddkkzyy....',
            '.....YYyLddLdddkzyy.....',
            '.....LYYyddwdddzyyK.....',
            '....LLLYYyzYyzzyykKK....',
            '....LLLLYYYYyyyykkKK....',
            '...zYYYYYYYYyyyyyyyzz...',
            '.LdkK..............KKkd.',
            'rRrrq..............qrrRr',
            'LLddk..............Kkkdd',
            'rRrq................qrRr',
            'Lddk................Kkkd',
        ],
        // A glint runs up its crest now and then.
        frames: [
            [[7, 5, 'w'], [6, 4, 'w']],
            [[5, 3, 'w'], [4, 2, 'w']],
            [[3, 1, 'w'], [2, 0, 'w']],
        ],
        every: 2,
        rest: 46,
        guards: {from: 9, wide: 5},
    },
    necroStaff: {
        name: 'Necromancer',
        tier: 'rare',
        on: 'hand',
        colors: {
            B: [0.93, 0.91, 0.82],      // bone
            b: [0.74, 0.71, 0.62],
            c: [0.45, 0.42, 0.40],
            N: [0.45, 0.36, 0.42],      // old dark wood
            n: [0.29, 0.22, 0.28],
            v: [0.17, 0.13, 0.18],
            g: [0.38, 0.95, 0.48],      // what glows in its skull
            w: WHITE,
        },
        accent: 'g',
        tints: {G: 0.5, h: -0.35},
        x: 20,
        grip: 14,
        planted: true,
        twinkle: {g: 'w'},
        art: [
            '.......',
            '.BBBBb.',
            'BBBBBbb',
            'BggBggb',
            'BggBggb',
            'BBBcBbb',
            '.BbBbB.',
            '.cbcbc.',
            '..bNnb.',
            '...Nn..',
            '..nNn..',
            '...Nnv.',
            '...Nn..',
            '...Nn..',
            '..NNn..',
            '...Nnv.',
            '...Nn..',
            '...Nn..',
            '...Nn..',
            '..nNn..',
            '...Nnv.',
            '...Nn..',
            '...Nn..',
            '...nv..',
        ],
        // Something leaves the skull now and then, and rises.
        frames: [
            [[1, 3, 'G'], [4, 3, 'G']],
            [[1, 3, 'w'], [2, 3, 'G'], [4, 3, 'w'], [5, 3, 'G'], [3, 0, 'h']],
            [[1, 3, 'G'], [4, 3, 'G'], [4, 0, 'g']],
            [[5, 0, 'h']],
        ],
        every: 3,
        rest: 30,
    },
    demon: {
        name: 'Demon',
        tier: 'epic',
        on: 'back',
        colors: {
            r: [0.80, 0.16, 0.19],      // the skin of its wings, and its tail
            b: [0.50, 0.14, 0.20],      // their bones
            B: [0.93, 0.42, 0.40],
        },
        accent: 'r',
        tints: {R: 0.28, q: -0.5, h: -0.25, H: 0.45},
        left: 6,
        sink: 18,
        art: [
            '....................................',
            '....................................',
            '..b.......H..............H.......b..',
            '.bB.......Hh............hH.......Bb.',
            '.BBbb.....Hhq..........qhH.....bbBB.',
            'bRrBBbb....Hhq........qhH....bbBBrRb',
            'bRRrqBBbb..hhhq......qhhh..bbBBqrRRb',
            'bRrRrqqBBb..hhqq....qqhh..bBBqqrRrRb',
            'bRrrRrqqqBb..............bBqqqrRrrRb',
            'bRrqrRrqqqBb............bBqqqrRrqrRb',
            'bRrqqrRrqqqq............qqqqrRrqqrRb',
            'brqqqqrRrqqq............qqqrRrqqqqrb',
            '.rq.qqqrRqqq............qqqRrqqq.qr.',
            '.r...qqqrRqq............qqRrqqq...r.',
            '......qq.rRq............qRr.qq......',
            '.........qrq............qrq.........',
            '.................................R..',
            '................................Rrq.',
            '...............................rRr..',
            '................................r...',
            '................................r...',
            '..........................q.....r...',
            '...........................r...r....',
            '............................rrR.....',
            '....................................',
            '....................................',
        ],
        // Its tail flicks.
        frames: [
            [[33, 16, '.'], [32, 17, '.'], [33, 17, '.'], [34, 17, '.'], [31, 18, '.'], [32, 18, '.'],
                [33, 18, '.'], [32, 19, '.'],
                [33, 19, 'r'], [34, 18, 'r'], [33, 17, 'r'], [34, 17, 'R'], [35, 17, 'r'], [34, 16, 'R'],
                [35, 16, 'q'], [35, 15, 'R']],
        ],
        every: 3,
        rest: 26,
    },
    zeus: {
        name: 'Zeus',
        tier: 'epic',
        on: 'hand',
        colors: {y: [1.00, 0.75, 0.16], w: WHITE},
        accent: 'y',
        tints: {W: 0.85, Y: 0.42, z: -0.28, Z: -0.5},
        x: 20,
        grip: 11,
        art: [
            '.......YYYz.',
            '......YWYyz.',
            '......YWyz..',
            '.....YWYyz..',
            '.....YWyz...',
            '....YWYyz...',
            '....YWyz....',
            '...YWYyYYYz.',
            '...YWWWWyz..',
            '..YYYYWYyz..',
            '..zzzYWyz...',
            '....YWYz....',
            '....YWyz....',
            '...YWWYYYz..',
            '...YYYWyz...',
            '...zzYWz....',
            '....YWz.....',
            '....YYz.....',
            '...YYz......',
            '...Yz.......',
            '...z........',
        ],
        // It crackles.
        frames: [
            [[3, 1, 'Y'], [4, 2, 'W'], [3, 3, 'Y'], [4, 4, 'y'], [10, 11, 'Y'], [9, 12, 'W'], [10, 13, 'y']],
            [[2, 2, 'y'], [3, 4, 'W'], [2, 5, 'Y'], [11, 9, 'Y'], [10, 10, 'W'], [11, 11, 'Y'], [10, 12, 'y'],
                [8, 17, 'Y'], [7, 16, 'W']],
            [[11, 3, 'Y'], [10, 4, 'W'], [11, 5, 'Y'], [10, 6, 'y'], [8, 16, 'W'], [9, 17, 'Y'], [8, 18, 'y'],
                [1, 14, 'Y'], [2, 15, 'W'], [1, 16, 'y']],
            [[11, 2, 'y'], [11, 4, 'W'], [2, 16, 'Y'], [1, 17, 'W'], [2, 18, 'Y']],
        ],
        every: 1,
        rest: 9,
        twinkle: {y: 'Y', z: 'y'},
    },
    nomad: {
        name: 'Desert nomad',
        tier: 'legendary',
        on: 'head',
        colors: {
            S: [0.96, 0.86, 0.64],      // sand-coloured cloth
            s: [0.84, 0.70, 0.47],
            d: [0.65, 0.50, 0.33],
            D: [0.45, 0.33, 0.24],
            K: [0.20, 0.13, 0.12],
            O: [0.20, 0.10, 0.08, 0.35],    // the shadow of the hood on its face
            i: [0.25, 0.42, 0.62],      // the cloth over its mouth
        },
        accent: 'i',
        tints: {I: 0.32, j: -0.3, J: -0.52},
        sink: 14,
        peeks: true,
        grown: DESERT,
        art: [
            '...........SSss.........',
            '........SSSssssdd.......',
            '......SSssssddsssd......',
            '.....SSsssddssssssd.....',
            '....SSsssdsssssssssd....',
            '...SSsssdssssssssssdD...',
            '...SssdddDDDDDDdddsdD...',
            '..SSsdDKKKKKKKKKKDddD...',
            '..SsdDKKKKKKKKKKKKDdD...',
            '..SsKOOOOOOOOOOOOOOKD...',
            '..SsK..............KD...',
            '..SsK..............KD...',
            '..SsK..............KD...',
            '..SsK..............KD...',
            '..SsdIIIIIIIiiiiiijdD...',
            '..SsIIiiiiiiiiiiijjdDi..',
            '...sIiijjjiiiiiijjijiij.',
            '....IiiiiijjjjjjiiijJjJ.',
            '.....iijiiiiiiiijjJ..j..',
            '.......jjjiiijjJ........',
        ],
        // The loose end of the cloth blows about at its shoulder.
        frames: [
            [[21, 15, 'I'], [22, 15, 'i'], [23, 15, 'i'], [23, 16, 'j'], [22, 17, '.'],
                [21, 18, '.']],
            [[22, 14, 'I'], [23, 14, 'i'], [21, 15, 'I'], [22, 15, 'i'], [23, 15, 'j'],
                [21, 17, '.'], [22, 17, '.'], [21, 18, '.']],
            [[21, 15, 'I'], [22, 15, 'i'], [23, 16, 'j'], [21, 17, '.'], [22, 17, 'j'],
                [23, 17, 'J'], [21, 18, '.']],
            [],
            [[21, 15, 'I'], [22, 15, 'i'], [23, 15, 'i'], [23, 16, 'j'], [22, 17, '.'],
                [21, 18, '.']],
            [[22, 14, 'I'], [23, 14, 'i'], [21, 15, 'I'], [22, 15, 'i'], [23, 15, 'j'],
                [21, 17, '.'], [22, 17, '.'], [21, 18, '.']],
            [[21, 15, 'I'], [22, 15, 'i'], [23, 16, 'j'], [21, 17, '.'], [22, 17, 'j'],
                [23, 17, 'J'], [21, 18, '.']],
        ],
        every: 3,
        pace: [0.4, 1.8],
    },

    // The kings, and those who work for them (see court.js).
    ...COSTUMES,
};

/* Blood. A mascot that stands next to one that bursts gets stains: squares
 * of its body that turn red. They are kept in the design, as
 *   kills    how many mascots have burst next to it
 *   blood    a list of [column, row, shade]
 * (What makes a legendary look grow is another number: see levels.js.)
 * Every burst adds a good splash. From the third on it drips, and after
 * BLOOD_FULL of them the mascot is bathed in it: red all over, dripping, in
 * a puddle. */
export const BLOOD_FULL = 5;
// How many squares are red after so many bursts (the body has 68).
const STAINS = [0, 12, 24, 37, 51, 68];
const DRIPS_FROM = 3;           // from this many bursts on, it drips
const PUDDLE_FROM = 4;          // and stands in a puddle

// Where the drops fall from: the column and which half of it, how many
// steps one drop takes from start to start, when in that time it begins,
// and from how many bursts on it is there.
const DRIPS = [
    {col: 11, half: 0, every: 23, offset: 0, from: 3},
    {col: 5, half: 1, every: 29, offset: 9, from: 3},
    {col: 0, half: 1, every: 26, offset: 15, from: 4},
    {col: 8, half: 0, every: 19, offset: 4, from: 5},
    {col: 3, half: 0, every: 33, offset: 21, from: 5},
    {col: 6, half: 1, every: 17, offset: 12, from: 5},
];

// The puddle: [first pixel, last pixel] of each of its lines, for a mascot
// that drips and for one that is bathed in blood.
const PUDDLES = {
    [PUDDLE_FROM]: [[8, 16]],
    [BLOOD_FULL]: [[2, 21], [6, 18]],
};

// A number from 0 to 99 for a square, always the same one for the same square.
function speck(c, r) {
    return ((c * 73 + r * 151 + c * r * 31 + 7) * 2654435761 >>> 8) % 100;
}

// One more mascot has burst next to this one. `side` says where the blood
// comes from: -1 from the left, 1 from the right, 0 from anywhere.
export function addBlood(design, side) {
    const kills = Math.min(BLOOD_FULL, (design.kills ?? 0) + 1);
    const stains = design.blood ?? [];
    const free = [];
    FRAMES.stand.forEach((row, r) => {
        for (let c = 0; c < COLS; c++) {
            if (row[c] === '#' && !stains.some(s => s[0] === c && s[1] === r))
                free.push([c, r]);
        }
    });

    const amount = Math.min(STAINS[kills] - stains.length, free.length);
    for (let i = 0; i < amount; i++) {
        // The side that faces the mess gets most of it.
        const weights = free.map(([c]) => {
            if (side > 0)
                return (c + 1) ** 2;
            return side < 0 ? (COLS - c) ** 2 : 1;
        });
        let pick = Math.random() * weights.reduce((a, b) => a + b, 0);
        let index = 0;
        while (index < free.length - 1 && pick >= weights[index])
            pick -= weights[index++];
        const [c, r] = free.splice(index, 1)[0];
        const dice = Math.random();
        stains.push([c, r, dice < 0.5 ? 0 : dice < 0.82 ? 1 : 2]);
    }
    design.blood = stains;
    design.kills = kills;
}

// The red squares on the body in one picture (`rows`), the drops that fall
// from it and the puddle. `top` is where the picture begins, in pixels, and
// `head` the row where the head begins in it (the stains were made on a
// standing mascot, see addBlood).
function bloodParts(add, design, rows, top, head, wounds = []) {
    const kills = design.kills ?? 0;
    const stains = [...wounds, ...design.blood ?? []];
    if (kills >= BLOOD_FULL) {
        // Bathed in it: every square of the body, also where an arm is up
        // and under the eyelids. Next to the eyes it is the lightest red,
        // so the eyes can still be seen.
        const shades = new Map(stains.map(([c, r, shade]) => [(r + head) * COLS + c, shade]));
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (rows[r][c] === '.')
                    continue;
                const any = speck(c, r);
                let shade = shades.get(r * COLS + c) ?? (any < 50 ? 0 : any < 82 ? 1 : 2);
                if (rows[r][c - 1] === 'e' || rows[r][c + 1] === 'e' || rows[r][c] === 'e')
                    shade = 0;
                add(c * CELL, top + r * CELL, CELL, CELL, BLOOD[shade]);
            }
        }
    } else {
        for (const [c, r, shade] of stains) {
            // (What was on its legs is hidden while it lies on them.)
            if (rows[r + head]?.[c] === '#')
                add(c * CELL, top + (r + head) * CELL, CELL, CELL, BLOOD[shade]);
        }
    }
}

function dripParts(add, design, rows, top, pose, costume) {
    const kills = design.kills ?? 0;
    // (Some have wounds of their own, see bound.js.)
    const own = kills < DRIPS_FROM && costume?.drips;
    if (kills < DRIPS_FROM && !own)
        return;
    const walking = pose.frame === 'walkA' || pose.frame === 'walkB';
    const ground = BODY.ground;

    // The puddle stays behind when the mascot hops, and it does not walk.
    const puddle = own ? costume.puddle : PUDDLES[Math.min(kills, BLOOD_FULL)] ?? PUDDLES[PUDDLE_FROM];
    if ((own || kills >= PUDDLE_FROM) && !walking) {
        puddle.forEach(([from, to], line) => {
            add(from, ground + line, to - from + 1, 1, BLOOD[1]);
            for (let x = from + 1; x < to; x++) {
                if (speck(x, line + 20) < 28)
                    add(x, ground + line, 1, 1, BLOOD[line ? 2 : 0]);
            }
        });
    }

    const time = pose.time ?? 0;
    for (const drip of own || DRIPS) {
        if (!own && kills < drip.from)
            continue;
        // It hangs from the lowest square of the body in its column.
        let row = ROWS - 1;
        while (row >= 0 && rows[row][drip.col] !== '#')
            row--;
        if (row < 0)
            continue;
        const x = drip.col * CELL + drip.half;
        const from = top + (row + 1) * CELL;
        const step = (time + drip.offset) % drip.every;

        if (step < 2) {
            add(x, from, 1, 1, BLOOD[0]);               // it gathers
        } else if (step === 2) {
            add(x, from, 1, 2, BLOOD[0]);               // and gets heavy
        } else {
            const fallen = step - 3;
            const y = from + 1 + fallen * (fallen + 1) / 2;
            if (y < ground - 1)
                add(x, y, 1, 2, BLOOD[0]);              // it falls
            else if (y < ground + 4 && !walking)
                add(x - 1, ground, 3, 1, BLOOD[0]);     // and lands
        }
    }
}

// Do the wings of this design burn (see angel.js)?
function burning(design) {
    return Boolean(PROPS[design.prop]?.burns) && levelOf(design) > 0;
}

// How much of a prop is red: so many of every 100 squares.
function bloodOnProp(design) {
    const kills = design.kills ?? 0;
    if (kills >= BLOOD_FULL)
        return 30;
    return kills === BLOOD_FULL - 1 ? 12 : 0;
}

/* A new mascot can start as one orange dot that grows into the mascot (the
 * picture for that is drawDot in effects.js). When it is whole it opens its
 * eyes and gives a small hop: how high, step by step. */
const LANDING_HOP = [0, 2, 3, 2, 0];

// How it stands while it grows: still, with its eyes shut.
export const UNBORN = {frame: 'stand', lift: 0, eyesClosed: true, look: 0, twinkle: false};

// The picture for step `n` of the hop (see `pose` at spriteParts), or null
// when it is over.
export function landingPose(n) {
    if (n >= LANDING_HOP.length)
        return null;
    return {...UNBORN, lift: LANDING_HOP[n], eyesClosed: n === 0};
}

// Is this look there for the taking? `unlocked` is the list of names of
// the looks that were in a chest or bought with coins.
export function isOwned(name, unlocked = []) {
    const prop = PROPS[name];
    return Boolean(prop) && !prop.royal && !prop.court && (!prop.tier || unlocked.includes(name));
}

/* A coin that spins, for the menu and the settings window. It is a film
 * (films/coin.js, made from the "Coin spin" of pixelfx). The coin itself is
 * 8 pixels wide; its glow and its sparks reach 8 pixels to each side of its
 * middle.
 *   x, y    where the middle of the coin goes, in real pixels
 *   time    counts up: which of its pictures it is
 */
export function drawCoin(cr, x, y, px, time = 0) {
    paintFilm(cr, COIN_FILM, time, x, y, px);
}

// How many pictures it has, and how many of them it shows in a second.
export const COIN_STEPS = COIN_FILM.sizes[1].frames.length;
export const COIN_FPS = COIN_FILM.fps;

/* A design says what a mascot looks like:
 *   prop     a name from PROPS (or null for no prop)
 *   accent   [r, g, b]: the colour of the chat, or null if it has none
 *   blood    its blood stains, if it has any, and
 *   kills    how many mascots have burst next to it (see addBlood)
 *   felled   how many it has killed, or seen die next to it, since it appeared
 *            (see levels.js)
 *   away     true while its prop is somewhere else (a magic orb that was
 *            sent off, see extras.js): the prop is not painted then
 *   own      its own look, while it wears another one: that of a king, or of
 *            one of his people (see court.js)
 *   king     which king it is when it is one, if that was chosen for it
 *   rank     which one of his king's people it is, as a number
 *   lord     the king whose raven it is, and since which step it is there
 *   landed
 *   raven    'here' while a raven of the king sits on it (see royal.js), and
 *            'coming' while there is only room for one
 */
export const PLAIN = {prop: null, accent: null};

// Does anything in this design sparkle while Claude works?
export function twinkles(design) {
    return Boolean(PROPS[design.prop]?.twinkle);
}

// How many pictures a prop has, the first being its art.
function propPictures(prop) {
    if (prop.wave)
        return prop.wave.steps;
    return 1 + (prop.frames?.length ?? 0);
}

/* How far something is that moves all the time, in steps: it goes slowly
 * while the mascot rests, and fast while Claude works.
 *   pose    see spriteParts. Its `spin` says for how long Claude has worked.
 *   rests, works   how far it gets in one step
 */
function paceOf(pose, [rests, works]) {
    const time = pose.time ?? 0;
    const worked = Math.max(0, (pose.spin ?? time) - time) / 1.4;
    return time * rests + worked * (works - rests);
}

// Which of them is seen in this pose: its art for a while (see `rest`), then
// the others in turn.
function propStep(prop, pose) {
    const count = propPictures(prop);
    if (count <= 1)
        return 0;
    const time = prop.pace ? paceOf(pose, prop.pace) : pose.time ?? 0;
    const every = prop.every ?? 3;
    const rest = Math.max(prop.rest ?? 0, every);
    const t = Math.floor(time) % (rest + (count - 1) * every);
    return t < rest ? 0 : 1 + Math.floor((t - rest) / every);
}

/* Does what it wears, or holds, do something right now (see gear.js)? Only
 * while its arms type: not on its way to its place, and not while it strikes.
 */
function worksAlong(design, pose) {
    return Boolean(GEAR[design.prop] && !design.away && pose?.busy && pose.frame?.startsWith('work'));
}

// For how many steps it has done that. (`typed`: since Claude began.)
const workStep = pose => Math.floor(pose.typed ?? pose.time ?? 0);

// Does this design move by itself (a magic orb, a flame, dripping blood)?
// Then its picture needs `time` in the pose.
export function animated(design) {
    const prop = PROPS[design.prop];
    return Boolean(prop?.magic) || Boolean(prop?.costume) || (design.kills ?? 0) >= DRIPS_FROM ||
        burning(design) || design.raven === 'here' ||
        (Boolean(prop) && propPictures(prop) > 1);
}

// A number that is another one whenever such a design looks different: a
// new picture is only needed then. (Most props rest most of the time.)
// `pose`: what it does, if that is known.
const FREE_AFTER = 13;          // steps until nothing is left of what held it
export function pictureStep(design, time, pose = null) {
    const prop = design.away && !PROPS[design.prop]?.costume?.bare ? null : PROPS[design.prop];
    // (Some costumes rest for a while: see `rests` in court.js.)
    const rests = !(design.kills >= DRIPS_FROM) && prop?.costume?.rests;
    if (rests && pose && !pose.busy && !pose.calls && !pose.kills && !(pose.freed < FREE_AFTER) && design.raven !== 'here')
        return `r${Math.floor(time / rests)}`;
    // (While a film goes slowly, one picture of it is there for some steps.)
    if (prop?.magic && pose && !pose.busy && !((design.kills ?? 0) >= DRIPS_FROM) && design.raven !== 'here')
        return `f${Math.floor(paceOf(pose, prop.pace))}`;
    if (prop?.magic || prop?.costume || (design.kills ?? 0) >= DRIPS_FROM || burning(design) ||
        (prop?.grown && levelOf(design) > 0))
        return time;
    let step = prop ? propStep(prop, pose ?? {time}) : 0;
    if (prop && worksAlong(design, pose)) {
        const n = workStep(pose);
        step = `${step}/g${GEAR[design.prop].picture?.(n) ?? n}`;
    }
    return design.raven === 'here' ? `${step}/${ravenStep(time)}` : step;
}

// The pictures of the props that were worked out already.
const propRows = new Map();

// Picture n of a prop, as a list of rows of letters.
function propPicture(name, n) {
    const key = `${name}/${n}`;
    let rows = propRows.get(key);
    if (!rows) {
        const prop = PROPS[name];
        const frame = n > 0 && !prop.wave ? prop.frames[n - 1] : null;
        if (prop.wave) {
            const {swing, wave, steps, shades} = prop.wave;
            rows = waved(prop.art, shades, swing, wave, n, steps);
        } else if (typeof frame?.[0] === 'string') {
            rows = frame;
        } else {
            // (Only what is different from the art.)
            rows = prop.art.map(row => [...row]);
            for (const [x, y, letter] of frame ?? [])
                rows[y][x] = letter;
        }
        propRows.set(key, rows);
    }
    return rows;
}

// How big a prop is, in pixels: [width, height]. (A cloth that waves needs
// room above it.)
function propSize(prop) {
    return prop.size ?? [prop.art[0].length, prop.art.length + (prop.wave?.swing ?? 0)];
}

// How far a design reaches out to each side of the body, in pixels.
function reachOf(design) {
    const prop = PROPS[design.prop];
    let left = 0;
    let right = 0;
    if (prop?.on === 'hand') {
        right = Math.max(0, prop.x + propSize(prop)[0] - BODY.width);
    } else if (prop?.costume) {
        [left, right] = prop.costume.reach?.[levelOf(design)] ?? [prop.costume.left, prop.costume.right];
    } else if (prop?.on === 'back') {
        left = prop.left;
        right = Math.max(0, propSize(prop)[0] - prop.left - BODY.width);
        if (burning(design))
            left = right = FIRE_ROOM[levelOf(design)];
    }
    // (There is always room for what it does at work: nobody has to move
    // aside when Claude begins.)
    const room = GEAR[design.prop]?.reach;
    if (room)
        [left, right] = [Math.max(left, room[0]), Math.max(right, room[1])];
    if (prop?.grown)
        [left, right] = prop.grown.REACH[levelOf(design)];
    // (A raven sits on its left arm, or is about to.)
    if (design.raven)
        left = Math.max(left, RAVEN_ROOM);
    return [left, right];
}

// How far the body of a design is from the left edge of its drawing
// surface, in pixels: 0, but for a look that reaches out to the left.
export function bodyLeft(design) {
    return reachOf(design)[0];
}

// How big the drawing surface of a design has to be, in pixels.
export function canvasSize(design) {
    const [left, right] = reachOf(design);
    return {
        // (Whole squares, so a mascot that is mirrored stays on them.)
        width: Math.ceil((left + BODY.width + right) / CELL) * CELL,
        height: (ROWS_ABOVE + ROWS + ROWS_BELOW) * CELL,
    };
}

// Which picture of its body is seen. (Some cannot move as they would like to:
// see `frame` in court.js.)
function frameOf(pose, costume) {
    const frame = costume?.frame?.(pose) ?? pose.frame;
    return FRAMES[frame] ? frame : 'stand';
}

// Where a raven sits on a mascot that stands like this: how far the top of
// its left arm is from the top of its picture, in pixels.
export function perchOf(pose, design = null) {
    const costume = PROPS[design?.prop]?.costume;
    pose = costume?.acts?.(pose) ?? pose;
    const rows = FRAMES[frameOf(pose, costume)];
    return (ROWS_ABOVE + rows.findIndex(row => row[0] !== '.')) * CELL - (pose.up ?? pose.lift ?? 0) * CELL / 2;
}

/* The magic orb: a ball of light with a whirl inside, rings around it like
 * an atom, and sparks. It is a film (films/orb.js, made from the "Arcane
 * orb" of pixelfx), turned into the colour of the chat. It floats up and
 * down, and it turns faster while Claude works.
 *   x0, y0   the top left corner of its room, in pixels
 *   base     its colour
 *   fine     true: on a screen with small pixels, where it can be finer
 */
function orbParts(add, x0, y0, pose, base, fine) {
    y0 = Math.max(0, y0 + Math.round(1.2 * Math.sin(paceOf(pose, [0.4, 1]) * 0.17)));
    filmParts(add, ORB_FILM, x0, y0, paceOf(pose, PROPS.orb.pace), base, fine);
}

// Where the middle of the orb is in its room, in pixels.
export const ORB_MIDDLE = filmSize(ORB_FILM).map(side => side / 2);

/* The halo: a ring of light that floats over the head, with a glow, and
 * sparks that light up on it. It is a film too (films/halo.js, made from
 * the "Halo" of pixelfx), turned into the colour of the chat.
 *   x0, y0   the top left corner of its room, in pixels
 */
function haloParts(add, x0, y0, pose, base, fine) {
    filmParts(add, HALO_FILM, x0 + (BODY.width - filmSize(HALO_FILM)[0]) / 2, y0,
        paceOf(pose, PROPS.halo.pace), base, fine);
}

// The colours of a prop: a function that knows the one of each letter, and how
// well it is seen: [[r, g, b], alpha], or null. `base`: see `accent`.
function inkOf(prop, base) {
    const colours = new Map();
    return letter => {
        if (!colours.has(letter)) {
            const tint = prop.tints?.[letter];
            let colour = prop.colors[letter];
            if (letter === prop.accent)
                colour = base;
            else if (tint > 0)
                colour = base.map(v => v + (1 - v) * tint);
            else if (tint < 0)
                colour = base.map(v => v * (1 + tint));
            colours.set(letter, colour ? [colour.slice(0, 3), colour[3] ?? 1] : null);
        }
        return colours.get(letter);
    };
}

// Which of the colours of blood is on this spot of a prop, or -1. `red`: see
// bloodOnProp, `x`: where the spot is on the mascot.
const bloodAt = (red, x, c, r) => (red && speck(x, r + 40) < red ? speck(c, r) < 60 ? 0 : 1 : -1);

/* What a prop looks like right now, for what it does while Claude works (see
 * gear.js): {rows, ink, x, y}. Blood that is on it has letters of its own, so
 * it stays where it is when the thing turns.
 */
function wornBy(design) {
    const prop = PROPS[design.prop];
    const red = bloodOnProp(design);
    const ink = inkOf(prop, design.accent ?? prop.colors[prop.accent]);
    const x = prop.on === 'hand' ? prop.x : prop.on === 'back' ? -prop.left : 0;
    const from = prop.on === 'hand' ? HAND_ROW.stand * CELL - prop.grip : (prop.sink ?? 0) - propSize(prop)[1];
    return {
        x,
        y: BODY.top + from,
        rows: propPicture(design.prop, 0).map((row, r) => [...row].map((letter, c) => {
            const stain = ink(letter) ? bloodAt(red, x + c, c, r) : -1;
            return stain < 0 ? letter : `${stain}`;
        }).join('')),
        ink: letter => {
            const [colour, alpha] = BLOOD[letter] ? [BLOOD[letter], 1] : ink(letter);
            return [...colour, alpha];
        },
    };
}

/* Works out a prop as a list of squares (see spriteParts).
 *   name     which one (from PROPS)
 *   x0, y0   where its top left corner goes, in pixels
 *   floor    nothing of it is painted from this row on: below the feet
 *   arms     how far its left and its right arm are down, in pixels (up: < 0)
 */
function propParts(add, name, x0, y0, floor, pose, design, fine, arms = [0, 0]) {
    const prop = PROPS[name];
    const base = design.accent ?? prop.colors[prop.accent];
    if (prop.magic) {
        prop.magic(add, x0, y0, pose, base, fine);
        return;
    }

    const colourOf = inkOf(prop, base);
    const red = bloodOnProp(design);
    const {from = Infinity, wide = 0} = prop.guards ?? {};
    propPicture(name, propStep(prop, pose)).forEach((row, r) => {
        if (y0 + r < 0 || y0 + r >= floor)
            return;
        for (let c = 0; c < row.length; c++) {
            let letter = row[c];
            if (pose.twinkle && prop.twinkle?.[letter])
                letter = prop.twinkle[letter];
            const found = colourOf(letter);
            if (!found)
                continue;
            let [colour, alpha] = found;
            const stain = bloodAt(red, x0 + c, c, r);
            if (stain >= 0)
                [colour, alpha] = [BLOOD[stain], 1];
            const down = r < from ? 0 : c < wide ? arms[0] : c >= row.length - wide ? arms[1] : 0;
            add(x0 + c, y0 + r + down, 1, 1, colour, alpha);
        }
    });
}

/* Every picture of a mascot is first worked out as a list of squares, in
 * pixels of a 100 % screen, measured from the top left corner of its drawing
 * surface (see canvasSize):
 *     [x, y, width, height, [r, g, b], alpha]
 * They are painted one after the other, so a later one covers an earlier
 * one, or tints it if it is see-through.
 *
 *   pose        {frame, lift, eyesClosed, look, twinkle, time, spin, busy, typed}
 *                 lift: how far the mascot is off the ground (half squares)
 *                 look: -1 looks left, 0 straight, 1 right
 *                 time: counts up, for what moves by itself (see animated);
 *                       spin: the same, but faster while Claude works (busy)
 *                 typed: for how long its arms have typed, for gear that
 *                       works along (see gear.js)
 *   colors      {body: [r, g, b], eye: [r, g, b]}  (each 0..1)
 *   design      {prop, accent, blood, kills, felled}
 *   fine        true: for a screen with small pixels (200 %). A prop that
 *               is a film has finer pictures for that.
 */
export function spriteParts(pose, colors, design, fine = false) {
    const parts = [];
    // (Everything is measured from the left edge of the body.)
    const left = bodyLeft(design);
    const add = (x, y, w, h, colour, alpha = 1) =>
        parts.push([left + x, y, w, h, colour, alpha]);

    const whole = PROPS[design.prop]?.costume;
    const costume = design.away ? whole?.bare : whole;
    pose = costume?.acts?.(pose) ?? pose;
    const frame = frameOf(pose, costume);
    const rows = FRAMES[frame];
    const head = headRow(rows);
    const lift = pose.up ?? Math.round((pose.lift ?? 0) * (costume?.hops ?? 1));
    const top = ROWS_ABOVE * CELL - lift * CELL / 2;

    // What it has on its back is behind it. It goes up with a mascot that
    // hops, out of the picture: that is where the top bar ends.
    const prop = design.away && !costume ? null : PROPS[design.prop];
    const burns = burning(design) && prop;
    const layered = (posed, figure) => painter(add, {
        head: head * CELL + top - ROWS_ABOVE * CELL,
        hand: (HAND_ROW[frame] - HAND_ROW.stand) * CELL + top - ROWS_ABOVE * CELL,
        left: perchOf({frame, lift}) - perchOf({frame: 'stand'}),
        lift: ROWS_ABOVE * CELL - top,
        // (Where they are for one that stands; the painter moves them.)
        eyes: posed.eyesClosed ? [] : [3, 8].map(c =>
            [c * CELL + (posed.look ?? 0), (ROWS_ABOVE + 2) * CELL]),
    }, posed, design.accent ?? prop.colors[prop.accent],
    {rows, headRow: head, body: colors.body, own: !design.accent, level: levelOf(design), ...figure});
    // A king, or one of his people, is painted in layers (see court.js).
    const layers = costume && layered(pose);
    const aside = costume?.pulls?.(layers) ?? 0;
    if (layers)
        layers.aside = aside;
    const onBody = (x, ...rest) => add(x + aside, ...rest);
    // (The fire is drawn for a mascot that stands. It moves with the head,
    // and nothing of it is below the feet.)
    const down = top - ROWS_ABOVE * CELL + head * CELL;
    const addFire = (x, y, w, h, colour, alpha) => {
        const from = Math.max(0, y + down);
        const to = Math.min(top + ROWS * CELL, y + down + h);
        if (to > from)
            add(x, from, w, to - from, colour, alpha);
    };
    // (The fire of an angel only glows while it rests.)
    const flicker = burns ? Math.floor(paceOf(pose, [0.4, 1.15])) : 0;
    if (burns) {
        fireParts(addFire, prop, design.accent ?? prop.colors[prop.accent],
            flicker, levelOf(design));
    } else if (costume) {
        costume.behind(layers);
    }
    // What it wears, or holds, does something of its own while Claude works
    // (see gear.js).
    const gear = prop && worksAlong(design, pose) ? GEAR[design.prop] : null;
    const works = gear && layered({...pose, time: workStep(pose)}, {worn: wornBy(design)});
    if (gear?.look)
        pose = {...pose, look: gear.look(works.step)};
    gear?.behind?.(works);
    if (!burns && !costume && prop?.on === 'back') {
        propParts(add, design.prop, -prop.left,
            top + head * CELL + (prop.sink ?? 0) - propSize(prop)[1],
            top + ROWS * CELL, pose, design, fine);
    }
    // (One that has seen enough die has more around it: see levels.js.)
    const grown = prop?.grown && levelOf(design) > 0 ? prop.grown : null;
    grown?.behind(add, levelOf(design), pose);

    // Body: every filled square, eyes included (they are painted on top).
    const dim = costume?.dim;
    for (let r = 0; r < ROWS; r++) {
        const row = rows[r];
        let start = -1;
        for (let c = 0; dim && c < COLS; c++) {
            if (row[c] !== '.') {
                const k = dim(r - head, c);
                onBody(c * CELL, top + r * CELL, CELL, CELL,
                    colors.body.map((v, i) => v + (costume.tone[i] - v) * k));
            }
        }
        for (let c = 0; !dim && c <= COLS; c++) {
            const filled = c < COLS && row[c] !== '.';
            if (filled && start < 0) {
                start = c;
            } else if (!filled && start >= 0) {
                onBody(start * CELL, top + r * CELL, (c - start) * CELL, CELL, colors.body);
                start = -1;
            }
        }
    }

    // What its body is made of: iron, frost, stone.
    costume?.skin?.(layers);

    // Blood stains, where the body is in this picture.
    bloodParts(onBody, design, rows, top, head, costume?.stains);

    // Eyes. A closed eye keeps only its lower square.
    const look = pose.look ?? 0;
    if (costume?.eyes)
        costume.eyes(layers);
    for (let r = 0; r < ROWS && !costume?.eyes; r++) {
        for (let c = 0; c < COLS; c++) {
            if (rows[r][c] !== 'e')
                continue;
            const isUpper = r === 0 || rows[r - 1][c] !== 'e';
            if (pose.eyesClosed && isUpper)
                continue;
            // (In a hood there is less room to look around.)
            const x = c * CELL + look * (prop?.peeks || costume ? 1 : CELL);
            if (grown)
                onBody(x - 1, top + r * CELL, CELL + 2, CELL, grown.EYES.glow, 0.45);
            onBody(x, top + r * CELL, CELL, CELL, grown?.EYES[isUpper ? 'upper' : 'lower'] ?? colors.eye);
        }
    }

    // A hat, or what it holds, goes on top. `first` is where its top row
    // is, in pixels below the top of the body.
    if (costume) {
        costume.front(layers);
    } else if (gear?.wears) {
        gear.wears(works);
    } else if (prop && prop.on !== 'back') {
        const tall = propSize(prop)[1];
        let first;
        if (prop.on === 'head') {
            first = head * CELL + (prop.sink ?? 0) - tall;
        } else {
            const hand = (prop.planted ? HAND_ROW.stand : HAND_ROW[frame]) * CELL;
            // A long thing does not sink into the floor when the mascot
            // lies down: it rests on it.
            first = Math.min(hand - prop.grip - (prop.wave?.swing ?? 0), ROWS * CELL - tall);
        }
        // A prop never leaves the top of the picture. When the mascot hops
        // high, the prop is pushed down a little instead (the hat slips
        // over the eyes).
        const arms = [perchOf({frame}) - perchOf({frame: 'stand'}), (HAND_ROW[frame] - HAND_ROW.stand) * CELL];
        propParts(add, design.prop, prop.on === 'head' ? 0 : prop.x, Math.max(0, top + first),
            top + ROWS * CELL, pose, design, fine, arms.map(down => down - head * CELL));
    }

    gear?.front?.(works);
    grown?.front(add, levelOf(design), pose);
    if (burns)
        emberParts(addFire, flicker, levelOf(design));

    // The raven that sits on it while it works for the king.
    if (design.raven === 'here')
        ravenParts(onBody, 0, perchOf({...pose, frame, lift, up: lift}), pose.time ?? 0, BIRD_OF[design.lord], design.accent, design.landed);

    // Blood that drips off it.
    dripParts(add, design, rows, top, pose, costume);
    return parts;
}

// Paints a list of squares (see spriteParts). `left` and `top` shift all of
// it, in real pixels.
export function paintParts(cr, parts, px, left = 0, top = 0) {
    cr.setAntialias(Cairo.Antialias.NONE);

    // Squares of one colour that follow each other are painted in one go.
    let colour = null;
    let alpha = 1;
    const paint = () => {
        if (colour) {
            cr.setSourceRGBA(...colour, alpha);
            cr.fill();
        }
    };
    for (const part of parts) {
        if (part[4] !== colour || part[5] !== alpha) {
            paint();
            colour = part[4];
            alpha = part[5];
        }
        cr.rectangle(left + part[0] * px, top + part[1] * px, part[2] * px, part[3] * px);
    }
    paint();
}

/* Draws one picture.
 *   cr          the drawing context
 *   width/height  size of the drawing surface (see canvasSize)
 *   pose, colors, design   see spriteParts
 */
export function drawSprite(cr, width, _height, pose, colors, design = PLAIN) {
    const px = width / canvasSize(design).width;
    paintParts(cr, spriteParts(pose, colors, design, isFine(cr, px)), px);
}

/* Draws a magic orb by itself, for one that flies (see extras.js).
 *   left, top   the top left corner of its room, in real pixels
 *   pose        {time, spin, busy}, see orbParts
 *   colour      its glow
 */
export function drawOrb(cr, left, top, px, pose, colour) {
    const parts = [];
    orbParts((x, y, w, h, c, alpha = 1) => parts.push([x, y, w, h, c, alpha]),
        0, 0, pose, colour, isFine(cr, px));
    paintParts(cr, parts, px, left, top);
}

/* The same picture as a grid of pixels, for whoever wants to bend it (the
 * portal twists a mascot on its way out, see effects.js):
 *   {width, height, data}   data: red, green, blue, alpha (each 0..1) for
 *                           every pixel, row after row
 *   left                    how far its body is from the left edge (see
 *                           bodyLeft)
 */
export function spriteGrid(pose, colors, design = PLAIN) {
    const {width, height} = canvasSize(design);
    const data = new Float32Array(width * height * 4);
    for (const [x, y, w, h, colour, alpha] of spriteParts(pose, colors, design)) {
        const right = Math.min(width, Math.round(x + w));
        const bottom = Math.min(height, Math.round(y + h));
        for (let row = Math.max(0, Math.round(y)); row < bottom; row++) {
            for (let col = Math.max(0, Math.round(x)); col < right; col++) {
                const i = (row * width + col) * 4;
                const under = data[i + 3] * (1 - alpha);
                const both = alpha + under;
                if (both <= 0)
                    continue;
                for (let k = 0; k < 3; k++)
                    data[i + k] = (colour[k] * alpha + data[i + k] * under) / both;
                data[i + 3] = both;
            }
        }
    }
    return {width, height, data, left: bodyLeft(design)};
}
