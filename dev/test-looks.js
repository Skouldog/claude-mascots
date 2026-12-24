/* Draws every look in everything it does, and checks what must always be so:
 * nothing is painted where there is no room for it, every spot has a colour,
 * and one can see what Claude does: a mascot moves more while Claude works
 * than while it rests, and it hops when it needs you.
 *
 *   gjs -m dev/test-looks.js [-v] [NAME...]
 *
 * -v shows how much each look moves: pixels that change in a step (110 ms).
 */
import System from 'system';

import {
    CHAT_COLORS, FRAMES, MASCOT_COLORS, PROPS, bodyLeft, canvasSize, spriteGrid, spriteParts,
} from '../claude-mascots@tom.local/sprites.js';
import {SKILLS} from '../claude-mascots@tom.local/chests.js';
import {LEVELS} from '../claude-mascots@tom.local/levels.js';
import {SHOTS} from '../claude-mascots@tom.local/extras.js';
import {OWN_PLACES} from '../claude-mascots@tom.local/ownplaces.js';

const args = System.programArgs;
const only = args.filter(arg => arg !== '-v');
const HOP = [0, 1, 3, 4, 4, 3, 1, 0, 0, 0, 0, 0];
const STEPS = 60;
const BAR = 0.075;

// What the mascots do (see advance() in extension.js), n steps after it began.
const DOES = {
    rests: n => ({frame: 'stand', held: false, freed: 200 + n}),
    done: n => ({frame: 'stand', lift: HOP[n] ?? 0, held: false, freed: n}),
    lies: n => ({frame: 'loaf', held: false, freed: 200 + n}),
    works: n => ({frame: Math.floor(n / 4) % 2 ? 'workB' : 'workA', busy: true, held: true, freed: 0,
        spin: 100 + n * 2.4, twinkle: Math.floor(n / 3) % 2 === 1}),
    calls: n => ({frame: HOP[n % 12] ? 'armsUp' : 'stand', lift: HOP[n % 12], calls: true, held: true, freed: 0}),
    walks: n => ({frame: n % 2 ? 'walkB' : 'walkA', lift: n % 2, look: 1, held: false, freed: 99}),
    strikes: () => ({frame: 'armsUp', lift: 2, look: -1, held: false, freed: 99}),
};
const poseAt = (what, n) => ({
    lift: 0, look: 0, twinkle: false, eyesClosed: n % 37 > 34, time: 100 + n, spin: 100 + n,
    busy: false, calls: false, ...DOES[what](n),
});

let failed = 0;
const fail = what => {
    failed++;
    print(`FAIL  ${what}`);
};

function seen(design, what, n) {
    const {width, height, data} = spriteGrid({...poseAt(what, n), eyesClosed: false}, MASCOT_COLORS, design);
    return Float32Array.from({length: width * height * 3}, (_, i) => {
        const at = Math.floor(i / 3) * 4;
        return data[at + i % 3] * data[at + 3] + BAR * (1 - data[at + 3]);
    });
}
function moves(design, what) {
    let last = seen(design, what, 0);
    let sum = 0;
    for (let n = 1; n < STEPS; n++) {
        const now = seen(design, what, n);
        for (let i = 0; i < now.length; i += 3) {
            if (Math.abs(now[i] - last[i]) + Math.abs(now[i + 1] - last[i + 1]) + Math.abs(now[i + 2] - last[i + 2]) > 0.15)
                sum++;
        }
        last = now;
    }
    return sum / (STEPS - 1);
}

const names = Object.keys(PROPS).filter(name => !only.length || only.includes(name));
// (A legendary look is another one with every level: see levels.js.)
for (const [name, felled] of names.flatMap(name => [0, ...LEVELS[name] ?? []].map(kills => [name, kills]))) {
    const label = felled ? `${name}, ${felled} killed` : name;
    for (const accent of [null, CHAT_COLORS.green]) {
        const design = {prop: name, accent, felled};
        const {width, height} = canvasSize(design);
        const outside = new Set();
        for (const what of Object.keys(DOES)) {
            for (const away of felled ? [false, true] : [false]) {
                try {
                    for (let n = 0; n < STEPS; n++) {
                        for (const [x, y, w, h, colour, alpha] of spriteParts(poseAt(what, n), MASCOT_COLORS, {...design, away})) {
                            if (![x, y, w, h, alpha, ...colour].every(Number.isFinite))
                                throw new Error(`not a number: ${[x, y, w, h, colour, alpha]}`);
                            if ((PROPS[name].costume || PROPS[name].grown) && (x < -1 || x + w > width + 1) && alpha > 0.7)
                                outside.add(`${what} ${x - bodyLeft(design)}`);
                            if (y + h > height)
                                throw new Error(`below the picture: ${y + h}`);
                        }
                    }
                } catch (e) {
                    fail(`${label}, ${what}: ${e.message}`);
                }
            }
        }
        if (outside.size && !accent)
            fail(`${label}: no room for ${[...outside].slice(0, 6).join(', ')}`);
    }
    // (Every picture of the body there is, also with a raven on its arm.)
    for (const frame of Object.keys(FRAMES))
        spriteGrid({...poseAt('works', 5), frame}, MASCOT_COLORS, {prop: name, accent: null, felled, raven: 'here', lord: 'shadowKing'});

    const [rests, works, calls] = ['rests', 'works', 'calls'].map(what => moves({prop: name, accent: null, felled}, what));
    if (args.includes('-v'))
        print(`${label.padEnd(26)} rests ${rests.toFixed(1).padStart(6)}   works ${works.toFixed(1).padStart(6)}   calls ${calls.toFixed(1).padStart(6)}`);
    if (works < rests * 1.6 || works < rests + 4)
        fail(`${label}: at work it hardly moves more than at rest (${works.toFixed(1)} and ${rests.toFixed(1)})`);
    // (It hops, which nothing else does.)
    if (calls < rests + 20)
        fail(`${label}: it hardly moves more when it needs you than at rest (${calls.toFixed(1)} and ${rests.toFixed(1)})`);
}
// The levels: few kills are enough, and each can be seen.
for (const [name, kills] of Object.entries(LEVELS).filter(([name]) => names.includes(name))) {
    if (kills[0] > 2 || kills.at(-1) > 5 || kills.some((n, i) => n <= (kills[i - 1] ?? 0)))
        fail(`${name}: its levels are ${kills}`);
    const pictures = [0, ...kills].map(felled => {
        const design = {prop: name, accent: null, felled};
        const left = bodyLeft(design);
        const spots = new Map();
        const {width, height, data} = spriteGrid({...poseAt('rests', 0), eyesClosed: false}, MASCOT_COLORS, design);
        for (let i = 0; i < width * height; i++)
            spots.set(`${i % width - left}/${Math.floor(i / width)}`, [...data.slice(i * 4, i * 4 + 4)].map(v => v.toFixed(2)).join());
        return spots;
    });
    for (let i = 1; i < pictures.length; i++) {
        const others = [...pictures[i]].filter(([at, colour]) => (pictures[i - 1].get(at) ?? '0.00,0.00,0.00,0.00') !== colour).length;
        if (others < 30)
            fail(`${name}: level ${i} looks nearly like the one before (${others} pixels)`);
    }
}
// What the settings say about the tiers (see SKILLS in chests.js) is true.
if (!only.length) {
    const kinds = Object.values(SHOTS);
    for (const [name, prop] of Object.entries(PROPS).filter(([, {tier}]) => tier)) {
        const says = SKILLS.kill.looks.includes(name);
        const own = Boolean(SHOTS[name]) && kinds.filter(kind => kind === SHOTS[name]).length === 1;
        const meant = ['epic', 'legendary'].includes(prop.tier);
        if (meant && says !== own)
            fail(`${name}: the settings say it has ${says ? 'a' : 'no'} kill of its own`);
        if ((prop.tier === SKILLS.change.from) !== Boolean(LEVELS[name]))
            fail(`${name}: the settings are wrong about what kills change`);
        if ((prop.tier === SKILLS.place.from) !== Boolean(OWN_PLACES[name]))
            fail(`${name}: the settings are wrong about its place`);
    }
    for (const skill of Object.values(SKILLS)) {
        for (const name of skill.looks ?? []) {
            if (!PROPS[name]?.tier)
                fail(`${name} is in no chest`);
        }
    }
}
print(failed ? `\n${failed} checks failed.` : `\nAll checks passed: ${names.length} looks.`);
System.exit(failed ? 1 : 0);
