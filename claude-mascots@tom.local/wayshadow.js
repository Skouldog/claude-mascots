// SPDX-License-Identifier: GPL-3.0-or-later

/* The shadow king: his way (see ways.js for what a way consists of). It is older
 * than the others, and all of it is in files of its own:
 *
 *   Two ravens come (wing.js). One turns into the helper (change.js), the other
 *   one sits down on its arm. Vines hold it (bound.js). When its work is done
 *   they crush it (crush.js), and its raven waits on a branch (branch.js).
 */
import {BRANCH, branchTop, drawBranch, seats} from './branch.js';
import {CHANGE} from './change.js';
import {CRUSH} from './crush.js';
import {SHADOW_BIRD} from './ravens.js';
import {planWing} from './wing.js';

// How far to each side of a raven's feet it can be clicked, and where its name
// begins.
const PERCH = 9;
// So long the branch is with many of them: they sit above each other.
const FULL = 130;

export const SHADOW = {
    ravens: true,
    // (That is where its body is; `to` is where its feet are.)
    lands: [CHANGE.lands[0], CHANGE.lands[1] + 4],
    plan: (from, to, kind, more) => planWing(SHADOW_BIRD, from, to, kind, more),
    come: CHANGE,
    die: {...CRUSH, free: CRUSH.sunk, leaves: Infinity},
    place: {
        row: BRANCH.row, wide: BRANCH.raven, closeOf: () => BRANCH.close, hit: PERCH, name: PERCH, full: () => FULL,
        seats(count, names) {
            const {list, reach, width} = seats(count, names);
            return {list: list.map(({x, limb}) => ({x, y: branchTop(x, limb, reach[limb]), above: limb === 1})), reach, width};
        },
    },
    drawPlace: drawBranch,
};
