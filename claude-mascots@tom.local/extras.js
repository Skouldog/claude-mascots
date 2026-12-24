// SPDX-License-Identifier: GPL-3.0-or-later

/* The extras: more of a show, for those who want it. All but the
 * shots are switched off at first (settings window, page "Animations").
 *
 *   - Graves: what is left of a mascot that burst: a gravestone, a cross, a
 *     sword in the ground, a torn banner. They stay until you log out (see
 *     graves.js).
 *   - Weather: over a field with a few graves fog gathers, and with more it
 *     rains as well, all over the bar (see weather.js).
 *   - Shots from afar: a mascot is shot from across the bar: with an arrow,
 *     a fireball, bullets, a whip, a bolt of lightning, and more (see
 *     SHOTS). The mascot next to it only strikes it when nobody can shoot.
 *     There is no switch for this one: it comes with the bursting.
 *   - Strokes of fate: one that nobody is there to kill turns to dust (see
 *     fate.js).
 *   - Ball and chain: a mascot whose chat has grown long drags a chain, and
 *     one whose chat is very long an iron ball as well.
 *
 * This file draws the shots and the chain, like effects.js draws the
 * portal. extension.js decides when, and dev/preview-effects.js draws all
 * of it into a picture file.
 *
 * All sizes here are in pixels of a 100 % screen. `px` is how many real
 * pixels that is (2 on a 200 % screen).
 */
import Cairo from 'cairo';

import {filmFrame, filmSeconds, paintFilm} from './films.js';
import ARROW from './films/arrow.js';
import BULLET from './films/bullet.js';
import BULLETHIT from './films/bullethit.js';
import CRACK from './films/crack.js';
import EXPLOSION from './films/explosion.js';
import FIREBALL from './films/fireball.js';
import FIRECHARGE from './films/firecharge.js';
import LASER from './films/laser.js';
import LIGHTNING from './films/lightning.js';
import MUZZLE from './films/muzzle.js';
import PLASMA from './films/plasma.js';
import SMITE from './films/smite.js';
import SPARK from './films/spark.js';
import {drawBlades, planBlades} from './blades.js';
import {drawBoulders, planBoulders} from './boulders.js';
import {drawDiscus, planDiscus} from './discus.js';
import {drawFreeze, planFreeze} from './freeze.js';
import {drawSpear, planSpear} from './spear.js';
import {BODY, ORB_MIDDLE, PROPS, drawOrb} from './sprites.js';
import {drawSunlock, planSunlock} from './sunlock.js';
import {drawWhirl, planWhirl} from './whirl.js';
import {drawWings, planWings} from './wings.js';
import {drawWorm, planWorm} from './worm.js';

// Collects squares by colour and paints each colour in one go.
class Squares {
    constructor() {
        this._lists = new Map();    // colour -> [x, y, w, h, ...]
    }

    // `colour` is [r, g, b]; the same list must be given for the same colour.
    add(colour, x, y, w = 1, h = 1) {
        let list = this._lists.get(colour);
        if (!list)
            this._lists.set(colour, list = []);
        list.push(x, y, w, h);
    }

    // Everything was given in pixels of a 100 % screen, from `left`, `top`.
    paint(cr, px, left = 0, top = 0, alpha = 1) {
        cr.setAntialias(Cairo.Antialias.NONE);
        for (const [colour, list] of this._lists) {
            for (let i = 0; i < list.length; i += 4) {
                cr.rectangle(Math.round(left + list[i] * px), Math.round(top + list[i + 1] * px),
                    list[i + 2] * px, list[i + 3] * px);
            }
            cr.setSourceRGBA(...colour, alpha);
            cr.fill();
        }
    }
}

// ---- shots from afar --------------------------------------------------------

// Which look shoots what.
export const SHOTS = {
    bow: 'arrow',
    archerHat: 'arrow',
    staff: 'fireball',
    wizardHat: 'lightning',
    orb: 'orb',
    pistol: 'bullets',
    whip: 'whip',
    halo: 'discus',
    sunCrown: 'smite',
    fallenAngel: 'wings',
    samurai: 'slash',
    necroStaff: 'crush',
    demon: 'hellfire',
    zeus: 'spear',
    nomad: 'worm',
    windRose: 'whirl',
    stoneWreath: 'boulders',
    sunWheel: 'sunlock',
    goldenGates: 'blades',
    frostStag: 'freeze',
    darkHelmet: 'laser',
    potion: 'plasma',
};

/* What each kind of shot is made of. Nearly all of it are films (see
 * films.js), made from the moves and the projectiles of pixelfx.
 *   aims      how many seconds it takes aim first
 *   speed     how fast it flies, in pixels per second, and
 *   least     how many seconds it flies at least, and
 *   most      at most (if not FLIES_MOST)
 *   arc       how high it flies on its way: so much of the way, and at most
 *             so many pixels
 *   missile   the film of what flies
 *   pull      it is pulled back so many pixels while it takes aim (an arrow)
 *   volley    several of them: when each leaves, in seconds after the first
 *   charge    a film at the hand, while it takes aim
 *   muzzle    a film at the hand, from when the first one leaves
 *   hit       the film where it hits, and
 *   lead      how many seconds into that film the hit is
 *   floor     true: that film stands on the ground under the one that is
 *             hit, not in the middle of its body
 *   beam      nothing flies: this film reaches from the one that shoots
 *             to the one that is hit, all at once (a bolt of lightning, a
 *             beam of light). Its end is where it hits, and the part of it
 *             in front of that is repeated all the way back (see `repeat`
 *             in make-film.py). `lead` is when it strikes.
 *   parts     how long the parts are that it is repeated in, in pixels,
 *             from where it hits back: the first one, and then the others
 *             in turn. (Each of them twice: once mirrored, so that a bolt
 *             that winds through its picture meets itself at the seams,
 *             and once as it is. Short ones leave out what is special
 *             about the picture, so it is not seen again and again.)
 *   tint      true: it takes the colour of the chat of the one that shoots
 *   colour    the colour of its sparks, if that chat has none
 *   own       it has a picture of its own, drawn by this function (the cut
 *             of the samurai, the bones of the necromancer, the fire of the
 *             demon: see further down; the thunderbolt of Zeus: spear.js; the
 *             sandworm of the desert nomad: worm.js; the wings of the
 *             fallen angel: wings.js; the whirlwind of the wind rose:
 *             whirl.js; the rocks of the stone wreath: boulders.js; the
 *             wheel of the sun: sunlock.js; the swords of the golden gates: blades.js; the ice of
 *             the frost stag: freeze.js; the halo: discus.js)
 *   plan      this function works out the times of it
 */
const KINDS = {
    arrow: {
        aims: 0.4, speed: 620, least: 0.24, arc: [0.02, 4],
        missile: ARROW, pull: 4, hit: SPARK, lead: 0.03,
    },
    fireball: {
        aims: 0.8, speed: 430, least: 0.26, arc: [0.008, 3],
        charge: FIRECHARGE, missile: FIREBALL, hit: EXPLOSION, lead: 0, floor: true,
        tint: true,
    },
    bullets: {
        aims: 0.32, speed: 1500, least: 0.1, arc: [0, 0],
        missile: BULLET, volley: [0, 0.3, 0.6], muzzle: MUZZLE, hit: BULLETHIT, lead: 0.03,
    },
    laser: {
        aims: 0.3, speed: 900, least: 0.14, arc: [0, 0],
        missile: LASER, hit: SPARK, lead: 0.03, tint: true, colour: [1, 0.22, 0.34],
    },
    plasma: {
        aims: 0.42, speed: 460, least: 0.26, arc: [0.03, 6],
        missile: PLASMA, hit: SPARK, lead: 0.03, tint: true, colour: [0.25, 1, 0.5],
    },
    whip: {
        aims: 0.25, speed: 1400, least: 0.14, most: 0.45, arc: [0, 0],
        hit: CRACK, lead: 0.07,
    },
    smite: {beam: SMITE, parts: [16, 13, 15, 11], lead: 0.5, tint: true},
    lightning: {beam: LIGHTNING, parts: [44, 15, 19, 12, 17], lead: 0.7, tint: true},
    orb: {aims: 0.3, speed: 560, least: 0.26, arc: [0.02, 6]},
    slash: {aims: 0.4, tint: true, own: drawSlash},
    crush: {aims: 0.55, charge: FIRECHARGE, tint: true, own: drawCrush},
    hellfire: {
        aims: 0.4, speed: 480, least: 0.32, most: 1.1, arc: [0, 0],
        hit: EXPLOSION, lead: 0, floor: true, tint: true, own: drawFuse,
    },
    spear: {tint: true, plan: planSpear, own: drawSpear},
    worm: {plan: planWorm, own: drawWorm},
    wings: {tint: true, plan: planWings, own: drawWings},
    whirl: {tint: true, plan: planWhirl, own: drawWhirl},
    boulders: {tint: true, plan: planBoulders, own: drawBoulders},
    sunlock: {tint: true, plan: planSunlock, own: drawSunlock},
    blades: {tint: true, plan: planBlades, own: drawBlades},
    discus: {tint: true, plan: planDiscus, own: drawDiscus},
    freeze: {tint: true, plan: planFreeze, own: drawFreeze},
};

/* The cut of the samurai, in seconds and pixels.
 *   sweeps    its blade is across the bar this fast
 *   gleams    the line it leaves in the air is seen for so long
 *   waits     the one that was cut stands for so long, as if nothing was,
 *   slides    and then its upper half slides off for so long,
 *   far       so many pixels, before it bursts
 *   slope     how steep the cut is
 *   past      the blade goes so far past the one it cuts
 */
const SLASH = {sweeps: 0.07, gleams: 0.34, waits: 0.42, slides: 0.3, far: 5, slope: 0.5, past: 14};

/* The bones the necromancer calls, in seconds.
 *   rises     they come out of the ground for so long,
 *   waits     stand open around the other one for so long,
 *   snaps     shut on it this fast,
 *   crushes   and squeeze it for so long, until it bursts
 *   stays     they stay shut for so long after that,
 *   sinks     take so long to go back under,
 *   settles   and the ground glows for so long after that
 */
const CRUSH = {
    rises: 0.26, waits: 0.24, snaps: 0.09, crushes: 0.48, stays: 0.55, sinks: 0.45, settles: 0.35,
};

// A look whose shot is not the colour its film was drawn in, even if its
// chat has no colour: the beam of a fallen angel is violet, like the sheen
// on its wings, not gold. Steel for the samurai, the green of its skull for
// the necromancer, and the fire of the demon is red.
const OWN_COLOURS = {
    fallenAngel: [0.56, 0.24, 0.94],
    samurai: [0.74, 0.86, 1],
    necroStaff: PROPS.necroStaff.colors[PROPS.necroStaff.accent],
    demon: [1, 0.26, 0.10],
    zeus: PROPS.zeus.colors[PROPS.zeus.accent],
    windRose: [0.70, 0.93, 0.90],
    stoneWreath: PROPS.stoneWreath.colors.A,
    sunWheel: [1, 0.80, 0.32],
    goldenGates: [1, 0.87, 0.47],
    frostStag: [0.62, 0.86, 1],
};

const FLIES_MOST = 0.85;        // seconds: nothing is on its way longer than this
const BEAM_HIGHER = 3;          // pixels: a beam hits so much above the middle of the body
const WHIP_BACK = 0.28;         // seconds a whip takes to come back
const LASH = [0.95, 0.80, 0.56];
const LASH_DARK = [0.62, 0.43, 0.27];

/* Where a shot leaves a mascot that looks to the right, in pixels of its
 * drawing surface. (A mascot that shoots has its arms up and is a little
 * off the ground. One that shoots to the left is mirrored: see `face` in
 * extension.js.)
 */
export function shotStart(prop) {
    const starts = {
        bow: [25, 11],          // across the bow
        archerHat: [25, 11],    // out of the hand
        staff: [24, 3],         // the stone on the staff
        orb: [26, 7],           // where the orb floats
        pistol: [31, 8],        // the muzzle
        whip: [23, 10],         // out of the hand
        potion: [25, 10],
        darkHelmet: [20, 12],   // out of the eyes
        halo: [BODY.width / 2, 4],      // over its head
        // (A beam: from its side, where its hands are up.)
        wizardHat: [BODY.width, 12],
        sunCrown: [BODY.width, 12],
        fallenAngel: [BODY.width, 12],
        samurai: [BODY.width, 16],      // from its hip
        necroStaff: [23, 5],            // the skull on the staff
        demon: [BODY.width, BODY.ground - 1],   // at its feet
        zeus: [26, 17],                 // out of the hand
        nomad: [BODY.width, 17],
        windRose: [BODY.width, 12],
        stoneWreath: [BODY.width, BODY.ground - 1],
        sunWheel: [BODY.width, 12],
        goldenGates: [BODY.width, 16],
        frostStag: [25, 10],
    };
    return starts[prop] ?? [BODY.width / 2, BODY.top];
}

// Where it hits a mascot: the middle of its body.
export const SHOT_HITS = [BODY.width / 2, BODY.top + BODY.height / 2];

/* Plan a shot.
 *   prop       the look of the mascot that shoots (see SHOTS)
 *   from, to   [x, y]: where it starts and where it hits, in pixels
 *   accent     the colour of the chat of the one that shoots, or null
 * Returns what drawShot needs. In it, in seconds:
 *   flies      when it leaves (the other one sees it coming then)
 *   hits       when it is there: the other one bursts
 *   lowers     when the one that shot is done with it
 *   gone       [from, until]: when its prop is not with it (an orb that
 *              was sent off, a whip that is out), or null
 *   seconds    when all is over and the last smoke is gone
 *   takes      for some: from then on the shot shows the other one itself
 *              (cut in two, or crushed). Whoever plays the shot gives it
 *              the picture then, as shot.victim = {grid, at}: its picture
 *              (spriteGrid in sprites.js) and where the top left corner of
 *              that is, and hides the mascot itself.
 *   room       so many pixels around it belong to its picture, if it needs
 *              more than usual
 *   squeezed   true: nothing of the other one is left to light up when it
 *              bursts, and
 *   leaves     what is special about what is left then (see makeBurst in
 *              effects.js), if anything
 *   returns    true: something flies back to the one that shot. Whoever
 *              plays the shot moves `from` along with that one after `hits`.
 */
export function makeShot(prop, from, to, accent = null) {
    const name = SHOTS[prop];
    const kind = KINDS[name];
    const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const shot = {
        kind: name, from, to, distance,
        way: Math.sign(to[0] - from[0]) || 1,
        // The ground under the one that is hit.
        floor: to[1] + BODY.ground - SHOT_HITS[1],
        accent,
        colour: accent ?? OWN_COLOURS[prop] ?? null,
        gone: null,
    };
    if (kind.plan)
        return kind.plan(shot);

    if (kind.beam) {
        shot.flies = kind.lead * 0.55;
        shot.hits = kind.lead;
        shot.lowers = kind.lead + 0.15;
        shot.seconds = filmSeconds(kind.beam);
        return shot;
    }
    if (name === 'slash') {
        shot.flies = kind.aims;
        shot.takes = shot.flies + SLASH.sweeps;
        shot.hits = shot.takes + SLASH.waits + SLASH.slides;
        shot.lowers = shot.flies + 0.3;
        shot.seconds = shot.hits + 0.05;
        return shot;
    }
    if (name === 'crush') {
        shot.flies = kind.aims;
        // (From the start: some of the bones are behind the other one.)
        shot.takes = shot.flies;
        shot.hits = shot.flies + CRUSH.rises + CRUSH.waits + CRUSH.snaps + CRUSH.crushes;
        // Its staff stays up until the bones have done their work.
        shot.lowers = shot.hits + 0.12;
        shot.squeezed = true;
        shot.seconds = shot.hits + CRUSH.stays + CRUSH.sinks + CRUSH.settles;
        return shot;
    }

    const [share, most] = kind.arc;
    shot.arc = Math.min(most, distance * share);
    shot.flight = Math.max(kind.least,
        Math.min(kind.most ?? FLIES_MOST, distance / kind.speed));
    shot.flies = kind.aims;
    // (Of several, the last one is the one that counts.)
    const last = kind.volley?.at(-1) ?? 0;
    shot.hits = shot.flies + shot.flight + last;
    shot.lowers = Math.min(shot.hits, shot.flies + last + 0.25);
    shot.seconds = shot.hits + 0.04;

    if (name === 'orb') {
        shot.colour ??= PROPS.orb.colors[PROPS.orb.accent];
        // It flies back as well.
        shot.seconds = shot.hits + shot.flight + 0.04;
        shot.gone = [shot.flies, shot.seconds];
        shot.returns = true;
    } else if (name === 'whip') {
        shot.lowers = shot.hits + WHIP_BACK;
        shot.gone = [shot.flies, shot.lowers];
    }
    if (kind.hit) {
        shot.seconds = Math.max(shot.seconds,
            shot.hits - last - kind.lead + filmSeconds(kind.hit));
    }
    if (kind.muzzle)
        shot.seconds = Math.max(shot.seconds, shot.flies + filmSeconds(kind.muzzle));
    return shot;
}

// Where a shot is when it has flown `s` of its way (0 to 1).
function shotAt(shot, s) {
    const {from, to} = shot;
    return [
        from[0] + (to[0] - from[0]) * s,
        from[1] + (to[1] - from[1]) * s - shot.arc * 4 * s * (1 - s),
    ];
}

function drawFlyingOrb(cr, shot, px, t) {
    if (t < shot.flies || t >= shot.seconds)
        return;                 // it is with its mascot
    const flight = shot.flight;
    let s;
    if (t < shot.hits) {
        // Slowly at first, then it shoots across.
        s = ((t - shot.flies) / flight) ** 1.7;
    } else {
        // And back home, where it slows down again.
        s = Math.max(0, 1 - (t - shot.hits) / flight) ** 1.7;
    }
    const [x, y] = shotAt(shot, s);
    const time = Math.floor(t / 0.11);
    drawOrb(cr, Math.round((x - ORB_MIDDLE[0]) * px), Math.round((y - ORB_MIDDLE[1]) * px), px,
        {time, spin: t * 22, busy: true}, shot.colour);
}

// The lash of a whip: it shoots out in a wave, is tight for a moment when
// it cracks, and falls back.
function drawLash(cr, shot, px, t) {
    if (t < shot.flies)
        return;                 // still rolled up, in the hand
    let out;
    let sag = 0;
    if (t < shot.hits) {
        out = ((t - shot.flies) / shot.flight) ** 0.7;
    } else {
        const back = (t - shot.hits) / WHIP_BACK;
        out = Math.max(0, 1 - back * back);
        sag = Math.min(1, back * 2);
    }
    if (out <= 0)
        return;

    const {from, to} = shot;
    const squares = new Squares();
    const length = Math.max(1, Math.round(shot.distance * out));
    for (let i = 0; i <= length; i++) {
        const u = i / length;       // 0: in the hand, 1: its tip
        const s = u * out;
        // A wave runs along it. It is flat when it is all the way out.
        const wave = (1 - out) * (3.5 * Math.sin(u * Math.PI) +
            2 * Math.sin(u * 9 - t * 46)) - 5 * sag * Math.sin(u * Math.PI);
        const x = from[0] + (to[0] - from[0]) * s;
        const y = from[1] + (to[1] - from[1]) * s - wave;
        squares.add(i < 5 ? LASH_DARK : LASH, Math.floor(x), Math.floor(y));
    }
    squares.paint(cr, px);
}

/* A beam, from the one that shoots to the one that is hit. Its film shows
 * the end of it; parts of that film from in front of where it hits are put
 * side by side all the way back (see `parts` in KINDS).
 */
function drawBeam(cr, shot, kind, px, t, accent) {
    const film = kind.beam;
    const n = filmFrame(film, t);
    if (n === null)
        return;
    const {way} = shot;
    const [ax] = film.anchor;
    const x = Math.round(shot.to[0] * px);
    const y = Math.round((shot.to[1] - BEAM_HIGHER) * px);
    // (All of it is mirrored if it comes from the right.)
    const flip = way < 0;

    cr.save();
    // Nothing of it is behind the one that shoots.
    const start = Math.round(shot.from[0] * px);
    cr.rectangle(way > 0 ? start : start - 8192, 0, 8192, 4096);
    cr.clip();
    paintFilm(cr, film, n, x, y, px, {flip, accent});

    // The rest of the way. `near` is how far back from where it hits the
    // next part begins; the film alone reaches as far as its anchor.
    const whole = Math.abs(shot.to[0] - shot.from[0]);
    const others = kind.parts.length - 1;
    let near = ax;
    for (let k = 0; near < whole; k++) {
        const pair = Math.floor(k / 2);
        const part = kind.parts[pair === 0 || others === 0 ? 0 : 1 + (pair - 1) % others];
        const far = Math.min(near + part, whole);
        cr.save();
        cr.rectangle(x - way * (way > 0 ? far : near) * px, 0, (far - near) * px, 4096);
        cr.clip();
        // The first of every two is mirrored: its near end is the left
        // end of the film. The second one is as the film is: its far end
        // is that.
        if (k % 2 === 0)
            paintFilm(cr, film, n, x - way * (near + ax) * px, y, px, {flip: !flip, accent});
        else
            paintFilm(cr, film, n, x - way * (near + part - ax) * px, y, px, {flip, accent});
        cr.restore();
        near += part;
    }
    cr.restore();
}

/* Draws a shot, `t` seconds after the mascot began to take aim. Everything
 * is measured like `from` and `to` in makeShot.
 */
export function drawShot(cr, shot, px, t) {
    if (shot.kind === 'orb') {
        drawFlyingOrb(cr, shot, px, t);
        return;
    }

    const kind = KINDS[shot.kind];
    // What comes from the left is drawn as it is; else it is mirrored.
    const flip = shot.way < 0;
    const tint = kind.tint ? shot.colour : null;
    const play = (film, seconds, [x, y], accent = tint) => {
        const n = filmFrame(film, seconds);
        if (n !== null)
            paintFilm(cr, film, n, x * px, y * px, px, {flip, accent});
    };

    if (kind.beam) {
        drawBeam(cr, shot, kind, px, t, tint);
        return;
    }

    // Where it hits. (Painted first: what flies is in front of it.)
    const last = kind.volley?.at(-1) ?? 0;
    if (kind.hit) {
        play(kind.hit, t - (shot.hits - last) + kind.lead,
            kind.floor ? [shot.to[0], shot.floor] : shot.to,
            kind.tint ? shot.colour ?? kind.colour ?? null : null);
    }
    if (kind.charge && t < shot.flies)
        play(kind.charge, t, shot.from);
    if (kind.muzzle)
        play(kind.muzzle, t - shot.flies, shot.from);

    if (kind.own) {
        kind.own(cr, shot, px, t);
        return;
    }
    if (shot.kind === 'whip') {
        drawLash(cr, shot, px, t);
        return;
    }
    for (const leaves of kind.volley ?? [0]) {
        const flown = (t - shot.flies - leaves) / shot.flight;
        if (flown >= 1)
            continue;           // it has hit
        let at;
        if (flown >= 0) {
            at = shotAt(shot, flown);
        } else if (kind.pull && leaves === 0) {
            // It is pulled back, slowly, and waits a moment.
            const pulled = kind.pull * Math.min(1, t / (shot.flies * 0.75)) ** 0.7;
            at = [shot.from[0] - shot.way * pulled, shot.from[1]];
        } else {
            continue;           // not on its way yet
        }
        // (A film that is played once would be over: they go round here.)
        paintFilm(cr, kind.missile, t * (kind.missile.fps ?? 10), at[0] * px, at[1] * px, px,
            {flip, accent: tint});
    }
}

// ---- shots with a picture of their own ------------------------------------------

const BLADE = [1, 1, 1];
// Bones: where the light falls on them, in between, in the shade.
const BONE = {
    B: [0.93, 0.91, 0.82],
    b: [0.74, 0.71, 0.62],
    c: [0.47, 0.44, 0.41],
    K: [0.11, 0.09, 0.11],      // a dark line around them, so they show on a mascot
};
const DIRT = [0.36, 0.30, 0.27];
const GORE = [[0.86, 0.08, 0.10], [0.62, 0.04, 0.07]];

const within = (v, least = 0, most = 1) => Math.max(least, Math.min(most, v));

// A number from 0 to 1 that looks like chance, always the same for the
// same two numbers.
function speck(a, b) {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
}

// Paints the picture of a mascot (shot.victim), every pixel where
// `shift(x, y)` puts it: [x, y] in pixels, or null to leave it out.
function paintVictim(cr, px, victim, shift) {
    const {grid, at} = victim;
    cr.setAntialias(Cairo.Antialias.NONE);
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
            const i = (y * grid.width + x) * 4;
            if (grid.data[i + 3] <= 0)
                continue;
            const to = shift(x, y);
            if (!to)
                continue;
            cr.rectangle(Math.round((at[0] + to[0]) * px), Math.round((at[1] + to[1]) * px), px, px);
            cr.setSourceRGBA(grid.data[i], grid.data[i + 1], grid.data[i + 2], grid.data[i + 3]);
            cr.fill();
        }
    }
}

/* The samurai: one cut, right across the bar. Its blade is too fast to
 * see: a line of light is left in the air, from the samurai to a little
 * past the other one. That one stands for a moment as if nothing was, with
 * a thin cut through it. Then its upper half slides off, and it bursts.
 */
function drawSlash(cr, shot, px, t) {
    const {from, to, way} = shot;
    const since = t - shot.flies;
    if (since < 0)
        return;
    const colour = shot.colour ?? BLADE;

    // The one that was cut: two halves, along a line that falls the way
    // the blade went.
    if (shot.victim && t >= shot.takes) {
        const cx = to[0] - shot.victim.at[0];
        const cy = to[1] - shot.victim.at[1];
        const cut = t - shot.takes;
        const slid = within((cut - SLASH.waits) / SLASH.slides);
        const far = SLASH.far * slid * slid;
        const dx = Math.round(way * far);
        const dy = Math.round(far * SLASH.slope);
        const gleam = [];
        paintVictim(cr, px, shot.victim, (x, y) => {
            const above = y + 0.5 - (cy + SLASH.slope * way * (x + 0.5 - cx));
            // (The cut itself: it gleams, and then it is a gap.)
            if (Math.abs(above) < 0.55) {
                if (cut < 0.14)
                    gleam.push(x, y);
                return cut < 0.14 ? [x, y] : null;
            }
            return above < 0 ? [x + dx, y + dy] : [x, y];
        });
        for (let i = 0; i < gleam.length; i += 2) {
            cr.rectangle(Math.round((shot.victim.at[0] + gleam[i]) * px),
                Math.round((shot.victim.at[1] + gleam[i + 1]) * px), px, px);
        }
        cr.setSourceRGBA(...BLADE, 1);
        cr.fill();
    }

    // The line in the air. It is drawn from the samurai on, and fades.
    const end = to[0] + way * SLASH.past;
    const front = from[0] + (end - from[0]) * within(since / SLASH.sweeps);
    const fade = 1 - within((since - SLASH.sweeps) / SLASH.gleams);
    if (fade <= 0)
        return;
    const left = Math.round(Math.min(from[0], front));
    const long = Math.round(Math.abs(front - from[0]));
    const y = Math.round(to[1]);
    const glow = new Squares();
    const core = new Squares();
    glow.add(colour, left, y - 1, long, 3);
    core.add(BLADE, left, y, long, 1);
    // Its tip is a crescent, while the blade is on its way.
    if (since < SLASH.sweeps + 0.04) {
        const tip = Math.round(front);
        for (let k = 0; k <= 5; k++) {
            const back = Math.round(k * k / 5);
            core.add(BLADE, tip - way * back - (way > 0 ? 1 : 0), y - k, 2, 1);
            core.add(BLADE, tip - way * back - (way > 0 ? 1 : 0), y + k, 2, 1);
        }
    }
    glow.paint(cr, px, 0, 0, 0.4 * fade);
    core.paint(cr, px, 0, 0, fade * fade);
}

/* The necromancer: ribs come out of the ground on both sides of the other
 * one, as if something huge lay buried under the bar. They stand open
 * around it for a moment, snap shut and squeeze it, thinner and thinner,
 * until it bursts. Then they go back under, with its blood on them.
 *
 * The ribs, three on each side: the one in front, and two behind the other
 * one, which are further away (shorter, darker and nearer to its middle).
 *   out      how far from the middle of the other one its foot is, while
 *            the ribs are open
 *   long     how long it is
 *   back     true: it is behind the other one
 *   dim      how light it is (1: as bones are)
 */
const RIBS = [
    {out: 13, long: 19, back: true, dim: 0.58},
    {out: 16, long: 23, back: true, dim: 0.78},
    {out: 19, long: 26, back: false, dim: 1},
].map(rib => ({
    ...rib,
    colours: Object.fromEntries(Object.entries(BONE).map(([letter, colour]) =>
        [letter, letter === 'K' ? colour : colour.map(v => v * rib.dim)])),
}));
const RIB_DEEP = 3;             // pixels: so far under the ground a rib begins
const RIB_GRAVITY = 300;        // for the blood that is squeezed out

const RIB_OPEN = -15;           // degrees: so far they lean out while they are open
const RIB_CURL = 0.4;           // its tip is so much of its length further in than its foot
const RIB_OVER = 1;             // pixels: so far the tips reach past the middle when shut

// How far from the middle of the other one the foot of a rib is. `shut`
// says how far shut the ribs are: 0 open, 1 they touch the other one, 1.75
// they have squeezed it as thin as it gets. (All of them come nearer by the
// same share of their way: the ones further away move less.)
function ribFoot(rib, shut) {
    const nearer = shut <= 1 ? 7 * shut : 7 + 12 * (shut - 1);
    return rib.out * (1 - nearer / RIBS.at(-1).out);
}

/* How far a rib leans in, in whole degrees. When the ribs are shut, the
 * tips of the two sides meet over the middle and make an arch. From then on
 * the arch gets narrower and steeper: the tips stay where they met.
 */
function ribTilt(rib, shut) {
    const met = Math.asin(Math.min(1, (ribFoot(rib, Math.max(1, shut)) + RIB_OVER) /
        (rib.long * Math.hypot(1, RIB_CURL)))) * 180 / Math.PI -
        Math.atan(RIB_CURL) * 180 / Math.PI;
    return Math.round(shut >= 1 ? met : RIB_OPEN + (met - RIB_OPEN) * shut);
}

/* The middle line of a rib that leans `tilt` degrees: a list of [in, up,
 * half], from its foot to its tip: how far toward the other one, how far
 * up, and half of how thick it is there. A rib bulges outward and curls in
 * at the top.
 */
function ribLine(long, tilt) {
    const turn = tilt * Math.PI / 180;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const line = [];
    const steps = long * 3;
    for (let n = 0; n <= steps; n++) {
        const u = n / steps;
        const lean = -0.15 * long * Math.sin(Math.PI * u ** 0.9) + RIB_CURL * long * u ** 2.2;
        const up = long * u;
        line.push([lean * cos + up * sin, up * cos - lean * sin,
            u < 0.8 ? 2 - 0.9 * u : 1.28 - 3.4 * (u - 0.8)]);
    }
    return line;
}

// How far toward the other one a rib reaches where its body is (not its
// tip, which goes over the head).
function ribReach(long, tilt) {
    let reach = -Infinity;
    for (const [x, y, half] of ribLine(long, tilt)) {
        if (y >= RIB_DEEP + 3 && y <= RIB_DEEP + 13)
            reach = Math.max(reach, x + half);
    }
    return reach;
}

/* The picture of a rib: a list of [x, y, letter] (see BONE), measured from
 * its foot: x to the right, y down. Light from the upper left on its one
 * edge, shade on the other, a dark line around it.
 *   side    -1: it stands to the left of the other one, 1: to the right
 */
const ribPictures = new Map();

function ribPicture(long, tilt, side) {
    const name = `${long}/${tilt}/${side}`;
    let picture = ribPictures.get(name);
    if (picture)
        return picture;

    const line = ribLine(long, tilt);
    const wide = 64;
    const cell = (i, j) => (j + 8) * 2 * wide + i + wide;
    const inside = new Set();
    for (let j = -3; j <= long + 4; j++) {
        for (let i = -long; i <= long + 4; i++) {
            if (line.some(([x, y, half]) => Math.hypot(i + 0.5 - x, j + 0.5 - y) <= half))
                inside.add(cell(i, j));
        }
    }

    picture = [];
    const edge = new Set();
    // (Which way is left on the screen, counted toward the other one.)
    const west = side < 0 ? -1 : 1;
    for (const n of inside) {
        const i = n % (2 * wide) - wide;
        const j = Math.floor(n / (2 * wide)) - 8;
        const lit = !inside.has(cell(i + west, j)) || !inside.has(cell(i, j + 1));
        const dark = !inside.has(cell(i - west, j)) || !inside.has(cell(i, j - 1));
        const x = side < 0 ? i : -1 - i;
        picture.push([x, -1 - j, lit === dark ? 'b' : lit ? 'B' : 'c']);
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const next = cell(i + di, j + dj);
            if (!inside.has(next) && !edge.has(next)) {
                edge.add(next);
                picture.push([side < 0 ? i + di : -1 - i - di, -1 - j - dj, 'K']);
            }
        }
    }
    ribPictures.set(name, picture);
    return picture;
}

// Earth that flies from a spot on the ground, `age` seconds after it broke.
function addDirt(squares, x, floor, age, many, seed) {
    if (age < 0 || age > 0.5)
        return;
    for (let n = 0; n < many; n++) {
        const out = (speck(n, seed) - 0.5) * 2;
        const dx = out * 3 + out * 24 * age;
        const y = floor - 1 - (26 + 30 * speck(n, seed + 7)) * age + 110 * age * age;
        if (y < floor)
            squares.add(n % 3 ? DIRT : BONE.c, Math.round(x + dx), Math.round(y));
    }
}

/* Paints the picture of a mascot (shot.victim) squeezed: `thin` times as
 * wide around `cx`, `tall` times as high from `floor` up, `aside` pixels
 * off its place, and so much redder (0 to 1).
 */
function paintSqueezed(cr, px, victim, cx, floor, thin, tall, aside, red) {
    const {grid, at} = victim;
    const left = Math.floor(cx + (at[0] - cx) * thin) - 1;
    const right = Math.ceil(cx + (at[0] + grid.width - cx) * thin) + 1;
    const top = Math.floor(floor + (at[1] - floor) * tall) - 1;
    const bottom = Math.ceil(floor + (at[1] + grid.height - floor) * tall) + 1;
    cr.setAntialias(Cairo.Antialias.NONE);
    for (let y = top; y < bottom; y++) {
        const row = Math.floor(floor + (y + 0.5 - floor) / tall - at[1]);
        if (row < 0 || row >= grid.height)
            continue;
        for (let x = left; x < right; x++) {
            const col = Math.floor(cx + (x + 0.5 - cx) / thin - at[0]);
            if (col < 0 || col >= grid.width)
                continue;
            const i = (row * grid.width + col) * 4;
            if (grid.data[i + 3] <= 0)
                continue;
            cr.rectangle(Math.round((x + aside) * px), Math.round(y * px), px, px);
            cr.setSourceRGBA(
                grid.data[i] + (GORE[0][0] - grid.data[i]) * red,
                grid.data[i + 1] + (GORE[0][1] - grid.data[i + 1]) * red,
                grid.data[i + 2] + (GORE[0][2] - grid.data[i + 2]) * red,
                grid.data[i + 3]);
            cr.fill();
        }
    }
}

function drawCrush(cr, shot, px, t) {
    const {floor} = shot;
    const cx = Math.round(shot.to[0]);
    const glow = shot.colour ?? [0.38, 0.95, 0.48];
    const since = t - shot.flies;
    const snapsAt = CRUSH.rises + CRUSH.waits;
    const after = t - shot.hits;
    const sinking = after - CRUSH.stays;
    const widest = RIBS.at(-1).out;

    // The ground glows where they will come out: a crack that opens while
    // the necromancer calls them, and closes when they are gone.
    let open;
    if (since < 0)
        open = 0.55 * (t / shot.flies) ** 2;
    else if (sinking < CRUSH.sinks)
        open = 1;
    else
        open = 1 - within((sinking - CRUSH.sinks) / CRUSH.settles);
    if (open > 0) {
        const wide = Math.round((widest + 2) * Math.min(1, open * 1.2));
        const flicker = 0.75 + 0.25 * speck(Math.floor(t * 24), 3);
        // (A jagged line, and what shines out of it.)
        const crack = new Squares();
        const shine = new Squares();
        for (let x = -wide; x < wide; x++) {
            const low = speck(x, 11) < 0.3 ? 1 : 0;
            crack.add(glow, cx + x, floor + low);
            if (speck(x, 17) < 0.5)
                shine.add(glow, cx + x, floor + 1 - low);
        }
        crack.paint(cr, px, 0, 0, Math.min(1, open * 1.4) * flicker);
        shine.paint(cr, px, 0, 0, 0.3 * Math.min(1, open * 1.4) * flicker);
    }
    if (since < 0)
        return;

    // How far out of the ground they are, and how far shut.
    const p = within(since / CRUSH.rises) - 1;
    const up = sinking > 0 ? 1 - within(sinking / CRUSH.sinks) ** 2
        : 1 + 2.2 * p * p * p + 1.2 * p * p;
    let shut;
    if (after >= 0) {
        // (Nothing is between them any more: they fall shut a little further.)
        shut = Math.min(1.75, 1.7 + 0.05 * after / 0.05);
    } else if (since < snapsAt) {
        // (They open a little wider first, like something that takes a bite.)
        shut = -0.3 * within((since - snapsAt + 0.12) / 0.12);
    } else if (since < snapsAt + CRUSH.snaps) {
        shut = -0.3 + 1.3 * ((since - snapsAt) / CRUSH.snaps) ** 2;
    } else {
        shut = 1 + 0.7 * ((since - snapsAt - CRUSH.snaps) / CRUSH.crushes) ** 0.8;
    }

    const ribs = back => {
        const bones = new Squares();
        for (const rib of RIBS) {
            if (rib.back !== back)
                continue;
            const sunk = Math.round((1 - up) * (rib.long + RIB_DEEP));
            for (const side of [-1, 1]) {
                const foot = cx + side * Math.round(ribFoot(rib, shut));
                for (const [x, y, letter] of ribPicture(rib.long, ribTilt(rib, shut), side)) {
                    // Blood on them, from when the other one has burst: in
                    // splashes of a few pixels.
                    const bloody = after >= 0 && letter !== 'K' && y < -5 &&
                        speck(Math.floor(x / 2) + side * 31, Math.floor(y / 2) + rib.long) < 0.2;
                    bones.add(bloody ? GORE[letter === 'c' ? 1 : 0] : rib.colours[letter],
                        foot + x, floor + RIB_DEEP + sunk + y);
                }
            }
        }
        bones.paint(cr, px);
    };

    // Nothing of it is seen below the ground.
    cr.save();
    cr.rectangle(0, 0, 16384, Math.round(floor * px));
    cr.clip();
    ribs(true);
    let thin = 1;
    if (shot.victim && after < 0) {
        // It has as much room as the ribs in front leave it.
        const front = RIBS.at(-1);
        thin = within((Math.round(ribFoot(front, shut)) -
            ribReach(front.long, ribTilt(front, shut)) - 1) / (BODY.width / 2), 0.3);
        const tall = 1 + (1 - thin) * 0.42;
        const shake = Math.round(Math.sin(t * 95) * (1 - thin) * 1.7);
        paintSqueezed(cr, px, shot.victim, shot.to[0], floor, thin, tall, shake, (1 - thin) * 0.55);
    }
    ribs(false);

    // Blood is squeezed out of it at the top, before it bursts.
    const drops = new Squares();
    const squeezed = since - snapsAt - CRUSH.snaps;
    for (let n = 0; n < 12; n++) {
        const age = squeezed - CRUSH.crushes * (0.12 + 0.88 * n / 12);
        if (age < 0 || age > 0.42)
            continue;
        const x = cx + (speck(n, 5) - 0.5) * 8 + (speck(n, 9) - 0.5) * 90 * age;
        const y = floor - 21 - (45 + 70 * speck(n, 13)) * age + RIB_GRAVITY * age * age;
        drops.add(GORE[n % 2], Math.round(x), Math.round(y), 1, n % 3 ? 1 : 2);
    }
    drops.paint(cr, px);
    cr.restore();

    // Earth flies where they break out, where they close in, and where they
    // go back under.
    const dirt = new Squares();
    for (const side of [-1, 1]) {
        addDirt(dirt, cx + side * (widest - 2), floor, since, 6, side);
        addDirt(dirt, cx + side * (widest - 7), floor, since - snapsAt, 4, side + 20);
        addDirt(dirt, cx + side * (widest - 9), floor, sinking - 0.1, 4, side + 40);
    }
    dirt.paint(cr, px);
}

/* The demon: fire runs along the ground from its feet to the other one,
 * high where it is now and burning down behind it. Where it arrives, the
 * ground blows up (the film of the fireball).
 */
function drawFuse(cr, shot, px, t) {
    const since = t - shot.flies;
    if (since < 0)
        return;
    const {from, to, way, floor} = shot;
    const base = shot.colour ?? [1, 0.42, 0.12];
    // (Its heart is hot: nearly white, and yellow if the fire is red.)
    const lit = base.map((v, k) => v + (1 - v) * [0.8, 0.75, 0.35][k]);
    const dark = base.map(v => v * 0.5);
    const whole = Math.abs(to[0] - from[0]);
    const speed = whole / shot.flight;
    const front = Math.min(whole, speed * since);
    const beat = Math.floor(t * 16);

    const fire = new Squares();
    for (let d = 0; d <= front; d++) {
        // How long ago the fire came by here.
        const age = since - d / speed;
        const x = Math.round(from[0] + way * d);
        const tall = Math.round((age < 0.05 ? 10 : 8 * Math.exp(-age * 5.5)) *
            (0.45 + 0.55 * speck(x, beat)));
        if (tall <= 0)
            continue;
        // (What is left of it at the end is only embers.)
        fire.add(dark, x, floor - tall, 1, tall);
        if (tall >= 2)
            fire.add(base, x, floor - Math.floor(tall * 0.7), 1, Math.floor(tall * 0.7));
        if (tall >= 3)
            fire.add(lit, x, floor - Math.floor(tall * 0.35), 1, Math.floor(tall * 0.35));
    }
    fire.paint(cr, px);
}

// ---- ball and chain ---------------------------------------------------------

export const CHAIN = {
    length: 12,     // how far the ball can be from the leg it is locked to
    room: 20,       // the picture reaches this far to each side of the body
    // Where the outer legs are, and where the ball lies while the mascot
    // stands (without a ball: where the chain ends). All measured from the
    // left edge of the body, to the middle of the thing.
    legs: [4, 18],
    rest: [0, -7, -3],
    roll: 46,       // pixels per second: how fast it is pulled to the foot
    // How much slower a mascot walks: with no chain, a chain, a ball too.
    slower: [1, 0.86, 0.66],
};

const LINK = [0.74, 0.77, 0.82];
const LINK_DARK = [0.40, 0.42, 0.48];
const IRON = [0.30, 0.31, 0.37];
const IRON_SHINE = [0.58, 0.60, 0.67];
const IRON_SHADE = [0.19, 0.20, 0.25];
const BALL = [
    '..ii..',
    '.ihii.',
    'ihiiik',
    'iiiiik',
    '.iiik.',
    '..kk..',
];
const BALL_COLORS = {i: IRON, h: IRON_SHINE, k: IRON_SHADE};

/* Draws the chain of a mascot, and its ball. The drawing surface is as high
 * as the mascot's own and CHAIN.room wider to each side.
 *   chain    level    1: a chain, 2: a chain with a ball
 *            at       where the ball is (or the end of the chain): its
 *                     middle, in pixels from the left edge of the body
 *            lift     how far the mascot is off the ground
 *            lying    true while it lies on the floor
 *            bump     1 while the ball hops over a bump
 */
export function drawChain(cr, px, chain) {
    const {level, at, lift = 0, lying = false, bump = 0} = chain;
    const squares = new Squares();
    const ground = BODY.ground;     // the row under the feet: there it lies
    const end = Math.round(at);

    // It is locked to the leg on the side where the ball is.
    const left = at < BODY.width / 2;
    const leg = left ? CHAIN.legs[0] : CHAIN.legs[1];
    const ankle = lying ? ground - 1 : ground - 3 - lift;
    const ring = left ? leg - 1 : leg + 2;
    if (!lying)
        squares.add(LINK_DARK, leg, ankle, 2, 1);

    // The chain: down to the ground, then along it.
    const links = [];
    for (let y = ankle; y < ground; y++)
        links.push([ring, y]);
    const step = end < ring ? -1 : 1;
    for (let x = ring; x !== end; x += step)
        links.push([x, ground]);
    links.push([end, ground]);
    links.forEach(([x, y], i) => squares.add(i % 3 === 2 ? LINK_DARK : LINK, x, y));

    if (level >= 2) {
        const size = BALL.length;
        BALL.forEach((row, r) => {
            for (let c = 0; c < size; c++) {
                if (BALL_COLORS[row[c]])
                    squares.add(BALL_COLORS[row[c]], end - size / 2 + c, ground + 1 - size + r - bump);
            }
        });
    } else {
        // Its last link is a little bigger.
        squares.add(LINK, end, ground - 1);
    }

    squares.paint(cr, px, CHAIN.room * px, 0);
}
