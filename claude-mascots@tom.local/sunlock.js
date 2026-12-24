// SPDX-License-Identifier: GPL-3.0-or-later

/* How the sun wheel kills (a shot from afar, see extras.js): the wheel comes
 * off his back and rolls along the bar, and leaves fire behind it. It stands
 * up around the other one and shuts, blade by blade, until it is a whole sun.
 * That one glows, and goes out. Ashes are left. A spark flies home, and the
 * wheel rises again.
 */
import {SUN} from './legends.js';
import {Sheet, kept} from './scenery.js';
import {GROUND, Stage, WHITE, acrossOf, between, mix, paints, part, speck, within} from './shotkit.js';

const INK = paints(SUN);
const FIRE = [[1, 0.93, 0.55], [0.98, 0.66, 0.18], [0.85, 0.26, 0.18], [0.45, 0.10, 0.16]];
const ASH = [[0.62, 0.60, 0.60], [0.45, 0.43, 0.44], [0.31, 0.29, 0.31], [0.20, 0.18, 0.21]];
const EMBER = [1, 0.52, 0.16];
// In seconds. SPEED is in pixels per second.
const TIMES = {aims: 0.38, stands: 0.2, shuts: 0.5, glows: 0.3, goes: 0.14, waits: 0.75, home: 0.4, after: 2.1};
const SPEED = 430;
const ROLLS = 12.5;             // how big the wheel is while it rolls
const MIDDLE = 14;              // and where its middle is around the other one
const AROUND = 13.5;            // how big it is there

const [CX, CY] = [12, 13];      // the middle of a sheet
const TURNS = 10;               // pictures from one ray to the next
const EIGHTH = 45;
// The wheel that rolls, `n` tenths of a ray further.
const rolling = kept(n => {
    const sheet = new Sheet();
    for (let k = 0; k < 8; k++) {
        const w = (k + n / TURNS) * EIGHTH * Math.PI / 180;
        const at = r => [CX + Math.sin(w) * r, CY - Math.cos(w) * r];
        sheet.blade(...at(7), ...at(ROLLS), 4.6, q => q < 0 ? 'G' : 'g', 0.25);
        sheet.blade(...at(7.5), ...at(ROLLS - 2.2), 1.6, () => 'r', 0.3);
    }
    return sheet.round(CX, CY, (r, w) => {
        const s = ((w / EIGHTH - n / TURNS) % 1 + 1) % 1;
        return r < 3 ? 'r' : r < 4 ? 'G' : r < 6.4 ? (s < 0.2 ? 'g' : 'p') : r < 7.4 ? 'A' : r < 8.4 ? 'g' : null;
    }).layer();
});
/* The wheel around the other one, and its eight blades. The hole in the middle
 * has eight corners and is `hole` / 2 pixels wide; `n` as above. */
const shutting = kept((hole, n) => new Sheet().round(CX, CY, (r, w) => {
    if (r > AROUND)
        return null;
    if (r > AROUND - 2)
        return r > AROUND - 1 ? 'A' : 'g';
    const s = ((w / EIGHTH - n / TURNS) % 1 + 1) % 1;
    const edge = hole / 2 / Math.cos((s - 0.5) * EIGHTH * Math.PI / 180);
    if (r < edge)
        return null;
    // Each blade lies over the next one: it curves to the middle.
    const at = (((w + (r - hole / 2) * 7) / EIGHTH - n / TURNS) % 1 + 1) % 1;
    return r < edge + 1 ? 'A' : at < 0.14 ? 'u' : at < 0.5 ? 'g' : at < 0.86 ? 'G' : 'A';
}).layer());

// The same colours, nearer to white.
const hotter = (colours, k) => Object.fromEntries(Object.entries(colours).map(([letter, c]) =>
    [letter, mix(c, letter === 'u' ? FIRE[0] : WHITE, k * 0.85)]));

// Plans it: the rest of what makeShot() returns.
export function planSunlock(shot) {
    shot.flies = TIMES.aims;
    shot.there = shot.flies + within(acrossOf(shot) / SPEED, 0.34, 1.05);
    shot.takes = shot.there + TIMES.stands;
    shot.shut = shot.takes + TIMES.shuts;
    shot.goes = shot.shut + TIMES.glows;
    shot.hits = shot.goes + TIMES.goes;
    shot.lowers = shot.hits;
    shot.squeezed = true;
    shot.leaves = {pieces: ASH};
    shot.room = 60;
    shot.home = shot.hits + TIMES.waits;
    shot.seconds = shot.hits + TIMES.after;
    // His back is empty until the spark is home.
    shot.gone = [shot.flies, shot.home + TIMES.home + 0.1];
    shot.returns = true;
    // The ashes: how they fly, and where they come to lie.
    const random = Math.random;
    shot.ashes = Array.from({length: 90}, (_, i) => {
        const w = random() * 2 * Math.PI;
        const r = Math.sqrt(random()) * 9;
        const lies = (random() + random() + random() - 1.5) * 13;
        return {
            x: Math.cos(w) * r, y: MIDDLE + Math.sin(w) * r, lies, falls: 0.35 + 0.5 * random(),
            high: random() * 5.5 * Math.max(0, 1 - (lies / 13) ** 2), colour: ASH[i % 4],
            sway: random() * 7, ember: i % 6 === 0,
        };
    });
    return shot;
}

export function drawSunlock(cr, shot, px, t) {
    const stage = new Stage(cr, shot, px);
    const far = acrossOf(shot);
    const glow = shot.colour ?? INK.G;
    // (Red like the wheel on his back, or in the colour of the chat.)
    const colours = shot.accent ? {...INK, r: mix(glow, INK.r, 0.25)} : INK;
    const after = t - shot.hits;

    // It rolls, slowly at first, and the ground burns behind it.
    const s = part(t, shot.flies, shot.there - shot.flies);
    const rolled = (0.35 * s + 0.65 * s * s) * (far + 6) - 6;
    for (let x = -far; x < 0 && t > shot.flies; x += 2) {
        // How long ago it was here.
        const u = (x + far + 6) / (far + 6);
        const was = (-0.35 + Math.sqrt(0.1225 + 2.6 * u)) / 1.3;
        const age = t - shot.flies - was * (shot.there - shot.flies);
        if (age < 0.02 || age > 0.6)
            continue;
        const high = Math.round((1 - age / 0.6) * (3 + 5 * speck(x, Math.floor(t * 14))));
        for (let y = 0; y < high; y++) {
            stage.dot(FIRE[Math.min(3, Math.floor(y / high * 2.4 + age * 3))],
                x + speck(x, y) * 2, GROUND - 1 - y, y < high / 2 ? 2 : 1, 1, 0.95);
        }
    }
    if (t >= shot.flies && t < shot.there) {
        const x = rolled - far;
        const turned = Math.floor(rolled / ROLLS * 180 / Math.PI / EIGHTH * TURNS);
        stage.layer(rolling((turned % TURNS + TURNS) % TURNS), colours, x - CX, 0);
        for (let i = 0; i < 6; i++) {
            const age = (t * 5 + speck(i)) % 1;
            stage.dot(FIRE[i % 3], x - 9 - age * 12, GROUND - 2 - age * 9 * speck(i, 4), 1, 1, 1 - age);
        }
    }

    if (t >= shot.there && after < 0) {
        const n = Math.floor(t * 30) % TURNS;
        const stands = part(t, shot.there, TIMES.stands);
        const shuts = part(t, shot.takes, TIMES.shuts);
        const glows = part(t, shot.shut, TIMES.glows);
        const goes = part(t, shot.goes, TIMES.goes);
        // The one inside turns to coal, and what sticks out burns off.
        if (t >= shot.takes && t < shot.shut) {
            const hot = Math.sin(t * 34) > 0 ? FIRE[1] : FIRE[2];
            stage.paintVictim((x, y, c) => {
                const burns = speck(x, y) - shuts * 1.6;
                if (burns < 0 && Math.hypot(x + 0.5, y + 0.5 - MIDDLE) > AROUND - 1)
                    return burns > -0.3 ? [x, y, EMBER] : null;
                return [x, y, mix(c, hot, shuts * 0.75)];
            });
        }
        if (goes === 0) {
            const hole = Math.round(2 * between(AROUND - 1.5, 0, shuts ** 1.4));
            // (It gets there as a wheel, and opens.)
            if (stands < 0.4)
                stage.layer(rolling(n), colours, -CX, 0);
            else
                stage.layer(shutting(hole, n), glows > 0 ? hotter(colours, glows) : colours, -CX, MIDDLE - CY);
            // Its rays, all around it.
            for (let k = 0; k < 16; k++) {
                const w = k * Math.PI / 8 + t * 2;
                const long = (k % 2 ? 3 : 6) + glows * 6 + 1.5 * Math.sin(t * 22 + k);
                for (let r = AROUND + 1; r < AROUND + 1 + long * stands; r++) {
                    const y = MIDDLE - Math.cos(w) * r;
                    if (y < GROUND - 0.5)
                        stage.dot(r < AROUND + 3 ? FIRE[0] : k % 2 ? FIRE[2] : glow, Math.sin(w) * r, y, 1, 1, 0.9);
                }
            }
        } else {
            // A white sun, and it goes out.
            const r = between(AROUND, 0.5, goes * goes);
            for (let y = -Math.ceil(r); y <= r; y++) {
                const half = Math.round(Math.sqrt(Math.max(0, r * r - y * y)));
                stage.dot(goes > 0.6 ? WHITE : mix(FIRE[0], WHITE, 0.7), -half, MIDDLE + y, 2 * half, 1);
            }
        }
    }

    if (after >= 0) {
        // The last light: a line up and down, and one along the bar.
        const flash = 1 - part(after, 0, 0.22);
        stage.dot(mix(glow, WHITE, 0.6), -26 * flash, MIDDLE, 52 * flash, 1, flash);
        stage.dot(mix(glow, WHITE, 0.6), 0, 0, 1, GROUND, flash);
        // It rains ashes. They lie there, and some still glow; in the end the
        // wind takes them.
        const blows = part(after, TIMES.after - 0.7, 0.7);
        for (const a of shot.ashes) {
            const k = part(after, 0, a.falls);
            const x = between(a.x, a.lies, k) + Math.sin(k * 6 + a.sway) * 2 * (1 - k);
            const y = Math.min(GROUND - 1 - a.high, between(a.y, GROUND - 1, k * k));
            const gone = blows * (0.6 + a.sway / 9);
            if (gone >= 1)
                continue;
            const glows = a.ember && after < 1.3 && speck(a.sway, Math.floor(t * 9)) < 0.8 - after * 0.5;
            stage.dot(glows ? EMBER : a.colour, x + gone * gone * 26, y - gone * 7, 1, 1, 1 - gone);
        }
        // Smoke.
        for (let i = 0; i < 9; i++) {
            const age = after * 0.9 - i / 9;
            if (age > 0 && age < 1)
                stage.dot(ASH[1], (i % 3 - 1) * 4 + Math.sin(age * 7 + i) * 2, GROUND - 5 - age * 20, 2, 2, 0.45 * (1 - age));
        }
        // The spark flies home, and there the wheel rises.
        const home = part(t, shot.home, TIMES.home);
        const [backX, backY] = [-far - 12, 14.4];
        for (let i = 0; i < 6 && home > 0 && home < 1; i++) {
            const u = Math.max(0, home * home * (3 - 2 * home) - i * 0.02);
            const [x, y] = [between(0, backX, u), between(GROUND - 5, backY, u) - Math.sin(u * Math.PI) * 9];
            stage.dot(i ? FIRE[Math.min(2, i >> 1)] : WHITE, x - 1, y - 1, i < 2 ? 3 : 2, i < 2 ? 3 : 1, 1 - i * 0.14);
        }
        const rises = part(t, shot.home + TIMES.home - 0.06, 0.26);
        for (let k = 0; k < 44 && rises > 0 && rises < 1; k++) {
            const w = k / 44 * 2 * Math.PI;
            const r = 3 + 13 * rises;
            stage.dot(k % 2 ? FIRE[0] : glow, backX + Math.sin(w) * r, backY - Math.cos(w) * r, 1, 1, 1 - rises * 0.7);
        }
    }
    stage.end();
}
