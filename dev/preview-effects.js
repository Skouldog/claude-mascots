/* Draws how the mascots come and go, step by step, into one big picture, so
 * the art in effects.js and sprites.js can be checked without the top bar.
 *
 *   gjs -m dev/preview-effects.js [FILE.png]   (default: a file in /tmp)
 *
 * One row each: the dot that whirls and grows into a mascot (and its hop),
 * the portal with the mascot that unwinds out of it, the burst, a mascot
 * that gets bloodier with every burst next to it, the blood that drips off
 * it, and the magic orb (while Claude waits and while it works).
 */
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';

import {
    BLOOD_FULL, BODY, CHAT_COLORS, MASCOT_COLORS, UNBORN,
    addBlood, canvasSize, drawSprite, landingPose, spriteGrid,
} from '../claude-mascots@tom.local/sprites.js';
import {
    BURST, DOT, PORTAL, drawBurst, drawDot, drawEmerging, drawPortal, makeBurst,
} from '../claude-mascots@tom.local/effects.js';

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
const portalTimes = [0.05, 0.12, 0.2, 0.3, 0.36, 0.42, 0.48, 0.54,
    0.6, 0.66, 0.72, 0.78, 0.84, 0.9, 0.96, 1.02, 1.1, 1.3, 1.42, 1.5];
const burstTimes = [0.03, 0.1, 0.16, 0.24, 0.34, 0.46, 0.6, 0.8, 1.4, 1.9, 2.1, 2.25];
const dripSteps = [0, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25];
const orbSteps = 16;

const rows = [
    ['dot', dotTimes.length + hopSteps.length, 52 * ZOOM],
    ['portal', portalTimes.length, 52 * ZOOM],
    ['burst', burstTimes.length, tileWidth],
    ['blood', (BLOOD_FULL + 1) * 2 + 6, 36 * ZOOM],
    ['drips', dripSteps.length, 36 * ZOOM],
    ['orb', orbSteps, 36 * ZOOM],
    ['orb busy', orbSteps, 36 * ZOOM],
    ['orb more', 8, 36 * ZOOM],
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
            tile(name, i, tileW, t.toFixed(2), w => {
                drawPortal(cr, w / 2, (4 + BODY.top + BODY.height / 2) * ZOOM, ZOOM, t);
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
