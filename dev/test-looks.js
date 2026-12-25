/* Draws every look in everything it does, and checks what must always be so:
 * nothing is painted where there is no room for it, every spot has a colour,
 * and one can see what Claude does: a mascot moves more while Claude works
 * than while it rests, and it hops when it needs you. From the rare ones on,
 * what it wears or holds works along. The kings have places of their own in the
 * title bar, where the same is true.
 *
 *   gjs -m dev/test-looks.js [-v] [NAME...]
 *
 * -v shows how much each look moves: pixels that change in a step (110 ms).
 */
import System from 'system';

import {
    CHAT_COLORS, FRAMES, MASCOT_COLORS, PROPS, bodyLeft, canvasSize, spriteGrid, spriteParts,
} from '../claude-mascots@tom.local/sprites.js';
import {SKILLS, TIERS, whoCan} from '../claude-mascots@tom.local/chests.js';
import {GEAR} from '../claude-mascots@tom.local/gear.js';
import {KINGS} from '../claude-mascots@tom.local/court.js';
import {KING_PLACES} from '../claude-mascots@tom.local/kingplaces.js';
import {LEVELS} from '../claude-mascots@tom.local/levels.js';
import {SHOTS} from '../claude-mascots@tom.local/extras.js';
import {OWN_PLACES} from '../claude-mascots@tom.local/ownplaces.js';
import {Sheet} from '../claude-mascots@tom.local/placekit.js';
import {
    HEIGHT, PLACES, cutOf, drawMoves, drawPlace, homeOf, isBusy, isLively, isRoyal,
} from '../claude-mascots@tom.local/places.js';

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
// Claude works, but the arms are still: only what it wears, or holds, moves.
DOES.gear = n => ({...DOES.works(n), frame: 'workA'});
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
// What works along with it stays in its own room: it is not cut off at the
// top, and does not reach over the name next to it. It holds still as soon as
// Claude does, or while the mascot has something else to do.
for (const name of Object.keys(GEAR).filter(look => names.includes(look))) {
    const design = {prop: name, accent: null};
    const {width} = canvasSize(design);
    const cut = new Set();
    for (let n = 0; n < 4 * STEPS; n++) {
        // (Pushed down a little, so that what is too high can be seen.)
        for (const [x, y, w,, , alpha] of spriteParts({...poseAt('works', n), lift: -8}, MASCOT_COLORS, design)) {
            if (alpha > 0.02 && (y < 8 || x < 0 || x + w > width))
                cut.add(`${x - bodyLeft(design)},${y - 8}`);
        }
    }
    if (cut.size)
        fail(`${name}: no room at ${[...cut].slice(0, 6).join(' ')}`);
    for (const pose of [{frame: 'walkA', lift: 1}, {frame: 'armsUp', lift: 2, kills: true}, {frame: 'stand'}]) {
        const [idle, busy] = [false, true].map(works =>
            JSON.stringify(spriteParts({...poseAt('rests', 5), ...pose, busy: works}, MASCOT_COLORS, design)));
        if (idle !== busy)
            fail(`${name}: it does not hold still (${pose.frame})`);
    }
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
    for (const name of Object.keys(TIERS).flatMap(tier => whoCan('gear', tier))) {
        const [rests, works] = ['rests', 'gear'].map(what => moves({prop: name, accent: null}, what));
        if (args.includes('-v'))
            print(`${name.padEnd(26)} gear at rest ${rests.toFixed(1).padStart(6)}   at work ${works.toFixed(1).padStart(6)}`);
        // (Sleeves go up and down with the arms, which are still here.)
        if (!PROPS[name].guards && (works < 2 * rests || works < rests + 2.5))
            fail(`${name}: what it wears hardly works along (${works.toFixed(1)}, and ${rests.toFixed(1)} at rest)`);
    }
    for (const skill of Object.values(SKILLS)) {
        for (const name of skill.looks ?? []) {
            if (!PROPS[name]?.tier)
                fail(`${name} is in no chest`);
        }
    }
}
// The places of the kings in the title bar.
const NARROW = 60;          // there must be a part of them that is not wider
const REST = 0;
const WORK = 1;
// What is painted, as {y * width + x: colour}. It must stay in its own room.
function painted(name, width, draw) {
    const spots = new Map();
    let colour = null;
    let boxes = [];
    draw({
        setAntialias() {},
        setSourceRGBA(...rgba) {
            if (!rgba.every(v => v >= 0 && v <= 1))
                fail(`${name}: no colour: ${rgba}`);
            colour = rgba;
        },
        rectangle(...box) {
            boxes.push(box);
        },
        fill() {
            for (const [x, y, w, h] of boxes) {
                if (!(x >= 0 && y >= 0 && x + w <= width && y + h <= HEIGHT))
                    fail(`${name}: no room for ${[x, y, w, h]}`);
                for (let i = x; i < x + w; i++) {
                    if (spots.has(y * width + i))
                        fail(`${name}: painted twice at ${i},${y}`);
                    spots.set(y * width + i, colour);
                }
            }
            boxes = [];
        },
    });
    return spots;
}
const others = (a, b) => [...new Set([...a.keys(), ...b.keys()])]
    .filter(at => [0, 1, 2].some(k => Math.abs((a.get(at)?.[k] ?? 0) * (a.get(at)?.[3] ?? 0) - (b.get(at)?.[k] ?? 0) * (b.get(at)?.[3] ?? 0)) > 0.08)).length;

for (const name of Object.keys(KING_PLACES).filter(king => names.includes(king))) {
    if (!KINGS.includes(name) || PLACES[name] || OWN_PLACES[name])
        fail(`${name}: it is no king, or lives in two places`);
    const design = {prop: name, accent: null, place: 'tree'};
    const {width, at, up = 0} = KING_PLACES[name];
    for (const cut of [null, cutOf(name, design, NARROW)]) {
        const wide = cut?.width ?? width;
        const from = cut?.from ?? 0;
        // (All of him is in it.)
        const left = at - bodyLeft(design) - from;
        if (left < 0 || left + canvasSize(design).width > wide)
            fail(`${name}: he does not fit into ${wide} pixels (${left} to ${left + canvasSize(design).width})`);
        for (let age = 0; age < 5; age++) {
            if (!isLively(name, age))
                fail(`${name}: nothing goes on there at the age of ${age}`);
            for (const light of [false, true]) {
                if (painted(name, wide, cr => drawPlace(cr, 1, name, age, null, {cut, light, used: 0})).size < 100)
                    fail(`${name}: there is nearly nothing at the age of ${age}`);
            }
            const [rests, works] = [REST, WORK].map(busy => {
                let last = null;
                let sum = 0;
                for (let n = 0; n < STEPS; n++) {
                    // (At rest it goes half as fast, see titlebar.js.)
                    const time = 100 + (busy ? n : Math.floor(n / 2));
                    const now = painted(name, wide, cr => drawMoves(cr, 1, name, age, null, time, cut, busy));
                    sum += last ? others(last, now) : 0;
                    last = now;
                }
                return sum / (STEPS - 1);
            });
            if (args.includes('-v') && !cut)
                print(`${`${name}, age ${age}`.padEnd(26)} place at rest ${rests.toFixed(1).padStart(6)}   at work ${works.toFixed(1).padStart(6)}`);
            if (rests <= 0 || works < rests * 1.6)
                fail(`${name}: at the age of ${age} one hardly sees that they work (${works.toFixed(1)} and ${rests.toFixed(1)})`);
        }
    }
    if (up < 0 || HEIGHT - 5 - up - canvasSize(design).height < -8)
        fail(`${name}: he stands too high`);
    if (homeOf(design) !== name || homeOf({...design, prop: null}) !== 'tree')
        fail(`${name}: he does not move in, or not out again`);
    if (!isRoyal(name) || !isBusy(name, 'watching') || isBusy(name, 'done') || isBusy('tree', 'watching'))
        fail(`${name}: his court does not work when it should`);
}
// Every king has one, and nobody else moves into it.
for (const king of KINGS.filter(name => !KING_PLACES[name]))
    fail(`${king}: he has no place`);
for (const name of names.filter(look => !KING_PLACES[look])) {
    if (isRoyal(homeOf({prop: name, accent: null, place: 'camp'})))
        fail(`${name}: it lives where a king does`);
}
// Several colours on top of each other are mixed, and what is alike is painted
// in one go.
{
    const sheet = new Sheet();
    for (const width of [5, 7, 7]) {
        sheet.clear(width);
        for (let x = 0; x < 4; x++)
            sheet.put(x, 1, [1, 0, 0], 1);
        sheet.put(1, 1, [0, 0, 1], 0.5);
        sheet.put(4, 2, [0, 1, 0], 0.5);
        const boxes = [];
        const colours = [];
        sheet.paint({setSourceRGBA: (...rgba) => colours.push(rgba.map(v => v.toFixed(1)).join()), rectangle: (...box) => boxes.push(box.join()), fill() {}}, 2);
        const wanted = '0,2,2,2 4,2,4,2 2,2,2,2 8,4,2,2 / 1.0,0.0,0.0,1.0 0.5,0.0,0.5,1.0 0.0,1.0,0.0,0.5';
        const found = `${boxes.join(' ')} / ${colours.join(' ')}`;
        if (found !== wanted)
            fail(`the sheet paints ${found}`);
    }
}
print(failed ? `\n${failed} checks failed.` : `\nAll checks passed: ${names.length} looks.`);
System.exit(failed ? 1 : 0);
