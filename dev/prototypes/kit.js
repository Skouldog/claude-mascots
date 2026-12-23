/* What the prototypes in this folder share: a piece of the top bar, and
 * mascots in it. All sizes are in pixels of a 100 % screen; make.js draws
 * them twice as big, like a 200 % screen.
 *
 * A scene is {width, height, seconds, fps, draw(cr, t)}. It is played again
 * and again, so it should end the way it begins, or on a short rest.
 */
import Cairo from 'cairo';

import {BURST, drawBurst, makeBurst} from '../../claude-mascots@tom.local/effects.js';
import {
    BODY, MASCOT_COLORS, addBlood, bodyLeft, canvasSize, drawSprite,
} from '../../claude-mascots@tom.local/sprites.js';

export const BAR_HEIGHT = 32;           // the top bar; nothing is seen outside it
export const FLOOR = 28;                // the bottom edge of a mascot's picture
export const GROUND = FLOOR - 2;        // the row its feet stand on
export const TOP = FLOOR - 28;          // the top edge of a mascot's picture
export const TICKS = 1000 / 110;        // the mascots move so many times a second
export const FILM_FPS = 30;             // effects are played at this speed

// Chance that is always the same: () => 0 to 1.
export function dice(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Paints a mascot whose body begins at x. `mirrored`: turned to the left.
export function drawMascot(cr, x, pose, design, mirrored = false) {
    const size = canvasSize(design);
    const left = bodyLeft(design);
    cr.save();
    cr.translate(mirrored ? x + BODY.width + left : x - left, FLOOR - size.height);
    cr.scale(mirrored ? -1 : 1, 1);
    drawSprite(cr, size.width, size.height, pose, MASCOT_COLORS, design);
    cr.restore();
}

// What a mascot does at tick n (t * TICKS): it works, or it stands.
export function poseAt(n, working = false) {
    n = Math.floor(n);
    return {
        frame: working ? (Math.floor(n / 4) % 2 ? 'workB' : 'workA') : 'stand',
        lift: 0,
        eyesClosed: n % 37 > 34,
        look: 0,
        twinkle: working && Math.floor(n / 3) % 2 === 1,
        time: n,
        spin: working ? n * 2.4 : n,
        busy: working,
    };
}
export const walkPose = n => ({...poseAt(n), frame: Math.floor(n) % 2 ? 'walkB' : 'walkA', look: 1});
export const SCARED = {frame: 'armsUp', lift: 0, look: -1};
export const AIMING = {frame: 'armsUp', lift: 2, look: 1};

// A design with the blood of so many kills on it.
export function bloodied(design, kills, side = 1, seed = 3) {
    const result = {...design};
    const chance = Math.random;
    Math.random = dice(seed);
    for (let i = 0; i < kills; i++)
        addBlood(result, side);
    Math.random = chance;
    return result;
}

// The usual end of a mascot: it bursts. {seconds, draw(cr, x, t)}
export function burstOf(pose = SCARED, flash = true) {
    const burst = makeBurst({frame: pose.frame, lift: 0}, MASCOT_COLORS, flash);
    return {
        seconds: BURST.seconds,
        draw(cr, x, t) {
            if (t >= 0 && t < BURST.seconds)
                drawBurst(cr, burst, x, TOP, 1, t);
        },
    };
}

// One pixel (or a block of them), on whole pixels. colour: [r, g, b].
export function dot(cr, colour, x, y, w = 1, h = 1, alpha = 1) {
    cr.setAntialias(Cairo.Antialias.NONE);
    cr.setSourceRGBA(colour[0], colour[1], colour[2], alpha);
    cr.rectangle(Math.round(x), Math.round(y), w, h);
    cr.fill();
}

// A picture made of letters, its top left corner at x, y.
// colours: letter -> [r, g, b] or [r, g, b, alpha]
export function drawArt(cr, art, colours, x, y, {mirrored = false, alpha = 1} = {}) {
    art.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            const colour = colours[row[c]];
            if (colour) {
                dot(cr, colour, x + (mirrored ? row.length - 1 - c : c), y + r, 1, 1,
                    (colour[3] ?? 1) * alpha);
            }
        }
    });
}

// One look in everything a mascot does: it stands, works, walks, hops, and
// lies on the floor.
export function poses(design, seconds = 12) {
    const wide = canvasSize(design).width + 10;
    const does = [
        n => poseAt(n),
        n => poseAt(n, true),
        n => ({...walkPose(n), lift: n % 2}),
        n => {
            const lift = [2, 4, 5, 4, 2, 0, 2, 3, 4, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0][n % 20];
            return {...poseAt(n), frame: lift > 0 ? 'armsUp' : 'stand', lift};
        },
        n => ({...poseAt(n), frame: 'loaf'}),
    ];
    return {
        width: 8 + wide * does.length, height: BAR_HEIGHT, seconds, fps: TICKS,
        draw(cr, t) {
            const n = Math.floor(t * TICKS + 1e-6);
            does.forEach((pose, i) =>
                drawMascot(cr, 6 + bodyLeft(design) + wide * i, pose(n), design));
        },
    };
}
