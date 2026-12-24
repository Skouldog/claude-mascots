// SPDX-License-Identifier: GPL-3.0-or-later

/* Looks with a scenery: wings of fire, a cathedral of ice, a wheel of the
 * sun. They are costumes like those in court.js, but wider, with something
 * big behind the mascot, and with a material on its body. This file is what
 * they are made with; the looks themselves are in elements.js and legends.js.
 *
 *   Sheet     a picture that is worked out, letter by letter. Its layer() is
 *             what the painter needs to paint it in a few strokes (see
 *             c.layer in painter.js): most sheets are worked out once and
 *             kept.
 *   inks      which letter is which colour, also in a chat with a colour
 *   figure    what a mascot has on: the material on its body, its eyes, its
 *             crown, a dark seam around it. It is drawn once, for a mascot
 *             that stands, and is fitted to all it does.
 *
 * What moves in a scenery must never hide what Claude is doing. So:
 *   at rest       nearly nothing moves: a glint, now and then
 *   it works      all of it moves
 *   it needs you  it flares up, and the mascot hops
 * c.lively says which of the three it is (0, 1, 2). For what turns or
 * wanders there is c.turns, which all but stands still at rest and goes on
 * from there: so a wheel never jumps.
 *
 * As everywhere: x from the left edge of the body, y from the top of the
 * picture, for a mascot that stands. The feet are on the row above y = 26.
 */
import {FLOOR, noise, within} from './painter.js';

const MOST_ROOM = 23;           // a scenery is at most so wide, at each side
const FROM = -MOST_ROOM;
const TO = 23 + MOST_ROOM;
const WIDE = TO - FROM + 1;
const HEAD = 8;                 // the row where the head begins
const EYES_AT = [6, 16];        // where the eyes are, both of them
const EYES_Y = 12;

export const step = (ramp, v) => ramp[within(Math.round(v), 0, ramp.length - 1)];
// A value between two others, from a list of [where, value].
export function along(list, at) {
    let i = 0;
    while (i < list.length - 2 && at > list[i + 1][0])
        i++;
    const [[a, from], [b, to]] = [list[i], list[i + 1]];
    return from + (to - from) * within((at - a) / (b - a), 0, 1);
}

// A soft line through all the points.
export function through(points, steps = 40) {
    const at = i => points[within(i, 0, points.length - 1)];
    const line = [];
    for (let i = 0; i < points.length - 1; i++) {
        const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        for (let k = 0; k < steps; k++) {
            const t = k / steps;
            line.push([0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t +
                (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t +
                (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3)));
        }
    }
    return [...line, points.at(-1)];
}

// ---- a picture that is worked out --------------------------------------------

export class Sheet {
    // `room`: how far it may reach to each side of the body.
    constructor(room = 15) {
        this._room = room;
        this._spots = new Array(WIDE * FLOOR).fill(null);
        this.mirrored = false;      // true: what is set goes to the other side
    }

    _at(x, y) {
        if (this.mirrored)
            x = 23 - x;
        return x < -this._room || x > 23 + this._room || y < 0 || y >= FLOOR ? -1 : y * WIDE + x - FROM;
    }

    get(x, y) {
        return this._spots[this._at(x, y)] ?? null;
    }

    // ('.' takes away what is there.)
    set(x, y, letter) {
        const at = this._at(x, y);
        if (at >= 0 && letter)
            this._spots[at] = letter === '.' ? null : letter;
    }

    art(rows, x, y, mirrored = false) {
        rows.forEach((row, r) => [...row].forEach((letter, i) => {
            if (letter !== '.')
                this.set(x + (mirrored ? row.length - 1 - i : i), y + r, letter);
        }));
        return this;
    }

    // Every spot: tone(r, w, x, y) says what is there. r: how far it is from
    // the middle, w: in which direction (0 is up, in degrees).
    round(cx, cy, tone) {
        for (let y = 0; y < FLOOR; y++) {
            for (let x = FROM; x <= TO; x++) {
                const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
                this.set(x, y, tone(Math.hypot(dx, dy), Math.atan2(dx, -dy) * 180 / Math.PI, x, y));
            }
        }
        return this;
    }

    /* A blade from [bx, by] to [tx, ty], w wide.
     *   tone(q, u)   q: across it, -1 to 1; u: along it, 0 to 1
     *   belly        where it is widest: 0 at its foot, 0.4 like a rhomb
     */
    blade(bx, by, tx, ty, w, tone, belly = 0) {
        const [dx, dy] = [tx - bx, ty - by];
        const long = Math.hypot(dx, dy);
        const [top, bottom] = [Math.max(0, Math.floor(Math.min(by, ty) - w)), Math.min(FLOOR - 1, Math.ceil(Math.max(by, ty) + w))];
        for (let y = top; y <= bottom; y++) {
            for (let x = Math.floor(Math.min(bx, tx) - w); x <= Math.max(bx, tx) + w; x++) {
                const [px, py] = [x + 0.5 - bx, y + 0.5 - by];
                const u = (px * dx + py * dy) / long / long;
                const s = (px * -dy + py * dx) / long;
                if (u < 0 || u > 1)
                    continue;
                const half = w / 2 * (u < belly ? 0.25 + 0.75 * u / belly : (1 - u) / (1 - belly)) + 0.18;
                if (Math.abs(s) <= half)
                    this.set(x, y, tone(s / (w / 2), u));
            }
        }
        return this;
    }

    // The same, as a ray from a middle: `turn` in degrees, from r0 to r1.
    // (Those on the right side are those on the left, mirrored.)
    ray(cx, cy, turn, r0, r1, w, tone, belly) {
        const was = this.mirrored;
        this.mirrored = turn > 0;
        const a = -Math.abs(turn) * Math.PI / 180;
        const [s, c] = [Math.sin(a), -Math.cos(a)];
        this.blade(cx + s * r0, cy + c * r0, cx + s * r1, cy + c * r1, w, tone, belly);
        this.mirrored = was;
        return this;
    }

    // A band along the points: wide(u), tone(q, u) as above.
    tongue(points, wide, tone, steps = 40) {
        const line = through(points, steps);
        const last = line.length - 1;
        line.forEach(([px, py], i) => {
            const u = i / last;
            const [ax, ay] = line[Math.max(0, i - 1)];
            const [bx, by] = line[Math.min(last, i + 1)];
            const [dx, dy] = [bx - ax, by - ay];
            const long = Math.hypot(dx, dy) || 1;
            const w = wide(u);
            for (let t = -w / 2; t <= w / 2 + 0.01; t += 0.35) {
                this.set(Math.floor(px - dy / long * t), Math.floor(py + dx / long * t),
                    tone(w > 0.4 ? t / (w / 2) : 0, u));
            }
        });
        return this;
    }

    // The left half again on the right.
    fold() {
        for (let y = 0; y < FLOOR; y++) {
            for (let x = FROM; x < 12; x++)
                this._spots[y * WIDE + 23 - x - FROM] = this._spots[y * WIDE + x - FROM];
        }
        return this;
    }

    // Another letter for some of them: change(letter, x, y).
    map(change) {
        this._spots.forEach((letter, i) => {
            if (letter)
                this._spots[i] = change(letter, i % WIDE + FROM, Math.floor(i / WIDE)) ?? null;
        });
        return this;
    }

    // What is left of it when it falls apart: `loose` 0 to 1, and it falls
    // `far` pixels until then.
    falling(loose, far = 8) {
        const left = new Sheet();
        for (const [x, y, letter] of this.spots()) {
            if (noise(x, y, 77) >= loose * 0.95)
                left.set(x, y + Math.round(loose * loose * far * (0.6 + noise(x >> 2, y >> 2, 5))), letter);
        }
        return left;
    }

    // All of it that is where on(x, y) says.
    where(on) {
        return new Sheet().add(this, on);
    }

    add(other, on = () => true) {
        for (const [x, y, letter] of other.spots()) {
            if (on(x, y))
                this.set(x, y, letter);
        }
        return this;
    }

    spots() {
        return this._spots.flatMap((letter, i) =>
            letter ? [[i % WIDE + FROM, Math.floor(i / WIDE), letter]] : []);
    }

    // The same as layer(), kept: for a sheet that is not changed any more.
    get flat() {
        this._flat ??= this.layer();
        return this._flat;
    }

    /* The same as a short list of rectangles, sorted by letter:
     * [[letter, [x, y, w, h, x, y, w, h, ...]], ...]. */
    layer() {
        const letters = new Map();
        const open = new Map();         // rectangles that may go on below
        for (let y = 0; y < FLOOR; y++) {
            for (let x = 0; x < WIDE;) {
                const letter = this._spots[y * WIDE + x];
                let end = x + 1;
                while (end < WIDE && this._spots[y * WIDE + end] === letter)
                    end++;
                if (letter) {
                    if (!letters.has(letter))
                        letters.set(letter, []);
                    const list = letters.get(letter);
                    const key = `${letter}${x}/${end}`;
                    const above = open.get(key);
                    if (above !== undefined && list[above + 1] + list[above + 3] === y) {
                        list[above + 3]++;
                    } else {
                        open.set(key, list.length);
                        list.push(x + FROM, y, end - x, 1);
                    }
                }
                x = end;
            }
        }
        return [...letters];
    }
}

export const picture = (rows, x, y) => new Sheet().art(rows, x, y).layer();

// Works something out once for every key.
export function kept(make) {
    const all = new Map();
    return (...key) => {
        const name = key.join('/');
        if (!all.has(name))
            all.set(name, make(...key));
        return all.get(name);
    };
}

// ---- colours -----------------------------------------------------------------

const read = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const bright = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
// As light as `colour`, but in the colour of the chat.
function chatShade(colour, base) {
    const [is, wants] = [bright(base), bright(colour)];
    return wants > is ? base.map(v => v + (1 - v) * (wants - is) / (1 - is) * 0.92)
        : base.map(v => v * (0.25 + 0.75 * wants / is));
}
const PLAIN_BODY = [0.851, 0.467, 0.341];

/* The colours of a picture.
 *   colours   {letter: '#rrggbb'}, or '#rrggbbaa' for something see-through
 *   tinted    the letters that take the colour of the chat, if it has one
 *   flesh     the letters that are the mascot itself: they turn grey with it
 *             (in the title bar)
 * Returns c => {letter: {colour, alpha}}, for c.layer(). (The same ones every
 * time, so that all of one colour can be painted in one stroke.)
 */
export function inks(colours, tinted = '', flesh = '') {
    const all = Object.entries(colours).map(([letter, s]) =>
        [letter, read(s), s.length > 7 ? parseInt(s.slice(7), 16) / 255 : 1]);
    const known = new Map();
    return c => {
        const key = `${c.own ? '' : c.base}/${c.body}`;
        let found = known.get(key);
        if (!found) {
            const pale = c.body.map((v, i) => v / PLAIN_BODY[i]);
            found = Object.fromEntries(all.map(([letter, colour, alpha]) => [letter, {
                colour: !c.own && tinted.includes(letter) ? chatShade(colour, c.base)
                    : flesh.includes(letter) ? colour.map((v, i) => Math.min(1, v * pale[i])) : colour,
                alpha,
            }]));
            known.set(key, found);
        }
        return found;
    };
}

// ---- the figure --------------------------------------------------------------

// Where the arms begin in the picture of a mascot (its row of squares).
const armRow = (rows, side) => rows.findIndex(row => row[side] !== '.');
const ARM_ROW = 3;              // the same for one that stands
const LEGS_FROM = 7;            // its legs begin on this row of squares

/* What is on its body, for a mascot that does something else than standing:
 * fits a picture of one that stands (24 x 18) to it. rows: the squares of
 * what it does, head: the row its head is on.
 */
function fit(art, rows, head) {
    const sheet = new Sheet();
    const [left, right] = [armRow(rows, 0), armRow(rows, 11)];
    const at = (x, y) => art[y]?.[x] ?? '.';
    for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < 12; c++) {
            if (rows[r][c] === '.')
                continue;
            const arm = c < 2 ? left : c > 9 ? right : -1;
            const from = arm >= 0 ? ARM_ROW + r - arm : r - head;
            for (let k = 0; k < 4; k++) {
                const [x, y] = [c * 2 + k % 2, from * 2 + (k >> 1)];
                let letter = at(x, y);
                // The edge of its body is only an edge where no arm is.
                const edge = x === 4 ? left : x === 19 ? right : -1;
                if (edge >= 0 && from < LEGS_FROM) {
                    const joins = r >= edge && r < edge + 2;
                    const joined = from >= ARM_ROW && from < ARM_ROW + 2;
                    if (joins && !joined)
                        letter = at(x === 4 ? 5 : 18, y);
                    else if (!joins && joined)
                        letter = at(x, from === ARM_ROW ? 5 : 10);
                }
                sheet.set(x, HEAD + r * 2 + (k >> 1), letter);
            }
        }
    }
    return sheet;
}

/* What a mascot has on. Returns the hooks skin, eyes and front of a costume
 * (see court.js), and seam(c), for the end of its `behind`.
 *   colours, flesh   see inks()
 *   skin     the material on its body, 24 x 18, with its eyes
 *   crown    [rows, x, y] on its head, and `belt` around it
 *   bands    [rows, x, y] on its left arm; the right one is mirrored.
 *            `bandsRight`: if that is another one
 *   lines    the dark seam around it: [around the body, around the crown],
 *            each a letter or null
 *   tints    {skin, eyes, front}: the letters that take the chat's colour
 */
export function figure({
    colours, flesh = '01234', skin, crown = null, belt = null, bands = null, bandsRight = null,
    lines = [null, null], tints = {},
}) {
    // Its eyes are painted by themselves: they look around, and shut.
    // (Where it says nothing about them they are like those of all mascots.)
    const eyes = EYES_AT.map(x => [0, 1, 2, 3].map(r => skin[EYES_Y - HEAD + r].slice(x, x + 2)));
    const ownEyes = eyes[0][0][0] !== '.';
    const blind = skin.map((row, y) => {
        const letters = [...row];
        if (y >= EYES_Y - HEAD && y < EYES_Y - HEAD + 4) {
            letters[6] = letters[7] = letters[5];
            letters[16] = letters[17] = letters[18];
        }
        return letters.join('');
    });
    const skinInk = inks(colours, tints.skin, flesh);
    const eyeInk = inks(colours, tints.eyes, flesh);
    const frontInk = inks(colours, tints.front, flesh);
    const fitted = kept((rows, head) => fit(blind, rows.split('|'), Number(head)).layer());
    const onHead = [crown, belt].filter(Boolean).map(part => picture(...part));
    const band = bands && picture(...bands);
    const other = bands && (bandsRight ? picture(...bandsRight)
        : new Sheet().art(bands[0], 24 - bands[1] - bands[0][0].length, bands[2], true).layer());

    // Next to its body, and next to its crown, it is dark: so it stands out.
    const seams = kept((all, head) => {
        const squares = all.split('|');
        const down = Number(head) * 2;
        const isBody = bodyOf({rows: squares});
        const sheet = new Sheet();
        const next = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        if (lines[0]) {
            for (let py = 0; py < FLOOR; py++) {
                for (let px = -3; px < 27; px++) {
                    if (!isBody(px, py) && next.some(([i, j]) => isBody(px + i, py + j)))
                        sheet.set(px, py, lines[0]);
                }
            }
        }
        if (lines[1] && crown) {
            const worn = new Sheet().art(crown[0], crown[1], crown[2] + down);
            for (const [px, py] of worn.spots()) {
                for (const [i, j] of py < 9 + down ? next : []) {
                    if (!worn.get(px + i, py + j) && !isBody(px + i, py + j))
                        sheet.set(px + i, py + j, lines[1]);
                }
            }
        }
        return sheet.layer();
    });

    return {
        seam(c) {
            if (lines[0] || lines[1])
                c.layer(seams(c.rows.join('|'), c.headRow), frontInk(c), {to: 'floor'});
        },
        // (In other colours: with another `ink`.)
        skin: (c, ink = skinInk(c)) => c.layer(fitted(c.rows.join('|'), c.headRow), ink, {to: 'floor'}),
        eyes: !ownEyes ? undefined : c => {
            const ink = eyeInk(c);
            eyes.forEach((art, i) => art.forEach((row, r) => {
                // (Shut: only a line is left of them.)
                if (c.shut && r < 3)
                    return;
                [...row].forEach((letter, k) => ink[letter] &&
                    c.dot(ink[letter].colour, EYES_AT[i] + k + c.look, EYES_Y + r, 1, 1, ink[letter].alpha));
            }));
        },
        front(c) {
            const ink = frontInk(c);
            onHead.forEach(part => c.layer(part, ink));
            if (band) {
                c.layer(band, ink, {to: 'left'});
                c.layer(other, ink, {to: 'hand'});
            }
        },
    };
}

// Where its body is in this picture: (x, y) => true or false. (For what moves
// with its feet.)
export function bodyOf(c) {
    return (x, y) => y >= HEAD && x >= 0 && (c.rows[(y - HEAD) >> 1]?.[x >> 1] ?? '.') !== '.';
}

// ---- what is often needed ----------------------------------------------------

// A glint: it opens, and is gone. s: 0 to 1.
export function glint(c, colour, x, y, s, to = 'head') {
    if (s < 0 || s >= 1)
        return;
    const far = s < 0.25 || s > 0.8 ? 0 : s < 0.45 || s > 0.62 ? 1 : 2;
    c.dot(colour, x, y, 1, 1, 1, to);
    for (let i = 1; i <= far; i++) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
            c.dot(colour, x + dx * i, y + dy * i, 1, 1, i === 1 ? 0.75 : 0.35, to);
    }
}

/* Specks that rise or fall and are gone.
 *   count    how many there are at once
 *   place(i, k)   where speck i begins: [x, y]; k counts its lives
 *   moves(age, i) how far it has come: [dx, dy], age: 0 to 1
 *   lasts    ticks
 */
export function specks(c, colours, {count, place, moves, lasts = 16, seed = 1, to = 'floor'}) {
    for (let i = 0; i < count; i++) {
        const long = lasts * (0.7 + 0.6 * noise(i, seed, 2));
        const life = (c.pose.time ?? 0) / long + noise(i, seed);
        const age = life % 1;
        const [x, y] = place(i, Math.floor(life));
        const [dx, dy] = moves(age, i);
        c.dot(colours[i % colours.length], x + dx, y + dy, 1, 1, Math.min(1, age * 6, (1 - age) * 2.5), to);
    }
}
