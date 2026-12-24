// SPDX-License-Identifier: GPL-3.0-or-later

/* How the stone wreath kills (a shot from afar, see extras.js): the rocks come
 * off the ring on his back and fly along the bar. They stop around the other
 * one, close in on it and are one block. The block goes up, and falls. Then
 * the rocks fly home, with blood on them.
 */
import {STONE} from './legends.js';
import {kept} from './scenery.js';
import {GROUND, Stage, WHITE, acrossOf, between, mix, paints, part, speck, within} from './shotkit.js';

const INK = paints(STONE);
const RAMP = [INK.A, INK.B, INK.C, INK.D, INK.E];
const GORE = [[0.86, 0.08, 0.10], [0.62, 0.04, 0.07]];
const DUST = [0.60, 0.57, 0.50];
// In seconds. SPEED is in pixels per second.
const TIMES = {
    aims: 0.35, waits: 0.2, shuts: 0.1, squeezes: 0.3, lifts: 0.3, hangs: 0.12, falls: 0.1,
    lies: 0.55, home: 0.6,
};
const SPEED = 480;
const UP = 12;                  // so high the block goes

/* The nine rocks: where each of them is in the block (its top left corner and
 * its size), where on the ring it comes from (0 is up, in degrees), and where
 * it waits (the one that shuts the block in front waits above the bar). */
const ROCKS = [
    [-13, 3, 8, 8, -53, -25, -3], [-5, 2, 9, 7, -20, -5, -5], [4, 3, 9, 8, 53, 17, -3],
    [-14, 11, 9, 8, -84, -31, 6], [-5, 9, 10, 9, 20, -5, -16], [5, 11, 9, 7, 84, 23, 6],
    [-13, 19, 10, 7, -112, -26, 16], [-3, 18, 8, 8, 180, 31, 15], [5, 18, 8, 8, 112, 18, 17],
];
const RING = 19;                // how far from the middle of the ring they are

// The picture of a rock: [x, y, colour, glows], from its top left corner.
const rock = kept(i => {
    const [, , w, h] = ROCKS[i];
    const cut = [0, 1, 2, 3].map(k => 1 + (speck(i, k + 2) < 0.4 ? 1 : 0));
    const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && x + y >= cut[0] && w - 1 - x + y >= cut[1] &&
        x + h - 1 - y >= cut[2] && w - 1 - x + h - 1 - y >= cut[3];
    const spots = [];
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!inside(x, y))
                continue;
            // It has three sides: the top one is in the light, the one at the
            // right in the shade. An edge runs between them.
            const edge = w * 0.55 + (y - h * 0.4) * (i % 2 ? 0.35 : -0.35);
            const brow = 2 + (i % 3 === 1 ? 1 : 0) + (x > edge ? 1 : 0);
            const rough = speck(x + i * 9, y) < 0.14 ? 1 : 0;
            const tone = !inside(x, y + 1) || !inside(x + 1, y) ? 4 : y < brow ? (x > edge ? 1 : rough)
                : x < edge ? 1 + rough + (y > h * 0.6 ? 1 : 0) : 3;
            const vein = i % 2 === 0 && Math.abs(x - edge) < 0.6 && y >= brow && y < h - 1;
            spots.push([x, y, RAMP[tone], vein]);
        }
    }
    return spots;
});

// Plans it: the rest of what makeShot() returns.
export function planBoulders(shot) {
    const flight = within(acrossOf(shot) / SPEED, 0.32, 0.95);
    shot.flies = TIMES.aims;
    shot.flight = flight;
    shot.there = shot.flies + flight + 0.12;
    shot.shut = shot.there + TIMES.waits + TIMES.shuts;
    shot.takes = shot.shut;
    shot.lifts = shot.shut + TIMES.squeezes;
    shot.falls = shot.lifts + TIMES.lifts + TIMES.hangs;
    shot.hits = shot.falls + TIMES.falls;
    shot.lowers = shot.hits + 0.12;
    shot.squeezed = true;
    shot.room = 60;
    shot.home = shot.hits + TIMES.lies;
    shot.seconds = shot.home + TIMES.home + 0.1;
    // The ring is empty until they are back.
    shot.gone = [shot.flies, shot.seconds];
    shot.returns = true;
    return shot;
}

const easeIn = s => s * s;
const easeOut = s => 1 - (1 - s) ** 2;

export function drawBoulders(cr, shot, px, t) {
    const stage = new Stage(cr, shot, px);
    const far = acrossOf(shot);
    const glow = shot.colour ?? INK.Y;
    const light = mix(glow, WHITE, 0.6);
    const after = t - shot.hits;
    // The ring is around the middle of the one that kills.
    const [ringX, ringY] = [-far - 12, 16];

    const shuts = easeIn(part(t, shot.shut - TIMES.shuts, TIMES.shuts));
    const shakes = t >= shot.shut && t < shot.lifts ? Math.round(Math.sin(t * 70)) : 0;
    const up = after >= 0 ? 0
        : UP * (easeOut(part(t, shot.lifts, TIMES.lifts)) - easeIn(part(t, shot.falls, TIMES.falls)));
    const isBlock = t >= shot.shut && t < shot.home;

    // Something shines under them, as long as they hang in the air.
    const hangs = t >= shot.there - 0.1 && after < 0 ? part(t, shot.there - 0.1, 0.2) : 0;
    if (hangs > 0) {
        const wide = Math.round(between(22, 13, shuts));
        stage.dot(glow, -wide, GROUND - 1, 2 * wide, 1, 0.55 * hangs);
        stage.dot(light, -wide + 4, GROUND - 1, 2 * wide - 8, 1, 0.5 * hangs * (0.6 + 0.4 * Math.sin(t * 30)));
        // (Light that goes up when the block does.)
        for (let i = 0; i < 9 && up > 1; i++)
            stage.dot(i % 2 ? glow : light, -12 + i * 3, GROUND - 1 - ((t * 40 + i * 5) % (up + 1)), 1, 2, 0.8);
    }

    if (isBlock) {
        // What is between the rocks: dark, and a light in it while they squeeze.
        const squeeze = part(t, shot.shut, TIMES.squeezes);
        const inner = after >= 0 ? INK.F : mix(INK.F, glow, 0.35 + 0.6 * squeeze * (0.6 + 0.4 * Math.sin(t * 40)));
        stage.dot(inner, -12 + shakes, 4 - up, 24, Math.min(21, GROUND - 4 + up));
    }

    ROCKS.forEach(([x, y, , , turn, openX, openY], i) => {
        const leaves = shot.flies + (i * 5 % 9) / 9 * 0.12;
        const w = turn * Math.PI / 180;
        const [homeX, homeY] = [ringX + Math.sin(w) * RING - 4, ringY - Math.cos(w) * RING * 0.8 - 4];
        let [atX, atY] = [x, y];
        let flies = 0;
        if (t < leaves)
            return;
        if (t < shot.there) {
            const s = part(t, leaves, shot.flight);
            const k = s * s * (3 - 2 * s);
            atX = between(homeX, openX, k);
            atY = between(homeY, openY, k) - Math.sin(k * Math.PI) * (2 + 5 * speck(i, 8)) + Math.sin(t * 9 + i) * 0.8;
            flies = s < 1 ? 1 : 0;
        } else if (t < shot.shut) {
            [atX, atY] = [between(openX, x, shuts), between(openY + Math.sin(t * 9 + i) * 0.8, y, shuts)];
        } else if (t < shot.home) {
            // They are one block. It lands so hard that it jumps apart a little.
            const loose = after > 0.05 ? 1 : 0;
            atX = x + shakes + loose * Math.sign(x + 4.5) * (i % 3 === 1 ? 0 : 1);
            atY = y - up + (loose && y < 5 ? 1 : 0);
        } else {
            // Home again.
            const s = part(t, shot.home + (i * 4 % 9) / 9 * 0.12, TIMES.home - 0.1);
            const k = s * s * (3 - 2 * s);
            atX = between(x, homeX, k);
            atY = between(y, homeY, k) - Math.sin(k * Math.PI) * (2 + 5 * speck(i, 8));
            flies = s > 0 && s < 1 ? -1 : 0;
        }
        if (flies) {
            for (let k = 1; k < 5; k++)
                stage.dot(k < 3 ? light : glow, atX + 4 - flies * (5 + k * 4 + speck(i, k) * 3), atY + 2 + speck(k, i + Math.floor(t * 20)) * 5, 2, 1, 0.8 - k * 0.15);
        }
        const beats = t < shot.lifts + 0.5 && after < 0;
        for (const [dx, dy, colour, vein] of rock(i)) {
            const blood = after >= 0 && speck(Math.floor((x + dx) / 2), Math.floor((y + dy) / 2) + 40) < 0.04 + 0.014 * y;
            if (atY + dy < GROUND) {
                stage.dot(blood ? GORE[colour === INK.E ? 1 : 0] : vein ? (beats ? light : glow) : colour,
                    Math.round(atX) + dx, Math.round(atY) + dy);
            }
        }
    });

    // It shuts, and it lands: dust to both sides, and chips of stone.
    for (const [from, much] of [[shot.shut, 0.5], [shot.hits, 1]]) {
        const age = (t - from) / 0.5;
        if (age < 0 || age >= 1)
            continue;
        for (let i = 0; i < 26 * much; i++) {
            const side = i % 2 ? 1 : -1;
            const out = 13 + easeOut(age) * (6 + 24 * speck(i, 12)) * much;
            stage.dot(i % 5 ? DUST : INK.C, side * out, GROUND - 1 - Math.sin(Math.min(1, age * 1.3) * Math.PI) * 9 * speck(i, 13) * much,
                i % 3 ? 1 : 2, i % 4 ? 1 : 2, 0.85 * (1 - age));
        }
        if (much === 1 && age < 0.25)
            stage.dot(WHITE, -20 - age * 60, GROUND - 1, 40 + age * 120, 1, 0.9 - age * 3);
    }
    stage.end();
}
