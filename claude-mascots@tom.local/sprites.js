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
 *   tints    letters that follow the accent as a lighter (above 0) or a
 *            darker (below 0) shade of the chat's colour
 *
 * For hats:
 *   sink     how many rows at the bottom of the hat cover the top of the head
 *
 * For things to hold:
 *   col      the column where the left edge of the picture goes
 *   grip     the row of the picture that the hand holds
 *   planted  true: it stands on the ground and does not move with the hand
 *   twinkle  letters that swap colours while Claude works (a little sparkle)
 *
 * A prop can also be worked out anew for every picture instead of being
 * drawn with letters, so that it can move by itself (the magic orb):
 *   size     [columns, rows]: how much room it needs
 *   magic    the function that makes it (see orbParts)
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
    orb: {
        name: 'Magic orb',
        on: 'hand',
        colors: {g: [0.40, 0.90, 0.32]},   // its glow, if the chat has no colour
        accent: 'g',
        col: 10,
        grip: 7,
        planted: true,                  // it floats by itself, next to the head
        size: [6, 6],
        magic: orbParts,
    },

    // ---- from here on: looks that are unlocked with coins ----

    torch: {
        name: 'Torch',
        price: 15,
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
        price: 25,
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
        price: 40,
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
        price: 50,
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
        price: 65,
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
        price: 100,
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
        price: 130,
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
        price: 200,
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

/* Blood. A mascot that stands next to one that bursts gets stains: squares
 * of its body that turn red. They are kept in the design, as
 *   kills    how many mascots have burst next to it
 *   blood    a list of [column, row, shade]
 * Every burst adds a good splash. From the third on it drips, and after
 * BLOOD_FULL of them the mascot is bathed in it: red all over, dripping, in
 * a puddle. */
const BLOOD = [[0.80, 0.06, 0.09], [0.60, 0.03, 0.06], [0.41, 0.02, 0.05]];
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
function bloodParts(add, design, rows, top, head) {
    const kills = design.kills ?? 0;
    const stains = design.blood ?? [];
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

function dripParts(add, design, rows, top, pose) {
    const kills = design.kills ?? 0;
    if (kills < DRIPS_FROM)
        return;
    const walking = pose.frame === 'walkA' || pose.frame === 'walkB';
    const ground = BODY.ground;

    // The puddle stays behind when the mascot hops, and it does not walk.
    const puddle = PUDDLES[Math.min(kills, BLOOD_FULL)] ?? PUDDLES[PUDDLE_FROM];
    if (kills >= PUDDLE_FROM && !walking) {
        puddle.forEach(([from, to], line) => {
            add(from, ground + line, to - from + 1, 1, BLOOD[1]);
            for (let x = from + 1; x < to; x++) {
                if (speck(x, line + 20) < 28)
                    add(x, ground + line, 1, 1, BLOOD[line ? 2 : 0]);
            }
        });
    }

    const time = pose.time ?? 0;
    for (const drip of DRIPS) {
        if (kills < drip.from)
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
 *   blood    its blood stains, if it has any, and
 *   kills    how many mascots have burst next to it (see addBlood)
 */
export const PLAIN = {prop: null, accent: null};

// Does anything in this design sparkle while Claude works?
export function twinkles(design) {
    return Boolean(PROPS[design.prop]?.twinkle);
}

// Does this design move by itself all the time (a magic orb, dripping blood)?
// Then its picture needs `time` in the pose, and a new one for every step.
export function animated(design) {
    return Boolean(PROPS[design.prop]?.magic) || (design.kills ?? 0) >= DRIPS_FROM;
}

function propCols(prop) {
    return prop.size?.[0] ?? prop.art[0].length;
}

// How big the drawing surface of a design has to be, in pixels.
export function canvasSize(design) {
    const prop = PROPS[design.prop];
    const cols = prop?.on === 'hand'
        ? Math.max(COLS, prop.col + propCols(prop)) : COLS;
    return {
        cols,
        width: cols * CELL,
        height: (ROWS_ABOVE + ROWS + ROWS_BELOW) * CELL,
    };
}

function fraction(x) {
    return x - Math.floor(x);
}

/* The magic orb: a ball of light you can half see through. It glows from
 * its middle, light winds around inside it, it has a glow around it, sparks
 * circle it and now and then a star twinkles next to it. It floats up and
 * down. All of it moves with `pose.time`, and faster while Claude works
 * (`pose.busy`, `pose.spin`).
 *   x0, y0   the top left corner of its room, in pixels
 *   base     its colour
 */
const ORB_ROOM = 12;            // pixels, wide and high
const ORB_RADIUS = 4.4;
const ORB_GLOW = 2;             // how far the glow reaches beyond the ball
// Where a star can twinkle, in its room.
const ORB_STARS = [[1, 2], [10, 9], [9, 1], [2, 10], [10, 4], [1, 6], [6, 10]];
const ORB_STAR_EVERY = 11;      // steps from one star to the next

function orbParts(add, x0, y0, pose, base) {
    const time = pose.time ?? 0;
    const busy = Boolean(pose.busy);
    const turned = (pose.spin ?? time) * 0.03;          // in turns
    const breath = 0.5 + 0.5 * Math.sin(time * 0.3);
    const middle = ORB_ROOM / 2;

    // From its dark edge to its white middle; the edge is the most
    // see-through.
    const shades = [
        [base.map(v => v * 0.42), 0.5],
        [base.map(v => v * 0.72), 0.6],
        [base, 0.74],
        [base.map(v => v + (1 - v) * 0.4), 0.86],
        [base.map(v => v + (1 - v) * 0.75), 0.94],
        [WHITE, 1],
    ];
    const light = shades[3][0];
    const pale = shades[4][0];

    y0 = Math.max(0, y0 + Math.round(1.2 * Math.sin(time * 0.17)));

    // The sparks that circle it. Those on the far side are painted first,
    // so they shine through it.
    const sparks = busy ? 3 : 2;
    const spark = far => {
        for (let i = 0; i < sparks; i++) {
            for (const [behind, alpha] of [[0.05, 0.35], [0, 0.95]]) {
                const turn = (pose.spin ?? time) * 0.021 + i / sparks - behind;
                const angle = turn * 2 * Math.PI;
                if (Math.sin(angle) < 0 !== far)
                    continue;
                const dx = 5.3 * Math.cos(angle);
                const x = Math.floor(middle + dx);
                const y = Math.floor(middle + 1.9 * Math.sin(angle) - 0.4 * dx);
                if (x >= 0 && x < ORB_ROOM && y >= 0 && y < ORB_ROOM)
                    add(x0 + x, y0 + y, 1, 1, alpha > 0.5 ? WHITE : pale, alpha);
            }
        }
    };
    spark(true);

    for (let y = 0; y < ORB_ROOM; y++) {
        for (let x = 0; x < ORB_ROOM; x++) {
            const dx = x + 0.5 - middle;
            const dy = y + 0.5 - middle;
            const r = Math.hypot(dx, dy);
            if (r > ORB_RADIUS + ORB_GLOW)
                continue;

            if (r > ORB_RADIUS) {
                // The glow: weaker the further out, and it breathes.
                const fade = 1 - (r - ORB_RADIUS) / ORB_GLOW;
                add(x0 + x, y0 + y, 1, 1, light,
                    (busy ? 0.62 : 0.46) * fade * (0.55 + 0.45 * breath));
                continue;
            }

            // Inside: brightest in the middle, and two arms of light that
            // wind around it.
            const depth = 1 - r / ORB_RADIUS;
            const turn = Math.atan2(dy, dx) / (2 * Math.PI);
            const arm = 0.5 + 0.5 * Math.cos(2 * Math.PI * (turn * 2 + r * 0.2 - turned));
            const lit = 0.13 + 0.52 * depth +
                0.34 * arm * Math.sin(Math.PI * Math.min(1, r / ORB_RADIUS + 0.12)) +
                0.3 * Math.max(0, 1 - r / 1.7) +
                (busy ? 0.16 : 0.08) * breath;
            const [colour, alpha] = shades[Math.max(0, Math.min(5, Math.floor(lit * 6)))];
            add(x0 + x, y0 + y, 1, 1, colour, alpha);
        }
    }

    // A glint on it, and the sparks on the near side.
    add(x0 + 3, y0 + 3, 1, 1, WHITE, 0.8);
    spark(false);

    // A star twinkles next to it: a dot, a small cross, a dot, gone.
    const stars = busy ? 2 : 1;
    for (let i = 0; i < stars; i++) {
        const clock = time + i * 5;
        const step = clock % ORB_STAR_EVERY;
        if (step > 3)
            continue;
        const [x, y] = ORB_STARS[(Math.floor(clock / ORB_STAR_EVERY) * 3 + i * 2) %
            ORB_STARS.length];
        add(x0 + x, y0 + y, 1, 1, WHITE, step === 0 || step === 3 ? 0.7 : 1);
        if (step === 1 || step === 2) {
            for (const [sx, sy] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
                add(x0 + x + sx, y0 + y + sy, 1, 1, pale, 0.75);
        }
    }
}

function propParts(add, prop, firstCol, firstRow, top, pose, design) {
    // A prop never leaves the top of the picture. When the mascot hops high,
    // the prop is pushed down a little instead (the hat slips over the eyes).
    top = Math.max(top, -firstRow * CELL);
    const accent = design.accent;

    if (prop.magic) {
        prop.magic(add, firstCol * CELL, top + firstRow * CELL, pose,
            accent ?? prop.colors[prop.accent]);
        return;
    }

    const red = bloodOnProp(design);
    prop.art.forEach((row, r) => {
        // Nothing is painted below the feet.
        if (firstRow + r >= ROWS)
            return;
        for (let c = 0; c < row.length; c++) {
            let letter = row[c];
            if (pose.twinkle && prop.twinkle?.[letter])
                letter = prop.twinkle[letter];
            let colour = prop.colors[letter];
            if (!colour)
                continue;
            const tint = prop.tints?.[letter];
            if (accent && letter === prop.accent)
                colour = accent;
            else if (accent && tint > 0)
                colour = accent.map(v => v + (1 - v) * tint);
            else if (accent && tint < 0)
                colour = accent.map(v => v * (1 + tint));
            if (red && speck(firstCol + c, r + 40) < red)
                colour = BLOOD[speck(c, r) < 60 ? 0 : 1];
            add((firstCol + c) * CELL, top + (firstRow + r) * CELL, CELL, CELL, colour);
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
 *   pose        {frame, lift, eyesClosed, look, twinkle, time, spin, busy}
 *                 lift: how far the mascot is off the ground (half squares)
 *                 look: -1 looks left, 0 straight, 1 right
 *                 time: counts up, for what moves by itself (see animated);
 *                       spin: the same, but faster while Claude works (busy)
 *   colors      {body: [r, g, b], eye: [r, g, b]}  (each 0..1)
 *   design      {prop, accent, blood, kills}
 */
function spriteParts(pose, colors, design) {
    const parts = [];
    const add = (x, y, w, h, colour, alpha = 1) => parts.push([x, y, w, h, colour, alpha]);

    const frame = FRAMES[pose.frame] ? pose.frame : 'stand';
    const rows = FRAMES[frame];
    const head = headRow(rows);
    const top = ROWS_ABOVE * CELL - (pose.lift ?? 0) * CELL / 2;

    // Body: every filled square, eyes included (they are painted on top).
    for (let r = 0; r < ROWS; r++) {
        const row = rows[r];
        let start = -1;
        for (let c = 0; c <= COLS; c++) {
            const filled = c < COLS && row[c] !== '.';
            if (filled && start < 0) {
                start = c;
            } else if (!filled && start >= 0) {
                add(start * CELL, top + r * CELL, (c - start) * CELL, CELL, colors.body);
                start = -1;
            }
        }
    }

    // Blood stains, where the body is in this picture.
    bloodParts(add, design, rows, top, head);

    // Eyes. A closed eye keeps only its lower square.
    const look = pose.look ?? 0;
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (rows[r][c] !== 'e')
                continue;
            const isUpper = r === 0 || rows[r - 1][c] !== 'e';
            if (pose.eyesClosed && isUpper)
                continue;
            add((c + look) * CELL, top + r * CELL, CELL, CELL, colors.eye);
        }
    }

    // The prop goes on top.
    const prop = PROPS[design.prop];
    if (prop?.on === 'head') {
        const firstRow = head + (prop.sink ?? 0) - prop.art.length;
        propParts(add, prop, 0, firstRow, top, pose, design);
    } else if (prop?.on === 'hand') {
        const hand = prop.planted ? HAND_ROW.stand : HAND_ROW[frame];
        // A long thing does not sink into the floor when the mascot lies
        // down: it rests on it.
        const firstRow = Math.min(hand - prop.grip, ROWS - (prop.size?.[1] ?? prop.art.length));
        propParts(add, prop, prop.col, firstRow, top, pose, design);
    }

    // Blood that drips off it.
    dripParts(add, design, rows, top, pose);
    return parts;
}

/* Draws one picture.
 *   cr          the drawing context
 *   width/height  size of the drawing surface (see canvasSize)
 *   pose, colors, design   see spriteParts
 */
export function drawSprite(cr, width, _height, pose, colors, design = PLAIN) {
    const px = width / canvasSize(design).width;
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
    for (const part of spriteParts(pose, colors, design)) {
        if (part[4] !== colour || part[5] !== alpha) {
            paint();
            colour = part[4];
            alpha = part[5];
        }
        cr.rectangle(part[0] * px, part[1] * px, part[2] * px, part[3] * px);
    }
    paint();
}

/* The same picture as a grid of pixels, for whoever wants to bend it (the
 * portal twists a mascot on its way out, see effects.js):
 *   {width, height, data}   data: red, green, blue, alpha (each 0..1) for
 *                           every pixel, row after row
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
    return {width, height, data};
}
