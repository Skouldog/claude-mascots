// SPDX-License-Identifier: GPL-3.0-or-later

/* The ravens of the kings (see court.js), one kind for each. royal.js knows
 * when and where they fly; this file knows what they look like: sitting,
 * calling, and with their wings up, half way and down. Each has something of
 * its own as well, `sits` and `flies`.
 *
 *   colors     which letter is which colour. `e` is the eye: it has the
 *              colour of the king's chat, if there is one.
 *   beats      how many pictures of its wings are seen in a second
 *   letter     the colours of the letter it brings: paper, edge
 *   feathers   when it loses a feather on its way (0 to 1), and the two
 *              colours of it
 *   sits(dot, bird, x, y, calls, t, age, base)
 *              paint it on an arm: x, y is where its picture begins; `age`:
 *              for how many seconds it has been there
 *   flies(dot, bird, x, y, t, way, s, home, base)
 *              paint it in the air: x, y is the middle of its body, `way` 1
 *              to the right and -1 to the left, `s` how far it is (0 to 1),
 *              `home` true on its way back
 * `dot(colour, x, y, w, h, alpha)` paints one square.
 */
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const palette = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]));
const within = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = s => s * s * (3 - 2 * s);
const noise = (x, y, k = 0) => {
    const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
    return v - Math.floor(v);
};
const lit = (colour, k) => colour.map(v => v + (1 - v) * k);

const WIDE = 19;                // so wide is a raven that flies
const MIDDLE = [9, 7];          // the middle of its body in its picture
const BEAT = ['UP', 'UP', 'HALF', 'DOWN', 'DOWN', 'HALF'];
const wings = (bird, t) => bird[BEAT[Math.floor(t * bird.beats) % 6]];

function paint(dot, art, bird, x, y, base, mirrored = false) {
    art.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            const colour = row[c] === 'e' && base ? lit(base, 0.35) : bird.colors[row[c]];
            if (colour)
                dot(colour, x + (mirrored ? row.length - 1 - c : c), y + r, 1, 1, 1);
        }
    });
}
const plainSits = (dot, bird, x, y, calls, t, age, base) =>
    paint(dot, calls ? bird.CALLS : bird.SITS, bird, x, y, base);
const plainFlies = (dot, bird, x, y, t, way, s, home, base) =>
    paint(dot, wings(bird, t), bird, Math.round(x) - (way > 0 ? MIDDLE[0] : WIDE - 1 - MIDDLE[0]),
        Math.round(y) - MIDDLE[1], base, way < 0);

// Of the fallen king: ragged, and it loses feathers wherever it goes. It
// brings a piece of his crown home.
export const FALLEN_BIRD = {
    colors: palette({P: '#75656a', p: '#3b3137', k: '#272026', K: '#1c171b', e: '#ff4b32', B: '#a59a8c', b: '#635a55'}),
    UP: [
        '.P.................',
        '.PP.P..............',
        '..PP.Pk.k..........',
        '...PPp.kp..........',
        '....PPpppkk..PPp...',
        'P.k...PPp.kkPPpep..',
        'pP.k...PpppPPppBBB.',
        '.kp.PPPPp.ppppppbb.',
        '..Kk.ppppkppppK....',
        '.....KkpppppkK.....',
        '.......KK.KK.......',
        '...................',
        '...................',
        '...................',
    ],
    HALF: [
        '...................',
        '...................',
        '.P.................',
        '.PPP.PPkk..........',
        '..kP.PPp.kk..PPp...',
        'P.k..PPpp.kkPPpep..',
        'pP.k..PPpppPPppBBB.',
        '.kp.PPPPp.ppppppbb.',
        '..Kk.ppppkppppK....',
        '.....KkpppppkK.....',
        '.......KK.KK.......',
        '...................',
        '...................',
        '...................',
    ],
    DOWN: [
        '...................',
        '...................',
        '...................',
        '...................',
        '.............PPp...',
        'P.k.........PPpep..',
        'pP.k..PPPPPPPppBBB.',
        '.kp.PPPPpp.ppppbbb.',
        '..Kk.PP.ppppppK....',
        '.....PPppp.kkK.....',
        '.....PP.pkK........',
        '......Ppk..........',
        '......P.k..........',
        '.......P...........',
    ],
    SITS: [
        '...............',
        '.........PPp...',
        '........PPpep..',
        '......PPPpppBB.',
        '....PPP.pppkbb.',
        '...PPppkpppk...',
        '..PP.pkkppk....',
        '.Pp.kk.pkk.....',
        'P.kk...B.B.....',
    ],
    CALLS: [
        '.........PPP.BB',
        '........PPpeB..',
        '........Ppppb..',
        '......PPPppk.bb',
        '....PPP.pppk...',
        '...PPppkpppk...',
        '..PP.pkkppk....',
        '.Pp.kk.pkk.....',
        'P.kk...B.B.....',
    ],
    beats: 11, letter: [hex('#4a3734'), hex('#2a1f20')],
    feathers: {at: [0.1, 0.24, 0.38, 0.52, 0.66, 0.8], colors: 'Pk'},
    sits(dot, bird, x, y, calls, t, age, base) {
        plainSits(dot, bird, x, y, calls, t, age, base);
        const falls = t % 3.4;              // now and then a feather falls
        if (falls < 1.2) {
            const [fx, fy] = [x + 1 + Math.round(1.4 * Math.sin(falls * 6)), y + 5 + falls * 11];
            const side = Math.floor(falls * 5) % 2;
            dot(bird.colors.P, fx + side, fy, 1, 1, falls > 0.9 ? 0.5 : 1);
            dot(bird.colors.k, fx + 1 - side, fy + 1, 1, 1, falls > 0.9 ? 0.5 : 1);
        }
    },
    flies(dot, bird, x, y, t, way, s, home, base) {
        plainFlies(dot, bird, x, y + Math.sin(t * 9) * 1.2, t, way, s, home, base);
        if (home) {
            const [gx, gy] = [x + (way > 0 ? 7 : -9), y + 2];
            dot(hex('#c9a964'), gx + 1, gy, 1, 2, 1);
            dot(hex('#8f7340'), gx, gy + 1, 1, 1, 1);
            dot(hex('#5f4a2c'), gx + 1, gy + 2, 2, 1, 1);
        }
    },
};

// Of the raven king: big and sleek, with eyes that leave a streak of light.
export const RAVEN_BIRD = {
    colors: palette({L: '#7469a8', l: '#372f58', p: '#221d37', k: '#15121f', e: '#d9b3ff', E: '#ffffff', B: '#8d8798', b: '#4f4a5c'}),
    UP: [
        'L..................',
        'Ll.L...............',
        '.Llp.L.............',
        '.LLlp.Lk...........',
        '..LLlppkk..........',
        '...LLlppkk..LLl....',
        'L....LlppkkLLlpe...',
        'Lll...LllppLlppBBB.',
        '.LllLLLLlppppppbBBB',
        '..kllllppppppkk..b.',
        '....kkpppppkkk.....',
        '.......kkkk........',
        '...................',
        '...................',
    ],
    HALF: [
        '...................',
        '...................',
        '...................',
        'LL.L...............',
        '.LLLLLllkk..LLl....',
        '...LLLllppkLLlpe...',
        'L....LLlppkLlppBBB.',
        'Lll..LLLlppppppbBBB',
        '.LllLLllpppppkk..b.',
        '..kllllpppppkk.....',
        '....kkpppppkk......',
        '.......kkkk........',
        '...................',
        '...................',
    ],
    DOWN: [
        '...................',
        '...................',
        '...................',
        '...................',
        '............LLl....',
        '...........LLlpe...',
        'L.....LLLLLLlppBBB.',
        'Lll.LLLLllpppppbBBB',
        '.LllLLlllppppkk..b.',
        '..klLLllpppkk......',
        '....LLllppk........',
        '.....LLlpk.........',
        '.....LLpk..........',
        '......Lk...........',
    ],
    SITS: [
        '.........LLLl...',
        '........LLlpel..',
        '........LlppBBB.',
        '.......LLlppbBBB',
        '.....LLLlppkk..b',
        '....LLlLlppkk...',
        '...LLlLlppkkk...',
        '..LlLllppkkk....',
        '.LlLlpkkppk.....',
        'LlLpkk.kkk......',
        'L.lk...B.B......',
    ],
    CALLS: [
        '.........LLLlBBB',
        '........LLlpeB..',
        '........Llppb...',
        '.......LLlppkbB.',
        '....LLLLlppkk.b.',
        '...L.LlLlppkk...',
        '..LLLlLlppkkk...',
        '.LlLlllppkkk....',
        '.LlLlpkkppk.....',
        'LlLpkk.kkk......',
        'L.lk...B.B......',
    ],
    beats: 10, letter: [hex('#4a4170'), hex('#2b2446')],
    feathers: {at: [0.04, 0.09, 0.93], colors: 'Lp'},
    flies(dot, bird, x, y, t, way, s, home, base) {
        for (let i = 1; i < 9; i++) {
            dot(base ?? hex('#7a3fe0'), x + way * (5 - i * 2), y - 1 + Math.sin(t * 9 - i * 0.5) * 0.8,
                2, 1, 0.55 * (1 - i / 9));
        }
        plainFlies(dot, bird, x, y, t, way, s, home, base);
    },
};

// Of the bone king: nothing but bones. It lands as a heap of them and puts
// itself together, and it rattles when it calls.
export const BONE_BIRD = {
    colors: palette({I: '#ece4cc', i: '#a89c82', j: '#6a5f4e', k: '#15110f', e: '#6dffb0', P: '#4d5a66', p: '#2b333c'}),
    UP: [
        '.I.................',
        '.iI..I.............',
        '.PiI.iI............',
        '..PiI.iI...........',
        '..p.iI.iI....III...',
        'I..p.iI.iI..IIeIi..',
        'iI....iIiI..IkIIIII',
        '.iIi...iIIi.iiIi..i',
        '..iIIiIiIiIii......',
        '...jj.j.i.i.i......',
        '......j.i.i.j......',
        '.......jj.j........',
        '...................',
        '...................',
    ],
    HALF: [
        '...................',
        '...................',
        '...................',
        'IIi.IIi............',
        '.PiIIi.iIi...III...',
        'I..PpiIiiIi.IIeIi..',
        'iI...p.iIiI.IkIIIII',
        '.iIi...iIIi.iiIi..i',
        '..iIIiIiIiIii......',
        '...jj.j.i.i.i......',
        '......j.i.i.j......',
        '.......jj.j........',
        '...................',
        '...................',
    ],
    DOWN: [
        '...................',
        '...................',
        '...................',
        '...................',
        '.............III...',
        'I...........IIeIi..',
        'iI..........IkIIIII',
        '.iIi...IIIi.iiIi..i',
        '..iIIiIIiIiIi......',
        '...jj.IiPIi.i......',
        '.....IiPIiij.......',
        '.....IiPIi.........',
        '......I.Ii.........',
        '......I.I..........',
    ],
    SITS: [
        '.........III...',
        '........IIeIi..',
        '........IkIIIII',
        '........iiIi..i',
        '......IIii.....',
        '....IIiIiIi....',
        '...IiPi.i.i....',
        '..IiPpIiIj.....',
        '.IiP..i.j......',
        'Ii.....I.I.....',
    ],
    CALLS: [
        '.........III.II',
        '........IIeIIi.',
        '........IkIii..',
        '........iiIiIi.',
        '......IIii...i.',
        '....IIiIiIi....',
        '...IiPi.i.i....',
        '..IiPpIiIj.....',
        '.IiP..i.j......',
        'Ii.....I.I.....',
    ],
    beats: 12, letter: [hex('#ece4cc'), hex('#a89c82')],
    sits(dot, bird, x, y, calls, t, age, base) {
        const whole = within((age - 0.15) / 0.55, 0, 1);
        const shakes = calls && Math.floor(t * 22) % 2 ? 1 : 0;
        const art = calls ? bird.CALLS : bird.SITS;
        art.forEach((row, r) => {
            for (let c = 0; c < row.length; c++) {
                if (row[c] === '.')
                    continue;
                const colour = row[c] === 'e' && base ? lit(base, 0.35) : bird.colors[row[c]];
                const late = noise(r, c, 9) * 0.35;
                const k = smooth(within((whole - late) / 0.65, 0, 1));
                const heap = [x + 2 + noise(c, r, 1) * 12, y + art.length - 1 - Math.floor(noise(r, c, 2) * 2.4)];
                const goal = [x + c + (r < 4 ? shakes : 0), y + r];
                dot(colour, heap[0] + (goal[0] - heap[0]) * k, heap[1] + (goal[1] - heap[1]) * k, 1, 1, 1);
            }
        });
    },
    flies(dot, bird, x, y, t, way, s, home, base) {
        plainFlies(dot, bird, x, y, t, way, s, home, base);
        for (let i = 0; i < 5; i++) {
            dot(base ?? bird.colors.e, x - way * (6 + i * 4 + (t * 20) % 4),
                y + 1 + noise(i, Math.floor(t * 10)) * 4, 1, 1, 0.6 * (1 - i / 5));
        }
    },
};

// Of the shadow king: made of smoke. It gathers when it sets out, frays while
// it sits, and goes up in smoke on its way home: then only its eyes are left.
export const SHADOW_BIRD = {
    colors: palette({H: '#5f6ba8', h: '#2c3254', d: '#1d2138', D: '#141626', e: '#e6fbff', B: '#4a5378'}),
    UP: [
        '.HH................',
        '.HhH...............',
        '..HhhH.............',
        '..HHhhdH...........',
        '...HHhddh..........',
        '....HHhdddh..HHh...',
        '......HhdddhHhde...',
        'H.h...HHhddhhddBBB.',
        '.HhhHHHhhddddddBB..',
        '..hhhhhdddddDD.....',
        '....ddddddDD.......',
        '......DDDD.........',
        '...................',
        '...................',
    ],
    HALF: [
        '...................',
        '...................',
        '...................',
        'HH.................',
        '.HHHHhhh.....HHh...',
        '...HHHhhddh.HHhde..',
        '.....HHhdddhHhddBB.',
        'H.h...HHhddhhdddBBB',
        '.HhhHHHhhddddddB...',
        '..hhhhhdddddDD.....',
        '....ddddddDD.......',
        '......DDDD.........',
        '...................',
        '...................',
    ],
    DOWN: [
        '...................',
        '...................',
        '...................',
        '...................',
        '.............HHh...',
        '............HHhde..',
        '......HHHHHHHhddBB.',
        'H.h.HHHhhddhhdddBBB',
        '.HhhHHHhhdddddDB...',
        '..hhhHHhhdddDD.....',
        '.....HHhhdDD.......',
        '.....HHhdD.........',
        '......HhD..........',
        '......Hd...........',
    ],
    SITS: [
        '.........HHHh..',
        '........HHhde..',
        '........HhddBBB',
        '.......HHhddDB.',
        '.....HHHhddD...',
        '....HHhHhddD...',
        '...HHhhhddD....',
        '..HHhhddddD....',
        '.HHhhd.dDD.....',
        'HHhd...h.h.....',
    ],
    CALLS: [
        '.........HHHhBB',
        '........HHhdeB.',
        '........HhddB..',
        '.......HHhddDBB',
        '.....HHHhddD...',
        '....HHhHhddD...',
        '...HHhhhddD....',
        '..HHhhddddD....',
        '.HHhhd.dDD.....',
        'HHhd...h.h.....',
    ],
    beats: 9, letter: [hex('#58649c'), hex('#363f68')],
    solid(dot, bird, art, x, y, t, amount, way, base) {
        const step = Math.floor(t * 8) % 5;
        const wide = art[0].length;
        art.forEach((row, r) => {
            for (let c = 0; c < wide; c++) {
                if (row[c] === '.')
                    continue;
                const colour = row[c] === 'e' && base ? lit(base, 0.8) : bird.colors[row[c]];
                const tail = 1 - c / wide;
                const px = way > 0 ? c : wide - 1 - c;
                if (amount >= 1) {
                    // Its tail is never quite there.
                    if (row[c] === 'e' || noise(c, r, step) >= tail * tail * 0.5)
                        dot(colour, x + px, y + r, 1, 1, 1);
                    continue;
                }
                const when = noise(c, r, 77);
                if (when <= amount) {
                    dot(colour, x + px, y + r, 1, 1, 1);
                } else {
                    const gone = within((when - amount) * 1.6, 0, 1);
                    dot(colour, x + px - way * gone * 9 * tail, y + r - gone * 7 * when, 1, 1, (1 - gone) * 0.8);
                }
            }
        });
    },
    sits(dot, bird, x, y, calls, t, age, base) {
        const art = calls ? bird.CALLS : bird.SITS;
        for (let i = 0; i < 5; i++) {       // it smokes a little
            const rises = (t / (1.6 + noise(i, 5, 2)) + noise(i, 5)) % 1;
            dot(bird.colors[i % 2 ? 'h' : 'H'], x - 1 + noise(i, 5, 5) * 6 - Math.sin(rises * 5 + i) * 3 * rises,
                y + 8 - rises * 9, 1, 1, 0.7 * (1 - rises) * Math.min(1, rises * 8));
        }
        bird.solid(dot, bird, art, x, y, t, within(age / 0.6, 0, 1), 1, base);
    },
    flies(dot, bird, x, y, t, way, s, home, base) {
        const amount = home ? within(1 - (s - 0.12) / 0.38, 0, 1) : within(s / 0.22, 0, 1);
        for (let i = 0; i < 26; i++) {
            const back = i * 1.5 + noise(i, 1) * 3;
            const size = i < 14 ? 2 : 1;
            dot(bird.colors['Hhd'[i % 3]], x - way * (back - 4),
                y + Math.sin(t * 7 - i * 0.42) * (1.5 + i * 0.09) + (noise(i, 2) - 0.5) * 4, size, size,
                (home && amount < 0.6 ? 1 : 0.55) * (1 - i / 26));
        }
        if (amount > 0) {
            bird.solid(dot, bird, wings(bird, t), Math.round(x) - (way > 0 ? MIDDLE[0] : WIDE - 1 - MIDDLE[0]),
                Math.round(y) - MIDDLE[1], t, amount, way, base);
        }
        if (amount < 0.7) {
            const eye = lit(base ?? hex('#59b7e8'), 0.8);
            dot(eye, x + way * 5, y - 1, 1, 1, 1);
            dot(eye, x + way * 3, y - 1, 1, 1, 1);
        }
    },
};


// Of the fire king: it burns. Its tail is a flame, and sparks fall from it.
const recoloured = (bird, colors) => ({UP: bird.UP, HALF: bird.HALF, DOWN: bird.DOWN, SITS: bird.SITS, CALLS: bird.CALLS, colors: palette(colors)});
export const FIRE_BIRD = {
    ...recoloured(FALLEN_BIRD, {P: '#ffbf3a', p: '#ee5a1c', k: '#a02a16', K: '#5a1a14', e: '#fff9d2', B: '#d8c9b8', b: '#85695c'}),
    beats: 12, letter: [hex('#ffdf9a'), hex('#8a3a18')],
    feathers: {at: [0.15, 0.4, 0.65], colors: 'Pp'},
    sits(dot, bird, x, y, calls, t, age, base) {
        plainSits(dot, bird, x, y, calls, t, age, base);
        // Small flames on its back and its tail.
        for (let i = 0; i < 4; i++) {
            const rises = (t / (0.7 + noise(i, 5, 2) * 0.4) + noise(i, 5)) % 1;
            dot(hex(rises < 0.35 ? '#ffe06a' : rises < 0.7 ? '#ff8f26' : '#b92f17'),
                x + 1 + i * 1.8 + Math.sin(rises * 5 + i) * 0.8, y + 5 - i * 0.7 - rises * 6, 1, 1, 1 - rises * 0.7);
        }
    },
    flies(dot, bird, x, y, t, way, s, home, base) {
        for (let i = 0; i < 16; i++) {
            const back = 3 + i * 1.3;
            dot(hex(['#ffe06a', '#ffbf3a', '#ff8f26', '#ee5a1c', '#b92f17'][Math.min(4, Math.floor(i / 3))]),
                x - way * back, y + 1 + Math.sin(t * 14 - i * 0.7) * (0.6 + i * 0.13), i < 9 ? 2 : 1, i < 6 ? 2 : 1, 1 - i / 18);
        }
        plainFlies(dot, bird, x, y, t, way, s, home, base);
    },
};

// Of the ice king: cut from clear ice. It glints, and frost falls behind it.
export const ICE_BIRD = {
    ...recoloured(RAVEN_BIRD, {L: '#e4f7ff', l: '#8fcbe6', p: '#4b93c2', k: '#285f8f', e: '#0f2c4a', E: '#ffffff', B: '#d6f3fc', b: '#5aa0cb'}),
    beats: 9, letter: [hex('#d6f3fc'), hex('#5aa0cb')],
    sits(dot, bird, x, y, calls, t, age, base) {
        plainSits(dot, bird, x, y, calls, t, age, base);
        const s = t % 2.8;                  // a light runs over it
        if (s < 0.6)
            dot([1, 1, 1], x + 2 + s * 14, y + 8 - s * 10, 1, 2, 0.9);
    },
    flies(dot, bird, x, y, t, way, s, home, base) {
        plainFlies(dot, bird, x, y, t, way, s, home, base);
        for (let i = 0; i < 8; i++) {
            const age = (t * 1.6 + i / 8) % 1;
            dot(i % 3 ? hex('#b8e6f7') : [1, 1, 1], x - way * (5 + age * 20 + noise(i, 2) * 3),
                y + (noise(i, 1) - 0.5) * 5 + age * 7, 1, 1, 1 - age);
        }
    },
};

// Of the moon king: one half of it is lit, as he is. Stars stay where it was.
const MOONLIT = {S: '#eef0ff', s: '#a9adc4', d: '#4c5178', D: '#23263f'};
export const MOON_BIRD = {
    ...recoloured(SHADOW_BIRD, {H: MOONLIT.S, h: MOONLIT.s, d: MOONLIT.d, D: MOONLIT.D, e: '#fff1b8', B: '#c9cdee'}),
    beats: 9, letter: [hex('#eef0ff'), hex('#7d83ad')],
    sits(dot, bird, x, y, calls, t, age, base) {
        plainSits(dot, bird, x, y, calls, t, age, base);
        const s = t % 3.6;                  // a star lights up over it
        if (s < 0.9) {
            dot([1, 1, 0.9], x + 5, y + 1, 1, 1, Math.sin(s / 0.9 * Math.PI));
            if (s > 0.25 && s < 0.65) {
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
                    dot([1, 1, 0.9], x + 5 + dx, y + 1 + dy, 1, 1, 0.5);
            }
        }
    },
    flies(dot, bird, x, y, t, way, s, home, base) {
        for (let i = 0; i < 7; i++) {
            const k = Math.floor(t * 7) - i;
            const age = (t * 7 % 1 + i) / 7;
            dot(i % 2 ? hex('#fff1b8') : hex('#c9cdee'), x - way * (4 + age * 30), y + (noise(k, 3) - 0.5) * 9, 1, 1, 1 - age);
        }
        plainFlies(dot, bird, x, y, t, way, s, home, base);
    },
};

// Paint a raven of this kind, on an arm or in the air.
export const birdSits = (dot, bird, ...rest) => (bird.sits ?? plainSits)(dot, bird, ...rest);
export const birdFlies = (dot, bird, ...rest) => (bird.flies ?? plainFlies)(dot, bird, ...rest);
