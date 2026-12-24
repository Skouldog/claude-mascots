// SPDX-License-Identifier: GPL-3.0-or-later

/* How the halo kills (a shot from afar, see extras.js): it rises off the
 * head, spins, and flies along the bar like a discus, right through the other
 * one. Behind it, it turns, and comes back through it a second time. The other
 * one is in three pieces by then. The halo flies home and settles on the head.
 */
import {BLOOD} from './painter.js';
import {kept} from './scenery.js';
import {GROUND, Stage, WHITE, acrossOf, between, mix, part, speck, within} from './shotkit.js';

// In seconds. SPEED is in pixels per second.
const TIMES = {lifts: 0.12, aims: 0.5, turns: 0.4, parts: 0.24, settles: 0.22, after: 1.1};
const SPEED = 620;
const HEAD = 4;                 // the row where it floats, over the head
const BEYOND = 44;              // so far behind the other one it turns
// Where it goes through: the row in the middle, and how the cut leans.
const CUTS = [[12.5, 0.1], [18.5, -0.12]];

// The ring, from the side and from above: its spots, [x, y, shine, isFront].
// `flat`: how high it is, `turn`: how far it has turned (0 to 11).
const ring = kept((wide, flat, turn) => {
    const spots = [];
    const thick = Math.min(0.42, 1.9 / flat);
    for (let y = -Math.ceil(flat) - 1; y <= flat + 1; y++) {
        for (let x = -wide - 1; x <= wide; x++) {
            const [u, v] = [(x + 0.5) / wide, (y + 0.5) / flat];
            const r = Math.hypot(u, v);
            if (r > 1.02 || r < 1 - thick)
                continue;
            // Three lights run around on it.
            const w = (Math.atan2(v, u) / 2 / Math.PI * 12 - turn + 24) % 4;
            spots.push([x, y, w < 1 ? 0 : w < 2 ? 1 : v < 0 ? 3 : 2, v >= 0]);
        }
    }
    return spots;
});

const smooth = k => k * k * (3 - 2 * k);

// Plans it: the rest of what makeShot() returns.
export function planDiscus(shot) {
    const flight = within(acrossOf(shot) / SPEED, 0.16, 0.95);
    shot.flies = TIMES.aims;
    shot.takes = shot.flies + flight;
    shot.second = shot.takes + TIMES.turns;
    shot.hits = shot.second + TIMES.parts;
    shot.lowers = shot.takes;
    shot.home = shot.second + flight;
    shot.squeezed = true;
    shot.room = BEYOND + 26;
    // It is not on the head meanwhile.
    shot.gone = [TIMES.lifts, shot.home + TIMES.settles * 0.6];
    shot.returns = true;
    shot.seconds = Math.max(shot.hits + TIMES.after, shot.home + TIMES.settles + 0.3);
    return shot;
}

export function drawDiscus(cr, shot, px, t) {
    const stage = new Stage(cr, shot, px);
    const far = acrossOf(shot);
    const gold = shot.colour ?? [1, 0.85, 0.2];
    const shines = [WHITE, mix(gold, WHITE, 0.6), gold, mix(gold, [0.25, 0.1, 0], 0.4)];
    const turn = Math.floor(t * 40) % 12;

    // Where it is, how wide and how high it looks.
    let [x, y, wide, flat, way] = [-far, HEAD, 8, 3.2, 0];
    if (t < shot.flies) {
        const k = part(t, TIMES.lifts, shot.flies - TIMES.lifts);
        // It rises a little, and draws back before it goes.
        x = -far - 7 * smooth(within(k * 1.6 - 0.6));
        y = HEAD - 1.5 * smooth(within(k * 2)) + 5 * smooth(within(k * 1.6 - 0.6));
        wide = Math.round(8 + 2 * k);
    } else if (t < shot.takes) {
        const k = part(t, shot.flies, shot.takes - shot.flies);
        x = between(-far - 7, 0, k ** 1.25);
        y = between(HEAD + 3.5, CUTS[0][0], smooth(k)) - Math.min(4, far * 0.02) * Math.sin(k * Math.PI);
        [wide, flat, way] = [11, 3, 1];
    } else if (t < shot.second) {
        // A bend behind it: seen from above it is a whole ring for a moment.
        const k = part(t, shot.takes, shot.second - shot.takes);
        const w = k * Math.PI;
        x = BEYOND * Math.sin(w) ** 0.8;
        y = between(CUTS[0][0], CUTS[1][0], k) - 2.5 * Math.sin(w * 2);
        [wide, flat, way] = [11, 3 + 6 * Math.sin(w) ** 3, k < 0.5 ? 1 : -1];
    } else if (t < shot.home) {
        const k = part(t, shot.second, shot.home - shot.second);
        x = between(0, -far, 1 - (1 - k) ** 1.3);
        y = between(CUTS[1][0], HEAD - 3, smooth(k));
        [wide, flat, way] = [Math.round(11 - 2 * k), 3, -1];
    } else {
        // It settles down on the head.
        const k = part(t, shot.home, TIMES.settles);
        y = HEAD - 3 + 3 * k + Math.sin(k * Math.PI) * 1.5;
    }
    const flies = t >= TIMES.lifts && t < shot.gone[1];
    const spots = ring(wide, Math.round(flat * 2) / 2, turn);
    const half = isFront => {
        for (const [a, b, shine, front] of flies ? spots : []) {
            if (front === isFront)
                stage.dot(t > shot.second && speck(a, b) < 0.22 ? BLOOD[1] : shines[shine], x + a, y + b);
        }
    };

    // The light it leaves behind.
    for (let i = 1; i <= 34 && flies && way; i++) {
        const back = x - way * (wide + i);
        if (back < -far - 6 && way > 0)
            break;
        const k = 1 - i / 35;
        stage.dot(i < 8 ? shines[1] : gold, back, y + 1, 1, 1, 0.75 * k);
        if (i < 22)
            stage.dot(gold, back, y - 2, 1, 1, 0.45 * k);
        if (speck(i, Math.floor(t * 30)) < 0.12)
            stage.dot(WHITE, back, y - 4 + 9 * speck(i, 3 + Math.floor(t * 30)), 1, 1, k);
    }
    half(false);

    // The one that is hit. A cut is a line of light first, then the pieces part.
    if (t >= shot.takes && t < shot.hits) {
        const isTwice = t >= shot.second;
        const parts = part(t, shot.second + 0.03, shot.hits - shot.second - 0.03);
        const line = ([row, lean], a) => row + lean * a;
        // (The first cut opens at once, by a pixel.)
        const moves = [[-1 - 5 * parts, -2.5 * parts], [4 * parts, -0.5 * parts], [0, 0]];
        stage.paintVictim((a, b, c) => {
            const which = b < line(CUTS[0], a) ? 0 : !isTwice || b < line(CUTS[1], a) ? 1 : 2;
            const near = Math.min(Math.abs(b + 0.5 - line(CUTS[0], a)), isTwice ? Math.abs(b + 0.5 - line(CUTS[1], a)) : 9);
            const [dx, dy] = isTwice || which === 0 ? moves[which] : [0, 0];
            return [a + dx, b + dy, near < 1 ? mix(gold, WHITE, 0.75) : mix(c, gold, 0.25 * parts)];
        });
        CUTS.slice(0, isTwice ? 2 : 1).forEach((cut, i) => {
            const age = t - (i ? shot.second : shot.takes);
            const long = 16 + 90 * age;
            const alpha = 1 - age / 0.22;
            for (let a = -long; a < long && alpha > 0; a++)
                stage.dot(Math.abs(a) < 14 ? WHITE : shines[1], a, line(cut, within(a, -30, 30)), 1, 1, alpha * (1 - Math.abs(a) / long * 0.7));
            for (let k = 0; k < 9 && age < 0.3; k++) {
                const w = (speck(k, i + 30) - 0.5) * 1.6;
                const out = age * (60 + 90 * speck(k, i + 40)) * (i ? -1 : 1);
                stage.dot(k % 2 ? WHITE : gold, out * Math.cos(w) + (i ? -8 : 8), cut[0] + out * Math.sin(w), 1, 1, 1 - age * 3.3);
            }
        });
    }
    half(true);

    // What is left there is light: it rises.
    const after = t - shot.hits;
    for (let i = 0; i < 16 && after > 0; i++) {
        const age = after * (0.9 + 0.5 * speck(i, 60)) - 0.25 * speck(i, 61);
        if (age <= 0 || age >= 1)
            continue;
        const at = (speck(i, 62) - 0.5) * 34 + 2 * Math.sin(age * 8 + i);
        stage.dot(shines[i % 3], at, GROUND - 2 - age * 24, 1, i % 4 ? 1 : 2, 1 - age);
    }
    // At home, a ring of light runs outwards.
    const rests = part(t, shot.home + TIMES.settles * 0.4, 0.35);
    if (rests > 0 && rests < 1) {
        for (let k = 0; k < 14; k++) {
            const w = k * Math.PI / 7;
            stage.dot(k % 2 ? WHITE : gold, -far + Math.cos(w) * (9 + 8 * rests), HEAD + Math.sin(w) * (3 + 3 * rests), 1, 1, 1 - rests);
        }
    }
    stage.end();
}
