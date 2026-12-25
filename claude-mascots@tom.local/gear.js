// SPDX-License-Identifier: GPL-3.0-or-later

/* What some looks do with what they wear, or hold, while Claude works: the
 * pistol is tossed up and caught, the helmet rattles like the lid of a pot,
 * the sun sweeps the sky like a lighthouse, souls leave the staff, and the
 * demon juggles fire. At rest nothing of this is there: then a look is just
 * its picture (see PROPS in sprites.js), so one sees whether Claude works.
 *
 * Each of them is {reach, look, picture, behind, wears, front}:
 *   reach    [left, right]: how much room it needs next to the body, in pixels
 *            (without this: as much as its picture)
 *   look     where it looks in step n: -1, 0 or 1
 *   picture  which picture is seen in step n: another number whenever it looks
 *            different (without this: always)
 *   behind   paints what is behind the body
 *   wears    paints the thing itself, instead of its picture
 *   front    paints what is in front of everything
 *
 * They paint with the painter of painter.js. Its `step` counts from the moment
 * Claude began to work, and every four steps the arms change places. And there
 * is `c.worn`, the thing as it is right now, with the blood that is on it:
 *   rows     its picture, in letters
 *   ink      the colour of each letter: [r, g, b, alpha]
 *   x, y     where its top left corner is for one that stands
 */
import {palette} from './painter.js';

const {PI} = Math;

// A list of spots [[x, y, letter], ...], with this corner at x, y.
function put(c, spots, x, y, to = 'head') {
    for (const [i, j, letter] of spots) {
        const [r, g, b, alpha] = c.worn.ink(letter);
        c.dot([r, g, b], x + i, y + j, 1, 1, alpha, to);
    }
}

// All spots of a picture made of letters.
const spotsOf = rows => rows.flatMap((row, y) =>
    [...row].flatMap((letter, x) => letter === '.' ? [] : [[x, y, letter]]));

/* The same picture turned around the point px, py, clockwise, in degrees. The
 * spots are measured from that point. Each takes the letter that covers most
 * of it. (A picture is only turned once: `turns` keeps the last ones.)
 */
const turns = new Map();
const TURNS = 60;
const PROBES = [0.17, 0.5, 0.83];
function turned(rows, px, py, degrees) {
    const key = `${degrees}/${px}/${py}/${rows.join('/')}`;
    let spots = turns.get(key);
    if (spots)
        return spots;
    spots = [];
    const [sin, cos] = [Math.sin(degrees * PI / 180), Math.cos(degrees * PI / 180)];
    const far = Math.ceil(Math.hypot(rows[0].length, rows.length));
    for (let y = -far; y <= far; y++) {
        for (let x = -far; x <= far; x++) {
            const votes = new Map();
            for (const u of PROBES.map(i => x + i)) {
                for (const v of PROBES.map(i => y + i)) {
                    const letter = rows[Math.floor(v * cos - u * sin + py)]?.[Math.floor(u * cos + v * sin + px)] ?? '.';
                    votes.set(letter, (votes.get(letter) ?? 0) + 1);
                }
            }
            if ((votes.get('.') ?? 0) >= 5)
                continue;
            votes.delete('.');
            spots.push([x, y, [...votes].sort((a, b) => b[1] - a[1])[0][0]]);
        }
    }
    if (turns.size >= TURNS)
        turns.delete(turns.keys().next().value);
    turns.set(key, spots);
    return spots;
}

// ---- the pistol --------------------------------------------------------------

// It goes up, turns over twice, and falls back into the hand.
const TOSS = {steps: 16, flies: 10, high: 9, from: [26, 14], middle: [4.5, 4.5]};
const pistol = {
    look: n => (n % TOSS.steps < TOSS.flies ? 1 : 0),
    picture: n => Math.min(n % TOSS.steps, TOSS.flies + 1),
    wears(c) {
        const {rows, x, y} = c.worn;
        const n = c.step % TOSS.steps;
        if (n >= TOSS.flies) {
            // (The hand gives way a little as it catches it.)
            put(c, spotsOf(rows), x, y + (n === TOSS.flies ? 1 : 0), 'hand');
            return;
        }
        const u = n / TOSS.flies;
        const spots = turned(rows, ...TOSS.middle, -720 * u);
        // (The bar ends up there: it never flies out of it.)
        const least = -Math.min(...spots.map(([, j]) => j));
        put(c, spots, TOSS.from[0], Math.max(least, TOSS.from[1] - 4 * TOSS.high * u * (1 - u)));
    },
};

// ---- the helmet ----------------------------------------------------------------

// How far it is up, and how much it leans over, in pixels at its rim.
const RATTLE = [[0, 0], [3, 1], [4, 1.4], [2, 0.6], [0, 0], [3, -1], [4, -1.4], [2, -0.6]];
const SIDES = 5;        // below this row the sides of the helmet begin
const STEAM = [0.86, 0.86, 0.90];
const knightHelmet = {
    reach: [6, 6],
    wears(c) {
        // Steam on both sides,
        for (const side of [-1, 1]) {
            for (let i = 0; i < 4; i++) {
                const age = (c.step / 12 + i / 4 + (side > 0 ? 0.12 : 0)) % 1;
                puff(c, (side > 0 ? 12 : 11) + side * (10 + age * 5), 14 - age * 11, 0.6 + 1.8 * age, 0.75 * (1 - age));
            }
        }
        // and the lid goes up, and comes down. There is no room above it: its top
        // stays where it is, and the sides get shorter.
        const [up, lean] = RATTLE[c.step % RATTLE.length];
        const spots = [];
        for (const [x, y, letter] of spotsOf(c.worn.rows)) {
            const higher = up - Math.round(lean * (x - 11.5) / 8);
            if (y < SIDES)
                spots.push([x, y, letter]);
            else if (y >= SIDES + higher)
                spots.push([x, y - higher, letter]);
        }
        put(c, spots, c.worn.x, c.worn.y);
    },
};

// A small cloud, r wide to each side.
function puff(c, x, y, r, alpha) {
    for (let j = -2; j <= 2; j++) {
        const wide = Math.floor(Math.sqrt(Math.max(0, r * r - j * j)));
        if (Math.abs(j) <= r)
            c.dot(STEAM, Math.round(x) - wide, Math.round(y) + j, 2 * wide + 1, 1, alpha);
    }
}

// ---- the sun ---------------------------------------------------------------------

// The disc in its picture: from this column to that one, row after row.
const DISC = [null, null, null, [9, 14], [8, 15], [7, 16], [7, 16], [6, 17], [6, 17]];
const MIDDLE = [11.5, 8.2];
// Where its rays are: in degrees, from the left (0) over the top to the right.
const RAYS = [2, 27, 52, 90, 128, 153, 178];
// Every spot of the sky around the disc: [x, y, degrees, how far away].
const SKY = [];
for (let y = 0; y < 9; y++) {
    for (let x = -6; x < 30; x++) {
        const [dx, dy] = [x - MIDDLE[0], MIDDLE[1] - y];
        const away = Math.hypot(dx, dy);
        if (away >= 6.4)
            SKY.push([x, y, Math.atan2(dy, -dx) * 180 / PI, away]);
    }
}
const SWEEP = 24;       // steps until its light is back where it was

const sunCrown = {
    reach: [6, 6],
    wears(c) {
        const {rows, x, y, ink} = c.worn;
        const n = c.step % SWEEP;
        const beam = (n > SWEEP / 2 ? SWEEP - n : n) * 14.6 + 2;
        for (const [i, j, angle, away] of SKY) {
            const ray = RAYS.reduce((a, b) => (Math.abs(b - angle) < Math.abs(a - angle) ? b : a));
            // (How much of the light is on this ray: 0 to 1.)
            const light = Math.max(0, 1 - Math.abs(ray - beam) / 34);
            const long = 10.5 - 5 * Math.sin(ray * PI / 180) ** 2 + light * 8;
            const aside = Math.abs(angle - ray) * PI / 180 * away;
            if (away < long && aside < 0.6 + light * 1.3) {
                const [r, g, b] = ink(light > 0.5 ? 'w' : light > 0.1 ? 'Y' : 'y');
                c.dot([r, g, b], i, j, 1, 1, light > 0.1 ? 1 : 0.56);
            }
        }
        put(c, spotsOf(rows).filter(([i, j]) => DISC[j] && i >= DISC[j][0] && i <= DISC[j][1]), x, y);
    },
};

// ---- the staff of the necromancer ---------------------------------------------------

const SOUL = ['.gGg.', 'gGGGg', 'g#G#g', 'gGGGg'];
const TAILS = [['g.g.g', '..g..'], ['.g.g.', '...g.']];
const SOULS = {count: 3, steps: 22, high: 21};
const necroStaff = {
    reach: [0, 12],
    behind(c) {
        const {ink} = c.worn;
        const colours = {g: ink('g').slice(0, 3), G: ink('G').slice(0, 3), '#': [0.05, 0.12, 0.08]};
        for (let i = 0; i < SOULS.count; i++) {
            const u = (c.step / SOULS.steps + i / SOULS.count) % 1;
            c.art([...SOUL, ...TAILS[c.step % 6 < 3 ? 0 : 1]], colours,
                Math.min(31, 26 + 4.5 * u + 2 * Math.sin(u * 9 + i * 2)), SOULS.high * (1 - u),
                {alpha: 0.9 * Math.min(1, u * 5, (1 - u) * 4)});
        }
    },
};

// ---- the demon ----------------------------------------------------------------------

const FIRE = palette({o: '#f0561c', y: '#fff1b0'});
const BALL = ['.oo.', 'oyyo', 'oyyo', '.oo.'];
// So many balls, each so many steps in the air, from one hand to the other.
const JUGGLES = {balls: 3, steps: 12, high: 14.5};
const demon = {
    front(c) {
        for (let i = 0; i < JUGGLES.balls; i++) {
            const n = c.step / JUGGLES.steps + i / JUGGLES.balls;
            const way = Math.floor(n) % 2 ? -1 : 1;
            const at = u => [11 + way * (24 * u - 12), 15 - 4 * JUGGLES.high * u * (1 - u)];
            for (let k = 3; k > 0; k--) {
                const [x, y] = at(Math.max(0, n % 1 - k * 0.06));
                c.dot(c.own ? FIRE.o : c.base, x + 0.5, y + 0.5, 2, 2, 0.5 - k * 0.12);
            }
            const [x, y] = at(n % 1);
            c.art(BALL, FIRE, x - 1, y - 1);
        }
    },
};

export const GEAR = {pistol, knightHelmet, sunCrown, necroStaff, demon};
