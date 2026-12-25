// SPDX-License-Identifier: GPL-3.0-or-later

/* The moon king: his way (see ways.js for what a way consists of).
 *
 *   He sends a boulder. It runs into another one, both go to pieces, and what
 *   flew out falls back and becomes one lump, as the moon itself has come to be.
 *   Its crust falls off, and somebody is in it. The rest of it becomes what holds
 *   him (see captives.js). When his work is done a boulder as big as the bar comes
 *   down on him. A smaller one lies on his flat face at the end of the bar, and
 *   flies home. If there is new work it goes to pieces instead, and they gather
 *   again.
 */
import {drips, gory, gush, pool, raw} from './gore.js';
import {
    EDGE, HEAT, ROCK, SILVER, chips, chunk, drawCrater, dust, flash, glow, heated, lump, rock, trail,
} from './moonrock.js';
import {BLOOD, noise, palette, part, smooth, within} from './painter.js';
import {TAU, WHITE, cloud, fast, late, mix, moved} from './strokes.js';
import {GROUND, flyApart, isBody, pieces, planFlight, spotsOf} from './waykit.js';

const FLESH = palette({s: '#e58e6d', m: '#d97757', b: '#b45a3f', o: '#1d1512'});
const calm = {lift: 0, look: 0, eyesClosed: false, time: 0, held: true};
// Moonlight and the dark are cold, he and his blood are warm.
const isCold = ([, , [r, , b]]) => b >= r;
const blinks = (t, seed) => (Math.floor(t / 0.11) + seed * 13) % 47 < 2;
const WHOLE_LUMP = {x: 12, y: 14.8, r: 11.6};
// How it shakes after a blow, in pixels.
const jolt = (age, by) => (age < 0 || age > 0.14 ? 0 : by * (age < 0.045 ? 1 : age < 0.09 ? -0.5 : 0.3));

// ---- out of the lump comes he, and out of the rest what holds him --------------

/* Where the rest of the lump goes: stones fly out, turn back, and lock into
 * place, one after the other, as the small moon he hangs from, the crescent or the
 * black disc. Then the threads, the chain or the arms reach for
 * him. After HELD_BY seconds he looks as the prisoner does. */
const HELD_BY = 0.34;
const holderOf = design => spotsOf(design, {...calm, frame: 'workA', busy: true, spin: 0, grown: 1, bound: 1}).filter(isCold);
const REACHES = {
    moonThreads: ([, y]) => (y > 7 ? (y - 7) / 19 : null),
    moonCrescent: ([x, y]) => (y > 15 && y < 23 ? (x + 8) / 34 : null),
    moonDark: ([x, y]) => (x < 9 && y > 13 ? (9 - x) / 16 : null),
};
function makeHeld(design, seed) {
    const all = holderOf(design), reach = REACHES[design.prop] ?? (() => null);
    const stones = pieces(all.filter(s => reach(s) === null),
        {count: design.prop === 'moonThreads' ? 5 : 15, seed, wide: 46, y0: 0, high: 27});
    return {
        stones: stones.map((p, i) => ({
            ...p, size: within(Math.sqrt(p.spots.length) / 2, 1.6, 3.4), late: 0.09 * noise(i, seed, 163), seed: i + 3,
            // (Out to its own side, higher than it will be.)
            from: [12 + (p.x - 12) * 0.5, 15 + (p.y - 15) * 0.4],
            by: [p.x + (p.x < 12 ? -1 : 1) * (9 + 9 * noise(i, seed, 164)), p.y - 4 - 6 * noise(i, seed, 165)],
        })),
        reaches: all.map(([x, y, colour, alpha = 1]) => [x, y, colour, alpha, reach([x, y])]).filter(s => s[4] !== null),
    };
}
function drawHeld(dot, {stones, reaches}, s) {
    if (s < 0)
        return;
    for (const p of stones) {
        const lands = p.late + 0.18, k = part(s, p.late * 0.5, lands);
        const q = k < 0.45 ? 0.5 * fast(k / 0.45) : 0.5 + 0.5 * ((k - 0.45) / 0.55) ** 2;
        const [x, y] = mix(mix(p.from, p.by, q), mix(p.by, [p.x, p.y], q), q);
        if (k < 0.8) {
            chunk(dot, x, y, p.size, {seed: p.seed, roll: k * 5, heat: 0.5 - k * 2});
            continue;
        }
        // It locks in: white, and then it is what it should be.
        for (const [a, b, colour, alpha] of p.spots) {
            const [u, v] = [Math.round(p.x + a), Math.round(p.y + b)];
            dot(k < 1 || s < lands + 0.035 ? (noise(u, v, 166) < 0.6 ? ROCK.W : ROCK.a) : colour, u, v, 1, 1, alpha);
        }
    }
    const far = part(s, 0.17, HELD_BY - 0.01);
    for (const [x, y, colour, alpha, at] of reaches) {
        if (at < far)
            dot(at > far - 0.14 && far < 1 ? WHITE : colour, x, y, 1, 1, alpha);
    }
}
/* He himself, freed: he throws his arms up, first glowing, then as he is. */
const makeHim = design => ['armsUp', 'stand'].map(frame => spotsOf(design, {...calm, frame}, true));
function drawHim(dot, him, s) {
    for (const [x, y, colour] of him[s < 0.22 ? 0 : 1])
        dot(s < 0.06 ? heated(colour, x, y, 1 - s * 9) : colour, x, y - (s < 0.13 ? 1 : 0));
}

// ---- new work: the boulder goes to pieces and gathers again -----------------------

// The pieces it falls into on the way back: out of it, `at` seconds ago, along in
// a swarm, and together again. `gathers`: where piece i is at the end, from the middle.
function drawSwarm(dot, list, s, at, place, {lags = 0.09, seed = 1, gathers = () => [0, 0], from = 0.72} = {}) {
    const [x0, y0] = place(0), t = at + 0.3;
    flash(dot, x0, y0, at, 14);
    chips(dot, at, {seed, x: x0, y: y0 + 4, wide: 14, up: 70, out: 90, count: 16, lasts: 0.5});
    list.forEach((p, i) => {
        const own = within(s - lags * noise(i, seed, 167) * Math.sin(Math.PI * within(s, 0, 1)) * 1.6, 0, 1);
        const [x, y] = place(own);
        const w = noise(i, seed, 168) * TAU + t * (3 + 3 * noise(i, seed, 169));
        const out = 5 + 9 * fast(part(s, 0, 0.16));
        const swarm = [Math.cos(w) * out * (0.6 + 0.8 * noise(i, seed, 170)), Math.sin(w) * out * 0.55];
        const [ox, oy] = mix(swarm, gathers(i), smooth(part(s, from, 1)));
        chunk(dot, x + ox, within(y + oy, 2, GROUND - 2), p.size,
            {seed: p.seed, roll: t * 7 + i, heat: 0.6 - s * 9, far: Math.sin(w) < 0 && s < 0.9 ? 0.3 : 0});
    });
}

// ---- on its way --------------------------------------------------------------

/* What he sends is his moon (see below); what comes back from the dead is the
 * boulder: to its place, and home again when it has been seen. When there is new
 * work it sets off like that too, and turns into his moon on the way. */
const WAITS = {moves: 0, back: 0.3, home: 0.3};
const HIGH_UP = {moves: 9, back: 8, home: 8};
function planBoulder(from, to, kind, more) {
    const flight = planFlight(from, to, kind,
        {speed: {moves: 190, back: 250, home: 270}[kind], least: 0.95, most: 2.2, ...more});
    flight.waits = WAITS[kind];
    flight.lands += flight.waits;
    return flight;
}
// It rises slowly, sails along the top, and comes down like a stone.
function sails({kind, from: [x0, y0], to: [x1, y1]}, s) {
    const high = HIGH_UP[kind];
    const y = s < 0.3 ? y0 + (high - y0) * Math.sin(s / 0.3 * Math.PI / 2) : s < 0.72 ? high
        : high + (y1 - high) * late(part(s, 0.72, 1));
    return [x0 + (x1 - x0) * s, y];
}
// It trembles, and dust falls off it.
function drawStirs(dot, {from: [x], seed, base}, t) {
    drawSign(dot, x + (Math.floor(t * 30) % 2), {t, age: 9, seed, gore: 1, base, free: true});
    dust(dot, t, {x, seed, reach: 12, high: 4, count: 12});
}
// Its light runs along on the ground below it.
function drawBelow(dot, x, y, alpha = 1) {
    const near = 0.3 + 0.7 * part(y, 4, GROUND);
    for (let i = -9; i <= 9; i++)
        dot(SILVER.a, x + i, GROUND, 1, 1, alpha * (0.16 + 0.5 * near) * (1 - Math.abs(i) / 10));
}
function drawBoulder(dot, flight, t) {
    const {kind, waits, way, seed} = flight;
    if (t < waits) {
        drawStirs(dot, flight, t);
        return;
    }
    const own = flight.lands - waits;
    const at = age => sails(flight, within((t - age - waits) / own, 0, 1));
    const [x, y] = at(0);
    const r = kind === 'home' ? 8 - 4 * part(t - waits, own * 0.7, own) : 8;
    drawBelow(dot, x, y);
    trail(dot, t - waits, u => at(t - waits - u), {seed, count: 26, lasts: 0.34, wide: r * 1.5, high: r * 1.5});
    glow(dot, x, y, r, 0.7);
    rock(dot, x, y, r, {seed, roll: way * (t - waits) * (kind === 'moves' ? 1.2 : 5), gore: 2});
    if (kind === 'moves') {
        for (let i = 0; i < 7; i++)
            drips(dot, x - way * i * 2 + 3, y + 7, Math.floor((t * 9 + i * 5)), {every: 15, offset: i * 4});
    }
}

// ---- two of them collide ------------------------------------------------------------

const [ONE, TWO] = [6.6, 5.4];  // so big are the one he sends and the other one
const APART = 5.5;              // so far from the middle they are when they touch
const BREAKS = 0.88;
const OUT = 0.27;               // until then the rubble flies out
/* The rubble: where each piece ends up in the lump (from the inside to the
 * outside), and which way it is thrown. */
const RUBBLE = Array.from({length: 24}, (_, i) => {
    const w = i * 2.399, far = Math.sqrt((i + 0.6) / 24);
    const out = noise(i, 181) * TAU;
    return {
        x: WHOLE_LUMP.x + Math.cos(w) * far * 11, y: WHOLE_LUMP.y + 0.4 + Math.sin(w) * far * 8.6,
        ox: Math.cos(out) * (22 + 24 * noise(i, 182)), oy: Math.sin(out) * (7 + 5 * noise(i, 183)) - 2,
        size: 2 + 1.7 * noise(i, 184), lands: 0.42 + 0.3 * (i / 23), seed: i + 2,
    };
});
// `tight`: how much closer it stays to the left and to the right, from 1 down.
const LOOSE = [1, 1];
function rubbleAt(p, t, tight) {
    const out = fast(part(t, 0.02, OUT)), back = part(t, OUT + 0.02, p.lands) ** 2.4;
    // (It does not fall straight back, but around the middle.)
    const w = 1.5 * back * (1 - back);
    const [x, y] = [p.ox * tight[p.ox < 0 ? 0 : 1] * out * (1 - back), p.oy * out * (1 - back)];
    const [cx, cy] = [12 + (p.x - 12) * back, 14 + (p.y - 14) * back];
    return [cx + x * Math.cos(w) - y * Math.sin(w) * 2, within(cy + y * Math.cos(w) + x * Math.sin(w) * 0.25, 1, GROUND - 2)];
}
function drawCollision(dot, t, seed, way, tight) {
    if (t < 0.045) {
        // They touch, and for a moment everything is white.
        for (const [side, r] of [[-1, ONE], [1, TWO]])
            lump(dot, 12 + side * way * (APART - 2 * part(t, 0, 0.045)), 14, r,
                {sx: 0.86, sy: 1.1, heat: 0.5, hits: [{dx: -side * way, dy: 0, k: 1.1}]});
        flash(dot, 12, 14, t, 22);
        return;
    }
    // The shock runs out, flat.
    const wave = part(t, 0.03, 0.22);
    if (wave < 1) {
        for (let i = 0; i < 90; i++) {
            const w = i / 90 * TAU, far = 6 + 44 * fast(wave) * tight[Math.cos(w) < 0 ? 0 : 1];
            dot(wave < 0.4 ? HEAT.W : i % 2 ? HEAT.O : ROCK.w, 12 + Math.cos(w) * far, 14 + Math.sin(w) * far * 0.26,
                wave < 0.5 ? 2 : 1, 1, 1 - wave * 0.8);
        }
    }
    // In the middle something melted is left, and that pulls all of it back.
    const got = RUBBLE.reduce((sum, p) => sum + smooth(part(t, p.lands - 0.02, p.lands + 0.05)), 0) / RUBBLE.length;
    const hits = RUBBLE.filter(p => t >= p.lands && t < p.lands + 0.15)
        .map(p => ({dx: (p.x - 12) / 13, dy: (p.y - WHOLE_LUMP.y) / 11, k: 0.8 - (t - p.lands) / 0.17, age: t - p.lands, p}));
    const shakes = Math.round(within(hits.reduce((sum, h) => sum + jolt(h.age, -Math.sign(h.dx) * 1.4), 0), -2, 2));
    const r = 3.4 + (WHOLE_LUMP.r - 3.4) * Math.sqrt(got), y = 14 + (WHOLE_LUMP.y - 14) * got;
    const done = part(t, 0.7, 0.78);
    const far = RUBBLE.filter(p => t < p.lands).map(p => ({p, at: rubbleAt(p, t, tight)}));
    const heat = 1 - 1.2 * part(t, 0.04, 0.24);
    for (const {p, at: [px, py]} of far.filter(({p}) => p.oy < 0))
        chunk(dot, px, py, p.size * 0.9, {seed: p.seed, roll: t * 8 + p.seed, heat, far: 0.25});
    lump(dot, 12 + shakes, y, r, {sx: 1.2, hits, heat: 0.9 - 0.9 * part(t, 0.12, 0.42),
        crack: part(t, BREAKS - 0.09, BREAKS)});
    // What has come back lies there, stone upon stone, until it is one.
    if (done < 1) {
        for (const p of RUBBLE) {
            if (t >= p.lands)
                chunk((c, a, b) => cloud(a * 0.6 + 3, b * 0.6 + 3, 185) > done && dot(c, a, b),
                    p.x * got + 12 * (1 - got) + shakes, p.y * got + 14 * (1 - got), p.size,
                    {seed: p.seed, roll: p.lands * 8 + p.seed, heat: 0.5 - (t - p.lands) * 9});
        }
    }
    for (const {p, at: [px, py]} of far.filter(({p}) => p.oy >= 0))
        chunk(dot, px, py, p.size, {seed: p.seed, roll: t * 8 + p.seed, heat});
    for (const h of hits.filter(({p}) => p.seed % 3 === 0))
        flash(dot, h.p.x, h.p.y, h.age, 3 + h.p.size * 1.5);
    chips(dot, t - 0.03, {seed, y: 14, wide: 10, up: 90, out: 150 * Math.min(...tight), count: 26, lasts: 0.6,
        tint: [HEAT.Y, HEAT.O, ROCK.w]});
}

const SWARM = RUBBLE.slice(0, 18);
const GLIDES = 14;
function plan(from, to, kind, more) {
    if (kind === 'moves' || kind === 'home')
        return planBoulder(from, to, kind, more);
    const flight = planFlight(from, to, kind, {speed: 250, least: 0.95, most: 2.2, ...more});
    flight.waits = kind === 'sent' ? 0.25 : WAITS.back;
    flight.lands += flight.waits;
    return flight;
}
function draw(dot, flight, t) {
    if (t < 0 || t >= flight.lands)
        return;
    const {kind, waits, way, seed, from: [x0, y0], to: [x1]} = flight;
    if (kind === 'moves' || kind === 'home' || (kind === 'back' && t < waits)) {
        drawBoulder(dot, flight, t);
        return;
    }
    const own = flight.lands - waits, at = Math.max(0, t - waits), s = at / own;
    // Heavy: it needs a while until it moves, and then nothing stops it.
    const place = q => [x0 + (x1 - way * APART - x0) * (0.6 * q + 0.4 * q * q),
        y0 + (GLIDES - y0) * smooth(part(q, 0, 0.25))];
    const [x, y] = place(s);
    const r = kind === 'sent' ? ONE * (0.4 + 0.6 * smooth(part(t, 0, waits + own * 0.2))) : ONE * smooth(part(s, 0.5, 0.85));
    drawBelow(dot, x, y);
    trail(dot, at, q => place(within(q / own, 0, 1)), {seed, count: 26, lasts: 0.36, wide: 11, high: 11});
    if (kind === 'back')
        drawSwarm(dot, SWARM, s, at, place, {seed, from: 0.45});
    if (r > 1) {
        glow(dot, x, y, r, 0.7);
        lump(dot, x, y, r, {sx: 1, roll: way * at * 2.4});
    }
    // And there comes the other one. (Out from behind the clock, if that is close.)
    const ahead = flight.lands - t;
    if (ahead < 0.42) {
        const px = x1 + way * (APART + 300 * ahead * (0.7 + 0.3 * ahead / 0.42));
        const [from, to] = flight.room?.ends ?? [-Infinity, Infinity];
        const seen = (colour, a, b, w = 1, ...more) => Math.round(a) >= from && Math.round(a) + w <= to
            && dot(colour, a, b, w, ...more);
        trail(seen, 0.42 - ahead, q => [px + way * 300 * (0.42 - ahead - q), GLIDES],
            {seed: seed + 1, count: 20, lasts: 0.2, wide: 8, high: 9});
        lump(seen, px, GLIDES, TWO, {sx: 1, roll: 2 - way * ahead * 6, hits: [{dx: -way, dy: 0, k: 1 - ahead * 4}]});
    }
}

// ---- he comes ----------------------------------------------------------------

const SPREADS = 40;             // with so much room it flies as far as it likes
const COLLIDES = {whole: BREAKS + HELD_BY, seconds: 1.75, room: 48};
function makeCollides({design, seed = 1, way = 1, room = null}) {
    const {x, y, r} = WHOLE_LUMP, all = [];
    lump((c, a, b) => all.push([a, b, c]), x, y, r, {crack: 1});
    const crust = pieces(all, {count: 12, seed, edge: EDGE, up: 14, out: 8, wide: 28, y0: 3, high: 23});
    // (With somebody close by, or the clock, the rubble does not fly as far.)
    const tight = room ? room.sides.map(far => within(far / SPREADS, 0.4, 1)) : LOOSE;
    return {seed, way, him: makeHim(design), held: makeHeld(design, seed), crust, tight, reach: 46 * Math.min(...tight)};
}
function drawCollides(dot, {seed, way, him, held, crust, tight, reach}, t) {
    const s = t - BREAKS;
    if (s < 0) {
        drawCollision(dot, t, seed, way, tight);
        dust(dot, t - 0.04, {seed, reach, high: 4, count: 16, lasts: 0.4, alpha: 0.6});
        return;
    }
    // Its crust falls off him, from the top down.
    const falls = lower => {
        for (const p of crust) {
            const own = s - (p.y - 3) * 0.006;
            if (own < 0.05 === lower)
                flyApart(dot, [p], Math.max(0, own), {goes: [0.08, 0.32]});
        }
    };
    falls(false);
    if (t < COLLIDES.whole && s > 0.03)
        drawHim(dot, him, s - 0.03);
    falls(true);
    if (t < COLLIDES.whole)
        drawHeld(dot, held, s);
    flash(dot, 12, 10, s, 14);
    chips(dot, s, {seed: seed + 1, y: 14, wide: 24, up: 60, out: 90, count: 12, lasts: 0.6});
    dust(dot, s, {seed: seed + 2, reach: 30, high: 4, count: 14, lasts: 0.6, alpha: 0.6});
}

// ---- he dies: flattened ------------------------------------------------------

const CRUSHED = {bursts: 0.7, gone: 0.74, seconds: 3.7, room: 78, leaves: 1.9, from: [12, 18]};
const BIG = 16;
const LOOKS_UP = 0.22;          // so long he goes on as he was

/* What holds him while he works is hit first: `at` is when the boulder touches
 * it, and what it is torn to flies and lies there until the boulder sinks.
 *   the threads         their moon bursts, they snap and lash out to the sides
 *   the crescent        it breaks, and the chain with it
 *   the black disc      it breaks like glass
 */
const TORN = {
    moonThreads: {at: 0.5, whips: true},
    moonCrescent: {at: 0.5},
    moonDark: {at: 0.57},
};
function makeCrushed({design, pose, gore = 0, seed = 1}) {
    const goesOn = n => spotsOf(design, {...pose, time: (pose.time ?? 0) + n});
    const looks = {...pose, ...calm, time: (pose.time ?? 0) + 2, frame: 'armsUp', busy: false, calls: false};
    const up = spotsOf(design, looks);
    // (Blood on what holds him goes with that.)
    const holds = s => isCold(s) || (s[1] < GROUND && !isBody('armsUp', s[0], s[1]));
    const cold = up.filter(holds), warm = up.filter(s => !holds(s));
    const torn = TORN[design.prop] ?? TORN.moonCrescent;
    // The belt of thread around him stays on him.
    const belt = torn.whips ? cold.filter(([x, y]) => y > 14 && isBody('armsUp', x, y)) : [];
    const flies = torn.whips ? cold.filter(([, y]) => y < 11) : cold;
    const chain = ([, y]) => design.prop === 'moonCrescent' && y > 15 && y < 23;
    const shards = [
        ...pieces(flies.filter(s => !chain(s)),
            {count: design.prop === 'moonDark' ? 20 : 16, seed, edge: SILVER.a, up: 60, out: 3, wide: 40, y0: 0, high: 26}),
        ...pieces(flies.filter(chain), {count: 12, seed: seed + 1, up: 90, out: 5, wide: 30, y0: 15, high: 8}),
    ];
    // (They must not all end up under it, nor at the feet of the next one.)
    shards.forEach((p, i) => (p.vx = (p.x < 12 ? -1 : 1) * (28 + 60 * noise(i, seed, 151))));
    return {seed, gore, torn, shards, up, was: [goesOn(0), goesOn(1)],
        him: [...spotsOf(design, looks, true), ...warm, ...belt]};
}
/* A thread that has snapped: held at the peg (px, 25), its loose end lashes
 * over to the outside and falls flat. Drawn for the right side. */
function lash(each, s, {px, from, long, seed}) {
    let [x, y] = [px, GROUND - 1];
    for (let i = 0; i < long; i++) {
        const lags = (1 - i / long) * 0.07;
        const over = smooth(part(s, lags, 0.26 + lags));
        const curls = Math.sin(i * 0.8 - s * 34 + seed) * 0.7 * (1 - part(s, 0.1, 0.6)) + Math.sin(i * 0.6 + seed) * 0.35;
        const turn = from * (1 - over) + curls * part(s, 0, 0.05);
        x += Math.cos(turn);
        y = Math.min(GROUND - 1, y + Math.sin(turn));
        each(x, y, i);
    }
}
const LASHES = [{px: 28, from: -2, long: 15, seed: 1}, {px: 27, from: -2.35, long: 9, seed: 4}];
function drawTorn(dot, {seed, torn, shards}, t) {
    const s = t - torn.at;
    if (s < 0)
        return;
    const {bursts, leaves} = CRUSHED;
    const goes = part(t, leaves, leaves + 0.8);
    // What lies there jumps when the boulder hits the ground.
    const hop = t > bursts && t < bursts + 0.24 ? 4 * Math.sin(part(t, bursts, bursts + 0.24) * Math.PI) : 0;
    flyApart(moved(dot, 0, -Math.round(hop)), shards, s, {goes: [leaves - torn.at, leaves - torn.at + 0.8]});
    if (!torn.whips)
        return;
    // The pegs are torn out of the ground.
    const out = 5 * fast(part(t, bursts, bursts + 0.3));
    for (const side of [-1, 1]) {
        const put = (ink, x, y, n) => noise(n, side, 152) >= goes && dot(ink, side > 0 ? x + out : 23 - x - out, y - hop);
        for (const one of LASHES)
            lash((x, y, i) => put(i > one.long - 3 ? SILVER.W : i % 3 ? SILVER.a : SILVER.b, x, y, i + one.seed * 20), s,
                one);
        for (let k = 0; k < 6; k++)
            put(k < 3 ? SILVER.a : SILVER.c, 27 + k % 3, GROUND - 2 + Math.floor(k / 3), k + 60);
    }
}
function drawCrushed(dot, death, t) {
    const {seed, gore, was, up, him, torn} = death;
    const {bursts, leaves} = CRUSHED;
    const u = t - bursts;
    // (What sinks into the ground is gone.)
    const cut = (c, x, y, w, h, alpha) => y <= GROUND && dot(c, x, y, w, h, alpha);
    if (u < 0) {
        const falls = part(t, 0.3, bursts);
        // Its light on the ground gets wider and brighter.
        const k = part(t, 0.05, bursts);
        const wide = Math.round(4 + 17 * k);
        for (let x = 12 - wide; x < 12 + wide; x++) {
            const near = 1 - Math.abs(x + 0.5 - 12) / wide;
            dot(SILVER.w, x, GROUND, 1, 2, 0.25 + 0.7 * k * near);
            // A shaft of light, from above.
            if (falls < 0.75)
                dot(SILVER.a, x, 0, 1, GROUND, 0.2 * k * (0.4 + near));
        }
        // He goes on for a moment, looks up, and what holds him still does.
        const shakes = t > 0.35 && Math.floor(t * 30) % 2 ? 1 : 0;
        for (const [x, y, colour, alpha = 1] of t < LOOKS_UP ? was[Math.floor(t / 0.11)] : t < torn.at ? up : him)
            dot(colour, x + shakes, y, 1, 1, alpha);
        drawTorn(dot, death, t);
        if (falls > 0) {
            const y = -BIG - 6 + 21 * late(falls) + 6 * falls;
            for (let i = 0; i < 13; i++)
                dot(i % 3 ? SILVER.a : WHITE, 12 + (i - 6) * 2.4, y - 20 + 7 * noise(i, seed, 134), 1, 16, 0.6);
            glow(dot, 12, y, BIG, 0.9);
            rock(dot, 12, y, BIG, {seed: 8, sx: 1.25});
            if (t > torn.at)
                chips(dot, t - torn.at, {seed: seed + 5, y: Math.max(3, y + BIG), wide: 16, up: 50, out: 110, count: 12,
                    lasts: 0.4, tint: [SILVER.W, SILVER.a, SILVER.c]});
        }
        return;
    }
    // Down. Nothing of him is left between it and the ground but what runs out.
    const jolt = u < 0.24 ? [2, -2, 1, -1, 1, 0][Math.floor(u * 25)] ?? 0 : 0;
    const red = Math.min(5, 1.6 + gore * 0.8);
    drawCrater(dot, 1.2, seed, 1 - part(t, 3, 3.6), 18);
    gush(dot, u, {seed, gore: Math.min(5, gore + 0.7), x: 12, y: 22, wide: 34, up: 0.25, amount: 1.2});
    // Two sheets of blood, low over the ground.
    for (let i = 0; i < 46 + gore * 12; i++) {
        const way = i % 2 ? 1 : -1, s = u - 0.08 * noise(i, seed, 135);
        const own = 0.25 + 0.3 * noise(i, seed, 136);
        if (s < 0 || s > own)
            continue;
        const far = 14 + (150 + 130 * noise(i, seed, 137)) * s * (1 - s * 0.6);
        const y = 23 - (30 + 55 * noise(i, seed, 138)) * s + 190 * s * s;
        if (y < GROUND)
            dot(BLOOD[i % 3 === 0 ? 0 : 1], 12 + way * far, y, 2 + (i % 3), 1 + (i % 4 === 0));
    }
    dust(dot, u, {seed, reach: 46, high: 10, count: 34});
    chips(dot, u, {seed, wide: 34, up: 120, out: 130, count: 26});
    pool(dot, 12, Math.round((15 + gore * 3.6) * fast(part(u, 0, 0.5))),
        {seed, deep: gore > 1 ? 3 : 2, alpha: 1 - part(t, 3, 3.6)});
    drawTorn(dot, death, t);
    const crack = part(u, 0.42, 0.66), opens = part(u, 0.72, 1.12);
    const goes = part(t, leaves - 0.1, leaves + 0.5);
    if (goes >= 1)
        return;
    const [cx, cy] = [12 + jolt, 13 + (u < 0.06 ? 1 : 0)];
    if (opens <= 0) {
        rock(cut, cx, cy, BIG, {seed: 8, sx: 1.25, sy: 1.02, gore: red * fast(part(u, 0, 0.3)), crack,
            white: u < 0.05 ? 0.7 : 0});
        // It has come out at both sides: his arms.
        for (const side of [-1, 1]) {
            for (let k = 0; k < 6; k++)
                dot(k < 5 ? FLESH.m : raw(FLESH.b, BLOOD[1]), 12 + side * (17 + k) - (side < 0 ? 1 : 0),
                    23 + (k > 3 && Math.floor(t * 14) % 2 && u < 0.5 ? -1 : 0), 1, 3);
        }
    } else {
        for (const half of [-1, 1])
            rock(cut, cx + half * 9 * smooth(opens), cy + 4 * opens * opens + 26 * goes * goes, BIG,
                {seed: 8, sx: 1.25, sy: 1.02, gore: red, half, roll: half * 0.4 * smooth(opens)});
        // What is left of him, between them.
        for (let i = 0; i < 40; i++) {
            const x = 12 + (noise(i, seed, 139) - 0.5) * 26 * opens;
            dot(i % 4 === 0 ? FLESH.m : i % 4 === 1 ? FLESH.b : BLOOD[i % 3], x,
                GROUND - 1 - Math.floor(noise(i, seed, 140) * 3.5), 2, 1, 1 - goes);
        }
        if (t < leaves)
            drawFace(dot, 12, GROUND, {t, seed, wide: 15});
    }
    if (u < 0.06)
        glow(dot, 12, 14, 21, 1, WHITE);
}

// ---- it waits ---------------------------------------------------------------------------------------

// His face, flat.
function drawFace(dot, x, floor, {t = 0, seed = 1, wide = 15, eyes = null, gore = 1} = {}) {
    const left = Math.round(x - wide / 2), top = floor - 6;
    for (let r = 0; r < 6; r++) {
        for (let i = 0; i < wide; i++) {
            if ((r === 5 || r === 0) && (i === 0 || i === wide - 1))
                continue;
            const ink = r > 4 ? raw(FLESH.b, BLOOD[noise(i, seed, 141) < 0.5 ? 0 : 1]) : i === 0 ? FLESH.s : i > wide - 3
                ? FLESH.b : gory(gore, i * 2 + seed, r * 2 + 50) ?? FLESH.m;
            dot(ink, left + i, top + r);
        }
    }
    const shut = blinks(t, seed), ink = eyes ?? FLESH.o;
    for (const at of [2, wide - 5])
        dot(shut ? FLESH.b : ink, left + at, top + (shut ? 3 : 1), 3, shut ? 1 : 3);
}
const FIELD = {row: 6, room: 6, wide: 24, close: 21, tip: 5, moves: true};
const drawField = (dot, reach, {t = 0} = {}) => {
    for (let x = 1; x < reach; x++) {
        const thin = Math.min(1, (reach - x) / 10);
        if (noise(x, 142) < thin)
            dot(noise(x, 143) < 0.6 ? ROCK.b : ROCK.c, -x, GROUND + 1);
        if (noise(x, 144) < 0.4 * thin)
            dot(ROCK.d, -x, GROUND + 2, 2, 1);
        // Dust that never settles.
        if (noise(x, 145) < 0.05)
            dot(SILVER.b, -x, GROUND - 2 - ((t * 3 + noise(x, 146) * 9) % 9), 1, 1, 0.6);
    }
};
function drawSign(dot, x, {t = 0, age = 9, seed = 1, gore = 0, base = null, free = false} = {}) {
    if (age < 0)
        return;
    const floor = GROUND + 1;
    // It comes down on him with a thud, and settles.
    const hop = age < 0.3 ? 3 * Math.sin(part(age, 0.06, 0.3) * Math.PI) : 0;
    const breathes = !free && (t + seed * 1.9) % 3.1 < 0.35 ? 1 : 0;
    pool(dot, x, 9 + Math.min(3, gore), {seed, floor: floor + 1, deep: 1});
    for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++)
            dot(k < 2 ? ROCK.W : ROCK.a, x + side * (8 + k) - (side < 0 ? 1 : 0), floor - (k === 1 || k === 2 ? 1 : 0), 1,
                k === 1 || k === 2 ? 2 : 1);
    }
    if (!free || t < 0.1)
        drawFace(dot, x, floor + 1, {t, seed, eyes: base, gore: 1 + gore});
    rock((c, a, b, w, h, alpha) => b < 22 - hop - breathes && dot(c, a, b, w, h, alpha), x, 13 - hop - breathes, 10,
        {sx: 1.2, sy: 1.08, seed: 8 + (seed % 3), gore: 0.8 + gore * 0.42});
    // It runs down from under it.
    for (let i = -7; i <= 7; i += 2) {
        if (noise(i, seed, 147) < 0.35 + gore * 0.1)
            dot(BLOOD[1], x + i, 21, 1, 1 + Math.floor(noise(i, seed, 148) * 2.5));
    }
    dust(dot, age, {x, seed, reach: 11, high: 5, count: 14, floor: floor + 1});
}

export const CRASH = {
    lands: [12, GLIDES], plan, draw, spreads: true,
    come: COLLIDES, makeCome: makeCollides, drawCome: drawCollides,
    die: CRUSHED, makeDeath: makeCrushed, drawDeath: drawCrushed,
    place: FIELD, seatY: 14, drawPlace: drawField, drawSign,
};
