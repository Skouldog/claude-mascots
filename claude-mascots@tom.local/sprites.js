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

export const COLS = 12;
export const ROWS = 9;

const CELL = 2;         // one square is 2 x 2 pixels on the screen
const ROWS_ABOVE = 4;   // room above the head, for hats and hops
const ROWS_BELOW = 1;   // the feet stand one square above the bottom edge

export const FRAMES = {
    // Standing: nothing to do yet (at the left), or finished (in the corner).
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
// to hold are attached there. Hats always sit on the top row of the head.
const HAND_ROW = {stand: 4, workA: 4, workB: 3, walkA: 4, walkB: 4, armsUp: 2};

// The colours of the mascot itself.
export const MASCOT_COLORS = {
    body: [0.851, 0.467, 0.341],    // Claude orange, #D97757
    eye: [0.13, 0.09, 0.07],
};

const GOLD = [0.949, 0.757, 0.306];
const WHITE = [1, 1, 1];
const STEEL = [0.816, 0.855, 0.890];
const WOOD = [0.698, 0.494, 0.337];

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

/* Props. Every mascot wears exactly one.
 *
 *   name     what it is called in the menu and in the settings
 *   price    how many coins it costs to unlock. Without a price it is free
 *            and there from the start.
 *   on       'head': a hat, 12 squares wide like the mascot
 *            'hand': something to hold in the right hand
 *   colors   which letter is which colour
 *   accent   the letter that takes the colour of the chat, if the chat has
 *            one. That is how the mascots can be told apart.
 *
 * For hats:
 *   sink     how many rows at the bottom of the hat cover the top of the head
 *
 * For things to hold:
 *   col      the column where the left edge of the picture goes
 *   grip     the row of the picture that the hand holds
 *   planted  true: it stands on the ground and does not move with the hand
 *   twinkle  letters that swap colours while Claude works (a little sparkle)
 */
export const PROPS = {
    wizardHat: {
        name: 'Wizard hat',
        on: 'head',
        colors: {p: [0.573, 0.451, 0.902], y: GOLD},
        accent: 'p',
        sink: 1,
        art: [
            '......pp....',
            '....pppp....',
            '...yyyyyy...',
            '.pppppppppp.',
        ],
    },
    archerHat: {
        name: 'Archer hat',
        on: 'head',
        colors: {g: [0.365, 0.722, 0.384], f: [0.965, 0.933, 0.851]},
        accent: 'g',
        sink: 1,
        art: [
            '........ff..',
            '...gggg.f...',
            '..gggggggg..',
            'gggggggggg..',
        ],
    },
    crown: {
        name: 'Crown',
        on: 'head',
        colors: {y: GOLD, r: [0.898, 0.282, 0.302]},
        accent: 'r',
        sink: 0,
        art: [
            '..y..yy..y..',
            '..yyryyryy..',
        ],
    },
    darkHelmet: {
        name: 'Dark helmet',
        on: 'head',
        colors: {
            d: [0.337, 0.357, 0.431],   // dark steel
            h: [0.875, 0.843, 0.776],   // horns
            r: [0.863, 0.200, 0.271],   // crest
        },
        accent: 'r',
        sink: 2,
        art: [
            '.....rr.....',
            'h....rr....h',
            'hh.dddddd.hh',
            '.hddddddddh.',
            '..dddddddd..',
        ],
    },
    staff: {
        name: 'Magic staff',
        on: 'hand',
        colors: {c: [0.361, 0.839, 0.941], w: WHITE, b: WOOD},
        accent: 'c',
        col: 11,
        grip: 6,
        planted: true,
        twinkle: {c: 'w', w: 'c'},
        art: [
            '.c.',
            'cwc',
            '.c.',
            '.b.',
            '.b.',
            '.b.',
            '.b.',
            '.b.',
            '.b.',
            '.b.',
            '.b.',
        ],
    },
    sword: {
        name: 'Sword',
        on: 'hand',
        colors: {s: STEEL, g: GOLD, h: [0.608, 0.404, 0.275]},
        accent: 's',
        col: 11,
        grip: 5,
        art: [
            '.s.',
            '.s.',
            '.s.',
            '.s.',
            '.s.',
            'ggg',
            '.h.',
        ],
    },
    bow: {
        name: 'Bow',
        on: 'hand',
        colors: {b: [0.776, 0.565, 0.353], s: [0.620, 0.620, 0.600]},
        accent: 'b',
        col: 12,
        grip: 3,
        art: [
            'b..',
            'sb.',
            's.b',
            's.b',
            's.b',
            'sb.',
            'b..',
        ],
    },
    potion: {
        name: 'Potion',
        on: 'hand',
        colors: {
            k: WOOD,                    // cork
            n: [0.780, 0.860, 0.900],   // glass
            l: [0.925, 0.345, 0.706],   // the potion itself
            w: WHITE,
        },
        accent: 'l',
        col: 12,
        grip: 3,
        art: [
            '.k.',
            '.n.',
            'wll',
            'lll',
        ],
    },

    // ---- from here on: looks that are unlocked with coins ----

    torch: {
        name: 'Torch',
        price: 10,
        on: 'hand',
        colors: {o: [0.965, 0.490, 0.180], y: [0.992, 0.859, 0.357], b: WOOD},
        accent: 'o',
        col: 11,
        grip: 5,
        twinkle: {o: 'y', y: 'o'},     // the flame flickers
        art: [
            '..o',
            '.oo',
            'oyo',
            'oyo',
            '.b.',
            '.b.',
            '.b.',
        ],
    },
    mushroomCap: {
        name: 'Mushroom cap',
        price: 20,
        on: 'head',
        colors: {r: [0.871, 0.255, 0.275], w: [0.980, 0.965, 0.925]},
        accent: 'r',
        sink: 1,
        art: [
            '...rrrrrr...',
            '..rwwrrrrr..',
            '.rrwwrrrwrr.',
            '.rrrrrrrrrr.',
        ],
    },
    shield: {
        name: 'Shield',
        price: 30,
        on: 'hand',
        colors: {s: STEEL, c: [0.325, 0.573, 0.973], y: GOLD},
        accent: 'c',
        col: 10,
        grip: 2,
        art: [
            'ssss',
            'sccs',
            'sycs',
            'sccs',
            '.ss.',
        ],
    },
    jesterHat: {
        name: 'Jester hat',
        price: 40,
        on: 'head',
        colors: {r: [0.871, 0.255, 0.275], b: [0.275, 0.490, 0.902], y: GOLD},
        accent: 'r',
        sink: 1,
        art: [
            'y..........y',
            'rr........bb',
            '.rrr....bbb.',
            '..rrrrbbbb..',
            '..rrrrbbbb..',
        ],
    },
    axe: {
        name: 'Battle axe',
        price: 50,
        on: 'hand',
        colors: {s: STEEL, b: WOOD},
        accent: 's',
        col: 11,
        grip: 5,
        art: [
            '.b.s',
            '.bss',
            '.bss',
            '.b.s',
            '.b..',
            '.b..',
            '.b..',
        ],
    },
    banner: {
        name: 'Banner',
        price: 75,
        on: 'hand',
        colors: {f: [0.871, 0.255, 0.275], y: GOLD, b: WOOD},
        accent: 'f',
        col: 11,
        grip: 6,
        planted: true,
        art: [
            '.y...',
            '.bfff',
            '.bfff',
            '.bff.',
            '.b...',
            '.b...',
            '.b...',
            '.b...',
            '.b...',
            '.b...',
            '.b...',
        ],
    },
    knightHelmet: {
        name: 'Knight helmet',
        price: 100,
        on: 'head',
        colors: {
            s: STEEL,
            d: [0.290, 0.314, 0.380],   // the slit of the visor
            r: [0.871, 0.255, 0.275],   // plume
        },
        accent: 'r',
        sink: 2,
        art: [
            '.......rr...',
            '.....rrr....',
            '...ssssss...',
            '..ssssssss..',
            '..sdddddds..',
        ],
    },
    halo: {
        name: 'Halo',
        price: 150,
        on: 'head',
        colors: {y: [0.992, 0.875, 0.412]},
        accent: 'y',
        sink: 0,
        art: [
            '....yyyy....',
            '..yy....yy..',
            '....yyyy....',
            '............',
        ],
    },
};

// Is this look there for the taking? `unlocked` is the list of names of
// the looks that were bought with coins.
export function isOwned(name, unlocked = []) {
    const prop = PROPS[name];
    return Boolean(prop) && (!prop.price || unlocked.includes(name));
}

/* A coin, for the menu and the settings window. */
export const COIN = {
    colors: {
        y: GOLD,
        w: [1.000, 0.925, 0.616],   // shine
        d: [0.769, 0.561, 0.176],   // shade
    },
    art: [
        '.yyyy.',
        'ywwyyd',
        'ywyydd',
        'yyyydd',
        'yyyddd',
        '.dddd.',
    ],
};

// Paints a small picture that is made of letters, like the ones above.
// `cell` is the size of one square.
export function drawArt(cr, picture, x, y, cell) {
    cr.setAntialias(Cairo.Antialias.NONE);
    for (const letter of Object.keys(picture.colors)) {
        picture.art.forEach((row, r) => {
            for (let c = 0; c < row.length; c++) {
                if (row[c] === letter)
                    cr.rectangle(x + c * cell, y + r * cell, cell, cell);
            }
        });
        cr.setSourceRGB(...picture.colors[letter]);
        cr.fill();
    }
}

/* A design says what a mascot looks like:
 *   prop     a name from PROPS (or null for no prop)
 *   accent   [r, g, b]: the colour of the chat, or null if it has none
 */
export const PLAIN = {prop: null, accent: null};

// Does anything in this design sparkle?
export function twinkles(design) {
    return Boolean(PROPS[design.prop]?.twinkle);
}

// How big the drawing surface of a design has to be, in pixels.
export function canvasSize(design) {
    const prop = PROPS[design.prop];
    const cols = prop?.on === 'hand'
        ? Math.max(COLS, prop.col + prop.art[0].length) : COLS;
    return {
        cols,
        width: cols * CELL,
        height: (ROWS_ABOVE + ROWS + ROWS_BELOW) * CELL,
    };
}

function paintProp(cr, prop, firstCol, firstRow, top, cell, twinkle, accent) {
    // A prop never leaves the top of the picture. When the mascot hops high,
    // the prop is pushed down a little instead (the hat slips over the eyes).
    top = Math.max(top, -firstRow * cell);

    for (const letter of Object.keys(prop.colors)) {
        let any = false;
        prop.art.forEach((row, r) => {
            // Nothing is painted below the feet.
            if (firstRow + r >= ROWS)
                return;
            for (let c = 0; c < row.length; c++) {
                let ch = row[c];
                if (twinkle && prop.twinkle?.[ch])
                    ch = prop.twinkle[ch];
                if (ch !== letter)
                    continue;
                cr.rectangle((firstCol + c) * cell, top + (firstRow + r) * cell, cell, cell);
                any = true;
            }
        });
        if (any) {
            const recolour = accent && letter === prop.accent;
            cr.setSourceRGB(...recolour ? accent : prop.colors[letter]);
            cr.fill();
        }
    }
}

/* Draws one picture.
 *   cr          the drawing context
 *   width/height  size of the drawing surface (see canvasSize)
 *   pose        {frame, lift, eyesClosed, look, twinkle}
 *                 lift: how far the mascot is off the ground (half squares)
 *                 look: -1 looks left, 0 straight, 1 right
 *   colors      {body: [r, g, b], eye: [r, g, b]}  (each 0..1)
 *   design      {prop, accent}: the prop this mascot wears
 */
export function drawSprite(cr, width, height, pose, colors, design = PLAIN) {
    const frame = FRAMES[pose.frame] ? pose.frame : 'stand';
    const rows = FRAMES[frame];
    const cell = width / canvasSize(design).cols;
    const top = height - ROWS_BELOW * cell - ROWS * cell - (pose.lift ?? 0) * cell / 2;

    cr.setAntialias(Cairo.Antialias.NONE);

    // Body: every filled square, eyes included (they are painted on top).
    cr.setSourceRGB(...colors.body);
    for (let r = 0; r < ROWS; r++) {
        const row = rows[r];
        let start = -1;
        for (let c = 0; c <= COLS; c++) {
            const filled = c < COLS && row[c] !== '.';
            if (filled && start < 0) {
                start = c;
            } else if (!filled && start >= 0) {
                cr.rectangle(start * cell, top + r * cell, (c - start) * cell, cell);
                start = -1;
            }
        }
    }
    cr.fill();

    // Eyes. A closed eye keeps only its lower square.
    cr.setSourceRGB(...colors.eye);
    const look = pose.look ?? 0;
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (rows[r][c] !== 'e')
                continue;
            const isUpper = r === 0 || rows[r - 1][c] !== 'e';
            if (pose.eyesClosed && isUpper)
                continue;
            cr.rectangle((c + look) * cell, top + r * cell, cell, cell);
        }
    }
    cr.fill();

    // The prop goes on top.
    const prop = PROPS[design.prop];
    if (prop?.on === 'head') {
        const firstRow = (prop.sink ?? 0) - prop.art.length;
        paintProp(cr, prop, 0, firstRow, top, cell, pose.twinkle, design.accent);
    } else if (prop?.on === 'hand') {
        const hand = prop.planted ? HAND_ROW.stand : HAND_ROW[frame];
        paintProp(cr, prop, prop.col, hand - prop.grip, top, cell, pose.twinkle, design.accent);
    }
}
