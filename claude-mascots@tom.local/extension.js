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
 *   - The mascot of the Claude window that is in front has a soft box
 *     behind it.
 *   - Every mascot wears one prop (a hat, or something to hold), so they
 *     can be told apart. If the chat has a colour (/color), the prop takes
 *     it. The pixel art for all of it is in sprites.js.
 *   - A folder can have a look of its own (in the menu: "Keep this look
 *     for ..."). A Claude that starts there always wears it, and no other
 *     mascot gets it, so a project is easy to find again.
 *   - Every message you send to Claude earns one coin. Coins unlock more
 *     looks, in the settings window.
 *   - If you switch it on, a sound plays when Claude is finished or needs
 *     you, and an explosion when a mascot bursts.
 *   - A new mascot comes out of a portal, or starts as an orange dot that
 *     whirls and grows into it; either way it is wound up at first and
 *     unwinds. When its window is closed, the mascot next to it strikes it
 *     and it bursts. Whoever stands next to that gets blood on it, more
 *     every time: after five it is bathed in it and drips.
 *     /clear in a Claude washes its mascot (and so does its menu).
 *     The pictures for this are in effects.js; both can be switched off.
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
 */
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {
    BURST, DOT, PORTAL, drawBurst, drawDot, drawEmerging, drawPortal, makeBurst,
} from './effects.js';
import {coinsLeft, playSound} from './shared.js';
import {
    BODY, CHAT_COLORS, COIN, MASCOT_COLORS, PROPS, UNBORN,
    addBlood, animated, canvasSize, drawArt, drawSprite, isOwned, landingPose,
    spriteGrid, twinkles,
} from './sprites.js';

const STATUS_DIR = 'claude-mascots';

const TICK_MS = 110;            // speed of the little animations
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
// A mascot that was not asked anything yet lies down. It stands for this
// many steps first, when it has just come.
const LIE_DOWN_AFTER = 4;

const STATUS_TEXT = {
    idle: 'ready',
    working: 'working…',
    done: 'finished',
    waiting: 'needs you',
};

// The same, for counting several chats ("2 working, 1 finished").
const COUNT_TEXT = {
    idle: 'ready',
    working: 'working',
    done: 'finished',
    waiting: 'waiting for you',
};

// Which sound belongs to which status (the names of the settings).
const SOUND_FOR = {done: 'sound-done', waiting: 'sound-waiting'};

// A sound is only played for something that has just happened.
const SOUND_MAX_AGE_MS = 5000;

// If one mascot stands for several chats, it shows the most urgent status.
// From the least to the most urgent:
const URGENCY = ['idle', 'done', 'working', 'waiting'];

// How high the mascot is off the ground, step by step.
const HOP_ONCE = [2, 4, 5, 4, 2, 0];
const HOP_FOR_ATTENTION = [
    2, 4, 5, 4, 2, 0,
    2, 3, 4, 3, 2, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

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

const TERMINALS = /ptyxis|terminal|console|kitty|alacritty|wezterm|ghostty|tilix|konsole|foot/i;

// Which window belongs to which session (session id -> window id).
// This is kept outside the extension object on purpose: GNOME switches
// extensions off and on again around the lock screen, and the mascots should
// still know their windows afterwards. Only plain numbers are stored here.
const windowIds = new Map();

// The window where a background chat was last used, and the window where any
// Claude was last used (window ids, 0: not known). Kept outside as well.
const lastWindow = {background: 0, any: 0};

// Which look belongs to which mascot (mascot key -> {prop, accent}). Kept
// outside for the same reason, so a mascot keeps its prop after the lock screen.
const designs = new Map();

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

// A mascot that stands still, for the pictures in the menu.
const STILL = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
const MENU_PICTURE_WIDTH = 32;  // room for the widest look
const MENU_PICTURE_PAD = 4;
const MENU_COIN_SIZE = 12;
const BAR_COLOR = [0.075, 0.075, 0.075];

// A small picture of a look, for the menu. It stands on a dark tile, like
// in the top bar, so that light props can be seen in a light menu too.
function lookPicture(prop) {
    const design = {prop, accent: null};
    const size = canvasSize(design);
    const tileWidth = MENU_PICTURE_WIDTH + 2 * MENU_PICTURE_PAD;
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

        cr.translate(MENU_PICTURE_PAD * px, 0);
        drawSprite(cr, size.width * px, size.height * px, STILL, MASCOT_COLORS, design);
        cr.$dispose();
    });
    return area;
}

// A small coin, for the menu.
function coinPicture() {
    const area = new St.DrawingArea({
        style: `width: ${MENU_COIN_SIZE}px; height: ${MENU_COIN_SIZE}px;`,
        y_align: Clutter.ActorAlign.CENTER,
    });
    area.connect('repaint', () => {
        const cr = area.get_context();
        const [width] = area.get_surface_size();
        drawArt(cr, COIN, 0, 0, width / COIN.art[0].length);
        cr.$dispose();
    });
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
        this.connect('destroy', () => {
            this._timeline.stop();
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
        this.place = null;      // 'home' or 'corner'
        this.absX = null;       // where it is on the screen right now
        this.targetX = 0;       // where it wants to be
        this.walking = false;
        this.speed = WALK_SPEED;
        this.direction = 1;
        this.cwd = '';
        this.quiet = false;     // true: it turns up without a show
        this.showBlood = true;  // false: its blood stains are not painted
        this.attack = null;     // {direction, timeline} while it strikes another
        this.lunge = 0;         // how far it leans out of its place for that
        this.burst = false;     // true once it has burst

        this.unseen = false;    // true while a picture shows it coming instead
        this._landedAt = null;  // the tick it was whole, if it hops for that
        this._animStart = 0;
        this._lastTick = 0;
        this._time = 0;         // counts up, for what moves by itself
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

    // The drawing surface. A mascot that holds something is a bit wider.
    _resize() {
        this._size = canvasSize(this.design);
        this.pixelWidth = this._size.width * this._scale;
        this.pixelHeight = this._size.height * this._scale;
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

    // What it looks like right now: its design, without the blood if that
    // is switched off.
    get shown() {
        return this.showBlood ? this.design : {...this.design, blood: null, kills: 0};
    }

    // Blood from a mascot that burst next to it. `side`: -1 it came from the
    // left, 1 from the right.
    splash(side) {
        addBlood(this.design, side);
        this._canvas.queue_repaint();
    }

    wash() {
        delete this.design.blood;
        delete this.design.kills;
        this._poseKey = '';
        this._canvas.queue_repaint();
    }

    get bloody() {
        return this.showBlood && this.design.blood?.length > 0;
    }

    setShowBlood(show) {
        if (this.showBlood === show)
            return;
        this.showBlood = show;
        this._canvas.queue_repaint();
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

    // Still on its way in? Then it cannot strike anyone yet, and stays clean.
    get arriving() {
        return this.unseen || this._landedAt !== null;
    }

    // Restart the animation of the current state from its first picture.
    restartAnimation(tick) {
        this._animStart = tick;
        this.advance(tick);
    }

    // Called on every animation tick; repaints only if the picture changed.
    advance(tick) {
        const n = Math.max(0, tick - this._animStart);
        let pose = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};

        if (this.attack) {
            pose.frame = 'armsUp';
            pose.lift = 2;
            pose.look = this.attack.direction;
        } else if (this.walking) {
            pose.frame = n % 2 ? 'walkB' : 'walkA';
            pose.lift = n % 2 ? 1 : 0;
            pose.look = this.direction;
        } else if (this.status === 'working') {
            pose.frame = Math.floor(n / 4) % 2 ? 'workB' : 'workA';
            // Magic in progress: a staff sparkles.
            pose.twinkle = this._twinkles && Math.floor(n / 3) % 2 === 1;
        } else if (this.status === 'waiting') {
            pose.lift = HOP_FOR_ATTENTION[n % HOP_FOR_ATTENTION.length];
            pose.frame = pose.lift > 0 ? 'armsUp' : 'stand';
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
        const working = this.status === 'working';
        const steps = Math.max(0, tick - this._lastTick);
        this._lastTick = tick;
        this._time += steps;
        this._spin += steps * (working ? 2.4 : 1);
        if (animated(this.shown)) {
            pose.time = this._time;
            pose.spin = this._spin;
            pose.busy = working;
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

        const key = `${pose.frame}/${pose.lift}/${pose.eyesClosed}/${pose.look}/` +
            `${pose.twinkle}/${pose.time}/${pose.busy}`;
        if (key !== this._poseKey) {
            this._pose = pose;
            this._poseKey = key;
            this._canvas.queue_repaint();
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
        this._dying = new Set();    // mascots about to burst: still in their place
        this._effects = new Set();  // portals and bursts that are playing
        this._enabled = true;
        this._signals = [];
        this._tick = 0;
        this._layerX = 0;
        this._homeSlotMisplaced = false;
        this._menu = null;              // the menu of a mascot, while it is open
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
            // Bursting switched off: the blood is gone too.
            this._connect(this._settings, 'changed::explode', () => {
                for (const mascot of this._mascots.values())
                    mascot.setShowBlood(this._bloodShown());
            });
        }

        this._homeSlot = new St.Widget({width: 0});
        this._cornerSlot = new St.Widget({width: 0});
        this._layer = new St.Widget({
            layout_manager: new Clutter.FixedLayout(),
            width: 0,
        });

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

        // The mascots work at the end of the left side of the bar. If
        // something else joins the left side (the clock, while music plays),
        // move the spacer behind it again.
        this._connect(panel._leftBox, 'child-added', () => {
            if (panel._leftBox.get_last_child() !== this._homeSlot) {
                this._homeSlotMisplaced = true;
                this._queueLayout();
            }
        });

        // The mascot of the window in front stands out.
        this._connect(global.display, 'notify::focus-window',
            () => this._markActive());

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

        this._walkLoop?.stop();
        this._walkLoop = null;

        for (const [actor, id] of this._signals)
            actor.disconnect(id);
        this._signals = null;

        this._hideTip();
        this._closeMenu();
        this._settings = null;

        for (const actor of [...this._mascots.values(), ...this._dying, ...this._effects])
            actor.destroy();
        this._mascots = null;
        this._dying = null;
        this._effects = null;
        this._sessions = null;
        this._home = null;
        this._corner = null;

        this._layer.destroy();
        this._homeSlot.destroy();
        this._cornerSlot.destroy();
        this._layer = null;
        this._homeSlot = null;
        this._cornerSlot = null;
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
            try {
                this._dir.get_child(`${note.session_id}.json`).delete(null);
            } catch {
            }
            return false;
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
            }
        }

        this._regroup();
        this._markActive();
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
        }

        session.status = note.status;
        session.cwd = typeof note.cwd === 'string' ? note.cwd : '';
        session.color = note.color;
        session.pid = Number(note.pid) || 0;
        // A chat that Claude Code runs in the background (its "agent view"),
        // not a Claude that was started by hand in a terminal.
        session.background = note.kind === 'bg';

        // You have just typed into this Claude, so the window in front right
        // now is its window. Remember it. The same goes for a Claude you
        // have just started by hand. Background chats start on their own
        // (Claude Code even keeps spare ones ready), so their start says
        // nothing about the window in front.
        const stamp = Number(note.ts) || 0;
        const justHappened = stamp !== session.lastStamp &&
            Math.abs(Date.now() - stamp) < 3000;
        if (justHappened && (note.event === 'UserPromptSubmit' ||
            (note.event === 'SessionStart' && !session.background)))
            this._rememberWindow(session);
        // /clear makes a clean start, for the mascot too (see _updateMascot).
        if (justHappened && note.event === 'SessionStart' && note.source === 'clear')
            session.cleared = true;
        session.lastStamp = stamp;
        session.stamp = stamp;
    }

    // ---- one mascot per window ------------------------------------------

    // What a session's mascot stands for:
    //   'w:<window id>'   a window: all sessions in it share the mascot
    //   'background'      background chats whose window is not known
    //   's:<session id>'  a Claude whose window is not known (yet)
    _keyFor(session, windows) {
        let id = windowIds.get(session.id) ?? 0;
        if (id && !windows.has(id)) {
            windowIds.delete(session.id);
            id = 0;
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

        if (id)
            return `w:${id}`;
        return session.background ? 'background' : `s:${session.id}`;
    }

    // Sort the sessions into mascots and make the mascots match.
    _regroup() {
        if (!this._mascots)
            return;

        const windows = new Set(this._windows().map(w => w.get_id()));
        const groups = new Map();   // mascot key -> its sessions
        for (const session of this._sessions.values()) {
            const key = this._keyFor(session, windows);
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

        const leaving = [];
        for (const key of [...this._mascots.keys()]) {
            if (!groups.has(key))
                leaving.push(this._takeOut(key));
        }
        for (const [key, sessions] of groups) {
            sessions.forEach(s => (s.key = key));
            this._updateMascot(key, sessions);
        }
        // Last, so that those who stay know what they are doing.
        for (const mascot of leaving)
            this._sendOff(mascot);
        for (const session of this._sessions.values())
            session.cleared = false;
    }

    _updateMascot(key, sessions) {
        let mascot = this._mascots.get(key);
        const isNew = !mascot;

        // The session that speaks for all of them: the most urgent one, and
        // of several equally urgent ones the latest.
        const lead = sessions.reduce((a, b) => {
            const more = URGENCY.indexOf(b.status) - URGENCY.indexOf(a.status);
            return more > 0 || (more === 0 && b.stamp > a.stamp) ? b : a;
        });

        if (isNew) {
            mascot = new Mascot(key, this._chooseDesign(key, lead.cwd), this._scale);
            mascot.quiet = this._starting;
            mascot.showBlood = this._bloodShown();
            mascot.connect('clicked', (_mascot, button) => {
                if (button === Clutter.BUTTON_SECONDARY)
                    this._openMenu(mascot);
                else
                    this._openWindow(mascot);
            });
            mascot.connect('notify::hover', () => {
                if (mascot.hover && !this._menu)
                    this._showTip(mascot);
                else
                    this._hideTip();
            });
            this._layer.add_child(mascot);
            this._mascots.set(key, mascot);
            this._startTicking();
        }

        mascot.sessions = sessions;
        // One of its chats was cleared with /clear: the blood comes off.
        if (sessions.some(s => s.cleared))
            mascot.wash();
        mascot.windowId = key.startsWith('w:') ? Number(key.slice(2)) : 0;
        mascot.cwd = lead.cwd;
        mascot.setAccent(CHAT_COLORS[lead.color] ?? null);

        if (isNew || mascot.status !== lead.status) {
            mascot.status = lead.status;
            mascot.restartAnimation(this._tick);
            this._assignPlace(mascot);
            if (this._tipMascot === mascot)
                this._showTip(mascot);
            this._playSoundFor(lead);
        }
    }

    _renameMascot(oldKey, key) {
        const mascot = this._mascots.get(oldKey);
        this._mascots.delete(oldKey);
        this._mascots.set(key, mascot);
        mascot.key = key;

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
        mascot.walking = false;
        mascot.reactive = false;
        // If it was about to strike another one, that happens right now.
        mascot.attack?.timeline.stop();
        for (const effect of [...this._effects]) {
            if (effect.follow === mascot)
                effect.destroy();
        }
        if (this._mascots.size === 0 && this._tickId) {
            GLib.source_remove(this._tickId);
            this._tickId = 0;
        }
        return mascot;
    }

    // The place of a mascot that is gone: the others move up.
    _freePlace(mascot) {
        this._home = this._home.filter(m => m !== mascot);
        this._corner = this._corner.filter(m => m !== mascot);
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
        let style = 'pop';
        if (!mascot.quiet && this._settings && St.Settings.get().enable_animations) {
            style = this._settings.get_string('spawn-animation');
            if (style === 'random')
                style = SPAWN_STYLES[Math.floor(Math.random() * SPAWN_STYLES.length)];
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
        let paint;
        if (style === 'dot') {
            // One orange dot that whirls and grows into the mascot.
            paint = (cr, t) => drawDot(cr, spriteGrid(UNBORN, MASCOT_COLORS, mascot.shown),
                MASCOT_COLORS.body, room, top, px, t);
        } else {
            // It comes out of the portal that opens behind its place.
            paint = (cr, t) => {
                if (t >= PORTAL.stepOutAt) {
                    drawEmerging(cr, spriteGrid(mascot.pose, MASCOT_COLORS, mascot.shown),
                        room, top, px, (t - PORTAL.stepOutAt) / PORTAL.stepOutFor);
                }
            };
        }

        const middle = top + (BODY.top + BODY.height / 2) * px;
        const coming = this._addEffect(
            style === 'dot' ? DOT.seconds : PORTAL.seconds, BODY.width * px + 2 * room,
            (cr, width, _height, t) => {
                if (style === 'portal')
                    drawPortal(cr, width / 2, middle, px, t);
                if (mascot.unseen)
                    paint(cr, t);
            }, mascot);
        coming.follow = mascot;
        coming.cue(whole, () => mascot.arrive(this._tick, style === 'dot'));
        mascot.waitUnseen();
        this._applyPositions();
        coming.play();
    }

    // Put a picture among the mascots (behind the mascot `below`, or in
    // front of all of them). It covers the bar from top to bottom.
    _addEffect(seconds, width, paint, below = null) {
        const effect = new Effect(seconds, paint);
        effect.set_size(width, this._layer.height);
        if (below)
            this._layer.insert_child_below(effect, below);
        else
            this._layer.add_child(effect);
        this._effects.add(effect);
        effect.connect('destroy', () => this._effects?.delete(effect));
        return effect;
    }

    // Say goodbye to a mascot that _takeOut() took off the list.
    _sendOff(mascot) {
        // Its chats are still there and have only joined another mascot, or
        // it was never seen, or the show is switched off: it slips away.
        const closed = !mascot.sessions.some(s => this._sessions.has(s.id));
        if (!closed || mascot.absX === null || !this._bursts()) {
            this._freePlace(mascot);
            mascot.leave();
            return;
        }

        // Its window was closed. The mascot next to it strikes it, and it
        // bursts. With nobody near, it swells up and bursts by itself.
        this._dying.add(mascot);
        const striker = this._findStriker(mascot);
        if (striker)
            this._strike(striker, mascot);
        else
            mascot.swell(() => this._burst(mascot));
    }

    // How far apart two mascots stand (edge to edge).
    _gap(a, b) {
        return a.absX < b.absX
            ? b.absX - (a.absX + a.pixelWidth)
            : a.absX - (b.absX + b.pixelWidth);
    }

    // The nearest mascot that stands next to `victim` and has time.
    _findStriker(victim) {
        let striker = null;
        let nearest = NEIGHBOUR_REACH * this._scale;
        for (const mascot of this._mascots.values()) {
            if (mascot.absX === null || mascot.walking || mascot.attack || mascot.arriving)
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
            this._burst(victim);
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
            if (!striker._gone) {
                striker.restartAnimation(this._tick);
                this._applyPositions();
            }
        });

        striker.attack = {direction, timeline};
        striker.restartAnimation(this._tick);
        victim.freeze({frame: 'armsUp', look: -direction, eyesClosed: false});
        timeline.start();
    }

    // The mascot bursts. Everyone next to it gets blood on it.
    _burst(victim) {
        if (!this._enabled || victim.burst || victim._gone)
            return;
        victim.burst = true;
        victim.remove_all_transitions();
        victim.opacity = 0;
        this._playSound('sound-burst');

        const px = this._scale;
        const room = (BURST.reach + 8) * px;    // to each side of the body
        const top = this._ground() - victim.pixelHeight;
        const burst = makeBurst(victim.pose, MASCOT_COLORS);
        const effect = this._addEffect(BURST.seconds, BODY.width * px + 2 * room,
            (cr, _width, _height, t) => drawBurst(cr, burst, room, top, px, t));
        effect.absX = victim.absX + BODY.width * px / 2;

        for (const mascot of this._mascots.values()) {
            // (One that is still on its way in is not there yet.)
            if (mascot.absX === null || mascot.arriving ||
                this._gap(mascot, victim) > NEIGHBOUR_REACH * px)
                continue;
            mascot.splash(mascot.absX < victim.absX ? 1 : -1);
        }

        // When the mess has landed, the others move up.
        effect.cue(BURST.landed, () => {
            if (!this._enabled)
                return;
            this._dying.delete(victim);
            this._freePlace(victim);
            if (!victim._gone)
                victim.destroy();
        });
        this._applyPositions();
        effect.play();
    }

    // ---- looks ----------------------------------------------------------

    // The names of the looks there are to choose from: the free ones, and
    // those that were unlocked with coins.
    _ownedLooks() {
        const unlocked = this._settings?.get_strv('unlocked') ?? [];
        return Object.keys(PROPS).filter(name => isOwned(name, unlocked));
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
            design = {prop: kept, accent: null};
            designs.set(key, design);
            return design;
        }

        const taken = Object.values(this._folderLooks());
        let names = this._ownedLooks();
        if (names.some(name => !taken.includes(name)))
            names = names.filter(name => !taken.includes(name));
        const inUse = [...this._mascots.values()].map(m => m.design.prop);
        const count = name => inUse.filter(used => used === name).length;
        const fewest = Math.min(...names.map(count));
        const free = names.filter(name => count(name) === fewest);

        design = {
            prop: free[numberFrom(key) % free.length],
            accent: null,   // the colour of the chat, once the note says it
        };
        designs.set(key, design);
        return design;
    }

    // ---- places ---------------------------------------------------------

    _assignPlace(mascot) {
        const place = HOME_STATUSES.includes(mascot.status) ? 'home' : 'corner';
        if (mascot.place !== place) {
            this._home = this._home.filter(m => m !== mascot);
            this._corner = this._corner.filter(m => m !== mascot);
            (place === 'home' ? this._home : this._corner).push(mascot);
            mascot.place = place;
            this._updateSlots();
        }
        this._queueLayout();
    }

    // Keep exactly as much room free as the mascots in each place need.
    _updateSlots() {
        const pad = GAP * this._scale;
        const places = [
            [this._homeSlot, this._home],
            [this._cornerSlot, this._corner],
        ];
        for (const [slot, mascots] of places) {
            let width = mascots.length > 0 ? pad : 0;
            for (const mascot of mascots)
                width += mascot.pixelWidth + pad;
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

    // The spacer is always the last thing on the left side of the bar, so
    // the mascots work there whether the clock is in the middle or has moved
    // to the left.
    _placeHomeSlot() {
        const box = Main.panel._leftBox;
        const slot = this._homeSlot;

        if (slot.get_parent() === box) {
            box.set_child_above_sibling(slot, null);
        } else {
            slot.get_parent()?.remove_child(slot);
            box.add_child(slot);
        }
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

        this._layerX = layerX;
        const pad = GAP * this._scale;

        // At the left they line up from the left, in the corner from the right.
        let x = homeX + pad;
        for (const mascot of this._home) {
            mascot.targetX = x;
            x += mascot.pixelWidth + pad;
        }
        x = cornerX + this._cornerSlot.width;
        for (const mascot of this._corner) {
            x -= mascot.pixelWidth + pad;
            mascot.targetX = x;
        }
        return true;
    }

    _layout() {
        if (this._homeSlotMisplaced) {
            // Move the spacer to the end of the left side, let the bar settle, then
            // work out the places.
            this._placeHomeSlot();
            this._queueLayout();
            return;
        }
        if (!this._measure())
            return;

        const animate = St.Settings.get().enable_animations;
        let someoneWalks = false;

        for (const mascot of this._mascots.values()) {
            if (mascot.absX === null) {
                mascot.absX = mascot.targetX;
                this._spawn(mascot);
                continue;
            }
            const distance = Math.abs(mascot.targetX - mascot.absX);
            if (distance < 0.5) {
                mascot.absX = mascot.targetX;
            } else if (!animate || (!mascot.walking && distance <= FOLLOW_DISTANCE)) {
                mascot.absX = mascot.targetX;
            } else {
                if (!mascot.walking) {
                    mascot.walking = true;
                    mascot.restartAnimation(this._tick);
                }
                mascot.speed = Math.max(WALK_SPEED * this._scale,
                    distance / WALK_MAX_SECONDS);
                someoneWalks = true;
            }
        }

        this._applyPositions();

        if (someoneWalks && !this._walkLoop.is_playing()) {
            this._lastFrame = GLib.get_monotonic_time();
            this._walkLoop.start();
        }
    }

    // Move every walking mascot a little closer to its place.
    _walkStep() {
        const now = GLib.get_monotonic_time();
        const seconds = Math.min((now - this._lastFrame) / 1e6, 0.05);
        this._lastFrame = now;

        if (!this._measure())
            return;

        let someoneWalks = false;
        for (const mascot of this._mascots.values()) {
            if (!mascot.walking)
                continue;
            const distance = mascot.targetX - mascot.absX;
            const stride = mascot.speed * seconds;
            if (Math.abs(distance) <= stride) {
                mascot.absX = mascot.targetX;
                mascot.walking = false;
                mascot.restartAnimation(this._tick);
            } else {
                mascot.direction = Math.sign(distance);
                mascot.absX += mascot.direction * stride;
                someoneWalks = true;
            }
        }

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
    // portals and bursts as well.
    _applyPositions() {
        if (!this._mascots)
            return;
        const bottom = this._ground();
        for (const mascots of [this._mascots.values(), this._dying]) {
            for (const mascot of mascots) {
                if (mascot.absX === null)
                    continue;
                mascot.translation_x =
                    Math.round(mascot.absX + mascot.lunge - this._layerX);
                mascot.translation_y = bottom - mascot.pixelHeight;
            }
        }
        for (const effect of this._effects) {
            // A portal stays behind its mascot.
            if (effect.follow?.absX != null)
                effect.absX = effect.follow.absX + BODY.width * this._scale / 2;
            effect.translation_x =
                Math.round(effect.absX - effect.width / 2 - this._layerX);
        }
    }

    _startTicking() {
        if (this._tickId)
            return;
        this._tickId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, TICK_MS, () => {
            this._tick++;
            for (const mascot of this._mascots.values())
                mascot.advance(this._tick);
            return GLib.SOURCE_CONTINUE;
        });
    }

    // ---- sounds ---------------------------------------------------------

    // The sound for a mascot that has just finished or needs you. `session`
    // is the chat that made the mascot change.
    _playSoundFor(session) {
        const key = SOUND_FOR[session.status];
        if (!key)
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
        this._closeMenu();
        this._hideTip();
        if (!this._settings)
            return;

        const menu = new PopupMenu.PopupMenu(mascot, 0.5, St.Side.TOP);
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        // With the menus of the top bar, so it closes like they do.
        Main.panel.menuManager.addMenu(menu);

        // The coins. A click shows what they can buy.
        const coins = coinsLeft(this._settings);
        const purse = new PopupMenu.PopupMenuItem(coins === 1 ? '1 coin' : `${coins} coins`);
        purse.insert_child_at_index(coinPicture(), 1);
        purse.connect('activate', () => this._openSettings('looks'));
        menu.addMenuItem(purse);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // The look of this mascot: one of the looks you have.
        const looks = new PopupMenu.PopupSubMenuMenuItem('Look');
        for (const name of this._ownedLooks()) {
            const item = new PopupMenu.PopupMenuItem(PROPS[name].name);
            item.insert_child_at_index(lookPicture(name), 1);
            item.setOrnament(name === mascot.design.prop
                ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            item.connect('activate', () => this._chooseLook(mascot, name));
            looks.menu.addMenuItem(item);
        }
        const more = new PopupMenu.PopupMenuItem('Unlock more looks…');
        more.setOrnament(PopupMenu.Ornament.NONE);
        more.connect('activate', () => this._openSettings('looks'));
        looks.menu.addMenuItem(more);
        menu.addMenuItem(looks);

        // Its folder can keep this look: every Claude that starts there
        // wears it then, and no other mascot does.
        const folder = mascot.cwd;
        if (folder) {
            const keep = new PopupMenu.PopupSwitchMenuItem(
                `Keep this look for “${this._folderName(folder)}”`,
                this._lookForFolder(folder) === mascot.design.prop);
            keep.connect('toggled', (_item, on) => {
                if (this._settings)
                    this._keepLook(folder, on ? mascot.design.prop : null);
            });
            menu.addMenuItem(keep);
        }

        // Blood from the mascots that burst next to it.
        if (mascot.bloody)
            menu.addAction('Wash off the blood', () => mascot.wash());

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

    _setLook(mascot, name) {
        if (this._mascots?.get(mascot.key) !== mascot)
            return;
        mascot.setProp(name);
        // It may be wider or narrower now: make room and line up again.
        this._updateSlots();
        this._queueLayout();
    }

    // Open the settings window on one of its pages ('sounds' or 'looks').
    _openSettings(page) {
        this._settings?.set_string('prefs-page', page);
        this.openPreferences();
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
            // while you look at something else. So only believe a terminal,
            // or a window that is already known to show a Claude.
            const known = [...windowIds.values()].includes(id);
            if (!known && !TERMINALS.test(window.get_wm_class() ?? ''))
                return;
            lastWindow.background = id;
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

        // Not known (yet). If there is only one terminal window, it is that.
        const terminals = windows.filter(w =>
            w.get_window_type() === Meta.WindowType.NORMAL &&
            TERMINALS.test(w.get_wm_class() ?? ''));
        return terminals.length === 1 ? terminals[0] : null;
    }

    // Give the soft box to the mascot whose Claude window is in front.
    _markActive() {
        if (!this._mascots)
            return;
        const front = global.display.focus_window;
        for (const mascot of this._mascots.values()) {
            mascot.setActive(Boolean(front) &&
                this._findWindow(mascot) === front);
        }
    }

    _openWindow(mascot) {
        const window = this._findWindow(mascot);
        if (window) {
            this._hideTip();
            Main.activateWindow(window);
        } else if (mascot.key === 'background') {
            this._showTip(mascot,
                'These chats run in the background. Open them with “claude agents” in a terminal.');
        } else {
            this._showTip(mascot,
                'I don’t know this window yet. Type something in that Claude once.');
        }
    }

    // ---- the small label under a mascot ---------------------------------

    // What the label says: the folder and the status, or how many chats the
    // mascot stands for and what they are doing.
    _tipText(mascot) {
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
            return `${chats.length} chats · ${parts.join(', ')}`;
        }

        const folder = this._folderName(mascot.cwd);
        return `${folder} · ${STATUS_TEXT[mascot.status] ?? mascot.status}`;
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
