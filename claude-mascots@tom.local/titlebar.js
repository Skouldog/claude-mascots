// SPDX-License-Identifier: GPL-3.0-or-later

/* The mascot in the title bar of a window with a Claude in it: it stands in
 * its place (places.js), and two thin lines next to it show how much of the
 * five-hour limit and of the weekly limit is used up.
 *
 * It is painted by GNOME Shell on top of the window, in the empty part of
 * the title bar left of the title. (A program from outside cannot put
 * anything into the title bar of a terminal.) It takes no clicks: they go to
 * the title bar. If there is little room, less is seen of a wide place, then
 * the lines go, then all of it. The title is never in its way.
 */
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import St from 'gi://St';

import {HEIGHT, ageFor, cutOf, drawLife, drawPlace, homeOf, isBusy, isLively, isRoyal, paceOf, paintsAll} from './places.js';
import {animated, pictureStep} from './sprites.js';

// Terminals whose title bar has room at the left.
export const ROOMY_WINDOWS = /ptyxis|gnome-terminal|org\.gnome\.terminal|kgx|org\.gnome\.console/i;

const TOP = 2;              // from the top of the window to the place
const LEFT = 46;            // room for the button for a new tab
const BUTTON = 37;          // and for each window button, if they are at the left
const RIGHT = 102;          // room for the menu buttons at the right
const KEEP_OFF = 12;        // room between all of it and the title
const GAP = 7;              // between the place and the lines
const WORDS = 28;           // room for "5h" and "week"
const LINE = 56;            // how long a line is
const THICK = 3;
const ROWS = [[15, '5h', 'fiveHour'], [30, 'week', 'week']];    // where the lines are
const PALE = 160;           // how solid it is while another window is in front
const EASE = 0.12;          // how fast a place gets going when Claude begins to work

// Grey, so it can be read in a dark title bar and in a light one. (Which of
// the two a terminal has does not always follow GNOME's own setting.)
const INK = [0.62, 0.62, 0.62];

const CALM = [0.70, 0.73, 0.98];
const HIGH = [0.96, 0.68, 0.27];
const FULL = [0.93, 0.33, 0.31];

function lineColour(percent) {
    return percent >= 90 ? FULL : percent >= 75 ? HIGH : CALM;
}

// Terminals that can be told to be light or dark: where they keep that. (All
// others go by GNOME's own setting, and so do these if they were not told.)
const TERMINALS = [
    [/ptyxis/i, 'org.gnome.Ptyxis', 'interface-style', {light: true, dark: false}],
    [/kgx|console/i, 'org.gnome.Console', 'theme', {day: true, night: false}],
    [/terminal/i, 'org.gnome.Terminal.Legacy.Settings', 'theme-variant', {light: true, dark: false}],
];

// The settings of the terminal of a window: {settings, key, means}, or null.
function terminalOf(window) {
    const [, schema, key, means] = TERMINALS.find(([name]) => name.test(window.get_wm_class() ?? '')) ?? [];
    const found = schema && Gio.SettingsSchemaSource.get_default()?.lookup(schema, true);
    return found?.has_key(key) ? {settings: new Gio.Settings({settings_schema: found}), key, means} : null;
}

export const TitleBar = GObject.registerClass(
class TitleBar extends St.Widget {
    /*   window     the Meta.Window it is on, actor: its actor
     *   scale      of the screen, like everywhere in extension.js
     *   desktop    GNOME's settings of the interface (its font)
     */
    _init(window, actor, scale, desktop) {
        super._init({
            layout_manager: new Clutter.FixedLayout(),
            reactive: false,
            visible: false,
        });
        this._window = window;
        this._scale = scale;
        this._desktop = desktop;
        this._usage = {fiveHour: null, week: null};
        this._pose = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
        this._step = 0;             // how far what moves in the place has come
        this._beat = -1;
        // For a place that gets going slowly, or paints all of it itself (see
        // kingplaces.js and icarus.js).
        this._now = {used: 0, time: 0, speed: 0, way: 0};
        this._stillKey = '';
        this._lifeKey = '';

        this._still = new St.DrawingArea();
        this._life = new St.DrawingArea();
        this.add_child(this._still);
        this.add_child(this._life);
        this._still.connect('repaint', () => this._paintStill());
        this._life.connect('repaint', () => this._paintLife());

        // To find out how long the title is.
        this._title = new Clutter.Text();
        this._terminal = terminalOf(window);

        const signals = [
            [window, 'size-changed'], [window, 'notify::title'], [window, 'notify::fullscreen'],
            [desktop, 'changed::font-name'], [desktop, 'changed::color-scheme'],
            ...this._terminal ? [[this._terminal.settings, `changed::${this._terminal.key}`]] : [],
        ].map(([object, signal]) => [object, object.connect(signal, () => this.place())]);
        this.connect('destroy', () => {
            for (const [object, id] of signals)
                object.disconnect(id);
            this._title.destroy();
        });
        actor.add_child(this);
        this._actor = actor;
    }

    // The mascot that lives here, and how much is used.
    live(mascot, usage) {
        this.mascot = mascot;
        this._usage = usage;
        this.place();
    }

    // Is this window in front? Then it is alive; if not, it stands still and
    // is a bit pale, like the title.
    setFront(front) {
        this._front = front;
        this.opacity = front ? 255 : PALE;
    }

    // Where the empty part of the title bar begins and ends.
    _room() {
        const frame = this._window.get_frame_rect();
        const [left, right] = Gio.Settings.new('org.gnome.desktop.wm.preferences')
            .get_string('button-layout').split(':')
            .map(side => (side.match(/close|minimize|maximize/g) ?? []).length * BUTTON);

        const font = Pango.FontDescription.from_string(this._desktop.get_string('font-name'));
        font.set_weight(Pango.Weight.BOLD);
        this._title.set_font_description(font);
        this._title.set_text(this._window.get_title() ?? '');
        const [, wide] = this._title.get_preferred_width(-1);
        // The title is in the middle, but if it would run into the buttons at
        // the right there, it moves to the left.
        const all = frame.width / this._scale;
        const title = wide / this._scale;
        return [LEFT + left,
            Math.min((all - title) / 2, all - RIGHT - (right ?? 0) - title) - KEEP_OFF];
    }

    // Is its title bar light?
    get _light() {
        const {settings, key, means} = this._terminal ?? {};
        return means?.[settings.get_string(key)] ?? this._desktop.get_string('color-scheme') !== 'prefer-dark';
    }

    // Put it where it belongs, as big as there is room for.
    place() {
        const {mascot} = this;
        if (!mascot || this._window.is_fullscreen()) {
            this.hide();
            return;
        }
        const [from, to] = this._room();
        // (With another look it can be at home somewhere else.)
        this._home = homeOf(mascot.portrait);
        const {fiveHour, week} = this._usage;
        const known = fiveHour !== null || week !== null;
        const used = Math.max(fiveHour ?? 0, week ?? 0);
        const cut = known ? cutOf(this._home, mascot.portrait, to - from - GAP - WORDS - LINE, used) : null;
        this._lines = cut !== null;
        this._cut = cut ?? cutOf(this._home, mascot.portrait, to - from, used);
        if (!this._cut) {
            this.hide();
            return;
        }
        const {width} = this._cut;
        this._linesAt = width + GAP;

        const s = this._scale;
        const frame = this._window.get_frame_rect();
        const buffer = this._window.get_buffer_rect();
        this.set_position(frame.x - buffer.x + from * s, frame.y - buffer.y + TOP * s);
        const all = this._lines ? this._linesAt + WORDS + LINE : width;
        this._still.set_size(all * s, HEIGHT * s);
        this._life.set_size(width * s, HEIGHT * s);
        this.set_size(all * s, HEIGHT * s);
        this.show();
        // (It stays on top of what the window itself shows.)
        this._actor.set_child_above_sibling(this, null);

        this._age = ageFor(used);
        this._now.used = used;
        this._isLight = this._light;
        const key = JSON.stringify([this._home, this._cut, this._age, mascot.design.accent, all,
            this._isLight, this._lines && [fiveHour, week], paintsAll(this._home) && used]);
        if (key !== this._stillKey) {
            this._stillKey = key;
            this._still.queue_repaint();
        }
        this._life.queue_repaint();
    }

    // Called on every animation tick of the mascots.
    advance(tick) {
        if (!this.visible || !this._front || !this.mascot)
            return;
        const working = this.mascot.status === 'working';
        this._pose = {
            ...this._pose,
            // (One that waits for its agents sits.)
            frame: working ? Math.floor(tick / 4) % 2 ? 'workB' : 'workA'
                : this.mascot.status === 'watching' ? 'loaf' : 'stand',
            eyesClosed: tick % 47 < 2,
            time: tick,
            spin: tick * (working ? 2.4 : 1),
            busy: working,
        };
        const busy = isBusy(this._home, this.mascot.status);
        const beat = Math.floor(tick / 2);
        // (Where a king lives it goes in small steps, which look smoother.)
        if (busy && isRoyal(this._home))
            this._step++;
        else if (beat !== this._beat)
            this._step += paceOf(this._home, busy);
        this._beat = beat;
        const speed = this._now.speed + (Number(busy) - this._now.speed) * EASE;
        this._now.speed = Math.abs(speed - Number(busy)) < 0.02 ? Number(busy) : speed;
        this._now.way += this._now.speed;
        this._now.time = tick;
        const all = paintsAll(this._home);
        const lively = isLively(this._home, this._age);
        const key = all ? `${this._step}` : `${this._pose.frame}/${this._pose.eyesClosed}/${lively ? this._step : ''}` +
            `/${animated(this.mascot.portrait) ? pictureStep(this.mascot.portrait, tick, this._pose) : ''}`;
        if (key !== this._lifeKey) {
            this._lifeKey = key;
            this._life.queue_repaint();
        }
    }

    _paintStill() {
        const cr = this._still.get_context();
        const px = this._still.get_surface_size()[0] / (this._still.width / this._scale);
        const {design} = this.mascot;
        drawPlace(cr, px, this._home, this._age, design.accent, {cut: this._cut, light: this._isLight, used: this._now.used});
        if (this._lines)
            this._paintLines(cr, px);
        cr.$dispose();
    }

    _paintLines(cr, px) {
        const x = this._linesAt * px;
        const layout = PangoCairo.create_layout(cr);
        const font = Pango.FontDescription.from_string(this._desktop.get_string('font-name'));
        font.set_absolute_size(10 * px * Pango.SCALE);
        layout.set_font_description(font);
        for (const [y, word, limit] of ROWS) {
            const percent = this._usage[limit];
            const middle = (y - TOP + THICK / 2) * px;
            layout.set_text(word, -1);
            cr.setSourceRGB(...INK);
            cr.moveTo(x, middle - layout.get_pixel_size()[1] / 2);
            PangoCairo.show_layout(cr, layout);

            const from = x + WORDS * px;
            const top = Math.round(middle - THICK * px / 2);
            cr.setSourceRGBA(...INK, 0.35);
            cr.rectangle(from, top, LINE * px, THICK * px);
            cr.fill();
            if (percent > 0) {
                cr.setSourceRGB(...lineColour(percent));
                cr.rectangle(from, top, Math.max(1, LINE * percent / 100) * px, THICK * px);
                cr.fill();
            }
        }
    }

    _paintLife() {
        const cr = this._life.get_context();
        const px = this._life.get_surface_size()[0] / (this._life.width / this._scale);
        const {design, portrait} = this.mascot;
        drawLife(cr, px, this._home, this._age, design.accent, this._step, this._pose, portrait, this._cut, this._now);
        cr.$dispose();
    }
});
