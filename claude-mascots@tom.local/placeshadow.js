// SPDX-License-Identifier: GPL-3.0-or-later

/* The hall of the shadow king. Cold light falls through high windows. Thorns
 * come up from the ground, climb the glass and put out the light, pane by
 * pane. (What a place is: see ownplaces.js and kingplaces.js.)
 */
import {
    GROUND, WIDTH, bird, chance, hex, masonry, mix, mod, ramp, ramps, shade, specks, step, strand,
    through, wall, within,
} from './kingkit.js';

const LIGHT = ramps([
    '#f2fcff #bfe9ff #7cc8f0 #4796cf #2a659c', '#e6f6fc #aadcf4 #6cb8e0 #3f87bb #275b8c',
        '#cfe4ee #92bfd8 #5b98bd #386f98 #254e73',
    '#a9bcc8 #7592a4 #4e6b80 #354c60 #263849', '#7d8890 #59656e #404a54 #2e363f #22282f',
]);
const WALLS = ramps(['#2b3553 #1f2740 #161b2e #0e111e', '#29324e #1e253d #151a2c #0e111e', '#262d43 #1c2235 #151927 #0e111b',
    '#24272f #1b1e25 #14161c #0e0f14', '#212226 #191a1e #131417 #0e0f11']);
const VINE = ramp('#5b6a5c #35402f #1f2620 #0f1312');
const THORN = ramp('#e24a44 #a3222a #5e141b');
const LEAD = hex('#0f1524');

// A window with a pointed arch: {c: its middle, w: half its width, spring:
// where the arch begins, high: how high that is, foot}
const WINDOWS = [
    {c: 48, w: 24, spring: 17, high: 17, foot: 33, pane: 8},
    {c: 11.5, w: 5.5, spring: 15, high: 9, foot: 29, pane: 5},
    {c: 84.5, w: 5.5, spring: 15, high: 9, foot: 29, pane: 5},
];
const inWindow = ({c, w, spring, high, foot}, x, y, more = 0) => {
    const d = Math.abs(x + 0.5 - c) / (w + more);
    return d < 1 && y < foot + more && y >= spring - more - high * Math.sqrt(1 - ((d + 0.25) / 1.25) ** 2) * 1.03;
};
// When a pane goes dark: 0 never, else from which age on. (The light behind
// his head is the last one to go.)
const paneAge = (n, i, j) => {
    const near = n === 0 ? within(1 - Math.hypot(i * 8 + 4, j * 7 - 9) / 34, 0, 1) : 0;
    return 0.7 + chance(i, j, n + 21) * 3.1 + near * 1.9 - (n ? 0.5 : 0) - j * 0.12;
};
function paneOf(x, y) {
    for (let n = 0; n < WINDOWS.length; n++) {
        const win = WINDOWS[n];
        if (inWindow(win, x, y))
            return {n, i: Math.floor((x + 0.5 - win.c) / win.pane), j: Math.floor(y / 7), win};
    }
    return null;
}

// [from which age on, where it grows, how thick]
const VINES = [
    [0, [[-2, 36], [5, 30], [3, 22], [9, 17], [6, 9]], 3.4],
    [0, [[97, 36], [91, 31], [93, 23], [87, 18], [91, 10]], 3.4],
    [1, [[17, 37], [20, 29], [17, 21], [22, 13], [30, 6], [40, 3]], 3.8],
    [1, [[80, 37], [76, 28], [79, 20], [74, 12], [66, 6], [58, 4]], 3.6],
    [2, [[27, 37], [24, 27], [31, 20], [27, 11], [36, 9]], 3.4],
    [2, [[70, 37], [73, 27], [66, 19], [71, 11], [62, 9]], 3.4],
    [2, [[0, 25], [8, 24], [15, 28], [21, 24]], 2.8],
    [3, [[96, 22], [88, 25], [82, 21], [75, 25]], 3],
    [3, [[12, 36], [30, 30], [22, 22], [12, 12], [22, 4], [36, 1]], 3.6],
    [3, [[86, 36], [66, 30], [74, 22], [84, 13], [72, 3], [56, 1]], 3.6],
    [4, [[34, 37], [28, 26], [36, 16], [48, 3], [56, 8]], 3.2],
    [4, [[62, 37], [70, 25], [60, 15], [47, 6], [40, 8]], 3.2],
];
const grownTo = (from, age) => [0.62, 0.86, 1][within(age - from, 0, 2)];

function vine(b, points, thick, long, age, k) {
    const old = age * 0.13;
    const way = through(points);
    const end = Math.max(3, Math.floor(way.length * long));
    const some = way.slice(0, end).filter((_, i) => i % 5 === 0);
    strand(b, some, u => thick * (1.1 - u * 0.72), q => mix(step(VINE, 1.4 + q * 1.7), hex('#3a3835'), old));
    // Its thorns stand off to both sides, in turn.
    for (let i = 5, side = k % 2 ? 1 : -1; i < end - 2; i += 6, side = -side) {
        const [x, y] = way[i];
        const [dx, dy] = [way[i + 1][0] - way[i - 1][0], way[i + 1][1] - way[i - 1][1]];
        const far = Math.hypot(dx, dy) || 1;
        const half = thick * (1.1 - i / end * 0.72) / 2;
        for (let j = 0; j < 3; j++) {
            const out = (half + j) * side;
            b.dot(x - dy / far * out - 0.5, y + dx / far * out - 0.5, mix(THORN[2 - j], hex('#5a4a46'), old));
        }
    }
}

function thornsStill(b, age, sky) {
    const stone = WALLS[age];
    wall(b, (x, y) => {
        const pane = paneOf(x, y);
        if (pane) {
            const {win} = pane;
            const lead = mod(x + 0.5 - win.c, win.pane) < 1 || (y % 7 === 6 && pane.n === 0) || (pane.n && y % 6 === 5);
            if (lead)
                return LEAD;
            const gone = age - paneAge(pane.n, pane.i, pane.j);
            if (gone > 0)
                return mix(hex('#101728'), stone[2], chance(x, y, 2) * 0.6);
            const deep = (y - (win.spring - win.high)) / (win.foot - win.spring + win.high) * 4.4 - 0.4;
            const side = Math.abs(x - win.c) / win.w * 0.9;
            return step(LIGHT[age], deep * 0.8 + side + (chance(x >> 1, y >> 1, 3) - 0.5) * 0.7);
        }
        if (WINDOWS.some(win => inWindow(win, x, y, 1.6)))
            return shade(stone[0], y < 20 ? 1.45 : 1.15);
        const [light, gap] = masonry(x, y, 9, 5, 4);
        return gap ? stone[3] : step(stone, 1 + light * 1.6);
    }, {side: 10, top: 3, alpha: sky ? 1 : 0.8});

    // Two pillars between the windows.
    for (const x of [19, 72]) {
        for (let y = 2; y < GROUND; y++) {
            for (let i = 0; i < 5; i++)
                b.dot(x + i, y, step(stone, (x < 48 ? 4 - i : i) * 0.75 - 0.6 + (y % 8 === 7 ? 1 : 0)));
        }
        b.box(x - 1, 5, 7, 1, shade(stone[0], 1.3));
        b.box(x - 1, 32, 7, 3, (i, j) => shade(stone[j === 0 ? 0 : 1], 1.1));
    }

    b.ground([mix(stone[0], LIGHT[age][3], 0.35), stone[0], stone[2]]);
    // The light that falls on the floor.
    const left = [1, 0.85, 0.6, 0.35, 0.12][age];
    b.box(30, 33, 36, 1, (i) => i % 8 === 0 ? null : LIGHT[age][2], 0.55 * left);
    b.box(26, 34, 44, 1, (i) => i % 9 === 0 ? null : LIGHT[age][3], 0.75 * left + 0.1);
    b.box(24, GROUND, 48, 1, (i) => i % 9 === 0 ? null : LIGHT[age][2], 0.7 * left);
    b.box(20, GROUND + 1, 56, 1, (i) => i % 10 === 0 ? null : LIGHT[age][3], 0.5 * left);

    VINES.forEach(([from, points, thick], k) => {
        if (age >= from)
            vine(b, points, thick, grownTo(from, age), age, k);
    });
}

const RAVEN = {l: hex('#5a68a4'), k: hex('#0b0d18'), e: hex('#bfeaff')};
function thornsMoves(b, age, time, busy) {
    // Light goes over the glass.
    if (age < 4) {
        const at = mod(time * 1.6, 130) - 20;
        for (let y = 1; y < 33; y++) {
            for (let x = Math.max(24, Math.round(at - y * 0.6)); x < Math.min(72, at - y * 0.6 + 9); x++) {
                const pane = paneOf(x, y);
                if (pane && age < paneAge(pane.n, pane.i, pane.j) && y % 7 !== 6 && mod(x + 0.5 - 48, 8) >= 1)
                    b.dot(x, y, [1, 1, 1], (0.1 + 0.3 * busy) * (1 - age * 0.15));
            }
        }
    }
    // What grows does not hold still.
    const shoots = [[14, 36, -1, 0], [82, 36, 1, 0], [23, 36, 1, 1], [73, 36, -1, 1], [29, 37, -1, 2], [67, 37, 1, 2]];
    for (const [x, y, way, from] of shoots) {
        if (age < from)
            continue;
        const long = 9 + Math.min(3, age - from) * 3 + busy * 4;
        for (let i = 0; i < long; i++) {
            const u = i / long;
            const sway = Math.sin(time * 0.25 * (0.4 + busy) + x + i * 0.42) * u * (1.2 + 2.4 * busy);
            const at = x + way * u * u * 6 + sway;
            b.dot(at, y - i, mix(VINE[u > 0.6 ? 0 : 1], hex('#4a4844'), age * 0.12));
            if (u < 0.65)
                b.dot(at + 1, y - i, VINE[2]);
            if (i % 4 === 2)
                b.dot(at + (i % 8 === 2 ? -1 : 2), y - i - 1, THORN[age > 2 ? 1 : 0]);
        }
    }
    specks(b, Math.round((3 + 9 * busy) * [1, 0.9, 0.7, 0.5, 0.35][age]), {
        time, from: 22, to: 74, low: 33, high: 30, rises: 0.35, colours: [LIGHT[age][0], LIGHT[age][1]], seed: 4,
    });
    // At work his ravens fly past the windows.
    for (let k = 0; busy > 0.3 && k < (age < 3 ? 2 : 1); k++) {
        const t = mod(time + k * 37, 74);
        if (t < 48) {
            const x = k ? 100 - t * 2.3 : -6 + t * 2.3;
            bird(b, x, 6 + k * 3 + Math.sin(t * 0.3 + k) * 2, time * 0.8 + k, RAVEN, Boolean(k));
        }
    }
}

export const SHADOW_PLACE = {
    name: 'Hall of thorns', width: WIDTH, at: 36, still: thornsStill, moves: thornsMoves,
};
