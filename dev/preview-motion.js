/* Makes a page that shows the moving things of the mascots as they move, so
 * they can be judged without the top bar: the weather over the graves, the
 * graves themselves, the shots from afar, the strokes of fate and the looks.
 *
 *   gjs -m dev/preview-motion.js [FOLDER] [NAME...]
 *
 *   FOLDER   where the page goes (default: claude-mascots-preview in /tmp).
 *            Open index.html in it with a browser.
 *   NAME     only the scenes with one of these words in their name
 *
 * Every scene is drawn picture by picture with the same code the top bar
 * uses, as it looks on a 200 % screen (MASCOTS_PREVIEW_SCALE=1 for a 100 %
 * screen). The pictures of a scene are saved side by side in one PNG file
 * (name.png), and the page plays them: at their real size, and enlarged.
 */
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';

import {IN_CHESTS} from '../claude-mascots@tom.local/chests.js';
import {COURTS, KINGS} from '../claude-mascots@tom.local/court.js';
import {
    BURST, FALL, drawBurst, drawFall, makeBurst, makeFall,
} from '../claude-mascots@tom.local/effects.js';
import {LEGENDS} from '../claude-mascots@tom.local/legends.js';
import {SHOT_HITS, drawShot, makeShot, shotStart} from '../claude-mascots@tom.local/extras.js';
import {drawBolt, drawDust, makeBolt, makeDust} from '../claude-mascots@tom.local/fate.js';
import {
    RELICS, drawRelic, isFar, makeRelic, relicFrame, relicSize,
} from '../claude-mascots@tom.local/graves.js';
import {KING_PLACES} from '../claude-mascots@tom.local/kingplaces.js';
import {OWN_PLACES} from '../claude-mascots@tom.local/ownplaces.js';
import {HEIGHT, PLACES, cutOf, drawLife, drawPlace, homeOf, isRoyal, paceOf} from '../claude-mascots@tom.local/places.js';
import {
    BODY, CHAT_COLORS, MASCOT_COLORS, PROPS, addBlood, bodyLeft, canvasSize, drawSprite,
    isOwned, landingPose, spriteGrid,
} from '../claude-mascots@tom.local/sprites.js';
import {WEATHER, makeWeather, paintPiece, weatherFor} from '../claude-mascots@tom.local/weather.js';

const SCALE = Number(GLib.getenv('MASCOTS_PREVIEW_SCALE') ?? 2);
const BAR = [0.075, 0.075, 0.075];      // the colour of the top bar
const BAR_HEIGHT = 32;
// Where things stand in a bar of that height (see _ground in extension.js):
// the bottom edge of a mascot's picture, and of a grave.
const FLOOR = 28;
const GRAVES_ON = FLOOR - 1;
const TICKS = 1000 / 110;               // the mascots move so many times a second
const MOST_ROWS = 64;                   // pictures below each other in a file

const [folder = GLib.build_filenamev([GLib.get_tmp_dir(), 'claude-mascots-preview']), ...only] =
    System.programArgs;

// The same pictures every time: chance that is always the same.
function dice(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---- how the pieces of the weather are put together ---------------------------

// A piece with all its pictures side by side, painted once (like the actor
// that extension.js keeps for it).
const painted = new WeakMap();

function pictureOf(piece) {
    let surface = painted.get(piece);
    if (!surface) {
        const [across, down] = piece.down ? [1, piece.frames] : [piece.frames, 1];
        surface = new Cairo.ImageSurface(Cairo.Format.ARGB32,
            Math.ceil(piece.width * across * SCALE), Math.ceil(piece.height * down * SCALE));
        surface.setDeviceScale(SCALE, SCALE);
        const cr = new Cairo.Context(surface);
        paintPiece(cr, piece, 1);
        cr.$dispose();
        painted.set(piece, surface);
    }
    return surface;
}

// Paints the weather of a bar that begins at `left`.
function drawPieces(cr, pieces, left, t, sky) {
    const snap = v => Math.round(v * SCALE) / SCALE;
    for (const piece of pieces) {
        const at = piece.place(t, sky);
        if (!at || at.alpha <= 0)
            continue;
        const x = left + snap(at.x);
        const y = snap(at.y);
        cr.save();
        if (piece.live) {
            // (Its picture is painted anew every time, in the top bar too.)
            cr.translate(x, y);
            cr.rectangle(0, 0, piece.width, piece.height);
            cr.clip();
            cr.pushGroup();
            paintPiece(cr, piece, 1, at.frame ?? 0, sky);
            cr.popGroupToSource();
            cr.paintWithAlpha(Math.min(1, at.alpha));
            cr.restore();
            continue;
        }
        if (piece.window) {
            cr.rectangle(left + piece.window[0], piece.window[1], piece.window[2], piece.window[3]);
            cr.clip();
        }
        cr.rectangle(x, y, piece.width, piece.height);
        cr.clip();
        const frame = at.frame ?? 0;
        cr.setSourceSurface(pictureOf(piece), x - (piece.down ? 0 : frame * piece.width),
            y - (piece.down ? frame * piece.height : 0));
        cr.getSource().setFilter(Cairo.Filter.NEAREST);
        cr.paintWithAlpha(Math.min(1, at.alpha));
        cr.restore();
    }
}

// ---- what a scene is made of -------------------------------------------------

// A battlefield with so many graves, spread like in the top bar: each of
// them where there is the most room, of a few spots picked by chance.
function battlefield(count, length, seed = 5) {
    const random = dice(seed);
    const chance = Math.random;
    Math.random = random;
    const relics = [];
    for (let n = 0; n < count; n++) {
        const relic = makeRelic(null, n % 4 === 0 ? CHAT_COLORS.blue : null);
        const edge = relicSize(relic).width / 2 + 1;
        let mostRoom = -Infinity;
        for (let tries = 0; tries < 24; tries++) {
            const x = edge + random() * (length - 2 * edge);
            const gaps = relics.map(other => [isFar(other) === isFar(relic),
                Math.abs(other.x - x) - (relicSize(relic).width + relicSize(other).width) / 2]);
            const room = Math.min(length, ...gaps.map(([, gap]) => gap));
            if (gaps.every(([same, gap]) => !same || gap >= 2) && room > mostRoom) {
                relic.x = Math.round(x);
                mostRoom = room;
            }
        }
        if (relic.x !== undefined)
            relics.push(relic);
    }
    Math.random = chance;
    // What is far away first, so what is near stands in front.
    return relics.sort((a, b) => isFar(b) - isFar(a));
}

// `x` is where its body begins. `mirrored`: it is turned to the left (its
// body stays where it is).
function drawMascot(cr, x, pose, design, mirrored = false) {
    const size = canvasSize(design);
    const left = bodyLeft(design);
    cr.save();
    cr.translate(mirrored ? x + BODY.width + left : x - left, FLOOR - size.height);
    cr.scale(mirrored ? -1 : 1, 1);
    drawSprite(cr, size.width, size.height, pose, MASCOT_COLORS, design);
    cr.restore();
}

// What a mascot does at tick n: it works, or it stands.
function poseAt(n, working) {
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

/* A piece of the top bar with graves and the weather over them.
 *   graves    how many
 *   sky       t => what the sky is like (default: what so many graves make)
 *   seconds   how long the scene is
 */
function barScene({name, title, note, graves, sky = null, seconds = 14, length = 380}) {
    const margin = 14;
    const relics = battlefield(graves, length);
    const pieces = makeWeather(length + 2 * margin, GRAVES_ON, [[margin, margin + length]], 0);
    const mascots = [[0.16, {prop: 'crown', accent: null}, false],
        [0.58, {prop: 'wizardHat', accent: CHAT_COLORS.cyan}, true]];
    return {
        name, title, note,
        width: length + 2 * margin,
        height: BAR_HEIGHT,
        seconds,
        fps: TICKS,
        draw(cr, t) {
            for (const relic of relics)
                drawRelic(cr, relic, margin + relic.x, GRAVES_ON, 1, 1, relicFrame(relic, t));
            drawPieces(cr, pieces, 0, t, sky ? sky(t, relics) : {...weatherFor(graves), flash: 0});
            const n = Math.floor(t * TICKS);
            for (const [at, design, working] of mascots)
                drawMascot(cr, margin + Math.round(length * at), poseAt(n, working), design);
        },
    };
}

// What else is in a top bar, drawn roughly: the button at the left, two
// clocks, the music in the middle and the icons at the right. (Like the bar
// of the one who made this, on a screen of 1280 pixels.)
const BAR_LENGTH = 1280;
const BAR_FIELDS = [[278, 462], [815, 1024]];

function drawButtons(cr) {
    const write = (text, x, bold = false) => {
        cr.selectFontFace('Sans', Cairo.FontSlant.NORMAL,
            bold ? Cairo.FontWeight.BOLD : Cairo.FontWeight.NORMAL);
        cr.setFontSize(13);
        cr.moveTo(x, 21);
        cr.showText(text);
    };
    const round = (x, y, w, h, r) => {
        cr.newSubPath();
        cr.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
        cr.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
        cr.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
        cr.arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI);
        cr.closePath();
    };
    cr.save();
    cr.setAntialias(Cairo.Antialias.DEFAULT);
    cr.setSourceRGB(0.95, 0.95, 0.95);
    // The button at the left.
    round(12, 12.5, 27, 7, 3.5);
    cr.fill();
    cr.arc(46, 16, 2.5, 0, 2 * Math.PI);
    cr.setSourceRGBA(0.95, 0.95, 0.95, 0.5);
    cr.fill();
    cr.setSourceRGB(0.95, 0.95, 0.95);
    write('15 Dec  10:32', 88);
    write('CH 02:32', 205);
    // The music, with its buttons.
    for (const x of [478, 485]) {
        cr.arc(x, 21, 2.2, 0, 2 * Math.PI);
        cr.rectangle(x + 1.2, 10, 1.2, 11);
    }
    cr.rectangle(479.2, 10, 8.2, 2.4);
    cr.fill();
    write('FISHER - RAIN [OFFICIAL LYR\u2026', 500);
    for (const [x, twice] of [[690, true], [714, false], [766, false], [790, true]]) {
        for (const shift of twice ? [0, 7] : [0]) {
            const way = x < 740 ? -1 : 1;
            cr.moveTo(x + shift - way * 3.5, 11);
            cr.lineTo(x + shift + way * 3.5, 16);
            cr.lineTo(x + shift - way * 3.5, 21);
            cr.closePath();
            cr.fill();
        }
    }
    cr.rectangle(741, 11, 3, 10);
    cr.rectangle(747, 11, 3, 10);
    cr.fill();
    // The icons at the right.
    cr.setSourceRGB(0.47, 0.78, 0.55);
    cr.arc(1041, 13, 3, 0, 2 * Math.PI);
    cr.arc(1048, 13, 3, 0, 2 * Math.PI);
    cr.fill();
    cr.setSourceRGB(0.2, 0.52, 0.89);
    round(1068, 9, 13, 14, 4);
    cr.fill();
    cr.setSourceRGB(0.95, 0.95, 0.95);
    write('de', 1104);
    cr.moveTo(1156, 22);
    cr.arc(1156, 22, 13, -0.75 * Math.PI, -0.25 * Math.PI);
    cr.closePath();
    cr.fill();
    round(1176, 9, 7, 14, 3);
    cr.fill();
    cr.moveTo(1199, 13);
    cr.lineTo(1205, 9);
    cr.lineTo(1205, 23);
    cr.lineTo(1199, 19);
    cr.closePath();
    cr.fill();
    round(1226, 10, 8, 13, 2);
    cr.fill();
    write('59 %', 1241);
    cr.restore();
}

/* The whole top bar, with what else is in it: the graves in their two
 * fields, and the weather over all of it.
 *   graves        how many
 *   transparency  how see-through the weather is behind the clock and the
 *                 buttons, in percent (the setting)
 *   sky           (t, relics, x) => what the sky is like, where x(relic) is
 *                 where one stands in the bar
 */
function wholeBarScene({name, title, note, graves, transparency = 50, sky = null, seconds = 14}) {
    // The graves, shared out over the two fields by how long they are.
    // (Not where the two mascots stand, so all of them can be seen.)
    const free = [[BAR_FIELDS[0][0] + 34, BAR_FIELDS[0][1]], [BAR_FIELDS[1][0], BAR_FIELDS[1][1] - 34]];
    const spans = free.map(([from, to]) => to - from);
    const relics = free.flatMap(([from], i) =>
        battlefield(Math.round(graves * spans[i] / (spans[0] + spans[1])), spans[i], 5 + i)
            .map(relic => ({...relic, x: from + relic.x})))
        .sort((a, b) => isFar(b) - isFar(a));
    const pieces = makeWeather(BAR_LENGTH, GRAVES_ON, BAR_FIELDS, 1 - transparency / 100);
    return {
        name, title, note,
        width: BAR_LENGTH,
        height: BAR_HEIGHT,
        seconds,
        fps: TICKS,
        draw(cr, t) {
            for (const relic of relics)
                drawRelic(cr, relic, relic.x, GRAVES_ON, 1, 1, relicFrame(relic, t));
            drawPieces(cr, pieces, 0, t, sky ? sky(t, relics) : {...weatherFor(graves), flash: 0});
            drawButtons(cr);
            const n = Math.floor(t * TICKS);
            drawMascot(cr, 286, poseAt(n, true), {prop: 'wizardHat', accent: CHAT_COLORS.cyan});
            drawMascot(cr, 998, poseAt(n, false), {prop: 'sword', accent: null});
        },
    };
}

// The light on a new grave: it comes, stays and goes.
const raysAt = t => Math.max(0, Math.min(1, t / 1.5, (WEATHER.rays - t) / 3));

/* A shot from afar, as the top bar plays it: one mascot takes aim, the
 * other one sees it coming and bursts.
 *   prop       the look of the one that shoots
 *   distance   how far apart they are
 *   way        1: it shoots to the right, -1: to the left
 */
function shotScene({name, title, note = '', prop, distance = 260, accent = null, way = 1}) {
    const margin = 46;
    const top = FLOOR - canvasSize({prop: null}).height;
    const xs = way > 0 ? [margin, margin + distance] : [margin + distance, margin];
    const [startX, startY] = shotStart(prop);
    const shot = makeShot(prop,
        [xs[0] + (way > 0 ? startX : BODY.width - startX), top + startY],
        [xs[1] + SHOT_HITS[0], top + SHOT_HITS[1]], accent);
    const burst = makeBurst({frame: 'armsUp', lift: 0}, MASCOT_COLORS, !shot.squeezed, shot.leaves);
    // The one that shoots gets blood on it when it hits, from however far.
    const bloody = {prop, accent};
    const chance = Math.random;
    Math.random = dice(3);
    addBlood(bloody, way);
    Math.random = chance;
    return {
        name, title, note,
        width: distance + BODY.width + 2 * margin,
        height: BAR_HEIGHT,
        seconds: Math.max(shot.seconds, shot.hits + BURST.seconds) + 0.7,
        fps: 30,
        draw(cr, t) {
            const aiming = t < shot.lowers;
            const away = Boolean(shot.gone) && t >= shot.gone[0] && t < shot.gone[1];
            const time = Math.floor(t * TICKS);
            drawMascot(cr, xs[0], aiming ? {frame: 'armsUp', lift: 2, look: 1, time, spin: time, kills: true} : {frame: 'stand', lift: 0, time, spin: time},
                {...(t >= shot.hits ? bloody : {prop, accent}), away}, aiming && way < 0);
            const other = {prop: 'crown', accent: null};
            const scared = {frame: 'armsUp', lift: 0, look: -way};
            if (t === 0)
                delete shot.victim;
            if (shot.takes !== undefined && t >= shot.takes) {
                // (From now on the shot shows the other one itself.)
                shot.victim ??= {grid: spriteGrid(scared, MASCOT_COLORS, other), at: [xs[1], top]};
            } else if (t < shot.hits) {
                drawMascot(cr, xs[1], t >= shot.flies ? scared : {frame: 'stand', lift: 0, look: -way}, other);
            }
            // (The burst is in front of the shot, as in the top bar.)
            drawShot(cr, shot, 1, t);
            if (t >= shot.hits && t < shot.hits + BURST.seconds)
                drawBurst(cr, burst, xs[1], top, 1, t - shot.hits);
        },
    };
}

/* Mascots side by side, each with another look. The first half of the time
 * they stand, the second half their Claudes work. Then the same looks in
 * the colour of a chat.
 */
function looksScene({name, title, note = '', looks, accent = null}) {
    const places = [];
    let x = 6;
    for (const prop of looks) {
        places.push([prop, x + bodyLeft({prop})]);
        x += canvasSize({prop}).width + 8;
    }
    const seconds = 16;
    return {
        name, title, note,
        width: x,
        height: BAR_HEIGHT,
        seconds,
        fps: TICKS,
        draw(cr, t) {
            const n = Math.floor(t * TICKS);
            for (const [prop, at] of places)
                drawMascot(cr, at, poseAt(n, t >= seconds / 2), {prop, accent});
        },
    };
}

/* One look in everything a mascot does, side by side: it stands, its Claude
 * works, it walks, it hops for you, it lies on the floor, and it is turned
 * to the left. Then the same in the colours of a few chats.
 */
function lookScene({name, title, note = '', prop, accents = [null]}) {
    const does = [
        n => poseAt(n, false),
        n => poseAt(n, true),
        n => ({...poseAt(n, false), frame: n % 2 ? 'walkB' : 'walkA', lift: n % 2, look: 1}),
        n => {
            const lift = [2, 4, 5, 4, 2, 0, 2, 3, 4, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0][n % 20];
            return {...poseAt(n, false), frame: lift > 0 ? 'armsUp' : 'stand', lift};
        },
        n => ({...poseAt(n, false), frame: 'loaf'}),
        n => ({...poseAt(n, false), frame: 'armsUp', lift: 2, look: 1}),
    ];
    const wide = canvasSize({prop}).width + 10;
    const left = bodyLeft({prop});
    return {
        name, title, note,
        width: 6 + wide * does.length * accents.length,
        height: BAR_HEIGHT,
        seconds: 18.7,
        fps: TICKS,
        draw(cr, t) {
            const n = Math.floor(t * TICKS);
            accents.forEach((accent, a) => {
                does.forEach((pose, i) => drawMascot(cr, 6 + left + wide * (a * does.length + i),
                    pose(n), {prop, accent}, i === does.length - 1));
            });
        },
    };
}

// What a mascot can do, n ticks after the scene began: each comes round again
// after ROUND ticks.
const ROUND = 96;
const HOP = [0, 1, 3, 4, 4, 3, 1, 0, 0, 0, 0, 0];
const STATES = {
    rests: n => ({...poseAt(n, false), held: false, freed: 99}),
    works: n => ({...poseAt(n, true), held: true, freed: 0}),
    // It hops until you come.
    calls: n => ({...poseAt(n, false), frame: HOP[n % 12] ? 'armsUp' : 'stand', lift: HOP[n % 12],
        calls: true, held: true, freed: 0}),
    // It works for a while, and then it is done: one hop, and what held it lets go.
    done: n => (n < 24 ? {...poseAt(n, true), held: true, freed: 0}
        : {...poseAt(n, false), lift: HOP[n - 24] ?? 0, held: false, freed: n - 24}),
    lies: n => ({...poseAt(n, false), frame: 'loaf', held: false, freed: 99}),
    walks: n => ({...poseAt(n, false), frame: n % 2 ? 'walkB' : 'walkA', lift: n % 2, look: 1, held: false, freed: 99}),
};

/* One look in every state, side by side, each in a field of the same width:
 * rests, works, needs you, done, lies, walks, and at work in a chat that is
 * blue.
 */
function statesScene(prop) {
    const wide = canvasSize({prop}).width + 4;
    const all = [...Object.keys(STATES).map(what => [what, null]), ['works', CHAT_COLORS.blue]];
    return {
        name: `states-${prop}`, title: PROPS[prop].name,
        note: 'It rests, works, needs you, is done, lies, walks, and works in a chat that is blue.',
        width: wide * all.length, height: BAR_HEIGHT, seconds: ROUND / TICKS, fps: TICKS, wide,
        draw(cr, t) {
            const n = Math.floor(t * TICKS + 0.01);
            all.forEach(([what, accent], i) => {
                cr.save();
                cr.rectangle(i * wide, 0, wide, BAR_HEIGHT);
                cr.clip();
                drawMascot(cr, i * wide + 2 + bodyLeft({prop}), STATES[what](n), {prop, accent});
                cr.restore();
            });
        },
    };
}

/* The top bar on an ordinary day. At the left they work, at the right one
 * needs you and one is done (see STATES).
 *   left, right   [[look, what it does, true: a raven sits on it], ...]
 *   lord          the king they work for
 */
function dayScene({name, title, note = '', left, right = [], lord = null}) {
    const length = 860;
    const places = [];
    const put = (list, from, way) => {
        let x = from;
        for (const [prop, what, raven] of list) {
            const design = {prop, accent: null, ...(raven ? {raven: 'here', lord} : {})};
            const wide = canvasSize(design).width;
            places.push([way > 0 ? x : x - wide, what, design]);
            x += way * (wide + 4);
        }
    };
    put(left, 74, 1);
    put(right, length - 110, -1);
    return {
        name, title, note,
        width: length, height: BAR_HEIGHT, seconds: ROUND / TICKS, fps: TICKS,
        draw(cr, t) {
            const n = Math.floor(t * TICKS + 0.01);
            cr.save();
            cr.setAntialias(Cairo.Antialias.DEFAULT);
            cr.setSourceRGB(0.95, 0.95, 0.95);
            cr.setLineWidth(7);
            cr.setLineCap(Cairo.LineCap.ROUND);
            cr.moveTo(18, 16);
            cr.lineTo(38, 16);
            cr.stroke();
            cr.selectFontFace('Sans', Cairo.FontSlant.NORMAL, Cairo.FontWeight.NORMAL);
            cr.setFontSize(13);
            cr.moveTo(length / 2 - 45, 21);
            cr.showText('Dec 24  13:57');
            for (const x of [length - 84, length - 56, length - 28]) {
                cr.arc(x, 16, 5, 0, 2 * Math.PI);
                cr.fill();
            }
            cr.restore();
            places.forEach(([x, what, design], i) =>
                // (Not all of them in step.)
                drawMascot(cr, x + bodyLeft(design), STATES[what]((n + i * 12) % ROUND), design));
        },
    };
}

/* A stroke of fate, as the whole top bar plays it: lightning from both
 * ends of the bar meets in a mascot, and it bursts.
 *   at      where the mascot stands in the bar
 *   seed    which bolt it is
 */
function fateScene({name, title, note = '', at = 300, seed = 3, length = BAR_LENGTH, buttons = true}) {
    const top = FLOOR - canvasSize({prop: null}).height;
    const design = {prop: 'crown', accent: null};
    const bolt = makeBolt(length, BAR_HEIGHT, [at + SHOT_HITS[0], top + SHOT_HITS[1]], dice(seed));
    const burst = makeBurst({frame: 'armsUp', lift: 0}, MASCOT_COLORS);
    const waits = 0.6;      // before it begins
    return {
        name, title, note,
        width: length,
        height: BAR_HEIGHT,
        seconds: waits + Math.max(bolt.seconds, bolt.hits + BURST.seconds) + 0.6,
        fps: 30,
        draw(cr, at_) {
            const t = at_ - waits;
            if (buttons)
                drawButtons(cr);
            if (t < bolt.hits) {
                drawMascot(cr, at, {frame: t >= bolt.seen ? 'armsUp' : 'stand', lift: 0}, design);
            } else if (t < bolt.hits + BURST.seconds) {
                drawBurst(cr, burst, at, top, 1, t - bolt.hits);
            }
            if (t >= 0 && t < bolt.seconds)
                drawBolt(cr, bolt, 1, t);
        },
    };
}

/* A mascot turns to dust (a stroke of fate), and the wind takes it.
 *   way    1: the wind blows to the right, -1: to the left
 */
function dustScene({name, title, note = '', prop = 'crown', accent = null, way = 1, length = 400}) {
    const design = {prop, accent};
    const at = way > 0 ? 70 : length - 70 - BODY.width;
    const top = FLOOR - canvasSize(design).height;
    const pose = {frame: 'stand', lift: 0, look: way, eyesClosed: false};
    const dust = makeDust(spriteGrid(pose, MASCOT_COLORS, design), way, dice(4));
    const waits = 0.7;
    return {
        name, title, note,
        width: length,
        height: BAR_HEIGHT,
        seconds: waits + dust.seconds + 0.5,
        fps: 30,
        draw(cr, at_) {
            const t = at_ - waits;
            if (t < 0)
                drawMascot(cr, at, pose, design);
            else if (t < dust.seconds)
                drawDust(cr, dust, at - bodyLeft(design), top, 1, t);
        },
    };
}

/* The fallen angel turns up: it falls out of the sky.
 *   way    1: it comes from the left, -1: from the right
 */
function fallScene({name, title, note = '', accent = null, way = 1, length = 400}) {
    const design = {prop: 'fallenAngel', accent};
    const at = way > 0 ? length - 150 : 150 - BODY.width;
    const ground = FLOOR - canvasSize(design).height + BODY.ground;
    const fall = makeFall(way, accent, dice(9));
    const waits = 0.5;
    return {
        name, title, note,
        width: length,
        height: BAR_HEIGHT,
        seconds: waits + FALL.seconds + 1.2,
        fps: 30,
        draw(cr, at_) {
            const t = at_ - waits;
            if (t >= FALL.lands) {
                const n = Math.floor((t - FALL.lands) * TICKS);
                drawMascot(cr, at, landingPose(n) ?? poseAt(n, false), design);
            }
            if (t >= 0 && t < FALL.seconds)
                drawFall(cr, fall, at + BODY.width / 2, ground, 1, t);
        },
    };
}

/* What can stand on the battlefield, side by side, with a mascot next to
 * it to see how big it is: each kind as it is, and as it leans or in
 * another colour.
 */
function galleryScene({name, title, note = '', kinds}) {
    const cloths = [[0.62, 0.13, 0.15], [0.21, 0.38, 0.64], [0.24, 0.48, 0.25]];
    const shown = [];
    let x = BODY.width + 14;
    kinds.forEach((kind, i) => {
        const leans = RELICS[kind].leans ?? 0;
        for (const [lean, cloth] of [[0, 0], [leans || 0, 1 + i % 2]]) {
            const relic = {kind, colour: cloths[cloth], flipped: false, lean};
            const {width} = relicSize(relic);
            shown.push([relic, x + Math.ceil(width / 2)]);
            x += width + 5 + Math.abs(lean);
        }
        x += 4;
    });
    return {
        name, title, note,
        width: x + 4,
        height: BAR_HEIGHT,
        seconds: 16 / 4.5,
        fps: TICKS,
        draw(cr, t) {
            // (What is far away first, so what is near stands in front.)
            drawMascot(cr, 6, poseAt(Math.floor(t * TICKS), false), {prop: null, accent: null});
            for (const [relic, at] of shown)
                drawRelic(cr, relic, at, GRAVES_ON, 1, 1, relicFrame(relic, t));
        },
    };
}

// Lightning as the top bar makes it: bright, dark for a moment, bright again.
const flashAt = (t, at) => (t >= at && t < at + 0.1) || (t >= at + 0.2 && t < at + 0.3) ? 1 : 0;

const free = Object.keys(PROPS).filter(name => isOwned(name) && !PROPS[name].royal);
const paid = Object.values(IN_CHESTS).flat();
// The kills of the halo and of the looks with a scenery: as they are, from close by, and right
// across the bar in the colour of a chat.
const kills = ['halo', ...Object.keys(LEGENDS)].flatMap(prop => [
    shotScene({name: `kill-${prop}`, title: `New: the kill of the ${PROPS[prop].name.toLowerCase()}`, prop}),
    shotScene({name: `kill-${prop}-near`, title: `${PROPS[prop].name}, with little room`, prop, distance: 74}),
    shotScene({name: `kill-${prop}-far`, title: `${PROPS[prop].name}, right across the bar, from the right`, prop,
        distance: 900, accent: CHAT_COLORS.pink, way: -1}),
]);
const scenes = [
    ...kills,
    shotScene({name: 'shot-crush', title: 'New: the bones of the necromancer',
        note: 'Ribs come out of the ground around the other one, snap shut and squeeze ' +
            'it until it bursts. The necromancer gets blood on it when it does, like ' +
            'everyone who shoots now. Use 1/4 speed to see the steps.', prop: 'necroStaff'}),
    shotScene({name: 'shot-crush-far', title: 'The bones of the necromancer, from the right',
        note: 'In the colour of a chat.', prop: 'necroStaff', distance: 500,
        accent: CHAT_COLORS.purple, way: -1}),
    looksScene({name: 'looks-free', title: 'Looks: the ones that are free',
        note: free.map(name => PROPS[name].name).join(', ') +
            '. They stand for 8 seconds, then their Claudes work.', looks: free}),
    looksScene({name: 'looks-coins', title: 'Looks: the ones for coins',
        note: paid.map(name => PROPS[name].name).join(', '),
        looks: paid}),
    looksScene({name: 'looks-new', title: 'New: samurai, necromancer, demon (and the fallen angel)',
        note: 'They stand for 8 seconds, then their Claudes work.',
        looks: ['samurai', 'necroStaff', 'demon', 'fallenAngel']}),
    looksScene({name: 'looks-new-colours', title: 'The new looks in the colours of chats',
        note: 'In a chat that is blue.', looks: ['samurai', 'necroStaff', 'demon', 'fallenAngel'],
        accent: CHAT_COLORS.blue}),
    shotScene({name: 'shot-slash', title: 'New: the cut of the samurai',
        note: 'One cut, right across the bar. The other one stands for a moment, then its ' +
            'upper half slides off and it bursts. Use 1/4 speed.', prop: 'samurai'}),
    shotScene({name: 'shot-slash-far', title: 'The cut of the samurai, from the right',
        note: 'In the colour of a chat.', prop: 'samurai', distance: 640,
        accent: CHAT_COLORS.pink, way: -1}),
    shotScene({name: 'shot-spear', title: 'New: Zeus throws his thunderbolt', prop: 'zeus'}),
    shotScene({name: 'shot-spear-far', title: 'The thunderbolt, from the right',
        note: 'In the colour of a chat.', prop: 'zeus', distance: 640,
        accent: CHAT_COLORS.blue, way: -1}),
    shotScene({name: 'shot-worm', title: 'New: the sandworm of the desert nomad', prop: 'nomad'}),
    shotScene({name: 'shot-worm-near', title: 'The sandworm, with little room', prop: 'nomad',
        distance: 60}),
    shotScene({name: 'shot-worm-far', title: 'The sandworm, from the right', prop: 'nomad',
        distance: 640, way: -1}),
    shotScene({name: 'shot-hellfire', title: 'New: the fire of the demon',
        note: 'It runs along the ground to the other one, and the ground blows up.',
        prop: 'demon'}),
    shotScene({name: 'shot-hellfire-far', title: 'The fire of the demon, right across the bar',
        note: 'From the right, in the colour of a chat.', prop: 'demon', distance: 640,
        accent: CHAT_COLORS.blue, way: -1}),
    dustScene({name: 'fate-dust', title: 'New: turned to dust',
        note: 'A stroke of fate, when nobody is there to kill it. The wind blows to where the bar is longer.'}),
    dustScene({name: 'fate-dust-left', title: 'Turned to dust, the other way',
        note: 'A fallen angel in a red chat.', prop: 'fallenAngel', accent: CHAT_COLORS.red, way: -1}),
    fallScene({name: 'spawn-fall', title: 'New: the fallen angel falls out of the sky',
        note: 'This is how a fallen angel turns up, instead of the portal or the dot.'}),
    fallScene({name: 'spawn-fall-left', title: 'The fall, from the right',
        note: 'In a chat that is cyan.', accent: CHAT_COLORS.cyan, way: -1}),
    lookScene({name: 'look-fallen-angel', title: 'The fallen angel',
        note: 'It stands, its Claude works (its halo flares up), it walks, it hops for ' +
            'you, it lies on the floor, it takes aim to the left. Every 9 seconds or so ' +
            'it loses a feather from its torn wing. Then the same in a chat that is red, ' +
            'and in one that is cyan.',
        prop: 'fallenAngel', accents: [null, CHAT_COLORS.red, CHAT_COLORS.cyan]}),
    fateScene({name: 'fate-lightning', title: 'Not used now: struck by lightning, across the whole bar',
        note: 'Kept for a character to come. Two bolts come in from the two ends of the bar and meet in the mascot. ' +
            'Use 1/4 speed to see the steps.'}),
    fateScene({name: 'fate-lightning-right', title: 'Struck by lightning, a mascot in the corner',
        note: 'Another bolt: each one is made up anew.', at: 990, seed: 11}),
    fateScene({name: 'fate-lightning-close', title: 'Struck by lightning, from close by',
        note: 'A piece of 360 pixels of the bar, so the bolt itself can be seen well.',
        at: 170, seed: 7, length: 360, buttons: false}),
    shotScene({name: 'shot-unholy', title: 'New: the wings of the fallen angel',
        note: 'Its feathers fly over and become two wings around the other one. They close, and are torn open.', prop: 'fallenAngel'}),
    shotScene({name: 'shot-unholy-far', title: 'The wings of the fallen angel, right across the bar',
        note: 'From the right, in the colour of a chat.', prop: 'fallenAngel', distance: 640,
        accent: CHAT_COLORS.red, way: -1}),
    looksScene({name: 'looks-blue', title: 'Looks in the colour of a chat',
        note: 'All of them, as in a chat that is blue.', looks: [...free, ...paid],
        accent: CHAT_COLORS.blue}),
    galleryScene({name: 'graves-stones', title: 'Graves: stones',
        note: 'Each one straight, then as far as it can lean.',
        kinds: ['stone', 'cross', 'raven', 'celtic', 'obelisk', 'broken']}),
    galleryScene({name: 'graves-wood', title: 'Graves: wood and earth',
        kinds: ['marker', 'mound', 'heap', 'tree', 'candle', 'skulls', 'fallen', 'impaled']}),
    galleryScene({name: 'graves-arms', title: 'Graves: arms',
        note: 'The cloth takes the colour of the chat that fell.',
        kinds: ['greatsword', 'sword', 'axe', 'spear', 'banner', 'arrows', 'shield', 'helmet', 'staff']}),
    galleryScene({name: 'graves-far', title: 'Graves: far away',
        kinds: ['farStone', 'farCross', 'farSword', 'farSpear', 'farBanner', 'farImpaled', 'farTree']}),
    barScene({
        name: 'weather-3', title: 'Fog, 3 graves',
        note: 'The first fog: a few banks drift along the ground.', graves: 3,
    }),
    barScene({
        name: 'weather-5', title: 'Fog and rain, 5 graves',
        note: 'It begins to rain, from the first clouds.', graves: 5,
    }),
    barScene({
        name: 'weather-8', title: 'Fog and rain, 8 graves', note: '', graves: 8,
    }),
    barScene({
        name: 'weather-14', title: 'Storm, 14 graves',
        note: 'All of it, with lightning after 4 and after 10 seconds.',
        graves: 14,
        sky: t => ({...weatherFor(14), flash: flashAt(t, 4) || flashAt(t, 10)}),
    }),
    barScene({
        name: 'weather-rays', title: 'Light on a new grave, in one field',
        note: `It stays for ${WEATHER.rays} seconds, here with the fog of 4 graves.`,
        graves: 4,
        seconds: WEATHER.rays,
        sky: (t, relics) => ({
            ...weatherFor(4), flash: 0,
            // (On the grave that is nearest to the middle.)
            rays: {x: 14 + [...relics].sort((a, b) => Math.abs(a.x - 190) - Math.abs(b.x - 190))[0].x,
                alpha: raysAt(t)},
        }),
    }),
    ...[50, 0, 25, 75, 100].map(transparency => wholeBarScene({
        name: `bar-storm-${transparency}`,
        title: `The whole bar in a storm, transparency ${transparency} %` +
            (transparency === 50 ? ' (as it comes)' : transparency === 100 ? ' (as it was)' : ''),
        note: 'The weather goes on behind the clock and the buttons. 12 graves, lightning ' +
            'after 4 and after 10 seconds.',
        graves: 12,
        transparency,
        sky: t => ({...weatherFor(12), flash: flashAt(t, 4) || flashAt(t, 10)}),
    })),
    wholeBarScene({
        name: 'bar-fog', title: 'The whole bar in fog, transparency 50 %',
        note: 'With 4 graves: fog alone.', graves: 4,
    }),
    wholeBarScene({
        name: 'bar-rays', title: 'Light on a new grave, over the whole bar',
        note: `The widest ray falls on the new grave (the one in the left field), and ` +
            `the light goes on to both sides. It stays for ${WEATHER.rays} seconds. ` +
            'Here with the fog of 4 graves.',
        graves: 4,
        seconds: WEATHER.rays,
        sky: (t, relics) => ({
            ...weatherFor(4), flash: 0,
            rays: {x: relics.find(relic => relic.x < 600 && !isFar(relic))?.x ?? 380, alpha: raysAt(t)},
        }),
    }),
    wholeBarScene({
        name: 'bar-rays-storm', title: 'Light on a new grave, in a storm',
        note: 'The new grave is in the right field this time. 12 graves.',
        graves: 12,
        seconds: WEATHER.rays,
        sky: (t, relics) => ({
            ...weatherFor(12), flash: 0,
            rays: {x: relics.find(relic => relic.x > 850 && !isFar(relic))?.x ?? 900, alpha: raysAt(t)},
        }),
    }),
    shotScene({name: 'shot-lightning', title: 'Lightning (wizard hat)',
        note: 'It crosses the bar from the one that shoots.', prop: 'wizardHat'}),
    shotScene({name: 'shot-lightning-far', title: 'Lightning, right across the bar',
        note: 'From the right, in the colour of a chat.', prop: 'wizardHat', distance: 640,
        accent: CHAT_COLORS.purple, way: -1}),
    shotScene({name: 'shot-lightning-near', title: 'Lightning, from close by', prop: 'wizardHat',
        distance: 44}),
    shotScene({name: 'shot-smite', title: 'Holy smite (halo, sun crown)', prop: 'halo'}),
    shotScene({name: 'shot-smite-far', title: 'Holy smite, right across the bar',
        note: 'From the right, in the colour of a chat.', prop: 'sunCrown', distance: 640,
        accent: CHAT_COLORS.cyan, way: -1}),
    shotScene({name: 'shot-arrow', title: 'Arrow (bow, archer hat)', prop: 'bow'}),
    shotScene({name: 'shot-fireball', title: 'Fireball (magic staff)', prop: 'staff'}),
    shotScene({name: 'shot-bullets', title: 'Bullets (pistol)', prop: 'pistol'}),
    shotScene({name: 'shot-whip', title: 'Whip', prop: 'whip'}),
    shotScene({name: 'shot-laser', title: 'Laser (dark helmet)', prop: 'darkHelmet'}),
    shotScene({name: 'shot-plasma', title: 'Plasma (potion)', prop: 'potion'}),
    shotScene({name: 'shot-orb', title: 'Magic orb', prop: 'orb'}),
];

// Every look with a costume in all it does, and the kings with their people.
for (const prop of Object.keys(PROPS).filter(name => PROPS[name].costume))
    scenes.push(statesScene(prop));
for (const king of KINGS) {
    const people = COURTS[king].length ? COURTS[king] : ['sword', 'staff', 'bow'];
    const [a, b = a, c = a] = people;
    scenes.push(dayScene({
        name: `day-${king}`, title: `${PROPS[king].name}, with those who work for him`, lord: king,
        note: 'He and three of them work. At the right one needs you, and one is done.',
        left: [[king, 'works'], [a, 'works', true], [b, 'works', true], [c, 'works', true]],
        right: [[a, 'calls', true], [people.at(-1), 'done']],
    }));
}
scenes.push(dayScene({
    name: 'day-looks', title: 'The looks with a scenery',
    note: 'At the left they work, at the right one needs you and two rest.',
    left: [['windRose', 'works'], ['stoneWreath', 'works'], ['frostStag', 'works']],
    right: [['goldenGates', 'rests'], ['sunWheel', 'rests'], ['windRose', 'calls']],
}));

// ---- the places in the title bar ----------------------------------------------

// All five ages of a place side by side, from new to nearly all used up.
// `room`: how wide it may be, `light`: in a light title bar.
function placeScene(place, prop, colour, {room, light = false, kind = ''} = {}) {
    const design = {prop, accent: CHAT_COLORS[colour] ?? null, place};
    const name = homeOf(design);
    const cut = cutOf(name, design, room);
    const each = cut.width + 14;
    return {
        name: `place-${name}${kind && `-${kind}`}`,
        title: `Title bar: ${({...PLACES, ...OWN_PLACES, ...KING_PLACES})[name].name}${kind && `, ${kind}`}`,
        note: 'Used up: 0 to 25 %, to 50 %, to 75 %, to 90 %, and more.',
        width: each * 5, height: HEIGHT + 6, seconds: 14, fps: TICKS, back: light ? [0.94, 0.94, 0.94] : [0.18, 0.18, 0.20],
        draw(cr, t) {
            const tick = Math.round(t * TICKS);
            const pose = {frame: Math.floor(tick / 4) % 2 ? 'workB' : 'workA', lift: 0,
                eyesClosed: tick % 47 < 2, look: 0, twinkle: false, time: tick, spin: tick * 2.4,
                busy: true};
            // (All at work, but Icarus rests in the second half.)
            const works = t < 7;
            const way = Math.min(tick, Math.round(7 * TICKS));
            for (let age = 0; age < 5; age++) {
                const used = [8, 37, 62, 82, 97][age];
                const cut = cutOf(name, design, room, used);
                const now = {used, time: tick, speed: Number(works || isRoyal(name)), way};
                const step = isRoyal(name) ? tick : Math.floor(tick / 2) * paceOf(name, true);
                cr.save();
                cr.translate(7 + age * each, 3);
                drawPlace(cr, 1, name, age, design.accent, {cut, light, used});
                drawLife(cr, 1, name, age, design.accent, step, pose, design, cut, now);
                cr.restore();
            }
        },
    };
}
scenes.push(placeScene('castle', 'crown', 'red'), placeScene('tree', 'wizardHat', 'purple'),
    placeScene('camp', 'sword', 'cyan'));
// Those of the legendary looks and of the kings: as they are, in a narrow
// window, and in a light one.
for (const prop of [...Object.keys(OWN_PLACES), ...Object.keys(KING_PLACES)]) {
    scenes.push(placeScene('camp', prop), placeScene('camp', prop, null, {room: 70, kind: 'narrow'}),
        placeScene('camp', prop, null, {light: true, kind: 'light'}));
}

// ---- every scene into a file, and the page -----------------------------------

GLib.mkdir_with_parents(folder, 0o755);
const shown = [];
for (const scene of scenes) {
    const count = Math.max(1, Math.round(scene.seconds * scene.fps));
    const rows = Math.min(count, MOST_ROWS);
    const columns = Math.ceil(count / rows);
    const [w, h] = [scene.width * SCALE, scene.height * SCALE];
    shown.push({...scene, count, rows, w, h});
    // (A scene that was not asked for keeps the file it has.)
    if (only.length && !only.some(word => scene.name.includes(word)))
        continue;

    const sheet = new Cairo.ImageSurface(Cairo.Format.ARGB32, columns * w, rows * h);
    sheet.setDeviceScale(SCALE, SCALE);
    const cr = new Cairo.Context(sheet);
    cr.setAntialias(Cairo.Antialias.NONE);
    for (let n = 0; n < count; n++) {
        cr.save();
        cr.translate(Math.floor(n / rows) * scene.width, (n % rows) * scene.height);
        cr.rectangle(0, 0, scene.width, scene.height);
        cr.clip();
        cr.setSourceRGB(...(scene.back ?? BAR));
        cr.paint();
        scene.draw(cr, n / scene.fps);
        cr.restore();
    }
    cr.$dispose();
    sheet.writeToPNG(GLib.build_filenamev([folder, `${scene.name}.png`]));
    print(`${scene.name}: ${count} pictures of ${w} x ${h}`);
}

// (For pages of your own: what there is, and how it is laid out.)
GLib.file_set_contents(GLib.build_filenamev([folder, 'scenes.json']), JSON.stringify(shown.map(
    ({name, title, w, h, count, rows, fps, wide}) => ({name, title, w, h, count, rows, fps, wide: wide && wide * SCALE}))));

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Claude Mascots: preview</title>
<style>
    body { margin: 0; background: #1b1b1d; color: #d8d8dc; font: 14px/1.4 system-ui, sans-serif; }
    header { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 6px 18px;
        align-items: center; padding: 10px 20px; background: #26262a; border-bottom: 1px solid #000; }
    header b { margin-right: 6px; }
    button { background: #3a3a40; color: inherit; border: 1px solid #55555c; border-radius: 6px;
        padding: 4px 11px; font: inherit; cursor: pointer; }
    button.on { background: #d97757; border-color: #d97757; color: #1b1b1d; }
    main { padding: 6px 20px 60px; }
    section { margin: 22px 0; }
    h2 { margin: 0; font-size: 15px; }
    p { margin: 2px 0 8px; color: #9a9aa2; }
    .real { margin-bottom: 8px; }
    canvas { display: block; image-rendering: pixelated; background: #131313; max-width: none; }
    .wide { overflow-x: auto; padding-bottom: 4px; }
    small { color: #77777f; }
</style>
</head>
<body>
<header>
    <span><b>Claude Mascots</b> <small>as on a ${SCALE * 100} % screen</small></span>
    <span><button id="play" class="on">Pause</button> <button id="back">&lt;</button>
        <button id="on">&gt;</button></span>
    <span id="speeds">Speed <button data-v="1" class="on">1</button><button data-v="0.5">1/2</button><button
        data-v="0.25">1/4</button></span>
    <span id="zooms">Enlarged <button data-v="2">2x</button><button data-v="3" class="on">3x</button><button
        data-v="4">4x</button><button data-v="6">6x</button></span>
</header>
<main>
${shown.map(s => `<section>
    <h2>${s.title}</h2>
    <p>${s.note} <small>${s.count} pictures, ${s.fps.toFixed(1)} a second</small></p>
    <div class="real"><canvas data-real="1"></canvas></div>
    <div class="wide"><canvas data-name="${s.name}" data-w="${s.w}" data-h="${s.h}" data-count="${s.count}"
        data-rows="${s.rows}" data-fps="${s.fps}"></canvas></div>
</section>`).join('\n')}
</main>
<script>
    const stamp = ${Date.now()};
    let playing = true, speed = 1, zoom = 3, clock = 0, last = null;
    const scenes = [...document.querySelectorAll('canvas[data-name]')].map(canvas => {
        const d = canvas.dataset;
        const image = new Image();
        image.src = d.name + '.png?' + stamp;
        const real = canvas.closest('section').querySelector('canvas[data-real]');
        for (const c of [canvas, real]) {
            c.width = +d.w;
            c.height = +d.h;
        }
        return {canvas, real, image, w: +d.w, h: +d.h, count: +d.count, rows: +d.rows, fps: +d.fps, shown: -1};
    });
    function size() {
        const ratio = window.devicePixelRatio || 1;
        for (const s of scenes) {
            // One pixel of the picture is one pixel of this screen, and
            // then so many times as big.
            s.real.style.width = s.w / ratio + 'px';
            s.canvas.style.width = s.w / ratio * zoom + 'px';
        }
    }
    function draw(force) {
        for (const s of scenes) {
            const n = Math.floor(clock * s.fps) % s.count;
            if ((n === s.shown && !force) || !s.image.complete)
                continue;
            s.shown = n;
            for (const c of [s.canvas, s.real]) {
                const g = c.getContext('2d');
                g.clearRect(0, 0, s.w, s.h);
                g.drawImage(s.image, Math.floor(n / s.rows) * s.w, (n % s.rows) * s.h, s.w, s.h,
                    0, 0, s.w, s.h);
            }
        }
    }
    function frame(now) {
        if (playing && last !== null)
            clock += (now - last) / 1000 * speed;
        last = now;
        draw(false);
        requestAnimationFrame(frame);
    }
    function choose(id, set) {
        document.getElementById(id).addEventListener('click', e => {
            if (!e.target.dataset.v)
                return;
            for (const b of e.currentTarget.querySelectorAll('button'))
                b.classList.toggle('on', b === e.target);
            set(+e.target.dataset.v);
        });
    }
    choose('speeds', v => { speed = v; });
    choose('zooms', v => { zoom = v; size(); });
    const play = document.getElementById('play');
    play.addEventListener('click', () => {
        playing = !playing;
        play.textContent = playing ? 'Pause' : 'Play';
        play.classList.toggle('on', playing);
    });
    // One picture back or on (of the slowest scenes: a ninth of a second).
    const step = by => { playing = false; play.textContent = 'Play'; play.classList.remove('on'); clock = Math.max(0, clock + by / 9.09); };
    document.getElementById('back').addEventListener('click', () => step(-1));
    document.getElementById('on').addEventListener('click', () => step(1));
    for (const s of scenes)
        s.image.addEventListener('load', () => draw(true));
    size();
    requestAnimationFrame(frame);
</script>
</body>
</html>
`;
GLib.file_set_contents(GLib.build_filenamev([folder, 'index.html']), page);
print(GLib.build_filenamev([folder, 'index.html']));
