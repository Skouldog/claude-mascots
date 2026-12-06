// SPDX-License-Identifier: GPL-3.0-or-later

/* Claude Mascots
 *
 * One little mascot per Claude Code session in the top bar.
 *
 *   - While Claude works (or the session is fresh) the mascot stands at
 *     the left side of the bar. While Claude works it types.
 *   - When Claude is finished or needs you, it walks to the right corner,
 *     next to the tray icons, and waits there.
 *   - A click on a mascot opens the window of that session.
 *   - The mascot of the Claude window that is in front has a soft box
 *     behind it.
 *   - Every mascot wears one prop (a hat, or something to hold), so they
 *     can be told apart. If the chat has a colour (/color), the prop takes
 *     it. The pixel art for all of it is in sprites.js.
 *
 * How it knows what Claude is doing: Claude Code runs the small script in
 * hooks/mascot-hook.sh whenever something happens. That script writes one
 * status note per session into ~/.cache/claude-mascots/. This extension
 * watches that folder.
 *
 * How the top bar is used:
 *   - "home slot":   an empty spacer at the end of the left side of the bar
 *                    (after the clock, if the clock is there too). It keeps
 *                    room free for the mascots that wait there.
 *   - "corner slot": the same, in front of the tray icons.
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
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {CHAT_COLORS, PROPS, canvasSize, drawSprite, twinkles} from './sprites.js';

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

const BODY_COLOR = [0.851, 0.467, 0.341];   // Claude orange, #D97757
const EYE_COLOR = [0.13, 0.09, 0.07];

const STATUSES = ['idle', 'working', 'done', 'waiting'];
const HOME_STATUSES = ['idle', 'working'];

const STATUS_TEXT = {
    idle: 'ready',
    working: 'working…',
    done: 'finished',
    waiting: 'needs you',
};

// How high the mascot is off the ground, step by step.
const HOP_ONCE = [2, 4, 5, 4, 2, 0];
const HOP_FOR_ATTENTION = [
    2, 4, 5, 4, 2, 0,
    2, 3, 4, 3, 2, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

const TERMINALS = /ptyxis|terminal|console|kitty|alacritty|wezterm|ghostty|tilix|konsole|foot/i;

// Which window belongs to which session (session id -> window id).
// This is kept outside the extension object on purpose: GNOME switches
// extensions off and on again around the lock screen, and the mascots should
// still know their windows afterwards. Only plain numbers are stored here.
const windowIds = new Map();

// Which look belongs to which session (session id -> {prop, accent}). Kept
// outside for the same reason, so a mascot keeps its prop after the lock screen.
const designs = new Map();

// Turns a session id into a number, always the same one for the same id.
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

const Mascot = GObject.registerClass(
class Mascot extends St.Button {
    _init(sessionId, design, scale) {
        super._init({
            style_class: 'claude-mascot',
            can_focus: false,
            track_hover: true,
            opacity: 0,
        });

        this.sessionId = sessionId;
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
        this.pid = 0;
        this.lastStamp = 0;

        this._animStart = 0;
        this._blinkAt = 20 + Math.floor(Math.random() * 30);
        this._pose = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
        this._poseKey = '';
        this._twinkles = twinkles(design);

        // The drawing surface. A mascot that holds something is a bit wider.
        const size = canvasSize(design);
        this.pixelWidth = size.width * scale;
        this.pixelHeight = size.height * scale;

        this._canvas = new St.DrawingArea({
            style_class: 'claude-mascot-canvas',
            style: `width: ${size.width}px; height: ${size.height}px;`,
        });
        this._canvas.connect('repaint', area => {
            const cr = area.get_context();
            const [width, height] = area.get_surface_size();
            const box = (this.active ? BOX_ACTIVE : 0) + (this.hover ? BOX_HOVER : 0);
            if (box > 0)
                paintBox(cr, width, height, width / size.width, box);
            drawSprite(cr, width, height, this._pose,
                {body: BODY_COLOR, eye: EYE_COLOR}, this.design);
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

    // Restart the animation of the current state from its first picture.
    restartAnimation(tick) {
        this._animStart = tick;
        this.advance(tick);
    }

    // Called on every animation tick; repaints only if the picture changed.
    advance(tick) {
        const n = Math.max(0, tick - this._animStart);
        const pose = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};

        if (this.walking) {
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
        }

        if (tick >= this._blinkAt + 2)
            this._blinkAt = tick + 25 + Math.floor(Math.random() * 40);
        pose.eyesClosed = tick >= this._blinkAt;

        const key = `${pose.frame}/${pose.lift}/${pose.eyesClosed}/${pose.look}/${pose.twinkle}`;
        if (key !== this._poseKey) {
            this._pose = pose;
            this._poseKey = key;
            this._canvas.queue_repaint();
        }
    }

    appear() {
        this.set_scale(0.2, 0.2);
        this.ease({
            opacity: 255,
            scale_x: 1,
            scale_y: 1,
            duration: 280,
            mode: Clutter.AnimationMode.EASE_OUT_BACK,
        });
    }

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
        this._mascots = new Map();  // session id -> Mascot
        this._home = [];            // mascots waiting at the left, leftmost first
        this._corner = [];          // mascots in the corner, nearest the tray first
        this._signals = [];
        this._tick = 0;
        this._layerX = 0;
        this._homeSlotMisplaced = false;

        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._scale = scale;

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

        // The mascots wait at the end of the left side of the bar. If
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

        this._scan();
    }

    disable() {
        for (const id of ['_housekeepingId', '_tickId', '_scanId', '_layoutId']) {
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

        for (const mascot of this._mascots.values())
            mascot.destroy();
        this._mascots = null;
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
        const seen = new Set();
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

        for (const name of names) {
            if (name.startsWith('.') || !name.endsWith('.json'))
                continue;
            const note = this._readNote(this._dir.get_child(name), startedAt);
            if (!note)
                continue;
            seen.add(note.session_id);
            this._updateSession(note);
        }

        for (const id of [...this._mascots.keys()]) {
            if (!seen.has(id))
                this._removeSession(id);
        }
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
        let mascot = this._mascots.get(id);
        const isNew = !mascot;

        if (isNew) {
            mascot = new Mascot(id, this._chooseDesign(id), this._scale);
            mascot.connect('clicked', () => this._openWindow(mascot));
            mascot.connect('notify::hover', () => {
                if (mascot.hover)
                    this._showTip(mascot);
                else
                    this._hideTip();
            });
            this._layer.add_child(mascot);
            this._mascots.set(id, mascot);
            this._startTicking();
        }

        mascot.cwd = typeof note.cwd === 'string' ? note.cwd : '';
        mascot.pid = Number(note.pid) || 0;
        mascot.setAccent(CHAT_COLORS[note.color] ?? null);

        // You have just started Claude or typed into it, so the window in
        // front right now is the window of this session. Remember it.
        const stamp = Number(note.ts) || 0;
        const justHappened = stamp !== mascot.lastStamp &&
            Math.abs(Date.now() - stamp) < 3000;
        if (justHappened && ['SessionStart', 'UserPromptSubmit'].includes(note.event))
            this._rememberWindow(id);
        mascot.lastStamp = stamp;

        if (isNew || mascot.status !== note.status) {
            mascot.status = note.status;
            mascot.restartAnimation(this._tick);
            this._assignPlace(mascot);
            if (this._tipMascot === mascot)
                this._showTip(mascot);
        }
    }

    _removeSession(id) {
        const mascot = this._mascots.get(id);
        if (!mascot)
            return;
        this._mascots.delete(id);
        windowIds.delete(id);
        designs.delete(id);
        this._home = this._home.filter(m => m !== mascot);
        this._corner = this._corner.filter(m => m !== mascot);
        if (this._tipMascot === mascot)
            this._hideTip();
        mascot.walking = false;
        mascot.leave();
        this._updateSlots();
        this._queueLayout();
        if (this._mascots.size === 0 && this._tickId) {
            GLib.source_remove(this._tickId);
            this._tickId = 0;
        }
    }

    // ---- looks ----------------------------------------------------------

    // Pick the prop for a new mascot. It prefers a prop that no other mascot
    // in the bar has right now, so they all look different.
    _chooseDesign(sessionId) {
        let design = designs.get(sessionId);
        if (design)
            return design;

        const names = Object.keys(PROPS);
        const inUse = [...this._mascots.values()].map(m => m.design.prop);
        const count = name => inUse.filter(used => used === name).length;
        const fewest = Math.min(...names.map(count));
        const free = names.filter(name => count(name) === fewest);

        design = {
            prop: free[numberFrom(sessionId) % free.length],
            accent: null,   // the colour of the chat, once the note says it
        };
        designs.set(sessionId, design);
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
    // the mascots wait there whether the clock is in the middle or has moved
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
                mascot.appear();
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

    // Shift every mascot from the layer to its spot on the screen.
    _applyPositions() {
        if (!this._mascots)
            return;
        const bottom = Math.round((this._layer.height + ICON_SIZE * this._scale) / 2);
        for (const mascot of this._mascots.values()) {
            if (mascot.absX === null)
                continue;
            mascot.translation_x = Math.round(mascot.absX - this._layerX);
            mascot.translation_y = bottom - mascot.pixelHeight;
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

    // ---- windows --------------------------------------------------------

    _rememberWindow(sessionId) {
        const window = global.display.focus_window;
        if (window && window.get_window_type() === Meta.WindowType.NORMAL)
            windowIds.set(sessionId, window.get_id());
    }

    _findWindow(sessionId) {
        const windows = global.get_window_actors().map(a => a.meta_window);
        const id = windowIds.get(sessionId);
        const known = windows.find(w => w.get_id() === id);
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
                this._findWindow(mascot.sessionId) === front);
        }
    }

    _openWindow(mascot) {
        const window = this._findWindow(mascot.sessionId);
        if (window) {
            this._hideTip();
            Main.activateWindow(window);
        } else {
            this._showTip(mascot,
                'I don’t know this window yet. Type something in that Claude once.');
        }
    }

    // ---- the small label under a mascot ---------------------------------

    _showTip(mascot, text = null) {
        this._hideTip();

        if (!text) {
            let folder = 'Claude';
            if (mascot.cwd === GLib.get_home_dir())
                folder = 'Home';
            else if (mascot.cwd)
                folder = GLib.path_get_basename(mascot.cwd);
            text = `${folder} · ${STATUS_TEXT[mascot.status] ?? mascot.status}`;
        }

        const tip = new St.Label({
            style_class: 'dash-label claude-mascot-tip',
            text,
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
