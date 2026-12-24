// SPDX-License-Identifier: GPL-3.0-or-later

/* How the frost stag kills (a shot from afar, see extras.js): the ground
 * freezes, crystal after crystal, up to the other one. Ice climbs up on it
 * until it stands in a block. The block cracks, and falls to pieces together
 * with what is in it. They lie there for a moment, and melt.
 */
import {GROUND, Stage, WHITE, acrossOf, between, mix, part, speck, within} from './shotkit.js';

// In seconds. SPEED is in pixels per second.
const TIMES = {aims: 0.42, climbs: 0.5, holds: 0.34, cracks: 0.3, melts: 1.05, after: 2};
const SPEED = 640;
const EVERY = 4;                // from one crystal on the ground to the next
const STAYS = 0.55;             // and how long each of them stands
const SHARDS = 17;
const FALLS = 330;              // how fast things fall: pixels per second, per second
const NIGHT = [0.10, 0.24, 0.40];

// The block of ice, a crystal with three sides: how far it reaches to the left
// and to the right in row y, and where its two edges run down in between.
const TOP = 0;
const foot = y => Math.max(0, y - 21) * 0.9;
const left = y => -15.5 + Math.max(0, 8 - y) * 1.15 - foot(y);
const right = y => 15.5 - Math.max(0, 11 - y) * 0.75 + foot(y);
const edges = y => [Math.round(-6 - y * 0.16), Math.round(7 + y * 0.12)];
const inBlock = (x, y) => y >= TOP && y < GROUND && x + 0.5 >= left(y) && x + 0.5 <= right(y);
/* What is seen of the ice at a spot: 'W' its bright rim and the edges, 'w' the
 * side in the light, 'i' the one in front, 'b' the one in the shade. */
function iceAt(x, y) {
    if (!inBlock(x, y))
        return null;
    const [one, two] = edges(y);
    if (!inBlock(x - 1, y) || !inBlock(x, y - 1) || x === one)
        return 'W';
    return x < one ? 'w' : x === two ? 'w' : x > two || !inBlock(x + 1, y) ? 'b' : 'i';
}
// How much of what is behind it each of them hides.
const HIDES = {W: 0.9, w: 0.62, i: 0.3, b: 0.6};
const BLOCK = [];
for (let y = 0; y < GROUND; y++) {
    for (let x = -24; x < 24; x++) {
        const kind = iceAt(x, y);
        if (kind)
            BLOCK.push([x, y, kind]);
    }
}

// Plans it: the rest of what makeShot() returns.
export function planFreeze(shot) {
    const random = Math.random;
    shot.flies = TIMES.aims;
    shot.takes = shot.flies + within(acrossOf(shot) / SPEED, 0.2, 0.95);
    shot.frozen = shot.takes + TIMES.climbs;
    shot.cracks = shot.frozen + TIMES.holds;
    shot.hits = shot.cracks + TIMES.cracks;
    shot.lowers = shot.frozen;
    shot.squeezed = true;
    shot.room = 70;
    shot.seconds = shot.hits + TIMES.after;
    const ice = shot.colour ?? [0.62, 0.86, 1];
    shot.ice = {W: WHITE, w: mix(ice, WHITE, 0.4), i: mix(ice, WHITE, 0.1), b: mix(ice, NIGHT, 0.4), n: mix(ice, NIGHT, 0.65)};
    shot.leaves = {pieces: [shot.ice.w, shot.ice.i, shot.ice.b, WHITE]};

    // The pieces: which spot belongs to which, and how it flies.
    shot.shards = Array.from({length: SHARDS}, (_, i) => {
        const x = ((i % 4) - 1.5) * 8 + (random() - 0.5) * 7;
        const y = 4 + (Math.floor(i / 4) + random()) * 5;
        return {x, y, fast: x * (2.2 + 2.4 * random()) + (random() - 0.5) * 24, up: 30 + 75 * random() * (1.2 - y / 40),
            turns: (random() < 0.5 ? -1 : 1) * (3 + 6 * random()), melts: random() * 0.45};
    });
    // The cracks: lines from where it breaks first.
    const [cx, cy] = [(random() - 0.5) * 8, 11 + random() * 5];
    shot.lines = Array.from({length: 7}, (_, i) => {
        const line = [];
        let [x, y, w] = [cx, cy, i * 2 * Math.PI / 7 + random() * 0.6];
        for (let k = 0; k < 22; k++) {
            line.push([Math.round(x), Math.round(y)]);
            if (k % 4 === 3)
                w += (random() - 0.5) * 1.7;
            x += Math.cos(w);
            y += Math.sin(w);
        }
        return line.filter(([px, py]) => inBlock(px, py));
    });
    return shot;
}

// The pieces with what is in them, once: {spots: [[x, y, colour, alpha]], low}.
function breakUp(stage, shot) {
    const spots = new Map();
    for (const [x, y, colour, alpha] of stage.victim)
        spots.set(`${x}/${y}`, [x, y, mix(colour, shot.ice.i, 0.45), alpha]);
    for (const [x, y, kind] of BLOCK) {
        const key = `${x}/${y}`;
        const inside = spots.get(key);
        if (kind === 'W' || !inside)
            spots.set(key, [x, y, shot.ice[kind], kind === 'W' ? 0.95 : 0.75]);
    }
    for (const shard of shot.shards)
        shard.spots = [];
    for (const [x, y, colour, alpha] of spots.values()) {
        let nearest = null;
        let least = Infinity;
        let next = Infinity;
        for (const shard of shot.shards) {
            const far = Math.hypot(x + 0.5 - shard.x, y + 0.5 - shard.y);
            if (far < least)
                [nearest, next, least] = [shard, least, far];
            else if (far < next)
                next = far;
        }
        // (Where it broke, a piece has a bright edge.)
        nearest.spots.push([Math.round(x - nearest.x), Math.round(y - nearest.y), next - least < 1 ? shot.ice.w : colour, alpha]);
    }
    const key = ([, , [r, g, b], a]) => ((r * 8 + g) * 8 + b) * 8 + a;
    for (const shard of shot.shards)
        shard.spots.sort((a, b) => key(a) - key(b));
}

// A crystal that stands on the ground.
function crystal(stage, ice, x, high, wide, lean, alpha = 1) {
    for (let j = 0; j < high; j++) {
        const w = Math.max(1, Math.round(wide * (1 - j / high)));
        const at = x - w / 2 + lean * j;
        stage.dot(ice.i, at, GROUND - 1 - j, w, 1, alpha);
        stage.dot(j > high - 2 ? ice.W : ice.w, at, GROUND - 1 - j, 1, 1, alpha);
        if (w > 2)
            stage.dot(ice.b, at + w - 1, GROUND - 1 - j, 1, 1, alpha);
    }
}

export function drawFreeze(cr, shot, px, t) {
    const stage = new Stage(cr, shot, px);
    const far = acrossOf(shot);
    const {ice} = shot;
    const after = t - shot.hits;

    // The ground freezes, faster and faster.
    const run = shot.takes - shot.flies;
    for (let x = -far + 10, i = 0; x < 14 && t > shot.flies; x += EVERY, i++) {
        const u = within((x + far) / (far + 1));
        const age = t - shot.flies - run * u ** 0.8;
        const leaves = Math.max(0, age - STAYS - 0.2 * speck(i, 2)) / 0.3;
        if (age <= 0 || leaves >= 1)
            continue;
        const grown = part(age, 0, 0.1);
        const high = (2 + 9 * speck(i, 3) ** 1.6) * grown * (1 + 0.25 * Math.sin(Math.min(1, age / 0.2) * Math.PI));
        crystal(stage, ice, x + speck(i, 4) * 3, Math.round(high * (1 - leaves)), 2 + 3 * speck(i, 5), 0.35 * speck(i, 6), 1 - leaves * 0.6);
        stage.dot(ice.w, x, GROUND - 1, EVERY, 1, 0.8 * (1 - leaves));
        if (age < 0.25) {
            for (let k = 0; k < 2; k++)
                stage.dot(WHITE, x + speck(i, 7 + k) * 6, GROUND - high - 2 - age * 26 * speck(i, 9 + k), 1, 1, 1 - age * 4);
        }
    }

    if (t >= shot.takes && after < 0) {
        const climbs = part(t, shot.takes, TIMES.climbs);
        const cracks = part(t, shot.cracks, TIMES.cracks);
        const line = x => between(GROUND, TOP - 5, climbs) + 4 * speck(x >> 1, 12) * (1 - climbs);
        const shakes = cracks > 0 ? (Math.floor(t * 40) % 2 ? 0.5 : -0.5) * (cracks > 0.35 ? 1 : 0) : 0;
        // The one that is hit turns blue where the ice is.
        stage.paintVictim((x, y, c) => [x + shakes, y, y >= line(x) ? mix(c, ice.i, 0.28) : c]);
        for (const [x, y, kind] of BLOCK) {
            if (y < line(x))
                continue;
            const isFront = y < line(x) + 1.5 && climbs < 1;
            stage.dot(isFront ? WHITE : ice[kind], x + shakes, y, 1, 1, isFront ? 0.95 : HIDES[kind]);
        }
        for (const [x, high, wide, lean] of [[-17, 9, 5, -0.25], [17, 8, 5, 0.25], [-21, 5, 4, -0.4], [21, 6, 4, 0.3]])
            crystal(stage, ice, x, Math.round(high * part(climbs, 0.3, 0.7)), wide, lean);
        // Light runs over the block once.
        const shines = part(t, shot.frozen, TIMES.holds * 0.8);
        if (shines > 0 && shines < 1) {
            for (let y = TOP; y < GROUND; y++) {
                const x = Math.round(between(-26, 26, shines) + (GROUND - y) * 0.5 - 6);
                for (let k = 0; k < 4; k++) {
                    if (inBlock(x + k, y))
                        stage.dot(WHITE, x + k, y, 1, 1, 0.75);
                }
            }
        }
        // It cracks: in three jerks.
        const jerk = Math.ceil(cracks * 3) / 3;
        for (const one of shot.lines) {
            for (const [x, y] of one.slice(0, Math.ceil(one.length * jerk))) {
                stage.dot(ice.n, x + 1 + shakes, y, 1, 1, 0.8);
                stage.dot(WHITE, x + shakes, y);
            }
        }
    }

    if (after >= 0) {
        if (!shot.shards[0].spots)
            breakUp(stage, shot);
        const melts = part(after, TIMES.melts, TIMES.after - TIMES.melts - 0.5);
        for (const shard of shot.shards) {
            const gone = within((after - TIMES.melts - shard.melts) / 0.45);
            if (gone >= 1)
                continue;
            // It flies, lands, hops once, and lies.
            const first = (shard.up + Math.sqrt(shard.up ** 2 + 2 * FALLS * Math.max(0, GROUND - 2 - shard.y))) / FALLS;
            const hop = 0.16;
            const air = Math.min(after, first);
            const x = shard.x + shard.fast * (air + 0.45 * within(after - first, 0, hop));
            let y = shard.y - shard.up * air + FALLS * air * air / 2;
            if (after > first)
                y = GROUND - 2 - (after < first + hop ? 3 * Math.sin((after - first) / hop * Math.PI) : 0);
            const quarter = (Math.floor(Math.min(after, first + hop) * shard.turns) % 4 + 4) % 4;
            const turned = ([a, b]) => quarter === 0 ? [a, b] : quarter === 1 ? [-b, a] : quarter === 2 ? [-a, -b] : [b, -a];
            // (What would be below the ground is pushed up.)
            const low = Math.max(...shard.spots.map(spot => turned(spot)[1]), 0);
            const lift = Math.max(0, Math.round(y) + low - (GROUND - 1));
            stage.spots(shard.spots, (a, b) => {
                const [u, v] = turned([a, b]);
                return speck(a + shard.x, b) < gone * 1.1 ? null : [x + u, y + v - lift];
            });
        }
        // Splinters, and snow that comes down slowly.
        for (let i = 0; i < 22; i++) {
            const age = after - speck(i, 21) * 0.05;
            const w = -Math.PI * speck(i, 22);
            const far2 = 90 * speck(i, 23) + 40;
            if (age > 0 && age < 0.4) {
                stage.dot(i % 2 ? WHITE : ice.i, Math.cos(w) * far2 * age, 14 + Math.sin(w) * far2 * age * 0.5 + 60 * age * age, i % 3 ? 1 : 2, 1, 1 - age * 2.4);
            }
        }
        for (let i = 0; i < 14; i++) {
            const age = after / 1.5 - speck(i, 24) * 0.3;
            if (age > 0 && age < 1)
                stage.dot(WHITE, (speck(i, 25) - 0.5) * 62 + Math.sin(age * 7 + i) * 3, speck(i, 26) * 8 + age * 19, 1, 1, 0.85 * Math.min(1, (1 - age) * 3));
        }
        // Rime on the ground.
        for (let x = -24; x < 24; x++) {
            if (speck(x, 27) > 0.25 + melts)
                stage.dot(speck(x, 28) < 0.5 ? ice.w : ice.i, x, GROUND - 1, 1, 1, 0.8 * (1 - melts));
        }
        const ring = part(after, 0, 0.2);
        stage.dot(WHITE, -8 - 26 * ring, GROUND - 1, 16 + 52 * ring, 1, 1 - ring);
    }
    stage.end();
}
