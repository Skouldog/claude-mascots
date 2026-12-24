// SPDX-License-Identifier: GPL-3.0-or-later

/* How the wind rose kills (a shot from afar, see extras.js): the rose on his
 * back spins, and a storm runs along the bar. Around the other one it becomes
 * a whirlwind. That one spins with it, faster and faster, and is torn up and
 * out of the bar. What comes down again is not much.
 */
import {WIND} from './legends.js';
import {GROUND, Stage, WHITE, acrossOf, between, mix, paints, part, speck, within} from './shotkit.js';

const INK = paints(WIND);
const DUST = [0.62, 0.66, 0.66];
// In seconds. SPEED is in pixels per second.
const TIMES = {aims: 0.42, grows: 0.26, spins: 0.5, lifts: 0.4, dies: 0.6, after: 1.3};
const SPEED = 560;
const HIGH = 34;                // so far up it is out of the bar

// Plans it: the rest of what makeShot() returns.
export function planWhirl(shot) {
    const random = Math.random;
    const far = acrossOf(shot);
    const flight = within(far / SPEED, 0.28, 0.95);
    shot.flies = TIMES.aims;
    shot.there = shot.flies + flight;
    shot.takes = shot.there + TIMES.grows * 0.5;
    shot.lifts = shot.there + TIMES.grows + TIMES.spins;
    shot.hits = shot.lifts + TIMES.lifts;
    shot.lowers = shot.lifts + 0.1;
    shot.squeezed = true;
    shot.leaves = {high: HIGH};
    shot.room = 60;
    shot.seconds = shot.hits + TIMES.after;
    // Gusts and needles on their way.
    shot.gusts = Array.from({length: Math.round(within(14 + far / 24, 18, 48))}, (_, i) => ({
        from: shot.flies - 0.25 + 0.42 * random(), lasts: flight * (0.8 + 0.3 * random()),
        y: 3 + random() * 20, sway: 1 + random() * 2.5, turns: random() * 7,
        long: 8 + random() * 12, needle: i % 4 === 0,
    }));
    return shot;
}

// One of the needles of the rose. `turn`: how much of it is seen, -1 to 1.
function needle(stage, x, y, turn, alpha = 1) {
    const half = Math.round(4 * Math.abs(turn));
    stage.dot(INK.F, x - half - 1, y, 2 * half + 3, 2, alpha);
    stage.dot(turn < 0 ? INK.c : WHITE, x - half, y, 2 * half + 1, 1, alpha);
    stage.dot(turn < 0 ? INK.e : INK.b, x - half + 1, y + 1, Math.max(1, 2 * half - 1), 1, alpha);
}

const TURNS = 15;               // how fast it turns, in radians per second
// How far from its middle the whirlwind is at this height, and where that is.
const wide = (y, blown) => (4 + 12 * ((GROUND - 1 - y) / (GROUND - 1)) ** 0.8) * (1 + blown);
const bend = (y, t) => Math.sin(t * 8 + y * 0.22) * (GROUND - y) / 14;

/* The half of the whirlwind that is behind the other one, or the one in front.
 *   grown   how much of it is there, from the ground up, and
 *   gone    how much of that has left the ground again
 *   blown   how much wider than usual it is
 */
function whirlwind(stage, shot, t, front, {grown, gone = 0, blown = 0, alpha = 1}) {
    const colour = shot.colour ?? INK.a;
    // Its bands: light where they come from, dark where they end.
    const ramp = front ? [WHITE, WHITE, mix(colour, WHITE, 0.5), colour, INK.c]
        : [INK.c, INK.d, INK.d, INK.e, INK.e];
    for (let band = 0; band < 8; band++) {
        if (band / 8 > grown)
            break;
        if (band / 8 < gone)
            continue;
        const y = GROUND - 2 - band * 3.2;
        const r = wide(y, blown);
        for (let k = 0; k < 2; k++) {
            const head = t * TURNS * (1.25 - band * 0.05) + band * 1.9 + k * Math.PI;
            const steps = Math.round(r * 2.2);
            const drawn = new Set();
            for (let i = 0; i < steps; i++) {
                const turn = head - i / r;
                if (Math.sin(turn) > 0 !== front)
                    continue;
                const x = Math.round(bend(y, t) + Math.cos(turn) * r);
                if (drawn.has(x))
                    continue;
                drawn.add(x);
                const s = i / steps;
                // (It leans: what is in front of it is lower.)
                const at = y + Math.sin(turn) * (1 + r * 0.14);
                stage.dot(ramp[Math.floor(s * 5)], x, at, 1, 1, alpha * (1 - 0.5 * s));
                if (front && s < 0.6)
                    stage.dot(INK.d, x, at + 1, 1, 1, alpha * 0.8 * (1 - s));
            }
        }
    }
    // Three needles of the rose go round in it.
    for (let i = 0; i < 3 && grown >= 1 && gone < 0.3; i++) {
        const turn = t * (TURNS - 3) + i * 2.09;
        const y = 5 + i * 6 + Math.sin(t * 6 + i) * 1.5;
        if (Math.sin(turn) > 0 === front)
            needle(stage, bend(y, t) + Math.cos(turn) * (wide(y, blown) + 1), y, Math.sin(turn), alpha);
    }
}

export function drawWhirl(cr, shot, px, t) {
    const stage = new Stage(cr, shot, px);
    const far = acrossOf(shot);
    const colour = shot.colour ?? INK.a;

    // The storm runs along the bar.
    for (const g of shot.gusts) {
        const s = (t - g.from) / g.lasts;
        if (s <= 0 || s >= 1)
            continue;
        const x = between(-far - 6, 4, s * s * (3 - 2 * s));
        const y = g.y + Math.sin(s * 8 + g.turns) * g.sway;
        if (g.needle) {
            needle(stage, x, y, Math.cos(t * 16 + g.turns));
        } else {
            const long = g.long * Math.min(1, s * 5);
            stage.dot(colour, x - long, y, long, 1, 0.45);
            stage.dot(WHITE, x - long * 0.45, y, long * 0.45, 1, 0.9);
        }
    }

    if (t >= shot.there) {
        const grown = part(t, shot.there, TIMES.grows);
        const over = part(t, shot.hits - 0.05, TIMES.dies);
        const wind = {grown: grown * 1.05, gone: over, blown: over * 0.6 + 0.12 * Math.sin(t * 11) * (1 - over), alpha: 1 - 0.6 * over};
        // The dust it stirs up.
        for (let i = 0; i < 12; i++) {
            const age = (t * 2.6 + speck(i, 3)) % 1;
            const side = i % 2 ? 1 : -1;
            stage.dot(DUST, side * (4 + age * (12 + 8 * speck(i))), GROUND - 1 - age * 7 * speck(i, 5), 2 - (i % 3 ? 1 : 0), 1,
                0.7 * (1 - age) * (1 - over) * grown);
        }
        whirlwind(stage, shot, t, false, wind);
        if (t >= shot.takes && t < shot.hits) {
            // It turns with the wind, faster and faster, and up it goes.
            const spun = t - shot.takes;
            const turn = 5 * spun + 15 * spun * spun;
            const seen = Math.cos(turn);
            const rises = part(t, shot.lifts, TIMES.lifts);
            const up = 3.5 * part(t, shot.takes, TIMES.spins) * (1 + 0.3 * Math.sin(t * 13)) + (HIGH - 3.5) * rises ** 2;
            const thin = Math.abs(seen) < 0.12 ? 0.12 * (Math.sign(seen) || 1) : seen;
            stage.paintVictim((x, y, c) => [
                Math.floor((x + 0.5) * thin + bend(y - up, t) * (0.5 + rises)), y - up,
                seen < 0 ? mix(c, INK.F, 0.25) : c,
            ]);
        }
        whirlwind(stage, shot, t, true, wind);
    }
    stage.end();
}
