/* Draws how the mascots come and go, step by step, into one big picture, so
 * the art in effects.js and sprites.js can be checked without the top bar.
 *
 *   gjs -m dev/preview-effects.js [FILE.png]   (default: a file in /tmp)
 *
 * One row each: the dot that whirls and grows into a mascot (and its hop),
 * the portal with the mascot that unwinds out of it, the burst, a mascot
 * that gets bloodier with every burst next to it, the blood that drips off
 * it, the magic orb (while Claude waits and while it works), the halo and
 * the other new looks, and the coin. Then the extras: everything that can
 * stand on the battlefield, a grave that rises, a battlefield after a long
 * day, every shot from afar, and the ball and chain. (What moves all the
 * time, like the weather, is shown by dev/preview-motion.js.)
 */
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';

import {
    BLOOD_FULL, BODY, CHAT_COLORS, COIN_STEPS, MASCOT_COLORS, UNBORN,
    addBlood, canvasSize, drawCoin, drawSprite, landingPose, spriteGrid,
} from '../claude-mascots@tom.local/sprites.js';
import {
    BURST, DOT, PORTAL, drawBurst, drawDot, drawEmerging, drawPortal, makeBurst,
} from '../claude-mascots@tom.local/effects.js';
import {
    CHAIN, SHOT_HITS, drawChain, drawShot, makeShot, shotStart,
} from '../claude-mascots@tom.local/extras.js';
import {RELICS, drawRelic, isFar, makeRelic, relicSize} from '../claude-mascots@tom.local/graves.js';

const ZOOM = 4;
const PAD = 10;
const BAR = [0.075, 0.075, 0.075];
const STILL = {frame: 'stand', lift: 0};
const out = System.programArgs[0] ??
    GLib.build_filenamev([GLib.get_tmp_dir(), 'claude-mascots-effects.png']);

const size = canvasSize({prop: null});
const tileWidth = (2 * BURST.reach + BODY.width) * ZOOM;
const tileHeight = (size.height + 8) * ZOOM;
const perRow = 8;

// The dot: every 50 milliseconds until the mascot is whole, then its hop.
const dotTimes = [];
for (let t = 0; t < DOT.seconds; t += 0.05)
    dotTimes.push(t);
const hopSteps = [];
for (let n = 0; landingPose(n); n++)
    hopSteps.push(n);
const portalTimes = [0.05, 0.12, 0.2, 0.3, 0.45, 0.6, 0.66, 0.72, 0.78, 0.84,
    0.9, 0.96, 1.02, 1.1, 1.18, 1.26, 1.4, 1.65, 1.76, 1.85];
const burstTimes = [0.03, 0.1, 0.16, 0.24, 0.34, 0.46, 0.6, 0.8, 1.4, 1.9, 2.1, 2.25];
const dripSteps = [0, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25];
const orbSteps = 16;
const FIELD = 300;      // how long the piece of the bar with the graves is

// What the new looks are shown doing: [look, picture, how far off the
// ground, step, colour of the chat].
const looks = [
    ['halo', 'stand', 0, 0, null], ['halo', 'stand', 0, 3, null], ['halo', 'stand', 0, 6, null],
    ['halo', 'stand', 0, 9, null], ['halo', 'workA', 0, 12, null], ['halo', 'armsUp', 4, 15, null],
    ['halo', 'loaf', 0, 18, null], ['halo', 'stand', 0, 4, 'blue'],
    ['sunCrown', 'stand', 0, 0, null], ['sunCrown', 'workA', 0, 0, null, true],
    ['sunCrown', 'stand', 0, 0, 'cyan'], ['pistol', 'stand', 0, 0, null],
    ['pistol', 'armsUp', 2, 0, null], ['pistol', 'loaf', 0, 0, 'green'],
    ['whip', 'stand', 0, 0, null], ['whip', 'armsUp', 2, 0, 'red'],
];

const rows = [
    ['dot', dotTimes.length + hopSteps.length, 52 * ZOOM],
    ['portal', portalTimes.length, 52 * ZOOM],
    ['burst', burstTimes.length, tileWidth],
    ['blood', (BLOOD_FULL + 1) * 2 + 6, 36 * ZOOM],
    ['drips', dripSteps.length, 36 * ZOOM],
    ['orb', orbSteps, 36 * ZOOM],
    ['orb busy', orbSteps, 36 * ZOOM],
    ['orb more', 8, 36 * ZOOM],
    ['looks', looks.length, 36 * ZOOM],
    ['coin', 8, 36 * ZOOM],
    ['relics', 2 * Object.keys(RELICS).length, 64 * ZOOM],
    ['rising', 8, 36 * ZOOM],
    ['field', 4, FIELD * ZOOM],
    ['arrow', 8, tileWidth],
    ['fireball', 8, tileWidth],
    ['bullets', 8, tileWidth],
    ['whip', 8, tileWidth],
    ['laser', 8, tileWidth],
    ['plasma', 8, tileWidth],
    ['smite', 8, tileWidth],
    ['lightning', 8, tileWidth],
    ['orb shot', 8, tileWidth],
    ['chain', 16, 64 * ZOOM],
];

// The shots: who shoots, and at which moments to look (0: it starts to take
// aim, 1: it leaves, 2: it hits, 3: all is over).
const shooters = {
    arrow: 'bow', fireball: 'staff', bullets: 'pistol', whip: 'whip', laser: 'darkHelmet',
    plasma: 'potion', smite: 'halo', lightning: 'wizardHat', 'orb shot': 'orb',
};
const shotMoments = [0.5, 0.96, 1.3, 1.75, 2.02, 2.12, 2.3, 2.6];

// A battlefield with so many graves, spread like in the top bar: each of
// them where there is the most room, of a few spots picked by chance.
function battlefield(count, length) {
    const relics = [];
    for (let n = 0; n < count; n++) {
        const relic = makeRelic(null, n % 4 === 0 ? CHAT_COLORS.blue : null);
        const edge = relicSize(relic).width / 2 + 1;
        let mostRoom = -Infinity;
        for (let tries = 0; tries < 24; tries++) {
            const x = edge + Math.random() * (length - 2 * edge);
            const gaps = relics.map(other => [isFar(other) === isFar(relic),
                Math.abs(other.x - x) - (relicSize(relic).width + relicSize(other).width) / 2]);
            const room = Math.min(length, ...gaps.map(([, gap]) => gap));
            if (gaps.every(([same, gap]) => !same || gap >= 2) && room > mostRoom) {
                relic.x = x;
                mostRoom = room;
            }
        }
        if (relic.x !== undefined)
            relics.push(relic);
    }
    // What is far away first, so what is near stands in front.
    return relics.sort((a, b) => isFar(b) - isFar(a));
}
const fields = [6, 14, 26, 45].map(count => battlefield(count, FIELD));

// The chain: [level, where the ball is, lift, lying, bump, pose of the mascot].
const chains = [
    [1, CHAIN.rest[1], 0, false, 0, 'stand'],
    [2, CHAIN.rest[2], 0, false, 0, 'stand'],
    [1, CHAIN.rest[1], 0, true, 0, 'loaf'],
    [2, CHAIN.rest[2], 0, true, 0, 'loaf'],
    [2, CHAIN.rest[2], 4, false, 0, 'armsUp'],
    [1, -8, 1, false, 0, 'walkB'],
    [2, -8, 0, false, 0, 'walkA'],
    [2, -8, 1, false, 1, 'walkB'],
    [2, 2, 0, false, 0, 'walkA'],
    [2, 10, 1, false, 0, 'walkB'],
    [2, 14, 0, false, 0, 'walkA'],
    [2, 24, 1, false, 0, 'walkB'],
    [2, 30, 0, false, 1, 'walkA'],
    [1, 30, 1, false, 0, 'walkB'],
    [2, 30, 0, false, 0, 'workA'],
    [1, 6, 0, false, 0, 'stand'],
];
const width = 80 + Math.max(...rows.map(([, n, w]) => Math.min(n, perRow) * (w + PAD)));
const lines = rows.reduce((sum, [, n]) => sum + Math.ceil(n / perRow), 0);

const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, width,
    lines * (tileHeight + PAD) + PAD);
const cr = new Cairo.Context(surface);
cr.setSourceRGB(...BAR);
cr.paint();
cr.selectFontFace('sans-serif', Cairo.FontSlant.NORMAL, Cairo.FontWeight.NORMAL);
cr.setFontSize(13);

const burst = makeBurst(STILL, MASCOT_COLORS);
const left = {prop: 'sword', accent: null};
const right = {prop: 'crown', accent: null};
const orb = {prop: 'orb', accent: null};

// A mascot next to which so many others have burst.
function bloody(design, side, kills) {
    const copy = {...design, blood: [], kills: 0};
    for (let k = 0; k < kills; k++)
        addBlood(copy, side);
    return copy;
}
const bathed = bloody({prop: 'wizardHat', accent: null}, 1, BLOOD_FULL);

let line = 0;
function tile(row, i, tileW, label, paint) {
    const x = 80 + (i % perRow) * (tileW + PAD);
    const y = PAD + (line + Math.floor(i / perRow)) * (tileHeight + PAD);
    cr.save();
    cr.translate(x, y);
    cr.rectangle(0, 0, tileW, tileHeight);
    cr.clip();
    cr.setSourceRGB(0.11, 0.11, 0.11);
    cr.paint();
    paint(tileW);
    cr.restore();
    cr.setSourceRGB(0.7, 0.7, 0.7);
    cr.moveTo(x + 2, y + 12);
    cr.showText(label);
    if (i === 0) {
        cr.moveTo(8, y + tileHeight / 2);
        cr.showText(row);
    }
}

function mascot(tileW, pose, design) {
    const s = canvasSize(design);
    cr.save();
    cr.translate((tileW - BODY.width * ZOOM) / 2, 4 * ZOOM);
    drawSprite(cr, s.width * ZOOM, s.height * ZOOM, pose, MASCOT_COLORS, design);
    cr.restore();
}

for (const [name, count, tileW] of rows) {
    for (let i = 0; i < count; i++) {
        if (name === 'dot') {
            const design = i % 2 ? right : orb;
            if (i < dotTimes.length) {
                const t = dotTimes[i];
                tile(name, i, tileW, t.toFixed(2), w =>
                    drawDot(cr, spriteGrid(UNBORN, MASCOT_COLORS, design), MASCOT_COLORS.body,
                        (w - BODY.width * ZOOM) / 2, 4 * ZOOM, ZOOM, t));
            } else {
                const n = hopSteps[i - dotTimes.length];
                tile(name, i, tileW, `hop ${n}`, w => mascot(w, landingPose(n), right));
            }
        } else if (name === 'portal') {
            const t = portalTimes[i];
            // (The second half of them in the colour of a chat.)
            const accent = i >= 10 ? CHAT_COLORS.cyan : null;
            tile(name, i, tileW, t.toFixed(2), w => {
                drawPortal(cr, w / 2, (4 + BODY.ground) * ZOOM, ZOOM, t, accent);
                const p = (t - PORTAL.stepOutAt) / PORTAL.stepOutFor;
                // Like in the top bar: the portal paints the mascot until
                // it is out, then the mascot itself is there.
                const design = i % 2 ? right : orb;
                if (p >= 1) {
                    mascot(w, STILL, design);
                } else if (p > 0) {
                    drawEmerging(cr, spriteGrid(STILL, MASCOT_COLORS, design),
                        (w - BODY.width * ZOOM) / 2, 4 * ZOOM, ZOOM, p);
                }
            });
        } else if (name === 'burst') {
            const t = burstTimes[i];
            tile(name, i, tileW, t.toFixed(2), w =>
                drawBurst(cr, burst, (w - BODY.width * ZOOM) / 2, 4 * ZOOM, ZOOM, t));
        } else if (name === 'blood') {
            // First from the right, then from the left, then while it works
            // and hops, and while it lies down (with a little and with all
            // of it).
            const steps = BLOOD_FULL + 1;
            let design;
            let pose = {...STILL, time: 5};
            let label;
            if (i < 2 * steps) {
                design = bloody(i < steps ? left : right, i < steps ? 1 : -1, i % steps);
                label = `${i % steps}x`;
            } else {
                const frames = ['workA', 'workB', 'armsUp', 'walkA', 'loaf', 'loaf'];
                design = bloody({prop: ['staff', 'halo', 'orb', 'shield', 'sword', 'crown'][i - 2 * steps],
                    accent: null}, 1, i - 2 * steps === 4 ? 3 : BLOOD_FULL);
                pose = {frame: frames[i - 2 * steps], lift: i - 2 * steps === 2 ? 4 : 0, time: 8};
                label = pose.frame;
            }
            tile(name, i, tileW, label, w => mascot(w, pose, design));
        } else if (name === 'drips') {
            const time = dripSteps[i];
            tile(name, i, tileW, String(time), w => mascot(w, {...STILL, time}, bathed));
        } else if (name === 'relics') {
            // Each of them, then each from the other side in another colour.
            const kinds = Object.keys(RELICS);
            const kind = kinds[i % kinds.length];
            const flipped = i >= kinds.length;
            const colours = [[0.62, 0.24, 0.25], [0.26, 0.38, 0.64], [0.30, 0.50, 0.31]];
            const relic = {kind, flipped, colour: colours[(i + (flipped ? 1 : 0)) % colours.length]};
            tile(name, i, tileW, kind, w => {
                // A mascot next to it, to see how big it is.
                cr.save();
                cr.translate(3 * ZOOM, 4 * ZOOM);
                drawSprite(cr, size.width * ZOOM, size.height * ZOOM, STILL, MASCOT_COLORS);
                cr.restore();
                drawRelic(cr, relic, w - 18 * ZOOM, (4 + BODY.ground + 1) * ZOOM, ZOOM);
            });
        } else if (name === 'rising') {
            const relic = {kind: i % 2 ? 'banner' : 'sword', flipped: false, colour: [0.58, 0.12, 0.14]};
            const risen = (Math.floor(i / 2) + 1) / 4;
            tile(name, i, tileW, risen.toFixed(2), w =>
                drawRelic(cr, relic, w / 2, (4 + BODY.ground + 1) * ZOOM, ZOOM, risen));
        } else if (name === 'field') {
            // What is left after a day, a long day and a very long one, with
            // two mascots that are still there.
            const relics = fields[i];
            const label = `${relics.length} graves`;
            tile(name, i, tileW, label, w => {
                const ground = (4 + BODY.ground + 2) * ZOOM;
                for (const relic of relics)
                    drawRelic(cr, relic, relic.x * ZOOM, ground - ZOOM, ZOOM);
                [[0.2, 'crown', 'stand'], [0.62, 'orb', 'workA']].forEach(([at, prop, frame]) => {
                    const design = {prop, accent: null};
                    const s = canvasSize(design);
                    cr.save();
                    cr.translate(Math.round(w * at), 4 * ZOOM);
                    drawSprite(cr, s.width * ZOOM, s.height * ZOOM, {frame, lift: 0, time: 7, spin: 7},
                        MASCOT_COLORS, design);
                    cr.restore();
                });
            });
        } else if (name === 'looks') {
            const [prop, frame, lift, time, colour, twinkle] = looks[i];
            const design = {prop, accent: CHAT_COLORS[colour] ?? null};
            tile(name, i, tileW, `${prop} ${time || ''}`, w =>
                mascot(w, {frame, lift, time, twinkle}, design));
        } else if (name === 'coin') {
            const step = Math.round(i * COIN_STEPS / 8);
            tile(name, i, tileW, String(step), w => drawCoin(cr, w / 2, 18 * ZOOM,
                2 * ZOOM, step));
        } else if (shooters[name]) {
            const prop = shooters[name];
            const design = {prop, accent: i >= 4 && name !== 'orb shot' ? CHAT_COLORS.purple : null};
            const way = i % 2 ? -1 : 1;
            tile(name, i, tileW, '', w => {
                // The one that shoots and the one that is hit, 100 pixels apart.
                const xs = way > 0 ? [8, 108] : [108, 8];
                const [startX, startY] = shotStart(prop);
                const shot = makeShot(prop,
                    [xs[0] + (way > 0 ? startX : BODY.width - startX), startY],
                    [xs[1] + SHOT_HITS[0], SHOT_HITS[1]], design.accent);
                const moment = shotMoments[i];
                let t;
                if (moment <= 1)
                    t = moment * shot.flies;
                else if (moment <= 2)
                    t = shot.flies + (moment - 1) * (shot.hits - shot.flies);
                else
                    t = shot.hits + (moment - 2) * (shot.seconds - shot.hits);
                const away = Boolean(shot.gone) && t >= shot.gone[0] && t < shot.gone[1];
                const aiming = t < shot.lowers;
                cr.save();
                cr.translate(0, 4 * ZOOM);
                [[xs[0], aiming ? {frame: 'armsUp', lift: 2, look: 1} : {...STILL, look: 0},
                    {...design, away}, aiming && way < 0],
                [xs[1], {frame: t >= shot.flies ? 'armsUp' : 'stand', lift: 0, look: -way},
                    {prop: 'crown', accent: null}, false]].forEach(([x, pose, d, mirrored]) => {
                    if (x === xs[1] && t >= shot.hits)
                        return;     // it has burst
                    const s = canvasSize(d);
                    cr.save();
                    // (One that shoots to the left is mirrored: its body
                    // stays where it is.)
                    cr.translate((mirrored ? x + BODY.width : x) * ZOOM, 0);
                    cr.scale(mirrored ? -1 : 1, 1);
                    drawSprite(cr, s.width * ZOOM, s.height * ZOOM, pose, MASCOT_COLORS, d);
                    cr.restore();
                });
                drawShot(cr, shot, ZOOM, t);
                cr.restore();
                cr.setSourceRGB(0.7, 0.7, 0.7);
                cr.moveTo(w / 2 - 30, 12);
                cr.showText(`${t.toFixed(2)} s`);
            });
        } else if (name === 'chain') {
            const [level, at, lift, lying, bump, frame] = chains[i];
            tile(name, i, tileW, `${level === 2 ? 'ball' : 'chain'} ${at}`, w => {
                const left = (w - BODY.width * ZOOM) / 2;
                cr.save();
                cr.translate(left, 4 * ZOOM);
                const design = {prop: i % 3 === 2 ? 'staff' : 'crown', accent: null};
                const s = canvasSize(design);
                drawSprite(cr, s.width * ZOOM, s.height * ZOOM, {frame, lift}, MASCOT_COLORS, design);
                cr.translate(-CHAIN.room * ZOOM, 0);
                drawChain(cr, ZOOM, {level, at, lift, lying, bump});
                cr.restore();
            });
        } else if (name === 'orb more') {
            const colours = [null, 'red', 'blue', 'purple', 'yellow', 'cyan', 'pink', 'orange'];
            const design = {prop: 'orb', accent: CHAT_COLORS[colours[i]] ?? null};
            const frames = ['stand', 'workA', 'workB', 'armsUp', 'walkA', 'stand', 'stand', 'stand'];
            tile(name, i, tileW, `${colours[i] ?? 'plain'} ${frames[i]}`, w =>
                mascot(w, {frame: frames[i], lift: i === 3 ? 4 : 0, time: 3 * i}, design));
        } else {
            const busy = name === 'orb busy';
            const time = i * 2;
            tile(name, i, tileW, String(time), w =>
                mascot(w, {...STILL, time, spin: busy ? time * 2 : time, busy}, orb));
        }
    }
    line += Math.ceil(count / perRow);
}

cr.$dispose();
surface.writeToPNG(out);
print(out);
