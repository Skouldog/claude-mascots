// SPDX-License-Identifier: GPL-3.0-or-later

/* Claude Mascots
 *
 * One little mascot in the top bar for every window with Claude Code in it.
 *
 *   - While Claude works, the mascot types at the left side of the bar.
 *   - Whenever it is your turn, the mascot is in the right corner, next to
 *     the tray icons: it lies on the floor there while the session is fresh
 *     and nothing was asked yet, it walks there and stands when Claude is
 *     finished, and it hops there when Claude needs you.
 *   - A click on a mascot opens its window. A right click opens a small
 *     menu: the coins, the look of this mascot, sounds on or off, and the
 *     settings window (prefs.js).
 *   - Several Claudes in one window share one mascot: tabs, and the chats
 *     that Claude Code runs in the background (its "agent view"). The mascot
 *     then shows the most urgent of them: one that needs you, else one that
 *     works, else one that is finished.
 *   - A chat that starts other chats in the background is the king: its
 *     mascot wears a big crown, and those chats have a mascot each.
 *     When one of them begins to work, a raven of the king brings it a
 *     letter and stays on its arm until it is finished (royal.js). This can
 *     be switched off.
 *   - The same goes for the helper agents that a chat has at work in the
 *     background, inside the chat itself. They also have a short name next
 *     to them (helpers.js). One that is finished waits in the corner until
 *     you click on it, or until it gets a new job.
 *   - Each king has a way of his own with his people (ways.js, flow.js): they
 *     are only there while they work. One of the shadow king's ravens turns
 *     into each of them, vines hold them, and crush them when they are
 *     finished. Their ravens wait for you then, on a branch in the corner
 *     (shadowstage.js). Another king hurls a ball of fire, and so on.
 *   - If Claude says that it only waits for its agents, it is not your turn:
 *     then its mascot sits in the middle of the bar and watches them. If it
 *     says that it is your turn, it hops in the corner until you click on it
 *     (turn.js).
 *   - The mascot of the Claude window that is in front has a soft box
 *     behind it.
 *   - Every mascot wears one prop (a hat, or something to hold), so they
 *     can be told apart. If the chat has a colour (/color), the prop takes
 *     it, and most props move a little now and then. The pixel art for all
 *     of it is in sprites.js.
 *   - A folder can have a look of its own (in the menu: "Keep
 *     look for …"). A Claude that starts there always wears it, and no other
 *     mascot gets it, so a project is easy to find again.
 *   - Every message you send to Claude earns one coin. Coins unlock more
 *     looks, in the settings window.
 *   - If you switch it on, a sound plays when Claude is finished or needs
 *     you, and an explosion when a mascot bursts.
 *   - A new mascot comes out of a portal (in the colour of its chat), or
 *     starts as an orange dot that whirls and grows into it; either way it
 *     is wound up at first and unwinds. When its window is closed, the
 *     mascot next to it strikes it and it bursts. Whoever stands next to
 *     that gets blood on it (and whoever shot it from afar), more every
 *     time: after five it is bathed in it and drips. (Its menu can wash it.)
 *     The pictures for this are in effects.js; both can be switched off.
 *   - /clear in a Claude kills its mascot as well, and a new, clean one
 *     with the same look and colour takes its place.
 *   - You can kill a mascot yourself: take it with the mouse, pull it out
 *     of the bar and let go. Only the mascot goes, never
 *     the Claude. (If that still runs, a new one comes as soon as it does
 *     something.)
 *   - If you use the Claude app, where all chats are in one window, the
 *     settings can give every chat a mascot of its own instead.
 *   - If you switch it on, a window with a Claude in it takes a soft shade
 *     of its chat's colour, title bar and all (tint.js).
 *   - If you switch it on, the mascot also stands in the title bar of its
 *     window (titlebar.js), in a small place of its own: a castle, a tree
 *     or a camp (places.js). Two lines next to it show how much of your
 *     usage limits is used up (usage.js), and the more that is, the more
 *     the place falls apart.
 *   - The extras, switched off at first: a mascot that bursts leaves a
 *     grave behind somewhere in the bar, until you log out (graves.js).
 *     Over a few graves fog drifts, and over more it rains as well; that
 *     weather goes on over the whole bar, behind the clock and the buttons
 *     (weather.js). A mascot is shot from across the bar: with an arrow,
 *     a fireball, bullets, a whip, a bolt of lightning and more (that
 *     comes before the strike of the mascot next to it). Or fate comes for
 *     one that stands alone: it turns to dust (fate.js). And a mascot whose
 *     chat has grown long drags a chain, a very long one an iron ball as
 *     well (both in extras.js).
 *   - Many of the moving pictures are "films", made from the animations of
 *     pixelfx (see films.js).
 *
 * How it knows what Claude is doing: Claude Code runs the small script in
 * hooks/mascot-hook.sh whenever something happens. That script writes one
 * status note per session into ~/.cache/claude-mascots/. This extension
 * watches that folder.
 *
 * How the top bar is used:
 *   - "home slot":   an empty spacer at the end of the left side of the bar
 *                    (after the clock, if the clock is there too). It keeps
 *                    room free for the mascots that work there.
 *   - "corner slot": the same, in front of the tray icons, for the mascots
 *                    that wait for you.
 *   - "layer":       an invisible, zero-width holder at the very right end
 *                    of the bar. All mascots live in it and are shifted to
 *                    their place, so they can walk freely across the bar.
 *   - "back":        the same at the very left end of the bar, for what is
 *                    behind everything: the graves and the weather. The bar
 *                    paints what is in it from left to right, so the clock
 *                    and the buttons are painted over what is in "back",
 *                    and the mascots in "layer" over all of it.
 */
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {FIFTH, fifthParts, fifthPose} from './angel.js';
import {
    BURST, DOT, FALL, PORTAL, drawBurst, drawDot, drawEmerging, drawFall, drawPortal, makeBurst,
    makeFall,
} from './effects.js';
import {CHAIN, SHOTS, SHOT_HITS, drawChain, drawShot, makeShot, shotStart} from './extras.js';
import {DUST, drawDust, makeDust} from './fate.js';
import {
    drawRelic, isFar, makeRelic, relicFrame, relicFrames, relicRoom, relicSize,
} from './graves.js';
import {forgetFilms} from './films.js';
import {Flow} from './flow.js';
import {howLong, shortName} from './helpers.js';
import {LEVELS, levelOf} from './levels.js';
import {within} from './painter.js';
import {PLACES} from './places.js';
import {PLAQUE, drawPlaque, plaqueWidth} from './chestfilm.js';
import {countKill, killsOf} from './chests.js';
import {BIRD_OF, COURTS, KINGS} from './court.js';
import {drawFlight, makeFlight} from './royal.js';
import {lineUp, nextTo} from './row.js';
import {Perch, ShadowStage} from './shadowstage.js';
import {
    coinsLeft, colorForFolder, folderColors, noteFolderColors, playSound,
} from './shared.js';
import {
    BLOOD_FULL, BODY, CHAT_COLORS, COIN_FPS, COIN_STEPS, MASCOT_COLORS, PROPS, UNBORN,
    addBlood, animated, bodyLeft, canvasSize, drawCoin, drawSprite, isOwned, landingPose,
    paintParts, perchOf, pictureStep, spriteGrid, twinkles,
} from './sprites.js';
import {isTint, tintWindow} from './tint.js';
import {ROOMY_WINDOWS, TitleBar} from './titlebar.js';
import {seeCall, settleTurns} from './turn.js';
import {readUsage, usageNow} from './usage.js';
import {WAYS} from './ways.js';
import {FOG_EVERY, STEP, WEATHER, makeWeather, paintPiece, weatherFor} from './weather.js';

const STATUS_DIR = 'claude-mascots';

const TICK_MS = 110;            // speed of the little animations (and STEP in weather.js)
const WALK_SPEED = 260;         // pixels per second
const WALK_MAX_SECONDS = 3.5;   // long walks speed up to take at most this
const GAP = 4;                  // space between two mascots
const FOLLOW_DISTANCE = 4;      // shifts this small are followed without walking
const HOUSEKEEPING_SECONDS = 30;

// The feet of every mascot stand where an icon of this size, centred in the
// bar, would end. The soft box behind a mascot is this tall.
const ICON_SIZE = 24;

// How strong the soft box is (0 = invisible, 1 = white).
const BOX_ACTIVE = 0.17;    // the mascot of the Claude window in front
const BOX_HOVER = 0.13;     // added while the mouse is on a mascot

const STATUSES = ['idle', 'working', 'done', 'waiting'];
// Who is at the left: those whose Claude works. All that wait for you are in
// the corner.
const HOME_STATUSES = ['working'];
// (One that waits for its helper agents is "watching", in the middle of the
// bar, and one that says it is your turn is "calling", in the corner. No note
// says that by itself: see turn.js.)
// A mascot that was not asked anything yet lies down. It stands for this
// many steps first, when it has just come.
const LIE_DOWN_AFTER = 4;
// One that watches its agents looks over to them for so many steps, and then
// straight ahead for a few.
const WATCHES = [52, 14];

const STATUS_TEXT = {
    idle: 'ready',
    working: 'working…',
    done: 'finished',
    waiting: 'needs you',
    watching: 'waiting for its agents',
    calling: 'your turn',
};

// The same, for counting several chats ("2 working, 1 finished").
const COUNT_TEXT = {
    idle: 'ready',
    working: 'working',
    done: 'finished',
    waiting: 'waiting for you',
    watching: 'waiting for agents',
    calling: 'your turn',
};

// Which sound belongs to which status (the names of the settings).
const SOUND_FOR = {done: 'sound-done', calling: 'sound-done', waiting: 'sound-waiting'};

// The king's raven (see royal.js).
const COURT_SIZE = Math.max(...Object.values(COURTS).map(court => court.length));
const RAVEN_APART = 5;          // ticks between two ravens that leave the king
const SENDS_FOR = 7;            // ticks the king has his arms up

// The short name next to a helper agent.
const TAG_GAP = 3;              // room between the two
const TAG_AFTER = 5;            // and after the name
const TAG_LEAST = 30;           // with less room than this there is no name
const TAG_MARKS = {done: '✓ ', waiting: '! '};

// The people of a king who has a way of his own (see flow.js). When the others
// move up, what holds them drags them along: at least this fast (pixels per
// second), and never for longer than this.
const DRAG_SPEED = 120;
const DRAG_SECONDS = 0.45;
const PICTURE_HEIGHT = canvasSize({}).height;

// A sound is only played for something that has just happened.
const SOUND_MAX_AGE_MS = 5000;

// If one mascot stands for several chats, it shows the most urgent status.
// From the least to the most urgent:
const URGENCY = ['idle', 'watching', 'done', 'working', 'calling', 'waiting'];

// How high the mascot is off the ground, step by step.
const HOP_ONCE = [2, 4, 5, 4, 2, 0];
const HOP_FOR_ATTENTION = [
    2, 4, 5, 4, 2, 0,
    2, 3, 4, 3, 2, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

// It is your turn: one hop after the other, with its arms down. (One that
// needs a permission throws them up, hops twice and then waits a while.)
const HOP_ON = [...HOP_ONCE, 0, 0, 0, 0];

// Coming and going. Sizes are in pixels of a 100 % screen.
const SPAWN_STYLES = ['portal', 'dot'];     // what "random" chooses from
const SPAWN_ROOM = 10;          // room to each side of the body, for the portal
                                // and for a new mascot that still turns
const NEIGHBOUR_REACH = 14;     // mascots this near to each other are neighbours
const STRIKE_MS = 430;          // a strike: lean back, lunge, and back again
const STRIKE_BACK = 3;          // how far it leans back first
const STRIKE_DEPTH = 6;         // how far into the other one it lunges
const SWELL_MS = 240;           // a mascot with nobody near swells up and bursts
const RESCAN_AFTER_CLOSE_MS = 1200;
const PULLED_OUT = 10;          // so far out of the bar it has to be let go to die
const SPLAT_ABOVE = 32;         // room over a mascot that bursts outside the bar

// The extras. Sizes are in pixels of a 100 % screen here too.
const GRAVE_RISES = 0.7;        // seconds a new grave takes to come out of the ground
const GRAVE_GAP = 2;            // room between two graves
const GRAVE_KEEP_OFF = 10;      // room between the graves and the clock
const GRAVE_TRIES = 24;         // so many spots are tried for a new grave
const SHOT_ROOM = 48;           // room around a shot, for its picture
const WEATHER_SLEEPS = 120;     // seconds without you at the computer: the weather stands still
const TOKENS = 1000;            // the settings count the length of a chat in thousands

// Windows that can show a Claude: the terminals, and the Claude app.
const CLAUDE_WINDOWS =
    /ptyxis|terminal|console|kitty|alacritty|wezterm|ghostty|tilix|konsole|foot|claude/i;

// Which program ran which session: the king is found by it after /clear.
const programs = new Map();

// Which window belongs to which session (session id -> window id).
// This is kept outside the extension object on purpose: GNOME switches
// extensions off and on again around the lock screen, and the mascots should
// still know their windows afterwards. Only plain numbers are stored here.
const windowIds = new Map();

// The window where a background chat was last used, and the window where any
// Claude was last used, and the window that was last in front (window ids, 0:
// not known). Kept outside as well.
const lastWindow = {background: 0, any: 0, front: 0};

// The chats that worked for a king with a way of his own (see ways.js), are
// finished, and whose raven you have sent home. (They go on, so nothing else
// says that. For helper agents it is their note that is thrown away.) Kept
// outside as well.
const sentHome = new Set();

// Which look belongs to which mascot (mascot key -> {prop, accent, place};
// place: where it lives in the title bar of its window, see places.js). Kept
// outside for the same reason, so a mascot keeps its prop after the lock screen.
const designs = new Map();

/* The graves in the bar: what is left where a mascot burst (see graves.js).
 * Kept outside too, so they are still there after the lock screen. A log
 * out starts GNOME Shell anew, and with it the list: the field is clean.
 *   {kind, colour, flipped}   what stands there
 *   side      'home': it is measured from the left end of the place where
 *             the mascots work, to the right. 'corner': from the right end
 *             of the corner, to the left.
 *   offset    how far from there its middle is, in pixels of a 100 % screen
 */
const graves = [];

/* The weather over the graves (see weather.js), kept outside as well, so
 * it goes on after the lock screen.
 *   clock         the seconds the weather has moved for: its own time
 *   fog, rain     how much there is of each right now, 0 to 1
 *   flashAt       when lightning lights up the sky next (0: not planned),
 *   flashFrom     and when it last did
 *   rays          {grave, from}: light falls on this grave, since then
 *                 (null: on none)
 */
const sky = {clock: 0, fog: 0, rain: 0, flashAt: 0, flashFrom: -1, rays: null};

// Is a chat, or a helper agent, finished with its work?
const isOver = ({status}) => status === 'done' || status === 'calling';

// A number somewhere in [from, to].
function between([from, to]) {
    return from + Math.random() * (to - from);
}

// Turns a text into a number, always the same one for the same text.
function numberFrom(text) {
    let n = 5381;
    for (let i = 0; i < text.length; i++)
        n = (n * 33 + text.charCodeAt(i)) >>> 0;
    return n;
}

// When this computer was switched on, in milliseconds since 1970 (0 if
// unknown). Notes from before that belong to Claude sessions that are gone.
function bootTime() {
    try {
        const [, bytes] = GLib.file_get_contents('/proc/uptime');
        const uptime = parseFloat(new TextDecoder().decode(bytes));
        if (uptime > 0)
            return Date.now() - uptime * 1000;
    } catch {
    }
    return 0;
}

// One clock for everything that the kings do with their people, in seconds.
const clock = () => GLib.get_monotonic_time() / 1e6;

// A mascot that stands still, for the pictures in the menu.
const STILL = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
// One that hangs on the mouse.
const RUNNING = {...STILL, frame: 'walkA'};
const MENU_PICTURE_WIDTH = 36;  // room for a look (some are wider)
const MENU_PICTURE_PAD = 4;
// The room of two of them, with what is between them (see stylesheet.css).
const MENU_PICTURE_TWICE = 2 * MENU_PICTURE_WIDTH + 2 * MENU_PICTURE_PAD + 2 * 4 + 2;
const MENU_LOOKS_ACROSS = 6;    // so many looks side by side in the menu
const MENU_COIN_SIZE = 22;      // the room of the coin
const MENU_COIN_ZOOM = 2;       // and how big the coin is painted in it
const BAR_COLOR = [0.075, 0.075, 0.075];

// A small picture of a look, for the menu. It stands on a dark tile, like
// in the top bar, so that light props can be seen in a light menu too.
// `room`: how wide it is at least.
function lookPicture(prop, room = MENU_PICTURE_WIDTH) {
    const design = {prop, accent: null};
    const size = canvasSize(design);
    const tileWidth = room + 2 * MENU_PICTURE_PAD;
    const from = room > MENU_PICTURE_WIDTH ? Math.floor((tileWidth - size.width) / 2) : MENU_PICTURE_PAD;
    const tileHeight = size.height + MENU_PICTURE_PAD;
    const area = new St.DrawingArea({
        style: `width: ${tileWidth}px; height: ${tileHeight}px;`,
        y_align: Clutter.ActorAlign.CENTER,
    });
    area.connect('repaint', () => {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        const px = width / tileWidth;
        const radius = 5 * px;

        cr.arc(width - radius, radius, radius, -Math.PI / 2, 0);
        cr.arc(width - radius, height - radius, radius, 0, Math.PI / 2);
        cr.arc(radius, height - radius, radius, Math.PI / 2, Math.PI);
        cr.arc(radius, radius, radius, Math.PI, 1.5 * Math.PI);
        cr.closePath();
        cr.setSourceRGB(...BAR_COLOR);
        cr.fill();

        cr.translate(from * px, 0);
        drawSprite(cr, size.width * px, size.height * px, STILL, MASCOT_COLORS, design);
        cr.$dispose();
    });
    return area;
}

// A small coin that spins, for the menu. (It spins as long as it is there.)
function coinPicture() {
    const area = new St.DrawingArea({
        style: `width: ${MENU_COIN_SIZE}px; height: ${MENU_COIN_SIZE}px;`,
        y_align: Clutter.ActorAlign.CENTER,
    });
    let step = 0;
    area.connect('repaint', () => {
        const cr = area.get_context();
        const [width, height] = area.get_surface_size();
        drawCoin(cr, width / 2, height / 2, MENU_COIN_ZOOM * width / MENU_COIN_SIZE, step);
        cr.$dispose();
    });
    const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.round(1000 / COIN_FPS), () => {
        step = (step + 1) % COIN_STEPS;
        area.queue_repaint();
        return GLib.SOURCE_CONTINUE;
    });
    area.connect('destroy', () => GLib.source_remove(id));
    return area;
}

// The soft box behind a mascot.
function paintBox(cr, width, height, px, strength) {
    const radius = 6 * px;
    const top = height - ICON_SIZE * px;
    cr.arc(width - radius, top + radius, radius, -Math.PI / 2, 0);
    cr.arc(width - radius, height - radius, radius, 0, Math.PI / 2);
    cr.arc(radius, height - radius, radius, Math.PI / 2, Math.PI);
    cr.arc(radius, top + radius, radius, Math.PI, 1.5 * Math.PI);
    cr.closePath();
    cr.setSourceRGBA(1, 1, 1, strength);
    cr.fill();
}

/* A picture that plays once among the mascots and then goes away: a portal
 * or a burst. `paint(cr, width, height, seconds)` draws it. */
const Effect = GObject.registerClass(
class Effect extends St.DrawingArea {
    _init(seconds, paint) {
        super._init({reactive: false});

        this.absX = 0;          // where its middle is on the screen
        this.follow = null;     // a mascot it stays with, if any
        this._seconds = 0;
        this._cues = [];

        this.connect('repaint', area => {
            const cr = area.get_context();
            const [width, height] = area.get_surface_size();
            paint(cr, width, height, this._seconds);
            cr.$dispose();
        });

        this._timeline = new Clutter.Timeline({actor: this, duration: seconds * 1000});
        this._timeline.connect('new-frame', (_timeline, ms) => {
            this._seconds = ms / 1000;
            this._runCues();
            this.queue_repaint();
        });
        this._timeline.connect('completed', () => this.destroy());
        this._lookId = 0;
        this.connect('destroy', () => {
            this._timeline.stop();
            if (this._lookId)
                GLib.source_remove(this._lookId);
            this._lookId = 0;
            // Nothing that was to happen is forgotten.
            this._seconds = Infinity;
            this._runCues();
        });
    }

    // Do something when the picture has played for this many seconds.
    cue(seconds, action) {
        this._cues.push({seconds, action});
    }

    _runCues() {
        const due = this._cues.filter(cue => cue.seconds <= this._seconds);
        this._cues = this._cues.filter(cue => cue.seconds > this._seconds);
        due.forEach(cue => cue.action());
    }

    play() {
        this._timeline.start();
        // A picture that is on no screen never goes on, and what waits for it
        // would never happen: the bar got shorter, or a screen is gone. So it
        // ends if nothing moved for a second. (While a window covers the bar
        // it waits.)
        let last = -1;
        this._lookId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
            if (!this.mapped || this._seconds !== last) {
                last = this.mapped ? this._seconds : -1;
                return GLib.SOURCE_CONTINUE;
            }
            this._lookId = 0;
            this.destroy();
            return GLib.SOURCE_REMOVE;
        });
    }
});

const Mascot = GObject.registerClass(
class Mascot extends St.Button {
    _init(key, design, scale) {
        super._init({
            style_class: 'claude-mascot',
            can_focus: false,
            track_hover: true,
            opacity: 0,
            // Left click: open the window. Right click: the menu.
            button_mask: St.ButtonMask.ONE | St.ButtonMask.THREE,
        });

        this.key = key;         // what it stands for, see _keyFor()
        this.sessions = [];     // the Claude sessions it stands for
        this.windowId = 0;      // its window, if known
        this.design = design;   // {prop, accent}: what it wears
        this.active = false;    // true while its Claude window is in front
        this.status = 'idle';
        this.place = null;      // 'home', 'middle' or 'corner'
        this.absX = null;       // where it is on the screen right now
        this.targetX = 0;       // where it wants to be
        this.walking = false;
        this.speed = WALK_SPEED;
        this.direction = 1;
        this.cwd = '';
        this.quiet = false;     // true: it turns up without a show
        this.showBlood = true;  // false: its blood stains are not painted
        this.attack = null;     // {direction, finish} while it strikes another,
                                // or shoots at it; finish() ends that at once
        this.lunge = 0;         // how far it leans out of its place for that
        this.facing = 1;        // -1 while it is turned to the left for that:
                                // its picture is mirrored then
        this.burst = false;     // true once it has burst
        this.usedAt = 0;        // when you last wrote to one of its chats
        this.away = false;      // true while its prop is somewhere else (an
                                // orb that was sent off)
        this.tokens = 0;        // how long its longest chat is, in tokens
        this.shackle = 0;       // 1: it drags a chain, 2: a ball as well
        this.trail = null;      // the picture of that chain
        this.tag = null;        // the short name next to it (helper agents)
        this.tagText = '';      // the whole name, with its mark
        this.tagMark = '';      // only the mark (it needs you, it is finished)
        this.tagRoom = 0;       // how much room it takes
        this.ballX = null;      // where the ball is on the screen
        this.bump = 0;          // 1 while the ball hops over a bump

        this.heir = null;       // the new mascot that gets its place (/clear)
        this.waits = false;     // true for that one, until the place is free
        this.held = false;      // true while you drag it with the mouse
        this.droppedAt = null;  // where you let go of it outside the bar, to
                                // kill it: [x of its body, y of its picture]

        this._sendsUntil = 0;   // the king has his arms up until this tick
        this._gotAt = null;     // the tick it got a letter: it hops
        this.raven = null;      // the raven of the king: 'coming', or 'here'
                                // while it sits on this one
        this.lordKey = null;    // the key of that king
        this.settled = false;   // true once it was seen whether it has one
        this.man = null;        // one of the people of a king who has a way of
                                // his own: what becomes of him (see flow.js),
        this.gore = 0;          // how many of them have died (0 to 5),
        this.dragged = 0;       // how fast he is dragged along right now, and
        this.crosses = false;   // whether he has to walk to another place
        this.spot = null;       // where it stands at the left, from there on
        this.blaze = null;      // {from, finish} while its halo breaks
        this.unseen = false;    // true while a picture shows it coming instead
        this._landedAt = null;  // the tick it was whole, if it hops for that
        this._animStart = 0;
        this._lastTick = 0;
        // Counts up, for what moves by itself. (It starts anywhere, so
        // that mascots with the same look do not move in step.)
        this._time = Math.floor(Math.random() * 60);
        this._spin = 0;         // the same, but faster while Claude works
        this._blinkAt = 20 + Math.floor(Math.random() * 30);
        this._pose = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
        this._poseKey = '';
        this._twinkles = twinkles(design);

        this._scale = scale;
        this._canvas = new St.DrawingArea({style_class: 'claude-mascot-canvas'});
        this._resize();
        this._canvas.connect('repaint', area => {
            const cr = area.get_context();
            const [width, height] = area.get_surface_size();
            const box = (this.active ? BOX_ACTIVE : 0) + (this.hover ? BOX_HOVER : 0);
            if (this.facing < 0) {
                cr.translate(width, 0);
                cr.scale(-1, 1);
            }
            if (box > 0)
                paintBox(cr, width, height, width / this._size.width, box);
            drawSprite(cr, width, height, this._pose, MASCOT_COLORS, this.shown);
            cr.$dispose();
        });
        this.connect('notify::hover', () => this._canvas.queue_repaint());
        this.set_child(this._canvas);
        this.set_pivot_point(0.5, 1);

        this._gone = false;
        this.connect('destroy', () => {
            this._gone = true;
        });
    }

    // The drawing surface. A mascot that holds something is a bit wider,
    // and one with wings is wider to both sides: `bodyLeft` is how far its
    // body is from the left edge then. (absX is where its body begins.)
    _resize() {
        this._size = canvasSize(this.shown);
        this.pixelWidth = this._size.width * this._scale;
        this.pixelHeight = this._size.height * this._scale;
        this.bodyLeft = bodyLeft(this.shown) * this._scale;
        this._canvas.style =
            `width: ${this._size.width}px; height: ${this._size.height}px;`;
        this._canvas.queue_repaint();
    }

    // Wear another prop (a name from PROPS).
    setProp(prop) {
        if (this.design.prop === prop)
            return;
        this.design.prop = prop;
        this._twinkles = twinkles(this.design);
        this._poseKey = '';
        this._resize();
    }

    // The look that was chosen for it, also while it is a king or works for
    // one.
    get look() {
        return this.design.own ?? this.design.prop;
    }

    // Is it a king right now?
    get royal() {
        return Boolean(PROPS[this.design.prop]?.royal);
    }

    // Put on what a king wears, or one of his people (a name from PROPS), or
    // be an ordinary mascot again (null). Its own look is kept for later
    // (design.own). Returns whether that changed anything.
    dress(costume) {
        const {own} = this.design;
        if (costume === (own === undefined ? null : this.design.prop))
            return false;
        if (costume && own === undefined)
            this.design.own = this.design.prop;
        else if (!costume)
            delete this.design.own;
        this.setProp(costume ?? own);
        return true;
    }

    // It sends a raven off, or a letter has come for it.
    sends(tick, direction) {
        this._sendsUntil = tick + SENDS_FOR;
        this._sendsTo = direction;
    }

    gets(tick) {
        this._gotAt = tick;
    }

    // A raven is on its way to it ('coming': it makes room), sits on it
    // ('here'), or has left (null).
    // `lord` is the look of the king whose raven it is.
    setRaven(raven, lord = this.design.lord) {
        this.raven = raven;
        if (raven) {
            this.design.raven = raven;
            this.design.lord = lord;
            this.design.landed = this._time;
        } else {
            delete this.design.raven;
        }
        this._poseKey = '';
        this._resize();
    }

    // The colour of the chat, for the accent of the prop (null: none).
    setAccent(accent) {
        if (this.design.accent === accent)
            return;
        this.design.accent = accent;
        this._canvas.queue_repaint();
    }

    setActive(active) {
        if (this.active === active)
            return;
        this.active = active;
        this._canvas.queue_repaint();
    }

    // Is it there, to be seen and clicked?
    setUnseen(unseen) {
        this.unseen = unseen;
        this.reactive = !unseen;
        this.opacity = unseen ? 0 : 255;
    }

    // What it looks like right now: its design, without the blood if that
    // is switched off, and without its prop while that is away.
    get shown() {
        const away = this.away || this.blaze !== null;
        if (this.showBlood && !away)
            return this.design;
        const shown = {...this.design, away};
        if (!this.showBlood) {
            shown.blood = null;
            shown.kills = 0;
        }
        return shown;
    }

    // The same without the raven, for the title bar.
    get portrait() {
        return this.raven ? {...this.shown, raven: undefined} : this.shown;
    }

    // Turn to the left (-1) or back to the right (1). What it holds is on
    // the other side then; its body stays where it is (see _applyPositions).
    face(facing) {
        if (this.facing === facing)
            return;
        this.facing = facing;
        this._canvas.queue_repaint();
    }

    // How far its picture is shifted to the left, so that its body is in
    // its place: by what it has to the left of its body, and while it is
    // mirrored by what it has to the right of it.
    get shift() {
        return this.facing < 0
            ? this.pixelWidth - BODY.width * this._scale - this.bodyLeft
            : this.bodyLeft;
    }

    // Where its picture begins and ends on the screen.
    get leftEdge() {
        return this.absX - this.bodyLeft;
    }

    get rightEdge() {
        return this.absX - this.bodyLeft + this.pixelWidth;
    }

    // Its prop goes off somewhere (the orb flies, the whip lashes out), or
    // is back.
    setAway(away) {
        if (this.away === away)
            return;
        this.away = away;
        this._canvas.queue_repaint();
    }

    // Blood from a mascot that burst next to it. `side`: -1 it came from the
    // left, 1 from the right.
    splash(side) {
        addBlood(this.design, side);
        this._poseKey = '';
        this._resize();
    }

    wash() {
        delete this.design.blood;
        delete this.design.kills;
        this._poseKey = '';
        this._resize();
    }

    // It has killed `victim`, or stood right next to it. Returns whether that
    // brings it to its next level (see levels.js): it looks different then, and
    // may need more room. The same death never counts twice.
    fell(victim) {
        if (this._deaths?.has(victim))
            return false;
        (this._deaths ??= new WeakSet()).add(victim);
        const before = levelOf(this.design);
        this.design.felled = (this.design.felled ?? 0) + 1;
        if (levelOf(this.design) === before)
            return false;
        this._poseKey = '';
        this._resize();
        return true;
    }

    // As if it had just appeared: it has not seen anyone die.
    forget() {
        delete this.design.felled;
        this._poseKey = '';
        this._resize();
    }

    get bloody() {
        return this.showBlood && this.design.blood?.length > 0;
    }

    setShowBlood(show) {
        if (this.showBlood === show)
            return;
        this.showBlood = show;
        this._poseKey = '';
        this._resize();
    }

    // How it stands right now.
    get pose() {
        return this._pose;
    }

    // Stand like this from now on (for a mascot that no longer moves).
    freeze(pose) {
        this._pose = {...this._pose, ...pose};
        this._poseKey = '';
        this._canvas.queue_repaint();
    }

    // Still on its way in, or in your hand? Then it cannot strike anyone, and
    // stays clean.
    get absent() {
        return this.unseen || this._landedAt !== null || this.held;
    }

    // Restart the animation of the current state from its first picture.
    restartAnimation(tick) {
        this._animStart = tick;
        this.advance(tick);
    }

    // The same, but it is done with hopping: it just stands there.
    settle(tick) {
        this._animStart = tick - HOP_ONCE.length;
        this.advance(tick);
    }

    // Called on every animation tick; repaints only if the picture changed.
    advance(tick) {
        const n = Math.max(0, tick - this._animStart);
        let pose = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};

        if (this.attack) {
            pose.frame = 'armsUp';
            pose.lift = 2;
            // (A mirrored mascot looks the other way by itself.)
            pose.look = this.attack.direction * this.facing;
            pose.kills = true;
        } else if (this.walking) {
            pose.frame = n % 2 ? 'walkB' : 'walkA';
            pose.lift = n % 2 ? 1 : 0;
            pose.look = this.direction;
        } else if (this.blaze) {
            Object.assign(pose, fifthPose((tick - this.blaze.from) * TICK_MS / 1000));
        } else if (this.man && (this.man.state !== 'held' || this.status === 'watching')) {
            // He is not held yet, or his own agents work for him: he hangs
            // there.
        } else if (this.status === 'watching') {
            // It sits there and looks over to those that work. Whatever comes
            // and goes, it stays calm: there is nothing for you to do.
            pose.frame = n >= LIE_DOWN_AFTER ? 'loaf' : 'stand';
            pose.look = n % (WATCHES[0] + WATCHES[1]) < WATCHES[0] ? -1 : 0;
        } else if (tick < this._sendsUntil) {
            pose.frame = 'armsUp';
            pose.look = this._sendsTo;
        } else if (this._gotAt !== null && tick - this._gotAt < HOP_ONCE.length) {
            pose.lift = HOP_ONCE[Math.max(0, tick - this._gotAt)];
        } else if (this.status === 'working') {
            pose.frame = Math.floor(n / 4) % 2 ? 'workB' : 'workA';
            pose.typed = n;
            // Magic in progress: a staff sparkles.
            pose.twinkle = this._twinkles && Math.floor(n / 3) % 2 === 1;
        } else if (this.status === 'waiting') {
            pose.lift = HOP_FOR_ATTENTION[n % HOP_FOR_ATTENTION.length];
            pose.frame = pose.lift > 0 ? 'armsUp' : 'stand';
        } else if (this.status === 'calling') {
            pose.lift = St.Settings.get().enable_animations ? HOP_ON[n % HOP_ON.length] : 0;
        } else if (this.status === 'done') {
            pose.lift = n < HOP_ONCE.length ? HOP_ONCE[n] : 0;
        } else if (!this.unseen && n >= LIE_DOWN_AFTER) {
            // Nothing asked yet: it lies on the floor.
            pose.frame = 'loaf';
        }

        if (tick >= this._blinkAt + 2)
            this._blinkAt = tick + 25 + Math.floor(Math.random() * 40);
        pose.eyesClosed = tick >= this._blinkAt;

        // What moves by itself all the time: a magic orb, dripping blood.
        const working = this.status === 'working' &&
            (!this.man || (this.man.state === 'held' && !this.walking));
        const steps = Math.max(0, tick - this._lastTick);
        this._lastTick = tick;
        this._time += steps;
        this._spin += steps * (working ? 2.4 : 1);
        if (animated(this.shown)) {
            pose.time = this._time;
            pose.spin = this._spin;
            pose.busy = working;
            // (Some costumes show that: see bound.js.)
            pose.calls = this.status === 'waiting' && !this.walking;
            pose.held = working || this.status === 'waiting' || this.status === 'watching';
            if (pose.held)
                this._freedAt = null;
            else if (this._freedAt === null)
                this._freedAt = this._time;
            // (One that was not held before is free all the time.)
            pose.freed = pose.held ? 0 : this._time - (this._freedAt ?? -99);
        }
        if (this.man) {
            // (See bound.js.)
            Object.assign(pose, {
                held: true, freed: 0, grown: this.man.grown, bound: this.man.bound,
                gore: this.gore, drag: Math.sign(this.dragged),
            });
        }

        // A new mascot that has just grown from a dot: it opens its eyes
        // and hops.
        if (this._landedAt !== null) {
            const landing = landingPose(tick - this._landedAt);
            if (landing)
                pose = {...pose, ...landing};
            else
                this._landedAt = null;
        }

        // (What moves by itself often rests: a new picture only when it
        // looks different.)
        const step = pose.time === undefined ? '' : pictureStep(this.shown, pose.time, pose);
        const key = `${pose.frame}/${pose.lift}/${pose.eyesClosed}/${pose.look}/` +
            `${pose.twinkle}/${step}/${pose.busy}/${pose.calls}/${pose.held}/` +
            `${pose.grown}/${pose.bound}/${pose.gore}/${pose.drag}`;
        if (key !== this._poseKey) {
            this._pose = pose;
            // (While a window covers the bar nobody can see it: it is painted
            // anew as soon as the bar is back.)
            this._poseKey = this.mapped ? key : '';
            if (!this.mapped)
                return;
            this._canvas.queue_repaint();
            // Its chain hangs on its leg, and moves with it.
            this.trail?.queue_repaint();
        }
    }

    // Three ways to turn up. The plain one: pop up.
    appear() {
        this.set_scale(0.2, 0.2);
        this._fadeIn(0, 140);
        this.ease({
            scale_x: 1,
            scale_y: 1,
            duration: 280,
            mode: Clutter.AnimationMode.EASE_OUT_BACK,
        });
    }

    // Become visible. (Not together with the growing: that goes a little
    // too far and comes back, which the fading must not do.)
    _fadeIn(delay, duration) {
        this.ease({
            opacity: 255,
            delay,
            duration,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    // The two other ways are pictures of their own (see _spawn): a portal
    // it comes out of, or an orange dot that grows into it. That picture
    // shows the mascot until it is whole; the mascot itself waits unseen in
    // its place.
    waitUnseen() {
        this.unseen = true;
    }

    // It is whole: from now on it is there itself. `hop`: it opens its eyes
    // and gives a small hop.
    arrive(tick, hop) {
        this.unseen = false;
        if (this._gone)
            return;
        this.opacity = 255;
        if (hop)
            this._landedAt = tick;
        this.restartAnimation(tick);
    }

    // Swell up, then do `then` (burst).
    swell(then) {
        this.ease({
            scale_x: 1.3,
            scale_y: 1.3,
            duration: SWELL_MS,
            mode: Clutter.AnimationMode.EASE_IN_QUAD,
            onStopped: () => {
                if (!this._gone)
                    then();
            },
        });
    }

    // The plain way to go: shrink away.
    leave() {
        this.reactive = false;
        this.ease({
            opacity: 0,
            scale_x: 0.2,
            scale_y: 0.2,
            duration: 220,
            mode: Clutter.AnimationMode.EASE_IN_QUAD,
            onStopped: () => {
                if (!this._gone)
                    this.destroy();
            },
        });
    }
});

export default class ClaudeMascotsExtension extends Extension {
    enable() {
        this._sessions = new Map(); // session id -> what its note says
        this._mascots = new Map();  // mascot key -> Mascot
        this._home = [];            // mascots working at the left, leftmost first
        this._corner = [];          // mascots in the corner, nearest the tray first
        this._middle = [];          // and those that watch their agents, leftmost first
        this._dying = new Set();    // mascots about to burst: still in their place
        this._effects = new Set();  // portals and bursts that are playing
        this._field = null;         // what holds the graves, once there is one:
        this._pictures = [];        // their pictures (far away, and near), and
        this._lively = new Map();   // an actor for every grave that moves
        this._fieldKey = '';        // where the graves were when it was painted
        this._rising = new Set();   // graves that are coming out of the ground
        this._weather = null;       // what holds the weather over the bar, and
        this._weatherItems = [];    // its pieces
        this._weatherKey = '';      // where the fields were when they were made
        this._sceneMoves = false;   // true while graves or weather need the tick
        this._asleep = false;       // true while nobody is at the computer
        this._enabled = true;
        this._signals = [];
        this._tick = 0;
        this._layerX = 0;
        this._backX = 0;
        this._homeSlotMisplaced = false;
        this._menu = null;              // the menu of a mascot, while it is open
        this._titleBars = new Map();    // window id -> the TitleBar on it
        this._lastRaven = 0;            // the tick the last one left
        this._usage = null;             // how much of your limits is used
        this._drag = null;              // {mascot, picture, ...} while you drag one
        this._flow = null;              // what becomes of the people of a king,
        this._shadows = null;           // and what is seen of that
        this._remeasure = false;        // a name may have another width than before
        this._clockX = null;            // where the clock is in the bar
        this._bar = '';                 // where the bar is, and how wide
        this._tooEarly = false;         // nobody could be put in his place yet
        this._cornerEnd = undefined;    // the right end of the corner
        this._enabledAt = Date.now();   // sounds are only for news after this

        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._scale = scale;

        // The settings: sounds, and the looks that were unlocked with coins.
        // If they cannot be read (the extension was copied by hand instead
        // of with install.sh), the mascots still work, without the menu.
        try {
            this._settings = this.getSettings();
        } catch (e) {
            console.warn(`claude-mascots: no settings, please run install.sh: ${e}`);
            this._settings = null;
        }
        if (this._settings) {
            // A folder has a new look: the mascots that are there change.
            this._connect(this._settings, 'changed::folder-looks', () => {
                for (const mascot of this._mascots.values()) {
                    const look = this._lookForFolder(mascot.cwd);
                    if (look)
                        this._setLook(mascot, look);
                }
            });
            // A folder has another colour.
            noteFolderColors(this._settings);
            this._connect(this._settings, 'changed::folder-colors', () => {
                noteFolderColors(this._settings);
                for (const session of this._sessions.values())
                    session.color = this._colorOf(session);
                this._regroup();
                this._updateTitleBars();
            });
            // Bursting switched off: the blood is gone too.
            this._connect(this._settings, 'changed::explode', () => {
                for (const mascot of this._mascots.values())
                    mascot.setShowBlood(this._bloodShown());
                this._showGore();
                this._makeRoom();
            });
            // Another king: his people change with him.
            this._connect(this._settings, 'changed::king-look', () => this._regroup());
            // One mascot for every chat, or one for every window again.
            this._connect(this._settings, 'changed::per-chat', () => {
                this._regroup();
                this._markActive();
            });
            // The king and all who work for him: on, or off. The same for
            // the names next to the helper agents.
            this._connect(this._settings, 'changed::king', () => this._scan());
            this._connect(this._settings, 'changed::agent-names', () => {
                this._updateTags();
                this._queueLayout();
            });
            // The windows take the colours of their chats, or give them back.
            this._connect(this._settings, 'changed::window-tint', () => this._updateTints());
            // The mascots move into the title bars, or out of them.
            this._connect(this._settings, 'changed::title-bar', () => this._updateTitleBars());
            // The graves switched off: the field is cleared.
            this._connect(this._settings, 'changed::graves', () => this._showField());
            this._connect(this._settings, 'changed::weather', () => this._updateWeather());
            // The weather behind the clock and the buttons: more of it, or less.
            this._connect(this._settings, 'changed::weather-transparency',
                () => this._buildWeather());
            // The chains: on, off, or from another length on.
            for (const key of ['chains', 'chain-from', 'ball-from']) {
                this._connect(this._settings, `changed::${key}`, () => {
                    for (const mascot of this._mascots.values())
                        this._updateTrail(mascot);
                    this._layout();
                });
            }
        }

        this._homeSlot = new St.Widget({width: 0});
        this._cornerSlot = new St.Widget({width: 0});
        this._layer = new St.Widget({
            layout_manager: new Clutter.FixedLayout(),
            width: 0,
        });
        // What is behind everything else in the bar: the graves, and the
        // weather, which goes on behind the clock and the buttons. It is the
        // first thing in the bar, so all the rest is painted over it.
        this._back = new St.Widget({
            layout_manager: new Clutter.FixedLayout(),
            width: 0,
        });

        this._shadows = new ShadowStage(this._layer, scale, TAG_GAP * scale);
        this._flow = new Flow(this._makeStage());

        const panel = Main.panel;
        panel._rightBox.insert_child_at_index(this._cornerSlot, 0);
        panel._rightBox.add_child(this._layer);
        this._placeHomeSlot();

        // Whenever something in the top bar moves, work out the places again.
        for (const actor of [panel, panel._leftBox, panel._centerBox,
            panel._rightBox, this._homeSlot, this._cornerSlot])
            this._connect(actor, 'notify::allocation', () => this._queueLayout());

        // The layer is what the mascots are attached to. If it moves, keep
        // the mascots where they are on the screen (before the next repaint).
        this._connect(this._layer, 'notify::allocation', () => {
            this._measureLayer();
            this._applyPositions();
        });
        this._connect(this._back, 'notify::allocation', () => {
            this._measureLayer();
            this._placeField();
        });

        // The mascots work at the end of the left side of the bar. If
        // something else joins the left side (the clock, while music plays),
        // move the spacer behind it again. (And what is behind everything
        // stays the first thing there.)
        this._connect(panel._leftBox, 'child-added', () => {
            if (panel._leftBox.get_last_child() !== this._homeSlot ||
                panel._leftBox.get_first_child() !== this._back) {
                this._homeSlotMisplaced = true;
                this._queueLayout();
            }
        });

        // The mascot of the window in front stands out. And if you bring the
        // window of one that calls you to the front, you have been to see it.
        // (Not if it was there all the time: you may have left the computer.
        // Nor if only the overview or the lock screen was in between.)
        lastWindow.front ||= global.display.focus_window?.get_id() ?? 0;
        this._connect(global.display, 'notify::focus-window', () => {
            this._markActive();
            const front = global.display.focus_window;
            if (!front || front.get_id() === lastWindow.front)
                return;
            lastWindow.front = front.get_id();
            // (The Claude app has all chats in one window: which one do you see?)
            if (!this._perChat())
                [...this._mascots.values()].filter(m => this._findWindow(m) === front).forEach(m => this._answer(m));
        });

        // A window was closed: its Claudes may live on in the background.
        this._connect(global.window_manager, 'destroy',
            (_wm, actor) => this._forgetWindow(actor.meta_window?.get_id()));

        // Drives the walking, in step with the screen's refresh.
        this._walkLoop = new Clutter.Timeline({
            actor: this._layer,
            duration: 1000,
            repeat_count: -1,
        });
        this._walkLoop.connect('new-frame', () => this._walkStep());
        // The same for what the kings do with their people.
        this._flowLoop = new Clutter.Timeline({
            actor: this._layer,
            duration: 1000,
            repeat_count: -1,
        });
        this._flowLoop.connect('new-frame', () => this._stepFlow());
        // While a window covers the whole screen the bar is not there. Then
        // nothing moves with every picture of the screen, and afterwards it
        // goes on where it was.
        this._connect(this._layer, 'notify::mapped', () => {
            if (this._layer.mapped) {
                this._wakeFlow();
                this._remeasure = true;
                this._queueLayout();
            } else {
                this._flowLoop.stop();
                this._walkLoop.stop();
            }
        });

        this._dir = Gio.File.new_for_path(
            GLib.build_filenamev([GLib.get_user_cache_dir(), STATUS_DIR]));
        this._watchStatusDir();

        this._housekeepingId = GLib.timeout_add_seconds(GLib.PRIORITY_LOW,
            HOUSEKEEPING_SECONDS, () => {
                if (!this._dir.query_exists(null))
                    this._watchStatusDir();
                this._scan();
                return GLib.SOURCE_CONTINUE;
            });

        // The mascots of the Claudes that are already there just pop up.
        // The show is for those that come later.
        this._starting = true;
        this._scan();
        this._starting = false;

        // The graves from before the lock screen are still there.
        this._showField();
        this._watchIdle();
    }

    disable() {
        this._enabled = false;
        for (const id of ['_housekeepingId', '_tickId', '_scanId', '_lateScanId', '_layoutId']) {
            if (this[id])
                GLib.source_remove(this[id]);
            this[id] = 0;
        }

        this._monitor?.cancel();
        this._monitor = null;
        this._dir = null;

        for (const id of [this._idleId, this._activeId]) {
            if (id)
                this._idleMonitor?.remove_watch(id);
        }
        this._idleMonitor = null;
        this._idleId = this._activeId = 0;

        this._walkLoop?.stop();
        this._walkLoop = null;
        this._flowLoop?.stop();
        this._flowLoop = null;

        for (const [actor, id] of this._signals)
            actor.disconnect(id);
        this._signals = null;

        this._hideTip();
        this._closeMenu();
        this._endDrag();
        this._settings = null;

        // The windows get their own colours back.
        for (const actor of global.get_window_actors())
            tintWindow(actor, null);
        for (const bar of [...this._titleBars.values()])
            bar.destroy();
        this._titleBars = null;
        this._desktop = null;

        for (const actor of [...this._mascots.values(), ...this._dying, ...this._effects])
            actor.destroy();
        this._mascots = null;
        this._dying = null;
        this._effects = null;
        this._rising = null;
        this._field = null;         // (it goes with what it is in, below)
        this._pictures = null;
        this._lively = null;
        this._weather = null;       // (and so does this)
        this._weatherItems = null;
        this._sessions = null;
        this._home = null;
        this._corner = null;
        this._middle = null;

        this._shadows.destroy();
        this._shadows = null;
        this._flow = null;
        this._layer.destroy();
        this._back.destroy();
        this._homeSlot.destroy();
        this._cornerSlot.destroy();
        this._layer = null;
        this._back = null;
        this._homeSlot = null;
        this._cornerSlot = null;

        // The pictures of the films that were kept (see films.js).
        forgetFilms();
    }

    _connect(actor, signal, handler) {
        this._signals.push([actor, actor.connect(signal, handler)]);
    }

    // ---- status notes ---------------------------------------------------

    _watchStatusDir() {
        this._monitor?.cancel();
        this._monitor = null;
        try {
            GLib.mkdir_with_parents(this._dir.get_path(), 0o700);
            this._monitor = this._dir.monitor_directory(
                Gio.FileMonitorFlags.WATCH_MOVES, null);
            this._monitor.connect('changed', () => this._queueScan());
        } catch (e) {
            console.warn(`claude-mascots: cannot watch the status folder: ${e}`);
        }
    }

    _queueScan() {
        if (this._scanId)
            return;
        this._scanId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 30, () => {
            this._scanId = 0;
            this._scan();
            return GLib.SOURCE_REMOVE;
        });
    }

    // Read every status note and make the mascots match.
    _scan() {
        const startedAt = bootTime();
        let files;
        try {
            files = this._dir.enumerate_children('standard::name',
                Gio.FileQueryInfoFlags.NONE, null);
        } catch {
            files = null;
        }

        const names = [];
        try {
            let info;
            while (files && (info = files.next_file(null)))
                names.push(info.get_name());
            files?.close(null);
        } catch {
        }

        let notes = [];
        for (const name of names) {
            if (name.startsWith('.') || !name.endsWith('.json'))
                continue;
            const note = this._readNote(this._dir.get_child(name), startedAt);
            if (note)
                notes.push(note);
        }

        // One Claude program runs one session at a time. If two notes name
        // the same program, the older note is of a session that the program
        // has left behind (/clear, /resume): throw it away.
        const newest = new Map();
        for (const note of notes) {
            const pid = Number(note.pid) || 0;
            const other = newest.get(pid);
            if (pid > 0 && (!other || (Number(note.ts) || 0) > (Number(other.ts) || 0)))
                newest.set(pid, note);
        }
        notes = notes.filter(note => {
            const pid = Number(note.pid) || 0;
            if (pid <= 0 || newest.get(pid) === note)
                return true;
            this._throwAway(note.session_id);
            return false;
        });

        // Some chats are finished, but only wait for their helper agents.
        settleTurns(notes);

        // A helper agent lives inside a chat. If that is gone, so is the
        // helper. (And without a king there are no mascots for helpers.)
        const chats = new Set(notes.filter(n => !n.agent).map(n => n.session_id));
        const king = this._settings?.get_boolean('king') ?? false;
        notes = notes.filter(note => {
            if (!note.agent)
                return true;
            if (!chats.has(note.by))
                this._throwAway(note.session_id);
            return king && chats.has(note.by);
        });

        const seen = new Set();
        for (const note of notes) {
            seen.add(note.session_id);
            this._updateSession(note);
        }
        for (const id of [...this._sessions.keys()]) {
            if (!seen.has(id)) {
                this._sessions.delete(id);
                windowIds.delete(id);
                sentHome.delete(id);
            }
        }

        this._usage = readUsage(this._dir.get_path()) ?? this._usage;
        this._regroup();
        this._markActive();
    }

    // Throw the note of a chat (or of a helper agent) away.
    _throwAway(id) {
        try {
            this._dir.get_child(`${id}.json`).delete(null);
        } catch {
        }
    }

    _readNote(file, startedAt) {
        let note;
        try {
            const [, bytes] = file.load_contents(null);
            note = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
            return null;
        }

        if (typeof note?.session_id !== 'string' || !STATUSES.includes(note.status))
            return null;

        // The Claude that wrote this note is gone (window closed, crash, or
        // the computer was restarted since): throw the note away.
        const pid = Number(note.pid) || 0;
        const stamp = Number(note.ts) || 0;
        const fromBeforeRestart = stamp > 0 && stamp < startedAt;
        if (fromBeforeRestart ||
            (pid > 0 && !GLib.file_test(`/proc/${pid}`, GLib.FileTest.EXISTS))) {
            try {
                file.delete(null);
            } catch {
            }
            return null;
        }
        return note;
    }

    _updateSession(note) {
        const id = note.session_id;
        let session = this._sessions.get(id);
        if (!session) {
            session = {id, key: null, lastStamp: 0};
            this._sessions.set(id, session);
            // (When you last wrote to it is not known. For a background
            // chat it stays like that until you do, and nobody ever writes to
            // a helper agent.)
            session.usedAt = note.kind === 'bg' || note.agent ? 0 : Number(note.ts) || 0;
        }

        session.status = note.status;
        // A helper agent of a chat (see _isHelper): what its job is called.
        session.agent = typeof note.agent === 'string' ? note.agent : '';
        session.name = typeof note.name === 'string' ? note.name : '';
        // (The look that a folder keeps is for the chat, not for its helpers.)
        session.cwd = typeof note.cwd === 'string' && !session.agent ? note.cwd : '';
        // Its colour, or that of the folder. (Claude Code gives it that one as
        // well, a moment later; 'default' is a colour, too: you chose none.)
        session.noted = {color: note.color, cwd: typeof note.cwd === 'string' ? note.cwd : ''};
        session.color = this._colorOf(session);
        session.pid = Number(note.pid) || 0;
        // A chat that Claude Code runs in the background (its "agent view"),
        // not a Claude that was started by hand in a terminal.
        session.background = note.kind === 'bg';
        // How long the chat is by now, in tokens (for the ball and chain).
        session.tokens = Number(note.ctx) || 0;
        // The chat that started it, if one did (see _lordOf).
        session.by = typeof note.by === 'string' ? note.by : '';
        if (session.pid)
            programs.set(id, session.pid);

        // You have just typed into this Claude, so the window in front right
        // now is its window. Remember it. The same goes for a Claude you
        // have just started by hand. Background chats start on their own
        // (Claude Code even keeps spare ones ready), so their start says
        // nothing about the window in front.
        const stamp = Number(note.ts) || 0;
        const justHappened = stamp !== session.lastStamp &&
            Math.abs(Date.now() - stamp) < 3000;
        const byHand = note.event === 'UserPromptSubmit' ||
            (note.event === 'SessionStart' && !session.background);
        if (justHappened && byHand)
            this._rememberWindow(session);
        // When you last wrote to it (see _markActive).
        if (byHand)
            session.usedAt = stamp;
        // Another chat gave it a job (see _kingOf): the program of that one,
        // until the job is done.
        if (note.event === 'Job')
            session.errand = Number(note.from) || 0;
        else if (byHand || ['done', 'calling', 'idle'].includes(note.status))
            session.errand = 0;
        // /clear makes a clean start, for the mascot too (see _regroup).
        if (justHappened && note.event === 'SessionStart' && note.source === 'clear')
            session.cleared = true;
        session.lastStamp = stamp;
        session.stamp = stamp;
    }

    // ---- one mascot per window ------------------------------------------

    // Has every chat a mascot of its own? (For the Claude app, where all
    // chats are in one window.)
    _perChat() {
        return this._settings?.get_boolean('per-chat') ?? false;
    }

    // What a session's mascot stands for:
    //   'w:<window id>'   a window: all sessions in it share the mascot
    //   'background'      background chats whose window is not known
    //   's:<session id>'  a chat that another chat started, a Claude whose
    //                     window is not known (yet), or any chat, if every
    //                     chat has a mascot of its own
    _keyFor(session, windows) {
        const id = this._windowFor(session, windows);
        session.windowId = id;
        if (this._perChat() || this._isSubject(session))
            return `s:${session.id}`;
        if (id)
            return `w:${id}`;
        return session.background ? 'background' : `s:${session.id}`;
    }

    // ---- the king and his raven ------------------------------------------

    // Was this chat started by another one? Then it has a mascot of its own.
    _isSubject(session) {
        return Boolean(session.by) && (this._settings?.get_boolean('king') ?? false);
    }

    // Does this mascot stand for a helper agent, one that works inside a
    // chat? It has no window and no conversation of its own.
    _isHelper(mascot) {
        return mascot.sessions.length > 0 && mascot.sessions.every(s => s.agent);
    }

    // The helper agents of the chats a mascot stands for: first those that
    // need you, then the finished ones, then those that work.
    _helpersOf(mascot) {
        const order = ['waiting', 'done', 'working'];
        const chats = mascot.sessions.map(s => s.id);
        return [...this._sessions.values()]
            .filter(s => s.agent && chats.includes(s.by))
            .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) ||
                a.stamp - b.stamp);
    }

    // You have seen that these helpers are finished: they go. (One that gets
    // a new job later is there again.)
    _dismiss(helpers) {
        for (const session of helpers.filter(isOver)) {
            const {id} = session;
            if (session.agent) {
                this._sessions.delete(id);
                this._throwAway(id);
            } else if (session.shadow) {
                // (A chat of its own goes on, only its raven flies home.)
                sentHome.add(id);
                if (session.status === 'calling')
                    seeCall(id, session.stamp);
            }
        }
        this._regroup();
        this._markActive();
    }

    // The short name next to every helper, so you see at once who that is. (And
    // next to every raven in the corner, if they are not too many.)
    _updateTags() {
        const shown = this._settings?.get_boolean('agent-names') ?? false;
        let changed = false;
        for (const [raven, perch] of this._shadows.perches) {
            const names = shown && !ShadowStage.crowded(this._flow.branch, raven) && this._flow.branch.includes(raven);
            const [session] = perch.sessions;
            const text = names && session ? `${TAG_MARKS.done}${this._shortName(session)}`.trim() : '';
            if (this._setTag(perch, text, 'done'))
                changed = true;
        }
        for (const mascot of this._mascots.values()) {
            const [helper] = mascot.sessions;
            let text = '';
            if (shown && helper?.name && this._isHelper(mascot))
                text = (TAG_MARKS[helper.status] ?? '') + this._shortName(helper);
            if (this._setTag(mascot, text, helper?.status))
                changed = true;
        }
        if (changed)
            this._updateSlots();
    }

    // What a helper is called next to its mascot ('' if that is not known).
    _shortName(helper) {
        const others = [...this._sessions.values()]
            .filter(s => s !== helper && s.agent && s.by === helper.by)
            .map(s => s.name);
        return helper.name ? shortName(helper.name, others) : '';
    }

    // Returns true if it needs more or less room now.
    //   mascot   a mascot, or the Perch of a raven
    _setTag(mascot, text, status) {
        if (!text) {
            const had = mascot.tag !== null;
            this._dropTag(mascot);
            return had;
        }
        if (!mascot.tag) {
            // (A click on the name is a click on the mascot.)
            const label = new St.Label({
                style_class: 'claude-mascot-tag', reactive: true, track_hover: true,
            });
            label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            // (One who still arises has his name before he is there himself.)
            const answers = () => mascot.reactive || Boolean(mascot.man);
            label.connect('button-press-event', (_label, event) => {
                if (!answers())
                    return Clutter.EVENT_PROPAGATE;
                if (event.get_button() === Clutter.BUTTON_SECONDARY && mascot instanceof Perch)
                    this._openRavenMenu(mascot, mascot.sessions[0]);
                else if (event.get_button() === Clutter.BUTTON_SECONDARY)
                    this._openMenu(mascot);
                else if (event.get_button() === Clutter.BUTTON_PRIMARY)
                    this._openWindow(mascot);
                return Clutter.EVENT_STOP;
            });
            label.connect('notify::hover', () => {
                if (label.hover && answers() && !this._menu && !this._drag)
                    this._showTip(mascot);
                else
                    this._hideTip();
            });
            mascot.tag = label;
            // (At 200 % its letters are a little wider than they seem to be
            // before it is on the screen.)
            label.clutter_text.connect('resource-scale-changed', () => {
                this._remeasure = true;
                this._queueLayout();
            });
            // It is seen whenever the mascot is.
            if (!mascot.man)
                mascot.bind_property('opacity', mascot.tag, 'opacity', GObject.BindingFlags.SYNC_CREATE);
            this._layer.insert_child_below(mascot.tag, mascot);
        }
        const {tag} = mascot;
        // (How much room it takes is measured in _fitTags.)
        if (mascot.tagText === text)
            return false;
        mascot.tagText = tag.text = text;
        for (const name of STATUSES)
            tag.remove_style_class_name(name);
        tag.add_style_class_name(status);
        mascot.tagMark = (TAG_MARKS[status] ?? '').trim();
        this._queueLayout();
        return true;
    }

    _dropTag(mascot) {
        mascot.tag?.destroy();
        mascot.tag = null;
        mascot.tagText = '';
        mascot.tagRoom = 0;
    }

    // The king of such a chat: the session that started it (and if that was
    // started by another one itself, that one, and so on), or null if it is
    // no longer there. After /clear in the king's Claude that is another
    // session, but the same program.
    _lordOf(session) {
        let lord = null;
        let here = session;
        for (let i = 0; i < 8 && here?.by; i++) {
            const {by} = here;
            here = this._sessions.get(by) ?? this._sessionOf(programs.get(by));
            if (!here || here === session)
                break;
            lord = here;
        }
        return lord;
    }

    // The session that this program runs, or null.
    _sessionOf(pid) {
        return pid ? [...this._sessions.values()].find(s => s.pid === pid) ?? null : null;
    }

    // What a mascot wears as a king: what was chosen for it, or what the
    // settings say.
    _kingLook(mascot) {
        const look = mascot.design.king ?? this._settings?.get_string('king-look');
        return KINGS.includes(look) ? look : KINGS[0];
    }

    // The king this chat or agent works for, as flow.js knows him: {key: that
    // of his mascot, look: which king he is, slain: how many of his people have
    // died, colour}. Null if it works for nobody, or for a king who has no way
    // of his own (see ways.js). `keys`: which mascot each chat belongs to.
    _shadowOf(session, keys) {
        const chief = this._isSubject(session) ? this._lordOf(session) : null;
        const king = chief && (this._mascots.get(keys.get(chief)) ?? this._mascots.get(chief.key));
        const look = king && this._kingLook(king);
        if (!WAYS[look])
            return null;
        // (It is kept with his look: so it is still known after the lock screen,
        // and gone when his chat ends.)
        king.design.shadow ??= {slain: 0};
        return Object.assign(king.design.shadow, {key: king.key, look, colour: king.design.accent});
    }

    // The king whose people a mascot belongs to, or null.
    _lordFor(mascot) {
        for (const session of mascot.sessions) {
            const lord = this._isSubject(session) ? this._lordOf(session) : null;
            const king = lord && this._mascots.get(lord.key);
            if (king && king !== mascot)
                return king;
        }
        return null;
    }

    // What one of the people of a king wears: something of his court that as
    // few others as possible wear. It keeps that for as long as it is there,
    // also when it gets another job. (null: its own look.)
    _courtLook(mascot, king) {
        const look = this._kingLook(king);
        const court = COURTS[look];
        if (!court.length)
            return null;
        // (One that you chose for it.)
        if (PROPS[mascot.design.chosen]?.court === look)
            return mascot.design.chosen;
        if (mascot.design.rank === undefined) {
            const ranks = [...this._mascots.values()]
                .filter(m => m !== mascot && this._lordFor(m) === king)
                .map(m => m.design.rank);
            const count = i => ranks.filter(rank => rank === i).length;
            // (Up to the size of the largest court, in case the king changes.)
            const all = [...Array(COURT_SIZE).keys()];
            const fewest = Math.min(...all.map(count));
            mascot.design.rank = all.find(i => count(i) === fewest);
        }
        return court[mascot.design.rank % court.length];
    }

    // Whoever has chats that he started wears a crown, and they wear what
    // goes with it.
    _crownKings() {
        const kings = new Set();
        for (const session of this._sessions.values()) {
            const lord = this._isSubject(session) ? this._lordOf(session) : null;
            if (lord)
                kings.add(lord.key);
        }
        let changed = false;
        for (const [key, mascot] of this._mascots) {
            const isKing = kings.has(key);
            const was = mascot.royal;
            const king = isKing ? null : this._lordFor(mascot);
            const costume = isKing ? this._kingLook(mascot)
                : king && kings.has(king.key) ? this._courtLook(mascot, king) : null;
            if (!mascot.dress(costume))
                continue;
            changed = true;
            if (was !== isKing && !mascot.man && mascot.absX !== null && !mascot.absent && !mascot.waits)
                mascot.gets(this._tick);
        }
        if (changed) {
            this._updateSlots();
            this._queueLayout();
        }
    }

    // The king a mascot works for right now, or null: the one that started
    // its chat, or that sent it a message with a job. (Also while it waits
    // for you, or for agents of its own: its job is not done.)
    _kingOf(mascot) {
        if (!this._settings?.get_boolean('king'))
            return null;
        for (const session of mascot.sessions) {
            if (!['working', 'waiting', 'watching'].includes(session.status))
                continue;
            const lord = session.errand ? this._sessionOf(session.errand) : null;
            for (const one of [lord, this._isSubject(session) ? this._lordOf(session) : null]) {
                const king = one && this._mascots.get(one.key);
                if (king && king !== mascot && king.royal)
                    return king;
            }
        }
        return null;
    }

    // Every mascot that works for a king has a raven on its arm. It comes
    // when the work begins, and flies home when it is done. (Called on every
    // tick.)
    _sendRavens() {
        const animate = St.Settings.get().enable_animations;
        const there = mascot => mascot.absX !== null && !mascot.absent &&
            !mascot.waits && !mascot.walking;
        for (const mascot of this._mascots.values()) {
            // (Those have a way of their own: see _makeStage.)
            if (mascot.waits || mascot.man)
                continue;
            const king = this._kingOf(mascot);
            // After you unlocked the screen it is simply there again.
            const atOnce = !animate || (mascot.quiet && !mascot.settled);
            mascot.settled = true;
            if (king) {
                mascot.lordKey = king.key;
                if (mascot.raven) {
                    // (The king may have put on something else.)
                    if (mascot.raven === 'here' && mascot.design.lord !== king.design.prop) {
                        mascot.setRaven('here', king.design.prop);
                        this._makeRoom();
                    }
                    continue;
                }
                if (atOnce) {
                    mascot.setRaven('here', king.design.prop);
                    mascot.design.landed = -99;
                    this._makeRoom();
                } else if (this._tick - this._lastRaven >= RAVEN_APART &&
                    there(king) && there(mascot)) {
                    this._lastRaven = this._tick;
                    this._ravenComes(king, mascot);
                }
            } else if (mascot.raven === 'here') {
                this._ravenLeaves(mascot);
            }
        }
    }

    // A mascot has become wider or narrower.
    _makeRoom() {
        this._updateSlots();
        this._queueLayout();
    }

    // Where a raven sits on a mascot, or where it starts from and comes home
    // to on the head of the king, in pixels of a 100 % screen from the left
    // edge of the bar.
    _perch(mascot, isKing = false) {
        const px = this._scale;
        const [panelX] = Main.panel.get_transformed_position();
        const x = (mascot.absX - (panelX || 0)) / px;
        const y = (this._ground() - mascot.pixelHeight) / px;
        return isKing ? [x + BODY.width / 2, y + BODY.top]
            : [mascot.facing < 0 ? x + BODY.width : x, y + perchOf(mascot.pose, mascot.design)];
    }

    // The raven flies from the king to `mascot`, brings it a letter and sits
    // down. Both can walk on meanwhile: it finds them.
    _ravenComes(king, mascot) {
        const look = king.design.prop;
        mascot.setRaven('coming', look);
        this._makeRoom();
        const flight = makeFlight(this._perch(king, true), this._perch(mascot),
            {
                letter: true, bird: BIRD_OF[look], base: king.design.accent,
                colour: king.design.accent ?? PROPS[look].colors.A,
            });
        king.sends(this._tick, flight.way);
        this._fly(flight, king, mascot, () => {
            if (mascot.raven !== 'coming')
                return;
            // (If it is gone by now, the raven turns round.)
            if (this._mascots.get(mascot.key) !== mascot || mascot._gone) {
                this._ravenLeaves(mascot, flight.to);
                return;
            }
            mascot.setRaven('here');
            mascot.gets(this._tick);
        });
    }

    // The raven flies home from `mascot`, or from the spot `from`. Without
    // a king it flies up and away.
    _ravenLeaves(mascot, from = null) {
        if (!mascot._gone)
            mascot.setRaven(null);
        this._makeRoom();
        from ??= mascot.absX === null ? null : this._perch(mascot);
        if (!from || !St.Settings.get().enable_animations)
            return;
        const king = [this._mascots.get(mascot.lordKey), ...this._mascots.values()]
            .find(m => m && m !== mascot && m.royal && m.absX !== null);
        const middle = Main.panel.width / this._scale / 2;
        const flight = makeFlight(from,
            king ? this._perch(king, true) : [from[0] + (from[0] < middle ? 220 : -220), from[1]],
            {lost: !king, bird: BIRD_OF[mascot.design.lord], base: mascot.design.accent});
        this._fly(flight, null, king, () => {
            if (king && !king._gone)
                king.gets(this._tick);
        });
    }

    // Shows a flight, over the whole bar. `from` and `to` are the mascots at
    // its ends, or null where it has a fixed spot. `lands` is called when it
    // is there.
    _fly(flight, from, to, lands) {
        const px = this._scale;
        const seen = mascot => this._enabled && mascot && !mascot._gone && mascot.absX !== null;
        const effect = this._addEffect(flight.seconds, Main.panel.width, (cr, _width, _height, t) => {
            if (seen(from))
                flight.from = this._perch(from, from.royal);
            if (seen(to))
                flight.to = this._perch(to, to.royal);
            drawFlight(cr, flight, px, t);
        });
        const [panelX] = Main.panel.get_transformed_position();
        effect.absX = (panelX || 0) + Main.panel.width / 2;
        effect.cue(flight.lands, () => {
            if (this._enabled)
                lands();
        });
        this._applyPositions();
        effect.play();
    }

    // ---- the people of a king who has a way of his own ----------------------

    /* A king without one has his people around him, at work or at rest. The
     * others have them only while they work. flow.js knows what happens to them,
     * and when; here is what that means for the mascots.
     *
     * A `man` in there is the mascot of an agent (or of a chat that he started)
     * for as long as that works. When it is finished, its mascot is taken off
     * the list like that of a window that was closed. What stays is its sign (a
     * raven, if he works for the shadow king, and so it is called here), in the
     * corner, with a Perch to click on.
     */
    _makeStage() {
        const px = this._scale;
        const kingOf = lord => {
            const king = this._mascots.get(lord.key);
            return king && king.absX !== null && !king.waits ? king : null;
        };
        return {
            get middle() {
                return Main.panel.width / px / 2;
            },
            ready: ({lord}) => kingOf(lord)?.absent === false,
            head: lord => {
                const king = kingOf(lord);
                return king ? this._perch(king, true) : null;
            },
            spot: ({body}) => (body.absX === null ? null : this._spotOf(body)),
            room: ({body}) => this._roomAround(body),
            seat: raven => this._shadows.seat(raven),
            sends: (lord, way) => kingOf(lord)?.sends(this._tick, way),
            greets: ({lord}) => kingOf(lord)?.gets(this._tick),
            turns: man => this._shadows.turns(man, man.body.design, this._flow.now, () => this._spotOf(man.body).x),
            whole: ({body}) => {
                body.setUnseen(false);
                body.reactive = this._mascots.get(body.key) === body;
                body.restartAnimation(this._tick);
            },
            holds: ({body}) => {
                body.restartAnimation(this._tick);
                // (It may have changed its mind while he arose.)
                if (this._mascots.get(body.key) === body)
                    this._assignPlace(body);
            },
            dies: man => this._crush(man),
            bursts: man => this._spill(man),
            gone: ({body}) => {
                this._dying.delete(body);
                this._freePlace(body);
                body.destroy();
            },
            lands: () => {},
            branched: () => this._arrangeBranch(),
        };
    }

    // Where he is, in pixels of a 100 % screen from the top left corner of the
    // bar: where his body begins, the top of his picture, and his arm.
    _spotOf(mascot) {
        const px = this._scale;
        const [panelX] = Main.panel.get_transformed_position();
        const top = (this._ground() - mascot.pixelHeight) / px;
        return {x: (mascot.absX - (panelX || 0)) / px, top, arm: top + perchOf(mascot.pose, mascot.design)};
    }

    // How much room there is to both sides of him: up to halfway to the next one
    // who is held like him, and never over the clock or what else there is in the
    // bar (see `room` in flow.js). Null if he has no place yet.
    _roomAround(mascot) {
        if (mascot.absX === null || this._cornerEnd === undefined)
            return null;
        const px = this._scale;
        const [panelX] = Main.panel.get_transformed_position();
        const at = x => (x - (panelX || 0)) / px;
        const middle = m => at(m.absX) + BODY.width / 2;
        const x = middle(mascot);
        const clock = Main.panel._centerBox;
        const [clockX] = clock.get_transformed_position();
        const [homeX] = this._homeSlot.get_transformed_position();
        const [from, to] = clock.width > 0 ? [at(clockX), at(clockX + clock.width)] : [Infinity, Infinity];
        const [first, last] = [at(homeX), at(this._cornerEnd)];
        const ends = x < from ? [first, Math.min(from, last)] : [Math.max(first, to), last];
        const others = this._flow.men.map(man => man.body).filter(m => m !== mascot && m.absX !== null).map(middle);
        const left = Math.max(ends[0], ...others.filter(one => one <= x).map(one => (one + x) / 2));
        const right = Math.min(ends[1], ...others.filter(one => one > x).map(one => (one + x) / 2));
        return {sides: [x - left, right - x], ends};
    }

    // Who works for such a king? Those of them who are finished, or have not
    // begun yet, have no mascot.
    _findShadows(groups, keys) {
        // (The kings have to be there first.)
        for (const session of this._sessions.values()) {
            const key = this._isSubject(session) ? keys.get(this._lordOf(session)) : null;
            if (groups.has(key) && !this._mascots.has(key))
                this._updateMascot(key, groups.get(key));
        }
        for (const session of this._sessions.values()) {
            const before = session.shadow;
            session.shadow = this._shadowOf(session, keys);
            session.freed = Boolean(before) && !session.shadow;
            if (!session.shadow)
                continue;
            const key = keys.get(session);
            const over = isOver(session);
            if (over || session.status === 'idle') {
                // (Until now it worked for another king: nothing has happened.)
                session.known = !before && this._mascots.has(key);
                session.key = null;
                groups.delete(key);
            }
            if (over && session.atWork)
                this._playSoundFor(session);
            session.atWork = !over;
        }
    }

    // Whoever is finished has a raven in the corner, until you send it home.
    _settleRavens() {
        const still = !St.Settings.get().enable_animations;
        const waits = id => {
            const session = this._sessions.get(id);
            return Boolean(session?.shadow) && isOver(session) && !sentHome.has(id);
        };
        // (The oldest first: that is not what the notes are sorted by.)
        const sessions = [...this._sessions.values()].sort((a, b) => a.stamp - b.stamp);
        for (const {id, shadow, known} of sessions) {
            const raven = this._flow.ravens.get(id);
            if (waits(id) && !this._flow.branch.includes(raven))
                this._flow.rest(id, shadow, {quiet: still || known || this._starting});
            else if (raven && shadow)
                raven.lord = shadow;
        }
        for (const {id} of [...this._flow.branch]) {
            if (!waits(id))
                this._flow.dismiss(id, {quiet: still});
        }
        // (A king may have put on something else.)
        this._flow.follow({quiet: still});
    }

    // The mascot of an agent that works for him: he arises. If it was there
    // already (another king was chosen), it is held from now on.
    _bind(mascot, shadow) {
        const [{id}] = mascot.sessions;
        // (Whatever was on its way to it is there.)
        if (mascot.absX !== null)
            this._hurry(mascot);
        const quiet = mascot.quiet || !St.Settings.get().enable_animations;
        sentHome.delete(id);
        if (mascot.absX === null)
            mascot.man = this._flow.call(id, shadow, {quiet, body: mascot});
        else
            mascot.man = this._flow.adopt(id, shadow, {quiet, body: mascot, perched: mascot.raven === 'here'});
        // (The raven on its arm stays there, or flies home.)
        if (mascot.raven === 'here' && !mascot.man.way.ravens)
            this._ravenLeaves(mascot);
        mascot.setRaven(null);
        this._showGore();
        if (mascot.place)
            this._assignPlace(mascot);
    }

    // It has another king now, or none: nothing holds it any more.
    _unbind(mascot) {
        const {man} = mascot;
        this._flow.drop(man, {
            keeps: mascot.raven === 'here', quiet: !St.Settings.get().enable_animations,
        });
        this._shadows.stop(man);
        mascot.man = null;
        mascot.dragged = 0;
        mascot.crosses = false;
        if (mascot.unseen)
            mascot.setUnseen(false);
        // (Its name was seen before it was there itself: see _setTag.)
        this._dropTag(mascot);
        mascot.restartAnimation(this._tick);
        this._assignPlace(mascot);
    }

    // The agent of a mascot that _takeOut() took off the list is finished, or
    // gone. Returns false if he does not die like the others.
    _endMan(mascot) {
        const {man} = mascot;
        const session = this._sessions.get(man.id);
        const still = !St.Settings.get().enable_animations;
        // You pulled him out of the bar. Or his chat goes on, but not for a king.
        if (mascot.droppedAt || (session && !session.shadow)) {
            this._flow.drop(man, {quiet: still});
            this._shadows.stop(man);
            mascot.man = null;
            mascot.walking = false;
            return false;
        }
        this._dying.add(mascot);
        // (His place stays as wide as it is until nothing is left of him.)
        const room = mascot.tagRoom;
        this._dropTag(mascot);
        mascot.tagRoom = room;
        mascot.dragged = 0;
        mascot.status = 'working';
        // (One that only looked something up has nothing to show to you.)
        const stays = Boolean(session) && isOver(session) && !sentHome.has(man.id);
        this._flow.finish(man, {stays, quiet: still});
        return true;
    }

    // His vines crush him, or whatever his king does.
    _crush(man) {
        const {body, lord, way} = man;
        const {x} = this._spotOf(body);
        const bursts = this._bloodShown();
        // (The vines begin with the blood that is on them. With the others there
        // is that of him, too, and that of those who die right now.)
        const dying = this._flow.men.filter(m => m.lord === lord && m.state === 'dies' && !m.burst).length;
        const gore = way.ravens ? body.gore : within(lord.slain + dying, 1, BLOOD_FULL);
        body.burst = true;
        body.remove_all_transitions();
        body.opacity = 0;
        this._shadows.dies(man, {
            design: {...body.shown, raven: undefined}, pose: body.pose, gore: bursts ? gore : 1, bursts, time: body.pose.time ?? 0,
        }, this._flow.now, Math.round(x));
    }

    // He bursts. With everyone who dies there is more blood: on what holds the
    // others, and on those who stand next to him.
    _spill({lord, body}) {
        if (!this._bloodShown())
            return;
        lord.slain++;
        this._showGore();
        const row = [...this._mascots.values(), ...this._dying]
            .filter(m => m === body || (m.absX !== null && !m.absent && !m.walking))
            .map(m => ({mascot: m, from: m.leftEdge, to: m.rightEdge, name: m.tagRoom, gone: m.burst}));
        const him = row.find(({mascot}) => mascot === body);
        nextTo(row, him, BURST.reach * this._scale).forEach((found, i) => {
            while (found && (found.mascot.design.kills ?? 0) < Math.min(BLOOD_FULL, lord.slain))
                this._stain(found.mascot, i ? -1 : 1);
        });
    }

    _showGore() {
        for (const mascot of [...this._mascots.values(), ...this._dying]) {
            if (mascot.man)
                mascot.gore = this._bloodShown() ? Math.min(BLOOD_FULL, mascot.man.lord.slain) : 0;
        }
    }

    // Another raven has a place in the corner, or one has left it.
    _arrangeBranch() {
        const {branch} = this._flow;
        const {perches} = this._shadows;
        for (const [raven, perch] of perches) {
            if (branch.includes(raven))
                continue;
            perches.delete(raven);
            if (this._tipMascot === perch)
                this._hideTip();
            if (this._menu?.sourceActor === perch)
                this._closeMenu();
            this._dropTag(perch);
            perch.destroy();
        }
        for (const raven of branch) {
            let perch = perches.get(raven);
            if (!perch) {
                perch = new Perch(raven, this._scale);
                perch.connect('clicked', (_perch, button) => {
                    if (button === Clutter.BUTTON_SECONDARY)
                        this._openRavenMenu(perch, perch.sessions[0]);
                    else
                        this._openWindow(perch);
                });
                perch.connect('notify::hover', () => {
                    if (perch.hover && !this._menu && !this._drag)
                        this._showTip(perch);
                    else
                        this._hideTip();
                });
                this._layer.add_child(perch);
                perches.set(raven, perch);
            }
            const session = this._sessions.get(raven.id);
            if (session)
                perch.sessions = [session];
        }
        this._updateTags();
        this._makeRoom();
        if (!St.Settings.get().enable_animations)
            this._flow.align();
    }

    // How many ravens there are in one of their places (see shadowstage.js), if
    // they are too many for names.
    _countRavens(place) {
        let {count} = place;
        if (place.ravens.length <= place.way.place.row) {
            count?.destroy();
            return null;
        }
        if (!count) {
            count = new St.Label({style_class: 'claude-mascot-tag done', reactive: true, track_hover: true});
            count.connect('notify::hover', () => {
                if (count.hover && !this._menu && !this._drag) {
                    this._showTip(count, place.ravens.map(raven => this._sessions.get(raven.id))
                        .filter(session => session).map(session => this._ravenText(session)).join('\n'));
                } else {
                    this._hideTip();
                }
            });
            count.connect('button-press-event', () => {
                this._openRavenMenu(count, null, place.ravens);
                return Clutter.EVENT_STOP;
            });
            count.connect('destroy', () => {
                if (this._tipMascot === count)
                    this._hideTip();
                if (this._menu?.sourceActor === count)
                    this._closeMenu();
            });
            this._layer.add_child(count);
        }
        count.text = `${TAG_MARKS.done}${place.ravens.length}`;
        count.ensure_style();
        count.width = -1;
        count.width = Math.ceil(count.get_preferred_width(-1)[1]);
        return count;
    }

    // It is time to look again how far everything is. (While something goes
    // on, with every picture of the screen; else with every tick.)
    _stepFlow() {
        const animate = St.Settings.get().enable_animations;
        this._flow.step(clock());
        for (const man of this._flow.men) {
            const {body} = man;
            const raven = this._flow.ravens.get(man.id);
            const here = raven?.at === 'arm' && raven.man === man ? 'here' : null;
            if (body.raven !== here) {
                body.setRaven(here, 'shadowKing');
                body.design.landed = -99;
            }
            // (While nothing goes on, he is told with all the others.)
            if (body.burst || !this._flowLoop.is_playing())
                continue;
            body.advance(this._tick);
            // (They have let go of the ground: now he can walk.)
            if (man.leaving && man.grown === 0 && !body.walking)
                this._queueLayout();
        }
        this._shadows.bloody = this._bloodShown();
        this._shadows.show(this._flow, this._tick, !animate);
        if (!this._flow.busy && !this._shadows.busy)
            this._flowLoop.stop();
    }

    _wakeFlow() {
        if ((this._flow.busy || this._shadows.busy) && this._layer.mapped && !this._flowLoop.is_playing())
            this._flowLoop.start();
    }

    // The window a session is in (its id), or 0 if that is not known.
    _windowFor(session, windows) {
        let id = windowIds.get(session.id) ?? 0;
        if (id && !windows.has(id)) {
            windowIds.delete(session.id);
            id = 0;
        }

        if (!id && this._isSubject(session)) {
            // It has no window of its own. A click on it brings up the king.
            const lord = this._lordOf(session);
            return lord ? this._windowFor(lord, windows) : 0;
        }

        if (!id && session.background) {
            // Nobody has typed into this chat from a window yet. It belongs
            // where the background chats were last used. If that is not
            // known either and the chat is busy, take the window where
            // Claude was last used: that is where it was sent off.
            if (!windows.has(lastWindow.background))
                lastWindow.background = 0;
            if (!lastWindow.background && session.status !== 'idle' &&
                windows.has(lastWindow.any))
                lastWindow.background = lastWindow.any;
            id = lastWindow.background;
        }
        return id;
    }

    // Sort the sessions into mascots and make the mascots match.
    _regroup() {
        if (!this._mascots)
            return;

        // (What was going on until now has happened before all of this.)
        this._flow.step(clock());

        const windows = new Set(this._windows().map(w => w.get_id()));
        const groups = new Map();   // mascot key -> its sessions
        const keys = new Map();     // and session -> that key
        for (const session of this._sessions.values()) {
            const key = this._keyFor(session, windows);
            keys.set(session, key);
            if (!groups.has(key))
                groups.set(key, []);
            groups.get(key).push(session);
        }

        // Background chats that were never asked anything get no mascot of
        // their own. (Claude Code keeps a few spare ones ready.)
        for (const [key, sessions] of groups) {
            if (sessions.every(s => s.background && s.status === 'idle')) {
                sessions.forEach(s => (s.key = null));
                groups.delete(key);
            }
        }

        // A mascot whose sessions have all moved on moves with them, so it
        // keeps its prop (for example when its window becomes known). The
        // same goes for a Claude program that has begun a new chat (/clear).
        for (const [key, sessions] of groups) {
            if (this._mascots.has(key))
                continue;
            const pids = sessions.map(s => s.pid).filter(pid => pid > 0);
            const old = sessions.map(s => s.key)
                .find(k => k && this._mascots.has(k) && !groups.has(k)) ??
                [...this._mascots.keys()].find(k => !groups.has(k) &&
                    this._mascots.get(k).sessions.some(s => pids.includes(s.pid)));
            if (old)
                this._renameMascot(old, key);
        }

        this._findShadows(groups, keys);

        const leaving = [];
        for (const key of [...this._mascots.keys()]) {
            if (!groups.has(key))
                leaving.push(this._takeOut(key));
        }
        for (const [key, sessions] of groups) {
            sessions.forEach(s => (s.key = key));
            // One of its chats was cleared with /clear: it has to go, and a
            // new one gets its place.
            const old = this._mascots.get(key);
            if (old?.man && sessions.some(s => s.cleared)) {
                leaving.push(this._takeOut(key));
            } else if (old && sessions.some(s => s.cleared)) {
                if (this._bursts() && old.absX !== null)
                    leaving.push(this._replace(old, sessions));
                else {
                    old.forget();
                    this._wash(old);
                }
            }
            this._updateMascot(key, sessions);
        }
        // Last, so that those who stay know what they are doing.
        for (const mascot of leaving)
            this._sendOff(mascot);
        for (const session of this._sessions.values())
            session.cleared = false;
        this._settleRavens();
        this._crownKings();
        this._updateTags();
        this._updateTints();
        this._updateTitleBars();
        this._wakeFlow();
    }

    // The session that speaks for all of a mascot: the most urgent one, and
    // of several equally urgent ones the latest.
    _leadOf(sessions) {
        return sessions.reduce((a, b) => {
            const more = URGENCY.indexOf(b.status) - URGENCY.indexOf(a.status);
            return more > 0 || (more === 0 && b.stamp > a.stamp) ? b : a;
        });
    }

    // Take `old` off the list and make the mascot that comes after it: a
    // clean one with the same look. It waits until the place of the old one
    // is free (see _freePlace). Returns the old one, for _sendOff().
    _replace(old, sessions) {
        const {key, design} = old;
        this._takeOut(key);
        designs.set(key, {prop: design.prop, accent: design.accent, place: design.place});
        for (const kept of ['own', 'king', 'rank', 'chosen']) {
            if (design[kept] !== undefined)
                designs.get(key)[kept] = design[kept];
        }
        const heir = this._makeMascot(key, this._leadOf(sessions).cwd);
        heir.waits = true;
        heir.hide();
        old.heir = heir;
        return old;
    }

    _makeMascot(key, folder) {
        const mascot = new Mascot(key, this._chooseDesign(key, folder), this._scale);
        mascot.quiet = this._starting;
        // (Whether a raven sits on it is found out anew.)
        mascot.setRaven(null);
        mascot.showBlood = this._bloodShown();
        mascot.connect('clicked', (_mascot, button) => {
            if (button === Clutter.BUTTON_SECONDARY)
                this._openMenu(mascot);
            else
                this._openWindow(mascot);
        });
        mascot.connect('notify::hover', () => {
            // (Not for one in your hand, or one that is about to go.)
            if (mascot.hover && mascot.reactive && !this._menu && !this._drag)
                this._showTip(mascot);
            else
                this._hideTip();
        });
        mascot.connect('destroy', () => {
            this._dropTrail(mascot);
            this._dropTag(mascot);
        });
        this._makeDraggable(mascot);
        this._layer.add_child(mascot);
        this._mascots.set(key, mascot);
        this._startTicking();
        return mascot;
    }

    _updateMascot(key, sessions) {
        const lead = this._leadOf(sessions);
        const isNew = !this._mascots.has(key);
        const mascot = this._mascots.get(key) ?? this._makeMascot(key, lead.cwd);

        mascot.sessions = sessions;
        mascot.windowId = lead.windowId ?? 0;
        mascot.cwd = lead.cwd;
        mascot.setAccent(CHAT_COLORS[lead.color] ?? null);
        mascot.usedAt = Math.max(...sessions.map(s => s.usedAt || 0));
        // The longest of its chats is the one that weighs on it.
        mascot.tokens = Math.max(...sessions.map(s => s.tokens));
        // (It was one of those people until now: it is there without a show.)
        const freed = isNew && sessions.some(s => s.freed);
        if (freed)
            mascot.quiet = true;
        if (lead.shadow && mascot.man)
            mascot.man.lord = lead.shadow;
        else if (lead.shadow && !mascot.waits)
            this._bind(mascot, lead.shadow);
        else if (!lead.shadow && mascot.man)
            this._unbind(mascot);
        this._updateTrail(mascot);

        if (isNew || mascot.status !== lead.status) {
            // (You have been to see it: no hop and no sound for that.)
            const answered = mascot.status === 'calling' && lead.status === 'done';
            mascot.status = lead.status;
            if (answered)
                mascot.settle(this._tick);
            else
                mascot.restartAnimation(this._tick);
            if (!mascot.waits)
                this._assignPlace(mascot);
            if (this._tipMascot === mascot)
                this._showTip(mascot);
            if (!answered && !freed)
                this._playSoundFor(lead);
        }
    }

    _renameMascot(oldKey, key) {
        const mascot = this._mascots.get(oldKey);
        this._mascots.delete(oldKey);
        this._mascots.set(key, mascot);
        mascot.key = key;

        for (const other of this._mascots.values()) {
            if (other.lordKey === oldKey)
                other.lordKey = key;
        }
        if (mascot.design.shadow)
            mascot.design.shadow.key = key;

        const design = designs.get(oldKey);
        designs.delete(oldKey);
        if (design)
            designs.set(key, design);
    }

    // Take a mascot off the list. It is still there to see and keeps its
    // place in the bar, until _sendOff() has dealt with it.
    _takeOut(key) {
        const mascot = this._mascots.get(key);
        this._mascots.delete(key);
        designs.delete(key);
        if (this._tipMascot === mascot)
            this._hideTip();
        if (this._menu?.sourceActor === mascot)
            this._closeMenu();
        // (One who works for a king may go on for a while: see _endMan.)
        mascot.walking &&= Boolean(mascot.man);
        mascot.reactive = false;
        // You hold it right now: it slips out of your hand.
        if (this._drag?.mascot === mascot)
            this._endDrag();
        // If it was about to strike another one, that happens right now.
        mascot.attack?.finish();
        this._hurry(mascot);
        if (mascot.raven === 'here' && !mascot.man)
            this._ravenLeaves(mascot);
        return mascot;
    }

    // One that is still on its way in is there at once.
    _hurry(mascot) {
        for (const effect of [...this._effects]) {
            if (effect.follow === mascot)
                effect.destroy();
        }
    }

    // The place of a mascot that is gone: the one that comes after it gets
    // it (/clear), else the others move up.
    _freePlace(mascot) {
        const {heir} = mascot;
        mascot.heir = null;
        if (heir && this._mascots.get(heir.key) === heir) {
            heir.waits = false;
            heir.show();
            // (You may have asked its Claude something already. Then it
            // begins at the left.)
            if (this._placeFor(heir) === mascot.place) {
                const list = this._listOf(mascot.place);
                list.splice(list.indexOf(mascot), 1, heir);
                heir.place = mascot.place;
            } else {
                this._assignPlace(heir);
            }
        }
        this._takePlace(mascot);
        this._updateSlots();
        this._queueLayout();
    }

    // ---- coming and going -----------------------------------------------

    // Is the show for a closed window switched on?
    _bursts() {
        return this._bloodShown() && St.Settings.get().enable_animations;
    }

    _bloodShown() {
        return this._settings?.get_boolean('explode') ?? false;
    }

    // A new mascot turns up at its place.
    _spawn(mascot) {
        // The people of some kings arise: see _makeStage.
        if (mascot.man?.state === 'called') {
            mascot.setUnseen(true);
            return;
        }

        let style = 'pop';
        if (!mascot.quiet && this._settings && St.Settings.get().enable_animations) {
            style = this._settings.get_string('spawn-animation');
            if (style === 'random')
                style = SPAWN_STYLES[Math.floor(Math.random() * SPAWN_STYLES.length)];
        }

        // A fallen angel has a way of its own to turn up: it falls out of
        // the sky. (Not if new mascots just pop up.)
        if (style !== 'pop' && mascot.design.prop === 'fallenAngel') {
            this._fallIn(mascot);
            return;
        }
        if (style !== 'dot' && style !== 'portal') {
            mascot.appear();
            return;
        }

        // A picture shows it coming, wound up like in a whirl, until it is
        // whole. Then the mascot is there itself.
        const px = this._scale;
        const room = SPAWN_ROOM * px;
        const top = this._ground() - mascot.pixelHeight;
        const whole = style === 'dot' ? DOT.seconds : PORTAL.stepOutAt + PORTAL.stepOutFor;
        // (Where its picture begins: its body begins at `room`.)
        const left = room - mascot.bodyLeft;
        let paint;
        if (style === 'dot') {
            // One orange dot that whirls and grows into the mascot.
            paint = (cr, t) => drawDot(cr, spriteGrid(UNBORN, MASCOT_COLORS, mascot.shown),
                MASCOT_COLORS.body, left, top, px, t);
        } else {
            // It comes out of the portal that opens behind its place.
            paint = (cr, t) => {
                if (t >= PORTAL.stepOutAt) {
                    drawEmerging(cr, spriteGrid(mascot.pose, MASCOT_COLORS, mascot.shown),
                        left, top, px, (t - PORTAL.stepOutAt) / PORTAL.stepOutFor);
                }
            };
        }

        const feet = top + BODY.ground * px;
        const coming = this._addEffect(
            style === 'dot' ? DOT.seconds : PORTAL.seconds, BODY.width * px + 2 * room,
            (cr, width, _height, t) => {
                if (style === 'portal')
                    drawPortal(cr, width / 2, feet, px, t, mascot.design.accent);
                if (mascot.unseen)
                    paint(cr, t);
            }, mascot);
        coming.follow = mascot;
        coming.cue(whole, () => mascot.arrive(this._tick, style === 'dot'));
        mascot.waitUnseen();
        this._applyPositions();
        coming.play();
    }

    // A new mascot falls out of the sky: a star comes down across the bar,
    // from the side where the bar is longer, and where it lands feathers
    // fly (see drawFall in effects.js). Then the mascot is there.
    _fallIn(mascot) {
        const px = this._scale;
        const [panelX] = Main.panel.get_transformed_position();
        const way = mascot.absX - (panelX || 0) < Main.panel.width / 2 ? -1 : 1;
        const fall = makeFall(way, mascot.design.accent);
        const ground = this._ground() - mascot.pixelHeight + BODY.ground * px;
        // (In front of everything: the flash, and the feathers that fly.)
        const coming = this._addEffect(FALL.seconds, BODY.width * px + 2 * FALL.room * px,
            (cr, width, _height, t) => drawFall(cr, fall, width / 2, ground, px, t));
        coming.follow = mascot;
        coming.cue(FALL.lands, () => mascot.arrive(this._tick, true));
        mascot.waitUnseen();
        this._applyPositions();
        coming.play();
    }

    // Put a picture among the mascots (behind the mascot `below`, or in
    // front of all of them). It covers the bar from top to bottom.
    //   back   true: it is among the graves instead, in front of them and
    //          behind the weather
    _addEffect(seconds, width, paint, below = null, back = false) {
        const effect = new Effect(seconds, paint);
        effect.set_size(width, this._layer.height);
        effect.back = back;
        if (back)
            this._back.insert_child_above(effect, this._field);
        else if (below)
            this._layer.insert_child_below(effect, below);
        else
            this._layer.add_child(effect);
        this._effects.add(effect);
        effect.connect('destroy', () => this._effects?.delete(effect));
        return effect;
    }

    // The same, but anywhere on the screen, over the windows. `x`, `y`: its
    // top left corner.
    _addLooseEffect(seconds, x, y, width, height, paint) {
        const effect = new Effect(seconds, paint);
        effect.loose = true;
        effect.set_size(width, height);
        effect.set_position(Math.round(x), Math.round(y));
        Main.uiGroup.add_child(effect);
        this._effects.add(effect);
        effect.connect('destroy', () => this._effects?.delete(effect));
        return effect;
    }

    // Say goodbye to a mascot that _takeOut() took off the list.
    _sendOff(mascot) {
        if (mascot.man && this._endMan(mascot))
            return;

        // Its chats are still there and have only joined another mascot, or
        // it was never seen, or the show is switched off: it slips away. So
        // does a helper agent whose job is done, or whose chat has ended
        // (unless you pulled it out of the bar).
        const dies = (mascot.heir || !mascot.sessions.some(s => this._sessions.has(s.id))) &&
            (mascot.droppedAt || !this._isHelper(mascot));
        if (!dies || mascot.absX === null || !this._bursts()) {
            this._freePlace(mascot);
            this._dropTrail(mascot);
            this._dropTag(mascot);
            mascot.leave();
            return;
        }

        // You pulled it out of the bar and let go: it bursts right there.
        this._dying.add(mascot);
        if (mascot.droppedAt) {
            this._burst(mascot);
            return;
        }

        // Its window was closed (or it was cleared, or killed by hand).
        // A mascot that can shoot does it from afar (if that is switched
        // on): that comes first, because it is the better show. Else the
        // mascot next to it strikes it, and it bursts. With nobody to do
        // it, it turns to dust (if strokes of fate are switched on). Else
        // it swells up and bursts by itself.
        const shooter = this._findShooter(mascot);
        const striker = shooter ? null : this._findStriker(mascot);
        if (shooter)
            this._shoot(shooter, mascot);
        else if (striker)
            this._strike(striker, mascot);
        else if (this._settings?.get_boolean('fate'))
            this._crumble(mascot);
        else
            mascot.swell(() => this._burst(mascot));
    }

    // Kill a mascot by hand (pulled out of the bar). Only the
    // mascot: its Claude is not touched. Its notes are thrown away, so one
    // that was left over from a Claude that is gone stays away for good. A
    // Claude that still runs writes a new note as soon as it does something,
    // and gets a new mascot then. (Its window is still known.)
    _kill(mascot) {
        if (this._mascots?.get(mascot.key) !== mascot)
            return;
        for (const {id} of mascot.sessions) {
            this._sessions.delete(id);
            this._throwAway(id);
        }
        this._regroup();
        this._markActive();
    }

    // How far apart two mascots stand (edge to edge).
    _gap(a, b) {
        return a.absX < b.absX
            ? b.leftEdge - a.rightEdge
            : a.leftEdge - b.rightEdge;
    }

    // The nearest mascot that stands next to `victim` and has time.
    _findStriker(victim) {
        let striker = null;
        let nearest = NEIGHBOUR_REACH * this._scale;
        for (const mascot of this._mascots.values()) {
            // (Whoever is held by something strikes nobody.)
            if (mascot.absX === null || mascot.walking || mascot.attack || mascot.absent || mascot.man)
                continue;
            const gap = this._gap(mascot, victim);
            if (gap <= nearest) {
                striker = mascot;
                nearest = gap;
            }
        }
        return striker;
    }

    // `striker` leans back, lunges at `victim` and comes back. The victim
    // bursts when it is hit.
    _strike(striker, victim) {
        const px = this._scale;
        const direction = victim.absX > striker.absX ? 1 : -1;
        const reach = Math.max(0, this._gap(striker, victim)) + STRIKE_DEPTH * px;
        const back = STRIKE_BACK * px;

        let hit = false;
        const land = () => {
            if (hit)
                return;
            hit = true;
            if (this._burst(victim))
                this._countKill(striker, victim);
        };

        const timeline = new Clutter.Timeline({actor: striker, duration: STRIKE_MS});
        timeline.connect('new-frame', (_timeline, ms) => {
            const p = ms / STRIKE_MS;
            let offset;
            if (p < 0.4) {
                offset = -back * Math.sin(p / 0.4 * Math.PI / 2);
            } else if (p < 0.58) {
                offset = -back + (reach + back) * ((p - 0.4) / 0.18) ** 2;
            } else {
                land();
                offset = reach * (1 - (p - 0.58) / 0.42) ** 2;
            }
            striker.lunge = direction * offset;
            this._applyPositions();
        });
        // At the end, and also if it is cut short.
        timeline.connect('stopped', () => {
            if (!this._enabled)
                return;
            land();
            striker.attack = null;
            striker.lunge = 0;
            striker.face(1);
            if (!striker._gone) {
                striker.restartAnimation(this._tick);
                this._applyPositions();
            }
        });

        striker.attack = {direction, finish: () => timeline.stop()};
        striker.face(direction);
        striker.restartAnimation(this._tick);
        victim.freeze({frame: 'armsUp', look: -direction, eyesClosed: false});
        timeline.start();
    }

    // A mascot that can shoot from afar and has time (see SHOTS in
    // extras.js): one of them, by chance, so that it is not always the same
    // shot. One that stands right next to `victim` does not count: from
    // there it strikes.
    _findShooter(victim) {
        const able = [];
        for (const mascot of this._mascots.values()) {
            if (!SHOTS[mascot.design.prop] || mascot.absX === null || mascot.walking ||
                mascot.attack || mascot.absent || mascot.away || mascot.blaze || mascot.man)
                continue;
            if (this._gap(mascot, victim) > NEIGHBOUR_REACH * this._scale)
                able.push(mascot);
        }
        return able.length > 0 ? able[Math.floor(Math.random() * able.length)] : null;
    }

    // `shooter` takes aim at `victim` and lets fly: an arrow, a fireball,
    // bullets, its magic orb (which comes back to it), or a beam right
    // across the bar (see SHOTS in extras.js). The victim bursts when it is
    // hit.
    _shoot(shooter, victim) {
        const px = this._scale;
        const prop = shooter.design.prop;
        const direction = victim.absX > shooter.absX ? 1 : -1;

        // Where a spot on a mascot is on the screen, in pixels of a 100 %
        // screen (the shot is planned in those).
        const spot = (mascot, [x, y]) => [
            mascot.absX / px + x,
            (this._ground() - mascot.pixelHeight) / px + y,
        ];
        // (It turns to the one it shoots at: then all of it is mirrored.)
        const [startX, startY] = shotStart(prop);
        const start = [direction > 0 ? startX : BODY.width - startX, startY];
        const shot = makeShot(prop, spot(shooter, start), spot(victim, SHOT_HITS),
            shooter.design.accent);

        // Its picture reaches from the one to the other.
        const around = shot.room ?? SHOT_ROOM;
        const left = Math.min(shot.from[0], shot.to[0]) - around;
        const width = Math.abs(shot.to[0] - shot.from[0]) + 2 * around;
        const effect = this._addEffect(shot.seconds, width * px, (cr, _width, _height, t) => {
            // Some of it flies back to where its mascot is by now.
            if (shot.returns && t > shot.hits && !shooter._gone)
                shot.from = spot(shooter, start);
            cr.translate(-left * px, 0);
            drawShot(cr, shot, px, t);
        });
        effect.absX = (left + width / 2) * px;

        const attack = {direction, finish: () => effect.destroy()};
        const lower = () => {
            if (shooter.attack !== attack)
                return;
            shooter.attack = null;
            shooter.face(1);
            if (this._enabled && !shooter._gone) {
                shooter.restartAnimation(this._tick);
                this._applyPositions();
            }
        };

        effect.cue(shot.flies, () => {
            if (!this._enabled)
                return;
            // The other one sees it coming.
            if (!victim._gone && !victim.burst)
                victim.freeze({frame: 'armsUp', look: -direction, eyesClosed: false});
        });
        // Some shots show what becomes of the other one themselves (cut in
        // two, crushed by bones): they get its picture, and the mascot
        // itself is no longer seen.
        if (shot.takes !== undefined) {
            effect.cue(shot.takes, () => {
                if (!this._enabled || victim._gone || victim.burst)
                    return;
                shot.victim = {
                    grid: spriteGrid(victim.pose, MASCOT_COLORS, victim.shown),
                    at: spot(victim, [-victim.bodyLeft / px, 0]),
                };
                victim.opacity = 0;
            });
        }
        effect.cue(shot.hits, () => {
            // Whoever kills gets blood on it, from however far away: so a
            // mascot that has seen many others go looks like it. (One that
            // stands next to the mess gets it from there.)
            if (!this._burst(victim, !shot.squeezed, shot.leaves))
                return;
            this._countKill(shooter, victim);
            if (!shooter._gone && shooter.absX !== null &&
                this._gap(shooter, victim) > NEIGHBOUR_REACH * this._scale)
                this._stain(shooter, direction);
        });
        // It lowers its arms when the shot is on its way.
        effect.cue(shot.lowers, lower);
        // What it holds is not with it for a while (an orb, a whip).
        if (shot.gone) {
            effect.cue(shot.gone[0], () => {
                if (this._enabled && !shooter._gone)
                    shooter.setAway(true);
            });
            effect.cue(shot.gone[1], () => {
                if (!shooter._gone)
                    shooter.setAway(false);
            });
        }
        effect.cue(shot.seconds, lower);

        shooter.attack = attack;
        shooter.face(direction);
        shooter.restartAnimation(this._tick);
        victim.freeze({look: -direction, eyesClosed: false});
        this._applyPositions();
        effect.play();
    }

    // A legendary look grows with every death since it appeared: of those it
    // killed, and of those that died right next to it (see levels.js). Helper
    // agents do not count, they come and go all the time.
    _countDeath(mascot, victim) {
        if (mascot._gone || this._isHelper(victim) || !mascot.fell(victim))
            return;
        this._makeRoom();
        this._updateTitleBars();
        // The halo of a fallen angel breaks with the last of them.
        if (PROPS[mascot.design.prop]?.burns && !mascot.blaze && this._bursts() &&
            levelOf(mascot.design) === LEVELS[mascot.design.prop].length)
            this._breakHalo(mascot);
    }

    // `killer` has killed `victim`. A legendary look counts that, for ever, and
    // shows the number below the bar for a moment.
    _countKill(killer, victim) {
        this._countDeath(killer, victim);
        const kills = countKill(this._settings, killer.design.prop);
        if (!kills || killer._gone || killer.absX === null)
            return;
        const px = this._scale;
        const width = plaqueWidth(kills) * px;
        const panel = Main.panel.get_transformed_position();
        const least = panel[0] + 4 * px;
        const x = Math.max(least, Math.min(least + Main.panel.width - width - 8 * px,
            killer.absX + (BODY.width * px - width) / 2));
        this._plaque?.destroy();
        const plaque = this._addLooseEffect(PLAQUE.seconds, x, panel[1] + Main.panel.height + 4 * px,
            width, PLAQUE.height * px, (cr, _width, _height, t) => {
                cr.scale(px, px);
                drawPlaque(cr, kills, t);
            });
        plaque.connect('destroy', () => {
            if (this._plaque === plaque)
                this._plaque = null;
        });
        this._plaque = plaque;
        plaque.play();
    }

    // A stroke of fate (see fate.js): `victim` turns to dust, and the wind
    // carries it off along the bar, to where the bar is longer. No blood
    // this time.
    _crumble(victim) {
        const px = this._scale;
        const [panelX] = Main.panel.get_transformed_position();
        const way = victim.absX - (panelX || 0) < Main.panel.width / 2 ? 1 : -1;
        victim.freeze({frame: 'stand', lift: 0, look: way, eyesClosed: false});
        const dust = makeDust(spriteGrid(victim.pose, MASCOT_COLORS, victim.shown), way);
        const left = DUST.reach * px - victim.bodyLeft;
        const top = this._ground() - victim.pixelHeight;
        if (!this._takeAway(victim))
            return;

        const effect = this._addEffect(dust.seconds, BODY.width * px + 2 * DUST.reach * px,
            (cr, _width, _height, t) => drawDust(cr, dust, left, top, px, t));
        effect.absX = victim.absX + BODY.width * px / 2;
        effect.cue(dust.gone, () => this._bury(victim));
        this._nextTo(victim).forEach(mascot => this._countDeath(mascot, victim));
        this._applyPositions();
        effect.play();
    }

    // A mascot goes: it is no longer seen itself (a picture shows what
    // becomes of it). Returns false if it was gone already.
    _takeAway(victim) {
        if (!this._enabled || victim.burst || victim._gone)
            return false;
        victim.burst = true;
        victim.remove_all_transitions();
        victim.opacity = 0;
        this._dropTrail(victim);
        return true;
    }

    // Nothing is left of it: the others move up, and a grave rises.
    _bury(victim) {
        if (!this._enabled)
            return;
        this._dying.delete(victim);
        this._freePlace(victim);
        this._addGrave(victim);
        if (!victim._gone)
            victim.destroy();
    }

    // Who stands right next to one that dies. (One that is still on its way in
    // is not there yet, and one that you pulled out of the bar has nobody.)
    _nextTo(victim) {
        return victim.droppedAt ? [] : [...this._mascots.values()].filter(mascot =>
            mascot.absX !== null && !mascot.absent &&
            this._gap(mascot, victim) <= NEIGHBOUR_REACH * this._scale);
    }

    // The mascot bursts. Everyone next to it gets blood on it. Returns
    // false if it was gone already.
    //   flash   false: it is not white for a moment first
    //   leaves  what is special about what is left of it (see makeBurst)
    _burst(victim, flash = true, leaves = {}) {
        if (!this._takeAway(victim))
            return false;
        this._playSound('sound-burst');

        const px = this._scale;
        const room = (BURST.reach + 8) * px;    // to each side of the body
        const width = BODY.width * px + 2 * room;
        const burst = makeBurst(victim.pose, MASCOT_COLORS, flash, leaves);
        let effect;
        if (victim.droppedAt) {
            // Outside the bar, where you let go of it.
            const [x, y] = victim.droppedAt;
            const above = SPLAT_ABOVE * px;
            effect = this._addLooseEffect(BURST.seconds, x - room, y - above, width,
                above + (BODY.ground + BODY.cell) * px,
                (cr, _width, _height, t) => drawBurst(cr, burst, room, above, px, t));
        } else {
            const top = this._ground() - victim.pixelHeight;
            effect = this._addEffect(BURST.seconds, width,
                (cr, _width, _height, t) => drawBurst(cr, burst, room, top, px, t));
            effect.absX = victim.absX + BODY.width * px / 2;
        }

        for (const mascot of this._nextTo(victim)) {
            this._stain(mascot, mascot.absX < victim.absX ? 1 : -1);
            this._countDeath(mascot, victim);
        }

        // When the mess has landed, the others move up.
        effect.cue(BURST.landed, () => this._bury(victim));
        this._applyPositions();
        effect.play();
        return true;
    }

    // Blood on a mascot from one that burst (see splash).
    _stain(mascot, side) {
        mascot.splash(side);
        this._makeRoom();
    }

    // Only the blood goes: whoever died by it has died. (A king and his people
    // are washed together, and what holds them, too: he begins to count anew.)
    _wash(mascot) {
        mascot.wash();
        const shadow = mascot.man?.lord ?? mascot.design.shadow;
        if (shadow) {
            shadow.slain = 0;
            for (const other of this._mascots.values()) {
                if (other.man?.lord === shadow || other.design.shadow === shadow)
                    other.wash();
            }
            this._showGore();
        }
        this._makeRoom();
    }

    // The fifth death by a fallen angel: one picture behind it and one in
    // front of it, instead of its own wings (see angel.js).
    _breakHalo(mascot) {
        const px = this._scale;
        const prop = PROPS[mascot.design.prop];
        const top = this._ground() - mascot.pixelHeight;
        const paint = front => (cr, _width, _height, t) => {
            const parts = [];
            fifthParts((x, y, w, h, colour, alpha) => parts.push([x, y, w, h, colour, alpha]), prop,
                mascot.design.accent ?? prop.colors[prop.accent], t, front);
            paintParts(cr, parts, px, FIFTH.room * px, top);
        };
        const width = (BODY.width + 2 * FIFTH.room) * px;
        const behind = this._addEffect(FIFTH.seconds, width, paint(false), mascot);
        const before = this._addEffect(FIFTH.seconds, width, paint(true));
        const blaze = {from: this._tick, finish: () => before.destroy()};
        for (const effect of [behind, before])
            effect.follow = mascot;
        before.connect('destroy', () => {
            if (mascot.blaze !== blaze)
                return;
            mascot.blaze = null;
            if (this._enabled && !mascot._gone)
                mascot.restartAnimation(this._tick);
            if (this._effects?.has(behind))
                behind.destroy();
        });
        mascot.blaze = blaze;
        mascot.advance(this._tick);
        this._applyPositions();
        behind.play();
        before.play();
    }

    // ---- graves ---------------------------------------------------------

    _gravesOn() {
        return this._settings?.get_boolean('graves') ?? false;
    }

    /* The two fields where the graves stand, as they are right now. One
     * begins where the mascots work and runs to the right, the other begins
     * at the right end of the corner and runs to the left. What is in the
     * middle of the bar (the clock) stays free.
     *   start    where it begins on the screen
     *   way      1: it runs to the right, -1: to the left
     *   length   how long it is
     * null while the top bar is not laid out yet.
     */
    _fields() {
        const slots = [this._homeSlot, this._cornerSlot];
        if (slots.some(a => !a.get_stage() || !a.has_allocation()))
            return null;
        const [homeX] = this._homeSlot.get_transformed_position();
        const [cornerX] = this._cornerSlot.get_transformed_position();
        const cornerEnd = cornerX + this._cornerSlot.width;
        if (Number.isNaN(homeX) || Number.isNaN(cornerEnd))
            return null;

        // If nothing is in the middle, the two fields meet there.
        const middle = Main.panel._centerBox;
        let [from] = middle.get_transformed_position();
        let to = from + middle.width;
        if (Number.isNaN(from) || !(middle.width > 0) || from < homeX || to > cornerEnd)
            from = to = (homeX + cornerEnd) / 2;

        const off = GRAVE_KEEP_OFF * this._scale;
        return {
            home: {start: homeX, way: 1, length: Math.max(0, from - off - homeX)},
            corner: {start: cornerEnd, way: -1, length: Math.max(0, cornerEnd - to - off)},
        };
    }

    // A mascot has burst: something is left of it, somewhere in the bar
    // (see graves.js).
    _addGrave(victim) {
        const fields = this._gravesOn() ? this._fields() : null;
        if (!fields)
            return;
        const relic = makeRelic(victim.look, victim.design.accent);

        let place = this._graveSpot(relic, fields);
        // No room anywhere: the oldest one that is as far away makes way.
        if (!place) {
            const oldest = graves.findIndex(g => isFar(g) === isFar(relic));
            if (oldest < 0)
                return;
            const [{side, offset}] = graves.splice(oldest, 1);
            place = {side, offset};
        }

        const grave = {...relic, ...place};
        graves.push(grave);
        sky.rays = {grave, from: sky.clock};
        this._raise(grave);
        this._updateWeather();
    }

    /* A spot for a new grave: {side, offset} (see `graves`), or null if
     * there is none. It can be anywhere in the two fields, not where the
     * mascot fell. Of a number of spots that are free, picked by chance, it
     * is the one with the most room around it: so the graves spread out
     * over the whole bar and do not stand in heaps. What is far away and
     * what is near do not get in each other's way: the one stands behind
     * the other.
     */
    _graveSpot(relic, fields) {
        const px = this._scale;
        const {width} = relicSize(relic);
        const far = isFar(relic);
        const edge = Math.ceil(width / 2) + 1;
        const lengths = {home: fields.home.length / px, corner: fields.corner.length / px};

        let best = null;
        let mostRoom = -Infinity;
        for (let i = 0; i < GRAVE_TRIES; i++) {
            // (A long field gets more of them than a short one.)
            const side = Math.random() * (lengths.home + lengths.corner) < lengths.home
                ? 'home' : 'corner';
            if (lengths[side] < 2 * edge)
                continue;
            const offset = Math.round(edge + Math.random() * (lengths[side] - 2 * edge));

            let room = lengths[side];
            let free = true;
            for (const other of graves) {
                if (other.side !== side)
                    continue;
                const gap = Math.abs(other.offset - offset) -
                    (width + relicSize(other).width) / 2;
                if (gap < GRAVE_GAP && isFar(other) === far) {
                    free = false;
                    break;
                }
                room = Math.min(room, gap);
            }
            if (free && room > mostRoom) {
                best = {side, offset};
                mostRoom = room;
            }
        }
        return best;
    }

    // A new grave comes out of the ground.
    _raise(grave) {
        this._showField();
        const fields = this._fields();
        if (!this._field || !fields || !St.Settings.get().enable_animations)
            return;

        const px = this._scale;
        const field = fields[grave.side];
        this._rising.add(grave);
        this._paintField();
        // (Behind the weather, like the graves that are there already.)
        const rising = this._addEffect(GRAVE_RISES,
            (relicRoom(grave).width + 4) * px, (cr, width, _height, t) =>
                drawRelic(cr, grave, width / 2, this._ground() - px, px,
                    (t / GRAVE_RISES) ** 0.6), null, true);
        rising.absX = field.start + field.way * grave.offset * px;
        rising.cue(GRAVE_RISES, () => {
            this._rising?.delete(grave);
            this._paintField();
        });
        this._applyPositions();
        rising.play();
    }

    /* Show the graves, behind the mascots and all else in the bar (where
     * they stand there is nothing else). They are two pictures as wide as
     * the bar: what is far away, and in front of it what is near. A grave
     * that moves (a banner in the wind, a flame) is not in them: it has a
     * small picture of its own, like a piece of the weather, which holds
     * all it looks like side by side and shows one at a time.
     * (Also called when there may be nothing to show any more.)
     */
    _showField() {
        // Switched off: the field is cleared.
        if (!this._gravesOn())
            graves.length = 0;

        if (!this._field) {
            if (graves.length === 0) {
                this._updateWeather();
                return;
            }
            this._field = new Clutter.Actor({reactive: false});
            this._lively = new Map();
            this._pictures = [true, false].map(far => {
                const picture = new St.DrawingArea({reactive: false});
                picture.connect('repaint', () => {
                    const cr = picture.get_context();
                    const fields = this._fields();
                    const [left] = picture.get_transformed_position();
                    const px = this._scale;
                    for (const grave of fields ? graves : []) {
                        if (isFar(grave) !== far || !this._standsStill(grave, fields))
                            continue;
                        const {start, way} = fields[grave.side];
                        drawRelic(cr, grave, start + way * grave.offset * px - left,
                            this._ground() - px, px);
                    }
                    cr.$dispose();
                });
                // (Above it: the graves as far away that move.)
                const moving = new Clutter.Actor({reactive: false});
                this._field.add_child(picture);
                this._field.add_child(moving);
                return {far, picture, moving};
            });
            this._back.insert_child_at_index(this._field, 0);
        }
        this._placeField();
        this._paintField();
        this._updateWeather();
    }

    // Is this grave there, and does it fit? (One that no longer fits, in a
    // bar that got smaller, is not shown. One that still rises is shown
    // by the picture of that.)
    _stands(grave, fields) {
        return !this._rising.has(grave) &&
            grave.offset * this._scale <= fields[grave.side].length;
    }

    // And is it in one of the two pictures: one that does not move?
    _standsStill(grave, fields) {
        return this._stands(grave, fields) && relicFrames(grave) === 1;
    }

    // Paint the graves anew: something about them has changed.
    _paintField() {
        if (!this._field)
            return;
        for (const {picture} of this._pictures)
            picture.queue_repaint();

        // The ones that move: a picture for each that is new, none for
        // those that are gone, and all of them in their place.
        const fields = this._fields();
        const px = this._scale;
        const [panelX] = Main.panel.get_transformed_position();
        const there = new Set(fields
            ? graves.filter(grave => relicFrames(grave) > 1 && this._stands(grave, fields)) : []);
        for (const [grave, item] of this._lively) {
            if (!there.has(grave)) {
                item.top.destroy();
                this._lively.delete(grave);
            }
        }
        for (const grave of there) {
            const room = relicRoom(grave);
            let item = this._lively.get(grave);
            if (!item) {
                const area = new St.DrawingArea({reactive: false});
                area.set_size(room.width * relicFrames(grave) * px, room.height * px);
                area.connect('repaint', () => {
                    const cr = area.get_context();
                    for (let n = 0; n < relicFrames(grave); n++) {
                        cr.save();
                        cr.rectangle(n * room.width * px, 0, room.width * px, room.height * px);
                        cr.clip();
                        drawRelic(cr, grave, (n + 0.5) * room.width * px, room.height * px, px, 1, n);
                        cr.restore();
                    }
                    cr.$dispose();
                });
                const top = new Clutter.Actor({
                    width: room.width * px, height: room.height * px, clip_to_allocation: true,
                });
                top.add_child(area);
                this._pictures.find(({far}) => far === isFar(grave)).moving.add_child(top);
                item = {area, top, room, frame: 0};
                this._lively.set(grave, item);
            }
            const {start, way} = fields[grave.side];
            item.top.set_position(
                Math.round(start + way * grave.offset * px - panelX - room.width * px / 2),
                this._ground() - px - room.height * px);
        }
        if (this._lively.size > 0 && !this._asleep) {
            this._sceneMoves = true;
            this._startTicking();
        }
    }

    // Keep the pictures of the graves and the weather on the bar, and make
    // them anew when the bar has changed.
    _placeField() {
        if (!this._field)
            return;
        const [panelX] = Main.panel.get_transformed_position();
        if (Number.isNaN(panelX))
            return;
        const pictures = this._pictures.map(({picture}) => picture);
        for (const actor of [this._field, this._weather, ...pictures])
            actor?.set_size(Main.panel.width, this._layer.height);
        for (const actor of [this._field, this._weather])
            actor?.set({translation_x: Math.round(panelX - this._backX)});

        const key = JSON.stringify(this._fields());
        if (key !== this._fieldKey) {
            this._fieldKey = key;
            this._paintField();
            this._buildWeather();
        }
    }

    // ---- weather --------------------------------------------------------

    // Can there be weather? Only over graves, and only if it is switched on.
    _weatherOn() {
        return this._gravesOn() && graves.length > 0 &&
            (this._settings?.get_boolean('weather') ?? false);
    }

    // Start the weather, or end it. (Called whenever a grave was added, the
    // field was cleared or a setting changed.)
    _updateWeather() {
        if (!this._layer)
            return;
        if (!this._weatherOn() || !this._field) {
            this._weather?.destroy();
            this._weather = null;
            this._weatherItems = [];
            this._weatherKey = '';
            // The sky is clear again.
            Object.assign(sky, {fog: 0, rain: 0, flashAt: 0, flashFrom: -1, rays: null});
            return;
        }

        if (!this._weather) {
            // It covers the bar like the picture of the graves, in front of
            // them and behind all else.
            this._weather = new Clutter.Actor({reactive: false});
            this._back.add_child(this._weather);
            this._placeField();
        }
        this._buildWeather();
        this._sceneMoves = true;
        this._startTicking();
    }

    // Where a spot of one of the two fields is in the bar, measured from
    // the left end of the bar in pixels of a 100 % screen.
    _spotInBar(fields, side, offset) {
        const {start, way} = fields[side];
        const [panelX] = Main.panel.get_transformed_position();
        return (start - panelX) / this._scale + way * offset;
    }

    /* Make the pieces of the weather for the bar as it is right now (see
     * weather.js): thick over the two fields, and as see-through over the
     * rest of the bar as the settings say. Every piece is a picture of its
     * own that is painted once. After that it is only moved, shown and
     * hidden, which costs next to nothing: that is done by the graphics
     * card. (All but the light on a new grave: see `live` in weather.js.)
     */
    _buildWeather() {
        if (!this._weather)
            return;
        const fields = this._fields();
        const [panelX] = Main.panel.get_transformed_position();
        const beyond = 1 - (this._settings?.get_int('weather-transparency') ?? 100) / 100;
        const key = `${JSON.stringify(fields)}/${panelX}/${Main.panel.width}/` +
            `${this._layer.height}/${beyond}`;
        if (key === this._weatherKey)
            return;
        this._weatherKey = key;
        this._weather.destroy_all_children();
        this._weatherItems = [];
        if (!fields)
            return;

        const px = this._scale;
        const stretches = Object.entries(fields)
            .map(([side, {length}]) => [this._spotInBar(fields, side, 0),
                this._spotInBar(fields, side, length / px)].sort((a, b) => a - b))
            .sort((a, b) => a[0] - b[0]);
        const pieces = makeWeather(Math.floor(Main.panel.width / px), this._ground() / px - 1,
            stretches, beyond);

        this._weatherItems = pieces.map(piece => {
            const area = new St.DrawingArea({reactive: false});
            const [across, down] = piece.live ? [1, 1]
                : piece.down ? [1, piece.frames] : [piece.frames, 1];
            area.set_size(piece.width * across * px, piece.height * down * px);
            // One that is seen through a window, or shows one of several
            // pictures that are all kept, moves behind a frame.
            let top = area;
            if (piece.window || (piece.frames > 1 && !piece.live)) {
                const [x, y, w, h] = piece.window ?? [0, 0, piece.width, piece.height];
                top = new Clutter.Actor({
                    x: x * px, y: y * px, width: w * px, height: h * px,
                    clip_to_allocation: true,
                });
                top.add_child(area);
            }
            // (One that is not seen is see-through, not hidden: to show
            // and to hide something lays out the whole bar anew.)
            top.opacity = 0;
            this._weather.add_child(top);
            const item = {piece, area, top, x: NaN, y: NaN, frame: -1, look: null, sky: null, opacity: 0};
            area.connect('repaint', () => {
                const cr = area.get_context();
                paintPiece(cr, piece, px, Math.max(0, item.frame), item.sky);
                cr.$dispose();
            });
            return item;
        });
        this._stepScene(true);
    }

    // While nobody is at the computer the weather stands still, so it costs
    // nothing then. (Without this it works as well, only never rests.)
    _watchIdle() {
        try {
            const monitor = global.backend.get_core_idle_monitor();
            this._idleId = monitor.add_idle_watch(WEATHER_SLEEPS * 1000, () => {
                this._asleep = true;
                // You are back: it goes on.
                this._activeId = monitor.add_user_active_watch(() => {
                    this._activeId = 0;
                    this._asleep = false;
                    if (this._weather || this._lively?.size > 0) {
                        this._sceneMoves = true;
                        this._startTicking();
                    }
                });
            });
            this._idleMonitor = monitor;
        } catch (e) {
            console.warn(`claude-mascots: the weather never rests: ${e}`);
        }
    }

    /* The next step of all that moves by itself behind the mascots: the
     * graves that do, and the weather. For the weather: work out how much
     * fog and rain there is, and put every piece where it is now.
     *   now    true: at once, and time stands still (else it all moves with
     *          every other tick, unless it rains)
     */
    _stepScene(now = false) {
        const lively = this._lively?.size > 0;
        if ((!this._weather && !lively) || (this._asleep && !now)) {
            this._sceneMoves = false;
            return;
        }
        const want = this._weather ? weatherFor(graves.length) : {fog: 0, rain: 0};
        const every = this._weather && (sky.rain > 0 || want.rain > 0) ? 1 : FOG_EVERY;
        if (!now && this._tick % every !== 0)
            return;
        if (!now)
            sky.clock += every * STEP;

        // A banner waves, a flame flickers: the next of its pictures.
        const px = this._scale;
        if (lively) {
            for (const [grave, item] of this._lively) {
                const frame = relicFrame(grave, sky.clock);
                if (frame !== item.frame) {
                    item.frame = frame;
                    item.area.translation_x = -frame * item.room.width * px;
                }
            }
        }
        if (!this._weather) {
            this._sceneMoves = lively;
            return;
        }

        // Fog and rain come and go slowly.
        const most = every * STEP / WEATHER.turns;
        for (const kind of ['fog', 'rain'])
            sky[kind] += Math.max(-most, Math.min(most, want[kind] - sky[kind]));

        // Lightning, while it rains hard enough: bright, dark for a moment,
        // bright again.
        if (sky.rain < 0.4) {
            sky.flashAt = 0;
        } else if (!sky.flashAt) {
            sky.flashAt = sky.clock + between(WEATHER.flashes) / sky.rain;
        } else if (sky.clock >= sky.flashAt) {
            sky.flashFrom = sky.clock;
            sky.flashAt = 0;
        }
        const since = Math.round((sky.clock - sky.flashFrom) / STEP);
        const flash = sky.flashFrom >= 0 && (since === 0 || since === 2) ? 1 : 0;

        // Light on the newest grave, for a while.
        const here = {fog: sky.fog, rain: sky.rain, flash, rays: null};
        const fields = sky.rays ? this._fields() : null;
        if (sky.rays) {
            const age = sky.clock - sky.rays.from;
            const {grave} = sky.rays;
            if (age >= WEATHER.rays || !graves.includes(grave)) {
                sky.rays = null;
            } else if (fields) {
                here.rays = {
                    x: this._spotInBar(fields, grave.side, grave.offset),
                    alpha: Math.max(0, Math.min(1, age / 1.5, (WEATHER.rays - age) / 3)),
                };
            }
        }
        this._sceneMoves = lively || sky.fog > 0 || sky.rain > 0 || want.fog > 0 ||
            want.rain > 0 || Boolean(sky.rays);

        // Places are whole pixels of the screen (half ones of a 100 %
        // screen, if the screen is that fine).
        const fine = this._weather.get_resource_scale?.() || 1;
        const snap = v => Math.round(v * px * fine) / fine;
        for (const item of this._weatherItems) {
            const {piece, area, top} = item;
            const at = piece.place(sky.clock, here);
            const opacity = at ? Math.round(255 * Math.max(0, Math.min(1, at.alpha))) : 0;
            if (opacity === 0) {
                if (item.opacity !== 0) {
                    item.opacity = 0;
                    top.opacity = 0;
                }
                continue;
            }

            const [x, y] = [snap(at.x), snap(at.y)];
            const frame = at.frame ?? 0;
            const look = at.look ?? null;
            const moved = x !== item.x || y !== item.y;
            if (piece.live) {
                // Its picture is painted anew, as the sky is now.
                if (moved)
                    top.set_translation(x, y, 0);
                if (frame !== item.frame || look !== item.look) {
                    item.sky = here;
                    area.queue_repaint();
                }
            } else if (moved || frame !== item.frame) {
                // Which of its pictures is behind the frame.
                const [fx, fy] = piece.down
                    ? [0, frame * piece.height * px] : [frame * piece.width * px, 0];
                if (piece.window) {
                    area.set_translation(x - top.x - fx, y - top.y - fy, 0);
                } else {
                    top.set_translation(x, y, 0);
                    if (top !== area)
                        area.set_translation(-fx, -fy, 0);
                }
            }
            Object.assign(item, {x, y, frame, look});
            if (opacity !== item.opacity) {
                item.opacity = opacity;
                top.opacity = opacity;
            }
        }
    }

    // ---- ball and chain -------------------------------------------------

    // What a mascot with a chat of so many tokens drags: 0 nothing, 1 a
    // chain, 2 a chain with a ball.
    _shackleFor(tokens) {
        if (!this._settings?.get_boolean('chains'))
            return 0;
        if (tokens >= this._settings.get_int('ball-from') * TOKENS)
            return 2;
        return tokens >= this._settings.get_int('chain-from') * TOKENS ? 1 : 0;
    }

    // Give a mascot the chain its chat has earned, or take it off.
    _updateTrail(mascot) {
        // (Those who are held by a king are bound already.)
        const level = mascot.man ? 0 : this._shackleFor(mascot.tokens);
        if (level === mascot.shackle)
            return;
        mascot.shackle = level;
        if (level === 0) {
            this._dropTrail(mascot);
            return;
        }

        if (!mascot.trail) {
            // A picture of its own, in front of the mascot and wider, so
            // the ball can lag behind.
            const px = this._scale;
            const trail = new St.DrawingArea({reactive: false});
            trail.set_size((BODY.width + 2 * CHAIN.room) * px, mascot.pixelHeight);
            trail.connect('repaint', () => {
                const cr = trail.get_context();
                if (mascot.ballX !== null && mascot.absX !== null) {
                    drawChain(cr, px, {
                        level: mascot.shackle,
                        at: (mascot.ballX - mascot.absX - mascot.lunge) / px,
                        lift: mascot.pose.lift ?? 0,
                        lying: mascot.pose.frame === 'loaf',
                        bump: mascot.bump,
                    });
                }
                cr.$dispose();
            });
            // It is seen whenever the mascot is.
            mascot.bind_property('opacity', trail, 'opacity', GObject.BindingFlags.SYNC_CREATE);
            this._layer.insert_child_above(trail, mascot);
            mascot.trail = trail;
        }
        // (The end of a chain lies further out than a ball does.)
        mascot.ballX = null;
        mascot.trail.queue_repaint();
    }

    _dropTrail(mascot) {
        mascot.trail?.destroy();
        mascot.trail = null;
        mascot.ballX = null;
    }

    // The ball stays where it lies until the chain is tight. Then it is
    // dragged along.
    _pullBall(mascot) {
        const px = this._scale;
        const body = mascot.absX + mascot.lunge;
        if (mascot.ballX === null)
            mascot.ballX = body + CHAIN.rest[mascot.shackle] * px;

        // It is locked to the leg on the side where the ball is.
        const leg = mascot.ballX < body + BODY.width * px / 2 ? CHAIN.legs[0] : CHAIN.legs[1];
        const reach = CHAIN.length * px;
        const pulled = Math.max(body + leg * px - reach,
            Math.min(body + leg * px + reach, mascot.ballX));
        // A ball that is dragged hops over the bumps.
        mascot.bump = pulled !== mascot.ballX && mascot.shackle === 2 &&
            Math.floor(pulled / (5 * px)) % 2 === 1 ? 1 : 0;
        mascot.ballX = pulled;
    }

    // A mascot that stands pulls its ball to its foot, a little with every
    // step of the screen. Returns true while a ball is still on its way.
    _rollBalls(seconds) {
        const px = this._scale;
        let rolling = false;
        for (const mascot of this._mascots.values()) {
            if (!mascot.trail || mascot.ballX === null || mascot.absX === null || mascot.walking)
                continue;
            const off = mascot.absX + mascot.lunge + CHAIN.rest[mascot.shackle] * px - mascot.ballX;
            const step = CHAIN.roll * px * seconds;
            if (Math.abs(off) <= step) {
                mascot.ballX += off;
            } else {
                mascot.ballX += Math.sign(off) * step;
                rolling = true;
            }
        }
        return rolling;
    }

    // ---- looks ----------------------------------------------------------

    // The names of the looks there are to choose from: the free ones, and
    // those that were unlocked with coins.
    _ownedLooks() {
        const unlocked = this._settings?.get_strv('unlocked') ?? [];
        return Object.keys(PROPS).filter(name => isOwned(name, unlocked));
    }

    _colorOf({noted}) {
        return noted.color || colorForFolder(noted.cwd, folderColors(this._settings));
    }

    // The folders that have a look of their own: {path: name of the look}.
    _folderLooks() {
        return this._settings?.get_value('folder-looks').deepUnpack() ?? {};
    }

    // The look that is kept for this folder, or null.
    _lookForFolder(folder) {
        const look = folder ? this._folderLooks()[folder] : null;
        return look && PROPS[look] ? look : null;
    }

    // Keep `look` for this folder from now on (null: no longer).
    _keepLook(folder, look) {
        const looks = this._folderLooks();
        if (look)
            looks[folder] = look;
        else
            delete looks[folder];
        this._settings.set_value('folder-looks', new GLib.Variant('a{ss}', looks));
    }

    // Pick the prop for a new mascot. A Claude in a folder with a look of
    // its own wears that. Any other gets one of the looks that are kept for
    // no folder, and of these one that no other mascot in the bar has right
    // now, so they all look different.
    _chooseDesign(key, folder) {
        let design = designs.get(key);
        if (design)
            return design;

        const kept = this._lookForFolder(folder);
        if (kept) {
            design = {prop: kept, accent: null, place: this._choosePlace(key)};
            designs.set(key, design);
            return design;
        }

        const taken = Object.values(this._folderLooks());
        let names = this._ownedLooks();
        if (names.some(name => !taken.includes(name)))
            names = names.filter(name => !taken.includes(name));
        const inUse = [...this._mascots.values()].map(m => m.look);
        const count = name => inUse.filter(used => used === name).length;
        const fewest = Math.min(...names.map(count));
        const free = names.filter(name => count(name) === fewest);

        design = {
            prop: free[numberFrom(key) % free.length],
            accent: null,   // the colour of the chat, once the note says it
            place: this._choosePlace(key),
        };
        designs.set(key, design);
        return design;
    }

    // Where a new mascot lives in the title bar: in a place that as few
    // others as possible have.
    _choosePlace(key) {
        const names = Object.keys(PLACES);
        const count = name =>
            [...this._mascots.values()].filter(m => m.design.place === name).length;
        const fewest = Math.min(...names.map(count));
        const free = names.filter(name => count(name) === fewest);
        return free[numberFrom(key) % free.length];
    }

    // ---- places ---------------------------------------------------------

    // Where a mascot belongs right now.
    _placeFor(mascot) {
        // (One who arises stays where he is until he is held. And if he has
        // agents of his own, he does not go away.)
        if (mascot.man && mascot.man.state !== 'held')
            return mascot.place ?? 'home';
        if (mascot.status === 'watching')
            return mascot.man ? 'home' : 'middle';
        return HOME_STATUSES.includes(mascot.status) ? 'home' : 'corner';
    }

    // Who is in this place.
    _listOf(place) {
        return {home: this._home, middle: this._middle, corner: this._corner}[place];
    }

    // A mascot is no longer where it was.
    _takePlace(mascot) {
        mascot.spot = null;
        this._home = this._home.filter(m => m !== mascot);
        this._middle = this._middle.filter(m => m !== mascot);
        this._corner = this._corner.filter(m => m !== mascot);
    }

    _assignPlace(mascot) {
        const place = this._placeFor(mascot);
        if (mascot.place !== place) {
            this._takePlace(mascot);
            const list = this._listOf(place);
            list.splice(this._indexIn(list, mascot, place), 0, mascot);
            mascot.place = place;
            // (He walks there, as soon as his vines let him go, if he has some.)
            mascot.crosses = Boolean(mascot.man) && mascot.absX !== null;
            this._updateSlots();
        }
        this._queueLayout();
    }

    // Which one in the list of this place it will be: the last one. But a king
    // who has a way of his own is to the left of his people, and in the corner
    // next to those who wait there. And his people stand together.
    _indexIn(list, mascot, place) {
        const isKing = m => Boolean(WAYS[m.design.prop]);
        const shadow = mascot.man?.lord;
        let at = -1;
        if (place === 'corner' && isKing(mascot))
            at = list.findIndex(m => !isKing(m));
        else if (place === 'home' && shadow)
            at = list.findLastIndex(m => m.man?.lord === shadow || m.key === shadow.key) + 1 || -1;
        else if (place === 'home')
            at = list.findIndex(m => m.man?.lord.key === mascot.key);
        return at < 0 ? list.length : at;
    }

    // How much room there is for the mascots of a place, up to the clock (or,
    // if that is not in the middle, up to those in the other place).
    _roomIn(slot) {
        const {_leftBox: left, _centerBox: center, _rightBox: right} = Main.panel;
        const natural = actor => actor.get_preferred_width(-1)[1];
        const others = box => natural(box) - (slot.get_parent() === box ? natural(slot) : 0);
        // (While a window covers the bar nothing in it has a place: then the clock
        // is where it was.)
        if (center.has_allocation() || this._clockX === null)
            this._clockX = center.x;
        // (The clock is in the middle of the windows, so next to a dock it is
        // not in the middle of the bar.)
        if (center.width > 0) {
            const side = slot.get_parent() === left ? this._clockX
                : Main.panel.width - this._clockX - center.width;
            return side - others(slot.get_parent());
        }
        return Main.panel.width - others(left) - others(right);
    }

    // Names that do not fit in are cut shorter, the longest ones first. If
    // too little would be left of them, only the marks are there.
    _fitTags(slot, mascots) {
        // (While one of them dies nobody moves: only those who come get a name
        // that fits.)
        const still = slot === this._homeSlot && mascots.some(m => m.man?.over);
        const named = mascots.filter(m => m.tag && !(still && m.spot !== null));
        const {branch} = this._flow;
        if (slot === this._cornerSlot)
            named.push(...branch.map(raven => this._shadows.perches.get(raven)).filter(perch => perch?.tag));
        if (!named.length || !slot.get_parent() || !Main.panel.width)
            return;
        const gaps = (TAG_GAP + TAG_AFTER) * this._scale;
        const pad = GAP * this._scale;
        let room = this._roomIn(slot) - pad - named.length * gaps;
        // (Those in the middle sit in the room of those that work.)
        for (const mascot of slot === this._homeSlot ? [...mascots, ...this._middle] : mascots)
            room -= mascot.pixelWidth + pad + (named.includes(mascot) ? 0 : mascot.tagRoom);
        // (And in the corner are those who wait.)
        if (slot === this._cornerSlot)
            room -= this._scale * ShadowStage.roomFor(branch);

        const measure = (tag, text) => {
            if (tag.text !== text)
                tag.text = text;
            tag.width = -1;
            // (Or it is measured in the letters it had before.)
            tag.ensure_style();
            return Math.ceil(tag.get_preferred_width(-1)[1]);
        };
        let most = 0;           // so wide may a name be
        const whole = new Map(named.map(m => [m, measure(m.tag, m.tagText)]));
        const widths = [...whole.values()].sort((a, b) => a - b);
        widths.forEach((width, i) => {
            most = Math.floor(room / (widths.length - i));
            room -= Math.min(width, most);
        });
        const marksOnly = most < TAG_LEAST * this._scale;
        for (const mascot of named) {
            const {tag} = mascot;
            const width = !marksOnly ? Math.min(whole.get(mascot), most)
                : mascot.tagMark ? measure(tag, mascot.tagMark) : 0;
            const takes = width > 0 ? width + gaps : 0;
            tag.visible = width > 0;
            tag.width = width > 0 ? width : -1;
            if (mascot.tagRoom !== takes) {
                mascot.tagRoom = takes;
                this._queueLayout();
            }
        }
    }

    // Keep exactly as much room free as the mascots in each place need.
    _updateSlots() {
        const pad = GAP * this._scale;
        const places = [
            [this._homeSlot, this._home],
            [this._cornerSlot, this._corner],
        ];
        for (const [slot, mascots] of places) {
            this._fitTags(slot, mascots);
            let width = mascots.length > 0 ? pad : 0;
            if (slot === this._homeSlot) {
                width = this._lineUp();
            } else {
                for (const mascot of mascots)
                    width += mascot.pixelWidth + mascot.tagRoom + pad;
                this._shadows.arrange(this._flow.branch, place => this._countRavens(place));
                width += this._shadows.width * this._scale;
            }
            slot.remove_all_transitions();
            if (St.Settings.get().enable_animations && slot.mapped) {
                slot.ease({
                    width,
                    duration: 200,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            } else {
                slot.width = width;
            }
        }
    }

    // Who stands where at the left (see row.js). Returns how much room all of
    // them need.
    _lineUp() {
        const pad = GAP * this._scale;
        const room = this._homeSlot.get_parent() && Main.panel.width
            ? this._roomIn(this._homeSlot) - this._middle.reduce((sum, m) => sum + m.pixelWidth + pad, 0)
            : Infinity;
        const {at, width} = lineUp(this._home.map(m => ({
            width: m.pixelWidth, left: m.bodyLeft, name: m.tagRoom,
            man: Boolean(m.man), dies: Boolean(m.man?.over), at: m.absX === null ? null : m.spot,
        })), {pad, room, px: this._scale});
        this._home.forEach((mascot, i) => (mascot.spot = at[i]));
        this._homeWidth = width;
        return width;
    }

    // The spacer is always the last thing on the left side of the bar, so
    // the mascots work there whether the clock is in the middle or has moved
    // to the left. And what is behind everything is always the first thing
    // there, so it is painted before all the rest.
    _placeHomeSlot() {
        const box = Main.panel._leftBox;
        const slot = this._homeSlot;

        if (slot.get_parent() === box) {
            box.set_child_above_sibling(slot, null);
        } else {
            slot.get_parent()?.remove_child(slot);
            box.add_child(slot);
        }
        if (this._back.get_parent() === box)
            box.set_child_below_sibling(this._back, null);
        else
            box.insert_child_at_index(this._back, 0);
        this._homeSlotMisplaced = false;
    }

    _queueLayout() {
        if (this._layoutId)
            return;
        this._layoutId = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._layoutId = 0;
            this._layout();
            return GLib.SOURCE_REMOVE;
        });
    }

    _measureLayer() {
        const [x] = this._layer.get_transformed_position();
        if (!Number.isNaN(x))
            this._layerX = x;
        const [backX] = this._back.get_transformed_position();
        if (!Number.isNaN(backX))
            this._backX = backX;
    }

    // Work out where every mascot should be. Returns false while the top
    // bar is not laid out yet.
    _measure() {
        const parts = [this._layer, this._homeSlot, this._cornerSlot];
        if (parts.some(a => !a.get_stage() || !a.has_allocation()))
            return false;

        const [layerX] = this._layer.get_transformed_position();
        const [homeX] = this._homeSlot.get_transformed_position();
        const [cornerX] = this._cornerSlot.get_transformed_position();
        if ([layerX, homeX, cornerX].some(Number.isNaN))
            return false;

        this._measureLayer();
        const pad = GAP * this._scale;

        // At the left they line up from the left, in the corner from the right.
        // (Those who wait there are the first thing.)
        for (const mascot of this._home)
            mascot.targetX = homeX + mascot.spot;
        const free = homeX + (this._home.length ? this._homeWidth : pad);
        this._cornerEnd = cornerX + this._cornerSlot.width;
        let x = this._cornerEnd - this._shadows.width * this._scale;
        for (const mascot of this._corner) {
            x -= mascot.pixelWidth + mascot.tagRoom + pad;
            mascot.targetX = x + mascot.bodyLeft;
        }
        // Between them are those that watch their agents.
        x = this._middleStart(free, x);
        for (const mascot of this._middle) {
            mascot.targetX = x + mascot.bodyLeft;
            x += mascot.pixelWidth + pad;
        }
        return true;
    }

    // Where the first of those in the middle is: they sit just before the
    // clock (or whatever is in the middle of the bar), or behind it if those
    // that work need all the room there. `from`, `to`: what is free between
    // the two sides.
    _middleStart(from, to) {
        const pad = GAP * this._scale;
        const width = this._middle.reduce((sum, m) => sum + m.pixelWidth + pad, 0);
        const box = Main.panel._centerBox;
        const [clock] = box.get_transformed_position();
        if (box.width > 0 && clock > from) {
            return clock - width >= from ? clock - width
                : Math.min(clock + box.width + pad, Math.max(from, to - width));
        }
        // (The clock can be somewhere else.)
        const [panelX] = Main.panel.get_transformed_position();
        const middle = (panelX || 0) + (Main.panel.width - width) / 2;
        return Math.max(from, Math.min(middle, to - width));
    }

    _layout() {
        if (this._homeSlotMisplaced) {
            // Move the spacer to the end of the left side, let the bar settle, then
            // work out the places.
            this._placeHomeSlot();
            this._queueLayout();
            return;
        }
        // (If the bar is just about to be laid out anew, and nothing in it has
        // moved then, nobody says so: the next tick tries again.)
        this._tooEarly = !this._measure();
        if (this._tooEarly)
            return;
        if (this._remeasure) {
            this._remeasure = false;
            this._makeRoom();
            this._measure();
        }

        // Another screen, or another size (also while the desktop starts):
        // nobody walks in from where the bar was. That may be on no screen at
        // all. Those who die still have their place, and go there, too.
        const [barX] = Main.panel.get_transformed_position();
        const bar = `${Math.round(barX)} ${Math.round(Main.panel.width)}`;
        const isNewBar = bar !== this._bar;
        this._bar = bar;
        if (isNewBar) {
            for (const mascot of this._dying)
                mascot.absX = mascot.targetX;
        }

        const animate = St.Settings.get().enable_animations && !isNewBar;
        let someoneWalks = false;

        for (const mascot of this._movers()) {
            // (Its place is not free yet.)
            if (mascot.waits)
                continue;
            if (mascot.absX === null) {
                mascot.absX = mascot.targetX;
                this._spawn(mascot);
                continue;
            }
            const distance = Math.abs(mascot.targetX - mascot.absX);
            if (mascot.crosses) {
                // (Vines have to let go of the ground first.)
                const holds = mascot.man.way.ravens && mascot.man.grown > 0;
                mascot.dragged = 0;
                if (distance < 0.5 || !animate)
                    this._arrives(mascot);
                else if (holds)
                    mascot.man.leaving = true;
                if (mascot.man.leaving)
                    this._wakeFlow();
                if (holds)
                    continue;
            }
            if (distance < 0.5) {
                mascot.absX = mascot.targetX;
            } else if (mascot.man && !mascot.crosses && animate) {
                // What holds him drags him along.
                mascot.dragged = Math.sign(mascot.targetX - mascot.absX) *
                    Math.max(DRAG_SPEED * this._scale, distance / DRAG_SECONDS);
                someoneWalks = true;
            } else if (!animate || (!mascot.walking && distance <= FOLLOW_DISTANCE)) {
                mascot.absX = mascot.targetX;
            } else {
                if (!mascot.walking) {
                    mascot.walking = true;
                    mascot.restartAnimation(this._tick);
                }
                // A chain makes it slower, a ball even more.
                mascot.speed = Math.max(WALK_SPEED * this._scale,
                    distance / WALK_MAX_SECONDS) * CHAIN.slower[mascot.shackle];
                someoneWalks = true;
            }
        }

        this._applyPositions();
        // (The same loop pulls the balls to the feet of those that stand. And
        // somebody may have been on his way when the bar was covered.)
        someoneWalks ||= this._rollBalls(0) || this._movers().some(m => m.walking || m.dragged);

        if (someoneWalks && this._layer.mapped && !this._walkLoop.is_playing()) {
            this._lastFrame = GLib.get_monotonic_time();
            this._walkLoop.start();
        }
    }

    // All who can walk, or be dragged along: those who are there, and those who
    // just die for a king.
    _movers() {
        return [...this._mascots.values(), ...[...this._dying].filter(m => m.man)];
    }

    // One of the people of a king has walked to another place: there he stays,
    // and his vines hold him again.
    _arrives(mascot) {
        mascot.absX = mascot.targetX;
        mascot.crosses = false;
        mascot.man.leaving = false;
        this._wakeFlow();
    }

    // Move every walking mascot a little closer to its place.
    _walkStep() {
        const now = GLib.get_monotonic_time();
        const seconds = Math.min((now - this._lastFrame) / 1e6, 0.05);
        this._lastFrame = now;

        if (!this._measure())
            return;

        let someoneWalks = false;
        for (const mascot of this._movers()) {
            const distance = mascot.targetX - mascot.absX;
            if (mascot.dragged) {
                const pull = Math.abs(mascot.dragged) * seconds;
                if (Math.abs(distance) <= pull) {
                    mascot.absX = mascot.targetX;
                    mascot.dragged = 0;
                } else {
                    mascot.absX += Math.sign(distance) * pull;
                    someoneWalks = true;
                }
                continue;
            }
            if (!mascot.walking)
                continue;
            const stride = mascot.speed * seconds;
            if (Math.abs(distance) <= stride) {
                mascot.absX = mascot.targetX;
                mascot.walking = false;
                if (mascot.crosses)
                    this._arrives(mascot);
                mascot.restartAnimation(this._tick);
            } else {
                mascot.direction = Math.sign(distance);
                mascot.absX += mascot.direction * stride;
                someoneWalks = true;
            }
        }
        if (this._rollBalls(seconds))
            someoneWalks = true;

        this._applyPositions();
        if (!someoneWalks)
            this._walkLoop.stop();
    }

    // Where the bottom edge of every mascot is, measured from the top of
    // the bar.
    _ground() {
        return Math.round((this._layer.height + ICON_SIZE * this._scale) / 2);
    }

    // Shift every mascot from the layer to its spot on the screen, and the
    // portals and bursts as well, the chains and the graves.
    _applyPositions() {
        if (!this._mascots)
            return;
        const bottom = this._ground();
        for (const mascots of [this._mascots.values(), this._dying]) {
            for (const mascot of mascots) {
                if (mascot.absX === null)
                    continue;
                const x = Math.round(mascot.absX + mascot.lunge - this._layerX);
                mascot.translation_x = x - mascot.shift;
                mascot.translation_y = bottom - mascot.pixelHeight;

                if (mascot.tag) {
                    mascot.tag.translation_x = Math.round(mascot.rightEdge - this._layerX) +
                        TAG_GAP * this._scale;
                    mascot.tag.translation_y =
                        Math.round((this._layer.height - mascot.tag.height) / 2);
                }

                const trail = mascot.trail;
                if (!trail)
                    continue;
                this._pullBall(mascot);
                trail.translation_x = x - CHAIN.room * this._scale;
                trail.translation_y = mascot.translation_y;
                // (Painted anew only when the ball is somewhere else.)
                const key = `${Math.round(mascot.ballX - mascot.absX - mascot.lunge)}/${mascot.bump}`;
                if (key !== trail.key) {
                    trail.key = key;
                    trail.queue_repaint();
                }
            }
        }
        this._placeField();
        this._placeShadows();
        for (const effect of this._effects) {
            if (effect.loose)
                continue;
            // A portal stays behind its mascot.
            if (effect.follow?.absX != null)
                effect.absX = effect.follow.absX + BODY.width * this._scale / 2;
            effect.translation_x = Math.round(effect.absX - effect.width / 2 -
                (effect.back ? this._backX : this._layerX));
        }
    }

    // The same for all who wait in the corner, and what they sit on.
    _placeShadows() {
        if (this._cornerEnd === undefined)
            return;
        const px = this._scale;
        const [x] = Main.panel.get_transformed_position();
        const panelX = x || 0;
        this._shadows.settle({
            left: panelX - this._layerX,
            edge: Math.round((this._cornerEnd - panelX) / px),
            top: this._ground() / px - PICTURE_HEIGHT,
            height: this._layer.height / px,
        }, this._flow);
    }

    // The steps of everything that moves by itself: the mascots, and the
    // weather.
    _startTicking() {
        if (this._tickId)
            return;
        this._tickId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, TICK_MS, () => {
            this._tick++;
            for (const mascot of this._mascots.values())
                mascot.advance(this._tick);
            for (const bar of this._titleBars.values())
                bar.advance(this._tick);
            this._stepScene();
            if (this._tooEarly)
                this._queueLayout();
            this._sendRavens();
            if (this._flow.men.length > 0 || this._flow.ravens.size > 0)
                this._stepFlow();
            // Nobody there, and no weather that moves: it rests.
            if (this._mascots.size > 0 || this._sceneMoves || this._flow.ravens.size > 0)
                return GLib.SOURCE_CONTINUE;
            this._tickId = 0;
            return GLib.SOURCE_REMOVE;
        });
    }

    // ---- sounds ---------------------------------------------------------

    // The sound for a mascot that has just finished or needs you. `session`
    // is the chat that made the mascot change.
    _playSoundFor(session) {
        const key = SOUND_FOR[session.status];
        // (When a helper agent is finished, its chat reads the report and
        // makes the sound right after that.)
        if (!key || (session.agent && session.status === 'done'))
            return;
        // Old news stays silent: what happened before the mascots came
        // (back), for example during the lock screen, or a while ago.
        if (session.stamp < this._enabledAt ||
            Date.now() - session.stamp > SOUND_MAX_AGE_MS)
            return;
        this._playSound(key);
    }

    // The sound of the setting `key`, if sounds are on.
    _playSound(key) {
        if (!this._settings?.get_boolean('sounds-enabled'))
            return;
        playSound(this._settings.get_string(key),
            this._settings.get_int('sound-volume'));
    }

    // ---- the menu (right click) -----------------------------------------

    _openMenu(mascot) {
        this._answer(mascot);
        const menu = this._beginMenu(mascot);
        if (!menu)
            return;

        // The agents of this chat that are finished.
        const finished = this._finishedOf(mascot);
        if (finished.length > 0) {
            this._addSendHome(menu, finished);
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        }

        // The look of this mascot: the looks you have, as tiles side by
        // side, so there is nothing to scroll. The one it wears has a
        // frame. A click on another one puts that on, and the menu stays
        // open: so they can be tried on, one after the other. Above the
        // tiles is the name of the one under the mouse. (For a king these are
        // the kings, for one of his people those of his court.)
        const dressed = mascot.design.own !== undefined;
        const lord = this._lordFor(mascot);
        const choices = mascot.royal ? KINGS
            : dressed && lord ? COURTS[this._kingLook(lord)] : this._ownedLooks();
        const title = mascot.royal ? 'King' : 'Look';
        const worn = () => dressed ? mascot.design.prop : mascot.look;
        const looks = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        const said = name => `${title} · ${PROPS[name]?.name ?? ''}${this._killsText(name)}`;
        const layout = new Clutter.GridLayout({column_spacing: 2, row_spacing: 2});
        const tiles = new St.Widget({layout_manager: layout, x_expand: true});
        const lookName = new St.Label({
            text: said(worn()),
            style_class: 'claude-mascot-look-name',
        });
        layout.attach(lookName, 0, 0, MENU_LOOKS_ACROSS, 1);
        const buttons = new Map();
        const mark = () => {
            for (const [name, button] of buttons) {
                if (name === worn())
                    button.add_style_class_name('worn');
                else
                    button.remove_style_class_name('worn');
            }
        };
        // (Kings, and people of a court, are all given as much room as the
        // widest of them. Among the others a wide one gets the room of two.)
        const widthOf = name => canvasSize({prop: name}).width;
        const widest = dressed ? Math.max(...choices.map(widthOf), MENU_PICTURE_WIDTH) : MENU_PICTURE_WIDTH;
        const across = Math.floor(MENU_LOOKS_ACROSS * MENU_PICTURE_WIDTH / widest);
        let [column, row] = [0, 1];
        choices.forEach(name => {
            const takes = widthOf(name) > widest ? 2 : 1;
            if (column + takes > across)
                [column, row] = [0, row + 1];
            const button = new St.Button({
                child: lookPicture(name, takes > 1 ? MENU_PICTURE_TWICE : widest),
                style_class: 'claude-mascot-look',
                can_focus: true,
                track_hover: true,
                accessible_name: PROPS[name].name,
            });
            button.connect('clicked', () => {
                if (dressed)
                    this._chooseCostume(mascot, name);
                else
                    this._chooseLook(mascot, name);
                mark();
            });
            const say = () => {
                const shown = button.hover || button.has_key_focus() ? name : worn();
                lookName.text = said(shown);
            };
            button.connect('notify::hover', say);
            button.connect('key-focus-in', say);
            button.connect('key-focus-out', say);
            layout.attach(button, column, row, takes, 1);
            column += takes;
            buttons.set(name, button);
        });
        mark();
        looks.add_child(tiles);
        // (The people of some kings have no choice.)
        if (choices.length > 1)
            menu.addMenuItem(looks);
        else
            looks.destroy();

        // Its folder can keep this look: every Claude that starts there
        // wears it then, and no other mascot does.
        const folder = dressed ? '' : mascot.cwd;
        if (folder) {
            const keep = new PopupMenu.PopupSwitchMenuItem(
                `Keep look for “${this._folderName(folder)}”`,
                this._lookForFolder(folder) === mascot.look);
            keep.connect('toggled', (_item, on) => {
                if (this._settings)
                    this._keepLook(folder, on ? mascot.look : null);
            });
            menu.addMenuItem(keep);
        }

        // Blood from the mascots that burst next to it.
        if (mascot.bloody || mascot.gore > 0 || (mascot.showBlood && mascot.design.shadow?.slain > 0))
            menu.addAction('Wash off the blood', () => this._wash(mascot));

        this._endMenu(menu);
    }

    // The menu of a raven in the corner, or of all `ravens` there (`actor` is
    // their number then).
    _openRavenMenu(actor, session = null, ravens = this._flow.branch) {
        const menu = this._beginMenu(actor);
        if (!menu)
            return;
        if (session)
            menu.addAction('Send it home', () => this._dismiss([session]));
        const all = ravens.map(raven => this._sessions.get(raven.id)).filter(one => one);
        if (!session || all.length > 1)
            this._addSendHome(menu, all, true);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._endMenu(menu);
    }

    // The finished agents of a mascot, that are still to be seen.
    _finishedOf(mascot) {
        const own = this._helpersOf(mascot).filter(isOver);
        const chats = [...this._sessions.values()].filter(s => !s.agent && isOver(s) &&
            s.shadow?.key === mascot.key && mascot.design.shadow === s.shadow && !sentHome.has(s.id));
        return [...own, ...chats];
    }

    // `all`: true if there are others that are not meant.
    _addSendHome(menu, finished, all = false) {
        menu.addAction(finished.length === 1 ? 'Send the finished agent home'
            : `Send ${all ? 'all ' : ''}${finished.length} finished agents home`, () => this._dismiss(finished));
    }

    // What every menu begins with. Returns null if there can be none.
    _beginMenu(actor) {
        this._closeMenu();
        this._hideTip();
        if (!this._settings)
            return null;

        const menu = new PopupMenu.PopupMenu(actor, 0.5, St.Side.TOP);
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        // With the menus of the top bar, so it closes like they do.
        Main.panel.menuManager.addMenu(menu);

        // The coins you have. A click shows what they can buy.
        const coins = coinsLeft(this._settings);
        const purse = new PopupMenu.PopupMenuItem(
            coins === 1 ? '1 coin' : `${coins} coins`);
        purse.insert_child_at_index(coinPicture(), 1);
        purse.connect('activate', () => this._openSettings('looks'));
        menu.addMenuItem(purse);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        return menu;
    }

    // And what every menu ends with. It opens.
    _endMenu(menu) {
        const sounds = new PopupMenu.PopupSwitchMenuItem('Sounds',
            this._settings.get_boolean('sounds-enabled'));
        sounds.connect('toggled', (_item, on) =>
            this._settings?.set_boolean('sounds-enabled', on));
        menu.addMenuItem(sounds);

        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        menu.addAction('Settings', () => this._openSettings('sounds'));

        // A new menu is made for every right click; this one is thrown away
        // as soon as it has closed.
        menu.connect('menu-closed', () => {
            if (this._menu === menu)
                this._closeMenu();
        });

        this._menu = menu;
        menu.open(true);
    }

    _closeMenu() {
        const menu = this._menu;
        if (!menu)
            return;
        this._menu = null;
        // (Still open, because its mascot has gone: it closes first, so the
        // top bar does not go on thinking that one of its menus is open.)
        if (menu.isOpen)
            menu.close(false);
        Main.panel.menuManager.removeMenu(menu);
        menu.destroy();
    }

    // A look was chosen in the menu. If the folder of this mascot keeps a
    // look, it keeps the new one from now on.
    _chooseLook(mascot, name) {
        this._setLook(mascot, name);
        if (this._settings && this._lookForFolder(mascot.cwd))
            this._keepLook(mascot.cwd, name);
    }

    // The same for a king, or one of his people. Only this one changes (and
    // with a king all who work for him), and only for as long as it is there.
    _chooseCostume(mascot, name) {
        if (this._mascots?.get(mascot.key) !== mascot)
            return;
        if (mascot.royal)
            mascot.design.king = name;
        else
            mascot.design.chosen = name;
        this._regroup();
    }

    _setLook(mascot, name) {
        if (this._mascots?.get(mascot.key) !== mascot)
            return;
        if (mascot.design.own !== undefined) {
            // (A king, or one of his people: it is for later.)
            mascot.design.own = name;
            return;
        }
        mascot.setProp(name);
        this._updateTitleBars();
        // It may be wider or narrower now: make room and line up again.
        this._updateSlots();
        this._queueLayout();
    }

    // Open the settings window on one of its pages ('sounds' or 'looks').
    _openSettings(page) {
        this._settings?.set_string('prefs-page', page);
        this.openPreferences();
    }

    // ---- dragging a mascot out of the bar -------------------------------

    // A mascot can be taken with the mouse. Let go of outside the bar, it
    // bursts there. Let go of in the bar (or with Esc) it goes back to its
    // place.
    _makeDraggable(mascot) {
        mascot._delegate = {
            getDragActor: () => {
                // (If its Claude ends while you hold it, its picture goes, and
                // GNOME ends the dragging. But not after it was dropped in the
                // bar once: then it would keep the mouse until you press Esc.
                // GNOME sets this only for its first time.)
                draggable._dragCancellable = true;
                return this._beginDrag(mascot);
            },
            getDragActorSource: () => mascot,
        };

        // From the moment it is pressed, the mouse belongs to it. (Else it
        // is lost to the window below the bar, if you pull so fast that the
        // mouse is there before this counts as dragging. GNOME up to 48 does
        // this by itself.)
        let grab = null;
        const letGo = () => {
            grab?.dismiss();
            grab = null;
        };
        mascot.connect('captured-event', (_mascot, event) => {
            const type = event.type();
            if (type === Clutter.EventType.BUTTON_PRESS &&
                event.get_button() === Clutter.BUTTON_PRIMARY)
                grab ??= global.stage.grab(mascot);
            else if (type === Clutter.EventType.BUTTON_RELEASE)
                letGo();
            return Clutter.EVENT_PROPAGATE;
        });
        mascot.connect('destroy', letGo);

        const draggable = DND.makeDraggable(mascot);
        draggable.connect('drag-begin', letGo);
        // (Called when all is over: a picture that was not dropped outside
        // has slid back to its place by then.)
        draggable.connect('drag-end', () => {
            if (this._drag?.mascot !== mascot)
                return;
            const {droppedAt} = this._drag;
            this._endDrag();
            if (droppedAt) {
                mascot.droppedAt = droppedAt;
                mascot.freeze(RUNNING);
                this._kill(mascot);
            }
        });
    }

    // The mascot leaves the bar: a picture of it hangs on the mouse instead,
    // and runs with its legs in the air. Returns that picture.
    _beginDrag(mascot) {
        this._endDrag();
        this._hideTip();
        mascot.attack?.finish();
        this._hurry(mascot);
        mascot.remove_all_transitions();
        mascot.set_scale(1, 1);
        mascot.held = true;
        mascot.opacity = 0;

        let n = 0;
        const picture = new St.DrawingArea({reactive: false});
        picture.set_size(mascot.pixelWidth, mascot.pixelHeight);
        picture.connect('repaint', () => {
            const cr = picture.get_context();
            const [width, height] = picture.get_surface_size();
            const pose = {
                ...RUNNING,
                frame: n % 2 ? 'walkB' : 'walkA',
                look: Math.floor(n / 4) % 2 ? 1 : -1,
                time: n,
                spin: n,
                // (Vines are out of the ground, but he is not out of them.)
                ...mascot.man ? {held: true, grown: mascot.man.way.ravens ? 0 : 1, bound: 1, gore: mascot.gore} : {},
            };
            drawSprite(cr, width, height, pose, MASCOT_COLORS, mascot.shown);
            cr.$dispose();
        });
        const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, TICK_MS, () => {
            n++;
            picture.queue_repaint();
            return GLib.SOURCE_CONTINUE;
        });

        const drag = {mascot, picture, droppedAt: null};
        picture.connect('destroy', () => {
            GLib.source_remove(id);
            drag.picture = null;
        });
        drag.monitor = {
            dragDrop: () => {
                const [x, y] = picture.get_transformed_position();
                const [, barY] = Main.panel.get_transformed_position();
                const feet = y + BODY.ground * this._scale;
                const out = PULLED_OUT * this._scale;
                if (feet > barY + Main.panel.height + out || feet < barY - out) {
                    drag.droppedAt = [x + mascot.bodyLeft, y];
                    // (It does not slide back.)
                    picture.hide();
                }
                return DND.DragDropResult.CONTINUE;
            },
        };
        DND.addDragMonitor(drag.monitor);
        this._drag = drag;
        return picture;
    }

    // It is no longer in your hand. If its picture is still there, it goes.
    _endDrag() {
        const drag = this._drag;
        if (!drag)
            return;
        this._drag = null;
        DND.removeDragMonitor(drag.monitor);
        drag.mascot.held = false;
        // (One that was dropped outside is not seen in the bar again.)
        if (!drag.droppedAt) {
            drag.mascot.opacity = 255;
            drag.picture?.destroy();
        }
    }

    // ---- windows --------------------------------------------------------

    _windows() {
        return global.get_window_actors().map(a => a.meta_window).filter(w => w);
    }

    _rememberWindow(session) {
        const window = global.display.focus_window;
        if (!window || window.get_window_type() !== Meta.WindowType.NORMAL)
            return;

        const id = window.get_id();
        if (session.background) {
            // A background chat can also get a message from another Claude,
            // while you look at something else. So only believe a terminal
            // or the Claude app, or a window that is already known to show
            // a Claude.
            const known = [...windowIds.values()].includes(id);
            if (!known && !CLAUDE_WINDOWS.test(window.get_wm_class() ?? ''))
                return;
            lastWindow.background = id;
        } else {
            // A message can also arrive while you look at another Claude
            // (one that had to wait until this chat was free). So a chat
            // whose window is known does not move to the window of another.
            const own = windowIds.get(session.id);
            const taken = [...this._sessions.values()].some(other => other !== session &&
                !other.background && windowIds.get(other.id) === id);
            if (own && own !== id && taken && this._windows().some(w => w.get_id() === own))
                return;
        }
        lastWindow.any = id;
        windowIds.set(session.id, id);
    }

    _forgetWindow(id) {
        if (!id || !this._sessions)
            return;
        let hadClaude = false;
        for (const [sessionId, windowId] of windowIds) {
            if (windowId === id) {
                windowIds.delete(sessionId);
                hadClaude = true;
            }
        }
        if (lastWindow.background === id)
            lastWindow.background = 0;
        if (lastWindow.any === id)
            lastWindow.any = 0;
        this._regroup();
        this._markActive();

        // Its Claudes need a moment to end. Look again shortly, so their
        // mascots do not stand around until the next housekeeping.
        if (hadClaude && !this._lateScanId) {
            this._lateScanId = GLib.timeout_add(GLib.PRIORITY_DEFAULT,
                RESCAN_AFTER_CLOSE_MS, () => {
                    this._lateScanId = 0;
                    this._scan();
                    return GLib.SOURCE_REMOVE;
                });
        }
    }

    _findWindow(mascot) {
        const windows = this._windows();
        const known = windows.find(w => w.get_id() === mascot.windowId);
        if (known)
            return known;

        // Not known (yet). If there is only one window that can show a
        // Claude (a terminal, or the Claude app), it is that.
        const candidates = windows.filter(w =>
            w.get_window_type() === Meta.WindowType.NORMAL &&
            CLAUDE_WINDOWS.test(w.get_wm_class() ?? ''));
        return candidates.length === 1 ? candidates[0] : null;
    }

    // Give the soft box to the mascot whose Claude window is in front. If
    // several mascots share that window (every chat has a mascot of its
    // own, and they are all in the Claude app), it is the one of the chat
    // you last wrote to, and never a helper agent.
    _markActive() {
        if (!this._mascots)
            return;
        const front = global.display.focus_window;
        const inFront = front
            ? [...this._mascots.values()].filter(m => !this._isHelper(m) && this._findWindow(m) === front) : [];
        const latest = Math.max(...inFront.map(m => m.usedAt));
        const active = inFront.find(m => m.usedAt === latest);
        for (const mascot of this._mascots.values())
            mascot.setActive(mascot === active);
        for (const [id, bar] of this._titleBars)
            bar.setFront(id === front?.get_id());
    }

    // If it is switched on, every terminal window with a Claude in it has
    // its mascot in the title bar as well (see titlebar.js). If several
    // mascots share a window, it is the one you last wrote to: the king, and not
    // one of his helper agents.
    _updateTitleBars() {
        const living = new Map();   // window id -> its mascot
        if (this._settings?.get_boolean('title-bar')) {
            for (const mascot of this._mascots.values()) {
                const other = living.get(mascot.windowId);
                if (mascot.windowId && !this._isHelper(mascot) && (!other || mascot.usedAt > other.usedAt))
                    living.set(mascot.windowId, mascot);
            }
        }

        const usage = usageNow(this._usage);
        const front = global.display.focus_window?.get_id();
        for (const actor of global.get_window_actors()) {
            const window = actor.meta_window;
            const mascot = window && ROOMY_WINDOWS.test(window.get_wm_class() ?? '')
                ? living.get(window.get_id()) : null;
            if (!mascot)
                continue;
            const id = window.get_id();
            let bar = this._titleBars.get(id);
            if (!bar) {
                this._desktop ??= new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
                bar = new TitleBar(window, actor, this._scale, this._desktop);
                bar.setFront(id === front);
                this._titleBars.set(id, bar);
                // (It goes with its window.)
                bar.connect('destroy', () => this._titleBars?.delete(id));
            }
            bar.live(mascot, usage);
            living.delete(id);
            bar.wanted = true;
        }
        for (const bar of [...this._titleBars.values()]) {
            if (!bar.wanted)
                bar.destroy();
            else
                bar.wanted = false;
        }
    }

    // If it is switched on, a window with a Claude in it takes a soft shade
    // of the colour of its chat (see tint.js). Of several chats in one
    // window, it is the one you last wrote to among those with a colour.
    _updateTints() {
        const colours = new Map();  // window id -> the name of its colour
        if (this._settings?.get_boolean('window-tint')) {
            const latest = new Map();
            for (const session of this._sessions.values()) {
                const id = session.windowId;
                // (Not when it last did something: a chat that finishes in
                // the background must not take over the colour.)
                const used = session.usedAt;
                if (id && isTint(session.color) && used >= (latest.get(id) ?? 0)) {
                    latest.set(id, used);
                    colours.set(id, session.color);
                }
            }
        }

        // Only a terminal or the Claude app is tinted: a message can also
        // reach a Claude while some other window is in front.
        for (const actor of global.get_window_actors()) {
            const window = actor.meta_window;
            const shows = window && CLAUDE_WINDOWS.test(window.get_wm_class() ?? '');
            tintWindow(actor, shows ? colours.get(window.get_id()) : null);
        }
    }

    // You have been to see a mascot that hopped because it is your turn: it
    // calms down.
    _answer(mascot) {
        const calling = mascot.sessions.filter(s => s.status === 'calling');
        if (!calling.length)
            return;
        for (const session of calling) {
            seeCall(session.id, session.stamp);
            session.status = 'done';
        }
        if (this._tipMascot === mascot)
            this._hideTip();
        this._regroup();
    }

    _openWindow(mascot) {
        // A raven in the corner: you have seen that its agent is finished.
        if (mascot instanceof Perch) {
            const {sessions} = mascot;
            const window = this._findWindow(sessions[0]);
            this._hideTip();
            if (window)
                Main.activateWindow(window);
            this._dismiss(sessions);
            return;
        }

        this._answer(mascot);
        const window = this._findWindow(mascot);
        if (window) {
            this._hideTip();
            Main.activateWindow(window);
            // (For a helper agent, whatever it does, that is the window of
            // its chat. There is no other view of it.) A finished one has
            // done its part then.
            if (this._isHelper(mascot))
                this._dismiss(mascot.sessions);
        } else if (this._isHelper(mascot)) {
            this._showTip(mascot,
                'I don’t know the window of this agent yet. Type something in its chat once.');
        } else if (mascot.key === 'background') {
            this._showTip(mascot,
                'These chats run in the background. Open them with “claude agents” in a terminal.');
        } else if (mascot.sessions.every(s => s.background)) {
            // (A background chat with a mascot of its own.)
            this._showTip(mascot,
                'This chat runs in the background. Open it with “claude agents” in a terminal.');
        } else {
            this._showTip(mascot,
                'I don’t know this window yet. Type something in that Claude once.');
        }
    }

    // ---- the small label under a mascot ---------------------------------

    // What the label says: the folder and the status, or how many chats the
    // mascot stands for and what they are doing.
    _tipText(mascot) {
        if (mascot instanceof Perch)
            return this._ravenText(mascot.sessions[0]);
        if (this._isHelper(mascot))
            return this._helperText(mascot.sessions[0]);

        // Whoever has helper agents: who they are, and what they are doing.
        const helpers = this._helpersOf(mascot);
        if (helpers.length > 0) {
            const busy = helpers.some(s => s.status === 'working');
            const own = mascot.status === 'done' && busy
                ? `${this._folderName(mascot.cwd)} · your turn${this._lengthText(mascot)}`
                : this._chatText(mascot);
            return [own, ...helpers.map(s => this._helperText(s))].join('\n');
        }
        return this._chatText(mascot);
    }

    _helperText({name, status, stamp}) {
        const time = howLong(stamp);
        return (TAG_MARKS[status] ?? '') + (name || 'Agent') + {
            working: time ? ` · working for ${time}` : ' · working…',
            done: time ? ` · finished ${time} ago` : ' · just finished',
            waiting: time ? ` · needs you, for ${time}` : ' · needs you',
        }[status];
    }

    // For one whose raven waits in the corner. (A chat is known by its folder.)
    _ravenText({agent, name, cwd, stamp}) {
        return this._helperText({name: agent ? name : this._folderName(cwd), status: 'done', stamp});
    }

    _chatText(mascot) {
        // Spare background chats that were never used do not count.
        const chats = mascot.sessions.filter(s =>
            !(s.background && s.status === 'idle'));

        if (chats.length > 1) {
            const parts = [];
            for (const status of [...URGENCY].reverse()) {
                const n = chats.filter(s => s.status === status).length;
                if (n > 0)
                    parts.push(`${n} ${COUNT_TEXT[status]}`);
            }
            return `${chats.length} chats · ${parts.join(', ')}${this._lengthText(mascot)}` +
                this._killsText(mascot.design.prop);
        }

        const folder = this._folderName(mascot.cwd);
        return `${folder} · ${STATUS_TEXT[mascot.status] ?? mascot.status}` +
            this._lengthText(mascot) + this._killsText(mascot.design.prop);
    }

    // How many this look has killed, if it counts them (see chests.js).
    _killsText(look) {
        const kills = killsOf(this._settings, look);
        return kills === 0 ? '' : kills === 1 ? ' · 1 kill' : ` · ${kills} kills`;
    }

    // How long the chat is (the longest, if there are several), for the
    // label. Only said while chats can earn a chain, so you see how far it is.
    _lengthText(mascot) {
        if (!this._settings?.get_boolean('chains') || mascot.tokens < TOKENS)
            return '';
        return ` · ${Math.round(mascot.tokens / TOKENS)}k tokens`;
    }

    // What a folder is called in the label and in the menu.
    _folderName(folder) {
        if (!folder)
            return 'Claude';
        return folder === GLib.get_home_dir() ? 'Home' : GLib.path_get_basename(folder);
    }

    _showTip(mascot, text = null) {
        this._hideTip();

        const tip = new St.Label({
            style_class: 'dash-label claude-mascot-tip',
            text: text ?? this._tipText(mascot),
        });
        if (tip.text.includes('\n'))
            tip.add_style_class_name('list');
        Main.uiGroup.add_child(tip);

        const monitor = Main.layoutManager.primaryMonitor;
        const [x] = mascot.get_transformed_position();
        const [width] = mascot.get_transformed_size();
        const [, tipWidth] = tip.get_preferred_width(-1);
        const panelBottom = Main.panel.get_transformed_position()[1] + Main.panel.height;

        let tipX = x + width / 2 - tipWidth / 2;
        if (monitor) {
            tipX = Math.max(monitor.x + 6,
                Math.min(tipX, monitor.x + monitor.width - tipWidth - 6));
        }
        tip.set_position(Math.round(tipX), Math.round(panelBottom + 6));

        this._tip = tip;
        this._tipMascot = mascot;
    }

    _hideTip() {
        this._tip?.destroy();
        this._tip = null;
        this._tipMascot = null;
    }
}
