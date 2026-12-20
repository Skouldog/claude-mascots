// SPDX-License-Identifier: GPL-3.0-or-later

/* The settings window of Claude Mascots. It opens with a right click on a
 * mascot and "Settings", or from the Extensions app.
 *
 * Four pages:
 *   Sounds       on or off, which sound for "finished", which for "needs
 *                you" and which for a mascot that bursts, and how loud
 *   Looks        your coins, the looks the coins unlock and the looks you
 *                have, as tiles side by side, and the folders that keep a
 *                look of their own
 *   Animations   how a mascot turns up (tiles to choose from, each shows
 *                what it looks like), what happens when its window is
 *                closed, and the extras (graves and their weather, shots
 *                from afar, ball and chain)
 *   Mascots      one mascot for every window, or one for every chat (for
 *                the Claude app), and whether a window with a Claude in it
 *                takes the colour of its chat
 */
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {DOT, PORTAL, drawDot, drawEmerging, drawPortal} from './effects.js';
import {WEATHER} from './weather.js';
import {coinsEarned, coinsFile, coinsLeft, playSound, soundChoices} from './shared.js';
import {
    BODY, COIN_FPS, COIN_STEPS, MASCOT_COLORS, PLAIN, PROPS, UNBORN, canvasSize, drawCoin,
    drawSprite, isOwned, landingPose, spriteGrid,
} from './sprites.js';

const WINDOW_SIZE = [940, 820];         // room for eight looks side by side, and four rows
const PAGE_WIDTH = 860;                 // how wide a page with tiles may get
const ZOOM = 2;                         // the pictures are twice as big as in the bar
const TILE_COLOR = [0.075, 0.075, 0.075];   // like the top bar
const TILE_PAD = 8;
const WIDEST = 36;                      // the widest look, in pixels of the bar
const STILL = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
const STEP_MS = 110;                    // the mascots move this often, as in the top bar
const COIN_ROOM = 40;                   // the room of the coin
const COIN_ZOOM = 4;                    // and how big the coin is painted in it

// How a mascot can turn up: what the setting is called, what the tile
// says, and what it says when the mouse rests on it.
const SPAWN_STYLES = [
    ['random', 'Portal or dot', 'One of the two, by chance'],
    ['portal', 'Portal', 'It whirls out of a portal'],
    ['dot', 'Orange dot', 'It whirls up from an orange dot'],
    ['pop', 'Pops up', 'It just pops up'],
];
// The picture on such a tile: a piece of the top bar, in its pixels, three
// times as big. A mascot turns up in it again and again.
const SPAWN = {
    zoom: 3,
    width: 46,
    height: 34,
    ground: 30,         // where the mascot stands
    waits: 0.35,        // seconds before it begins
    stays: 1.5,         // the mascot stands there for so long,
    fades: 0.3,         // and then it goes, so it can come again
};

// What the tiles look like, on top of what GNOME gives them.
const CSS = `
.claude-mascots-grid > flowboxchild { padding: 0; }
.claude-mascots-tile { padding: 5px 5px 8px; border-radius: 12px; }
.claude-mascots-choice { padding: 8px 8px 6px; border-radius: 14px; }
.claude-mascots-choice:checked { box-shadow: inset 0 0 0 2px @accent_bg_color; }
`;

function roundTile(cr, width, height, radius = 8) {
    cr.arc(width - radius, radius, radius, -Math.PI / 2, 0);
    cr.arc(width - radius, height - radius, radius, 0, Math.PI / 2);
    cr.arc(radius, height - radius, radius, Math.PI / 2, Math.PI);
    cr.arc(radius, radius, radius, Math.PI, 1.5 * Math.PI);
    cr.closePath();
    cr.setSourceRGB(...TILE_COLOR);
    cr.fill();
}

// Calls `step` every so many milliseconds while `widget` can be seen (and
// `wanted()` says so, if given). Returns a function to call when what
// `wanted()` says may have changed.
function whileSeen(widget, ms, step, wanted = () => true) {
    let id = 0;
    const check = () => {
        const run = widget.get_mapped() && wanted();
        if (run && !id) {
            id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
                step();
                return GLib.SOURCE_CONTINUE;
            });
        } else if (!run && id) {
            GLib.source_remove(id);
            id = 0;
        }
    };
    widget.connect('map', check);
    widget.connect('unmap', check);
    return check;
}

/* A mascot with one look, on a dark tile like the top bar. It stands still;
 * area.setMoving(true) makes it work, as its Claude would (and its prop
 * does what it does then).
 */
function lookPicture(prop) {
    const design = {prop, accent: null};
    const size = canvasSize(design);
    const area = new Gtk.DrawingArea({
        content_width: WIDEST * ZOOM + 2 * TILE_PAD,
        content_height: size.height * ZOOM + 2 * TILE_PAD,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
    });
    let moving = false;
    let n = 0;
    area.set_draw_func((_area, cr, width, height) => {
        roundTile(cr, width, height);
        cr.translate(Math.round((width - size.width * ZOOM) / 2), TILE_PAD);
        const pose = moving ? {
            ...STILL,
            frame: Math.floor(n / 4) % 2 ? 'workB' : 'workA',
            twinkle: Math.floor(n / 3) % 2 === 1,
            time: n,
            spin: n * 2.4,
            busy: true,
        } : STILL;
        drawSprite(cr, size.width * ZOOM, size.height * ZOOM, pose, MASCOT_COLORS, design);
        cr.$dispose();
    });
    const check = whileSeen(area, STEP_MS, () => {
        n++;
        area.queue_draw();
    }, () => moving);
    area.setMoving = on => {
        moving = on;
        n = 0;
        check();
        area.queue_draw();
    };
    return area;
}

/* One look as a tile: its picture, its name, and `below` under that (a
 * button, for example). While the mouse is on the tile, the mascot works.
 */
function lookTile(name, below = null) {
    const picture = lookPicture(name);
    const tile = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 4,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.START,
        css_classes: ['card', 'claude-mascots-tile'],
    });
    tile.append(picture);
    tile.append(new Gtk.Label({
        label: PROPS[name].name,
        ellipsize: Pango.EllipsizeMode.END,
        max_width_chars: 13,
        css_classes: ['caption'],
    }));
    if (below)
        tile.append(below);

    const mouse = new Gtk.EventControllerMotion();
    mouse.connect('enter', () => picture.setMoving(true));
    mouse.connect('leave', () => picture.setMoving(false));
    tile.add_controller(mouse);
    return tile;
}

// Tiles side by side, as many as there is room for, and then below.
function tileGrid() {
    return new Gtk.FlowBox({
        selection_mode: Gtk.SelectionMode.NONE,
        homogeneous: true,
        column_spacing: 6,
        row_spacing: 8,
        min_children_per_line: 2,
        max_children_per_line: 16,
        valign: Gtk.Align.START,
        css_classes: ['claude-mascots-grid'],
    });
}

function addTile(grid, tile) {
    grid.append(tile);
    // (The tile itself is not something to choose or to step on.)
    tile.get_parent().focusable = false;
}

/* A page is as wide as GNOME thinks is good for lines of text (600
 * pixels). Tiles need more: let this page get wider. (The part of the page
 * that holds it narrow has no name to ask for, so it is looked for. If it
 * is not found, the tiles just get less room and make more rows.)
 */
function widen(page) {
    const find = widget => {
        for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
            const found = child instanceof Adw.Clamp ? child : find(child);
            if (found)
                return found;
        }
        return null;
    };
    const clamp = find(page);
    if (clamp) {
        clamp.maximum_size = PAGE_WIDTH;
        clamp.tightening_threshold = PAGE_WIDTH;
    }
}

// The coin. It spins while it can be seen.
function coinPicture() {
    const area = new Gtk.DrawingArea({
        content_width: COIN_ROOM,
        content_height: COIN_ROOM,
        valign: Gtk.Align.CENTER,
        margin_top: 4,
        margin_bottom: 4,
    });
    let step = 0;
    area.set_draw_func((_area, cr, width, height) => {
        drawCoin(cr, width / 2, height / 2, COIN_ZOOM, step);
        cr.$dispose();
    });
    whileSeen(area, Math.round(1000 / COIN_FPS), () => {
        step = (step + 1) % COIN_STEPS;
        area.queue_draw();
    });
    return area;
}

// A small coin that lies still, for a price.
function coinIcon() {
    const area = new Gtk.DrawingArea({
        content_width: 14,
        content_height: 18,
        valign: Gtk.Align.CENTER,
    });
    area.set_draw_func((_area, cr, width, height) => {
        drawCoin(cr, width / 2, height / 2, 2, 0);
        cr.$dispose();
    });
    return area;
}

/* The picture of one way to turn up: a mascot does it, again and again,
 * while the picture can be seen.
 *   style    'portal', 'dot' or 'pop', or 'random': the portal and the dot
 *            take turns
 */
function spawnPicture(style) {
    const px = SPAWN.zoom;
    const area = new Gtk.DrawingArea({
        content_width: SPAWN.width * px,
        content_height: SPAWN.height * px,
        halign: Gtk.Align.CENTER,
    });
    // How long each way takes until the mascot is there.
    const takes = {
        portal: PORTAL.seconds,
        dot: DOT.seconds + STEP_MS / 1000 * 5,
        pop: 0.3,
    };
    const size = canvasSize(PLAIN);
    const left = Math.round((SPAWN.width - BODY.width) / 2) * px;
    const top = (SPAWN.ground - BODY.ground) * px;
    const feet = SPAWN.ground * px;
    const still = cr => {
        cr.save();
        cr.translate(left, top);
        drawSprite(cr, size.width * px, size.height * px, STILL, MASCOT_COLORS, PLAIN);
        cr.restore();
    };

    let began = 0;      // when the first round began
    area.set_draw_func((_area, cr, width, height) => {
        roundTile(cr, width, height, 10);
        cr.rectangle(0, 0, width, height);
        cr.clip();

        // Which round this is, and how far into it.
        const now = GLib.get_monotonic_time() / 1e6;
        began ||= now;
        const ways = style === 'random' ? ['portal', 'dot'] : [style];
        const round = w => SPAWN.waits + takes[w] + SPAWN.stays;
        let t = (now - began) % ways.reduce((sum, w) => sum + round(w), 0);
        let way = ways[0];
        if (t >= round(way)) {
            t -= round(way);
            way = ways[1];
        }
        const left_ = round(way) - t;
        t -= SPAWN.waits;
        if (t < 0) {
            cr.$dispose();
            return;
        }

        cr.pushGroup();
        if (way === 'portal') {
            drawPortal(cr, width / 2, feet, px, t);
            const out = (t - PORTAL.stepOutAt) / PORTAL.stepOutFor;
            if (out >= 1)
                still(cr);
            else if (out >= 0)
                drawEmerging(cr, spriteGrid(STILL, MASCOT_COLORS, PLAIN), left, top, px, out);
        } else if (way === 'dot') {
            if (t < DOT.seconds) {
                drawDot(cr, spriteGrid(UNBORN, MASCOT_COLORS, PLAIN), MASCOT_COLORS.body,
                    left, top, px, t);
            } else {
                // It lands with a little hop.
                const pose = landingPose(Math.floor((t - DOT.seconds) * 1000 / STEP_MS)) ?? STILL;
                cr.save();
                cr.translate(left, top);
                drawSprite(cr, size.width * px, size.height * px, pose, MASCOT_COLORS, PLAIN);
                cr.restore();
            }
        } else {
            // It grows from small, a little too far, and settles.
            const p = Math.min(1, t / 0.28) - 1;
            const grown = 0.2 + 0.8 * (1 + 2.70158 * p * p * p + 1.70158 * p * p);
            cr.save();
            cr.translate(width / 2, feet);
            cr.scale(grown, grown);
            cr.translate(-width / 2, -feet);
            still(cr);
            cr.restore();
        }
        cr.popGroupToSource();
        cr.paintWithAlpha(Math.max(0, Math.min(1, left_ / SPAWN.fades, way === 'pop' ? t / 0.14 : 1)));
        cr.$dispose();
    });
    whileSeen(area, 40, () => area.queue_draw());
    area.connect('unmap', () => {
        began = 0;
    });
    return area;
}

function coinsText(n) {
    return n === 1 ? '1 coin' : `${n} coins`;
}

export default class ClaudeMascotsPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(...WINDOW_SIZE);

        // What the tiles look like. (All settings windows share one
        // program: it is taken away again when this window closes.)
        const css = new Gtk.CssProvider();
        css.load_from_string(CSS);
        const display = Gdk.Display.get_default();
        Gtk.StyleContext.add_provider_for_display(display, css,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
        window.connect('close-request', () => {
            Gtk.StyleContext.remove_provider_for_display(display, css);
            return false;
        });

        window.add(this._soundsPage(settings, window));
        window.add(this._looksPage(settings, window));
        window.add(this._animationsPage(settings, window));
        window.add(this._mascotsPage(settings));

        // The menu of a mascot can ask for a page ("12 coins" opens Looks).
        const showPage = () => {
            const name = settings.get_string('prefs-page');
            if (!name)
                return;
            settings.set_string('prefs-page', '');
            window.set_visible_page_name(name);
        };
        showPage();
        const id = settings.connect('changed::prefs-page', showPage);
        window.connect('close-request', () => {
            settings.disconnect(id);
            return false;
        });
    }

    // ---- sounds ---------------------------------------------------------

    _soundsPage(settings, window) {
        const page = new Adw.PreferencesPage({
            name: 'sounds',
            title: 'Sounds',
            icon_name: 'audio-speakers-symbolic',
        });
        const group = new Adw.PreferencesGroup({
            title: 'Sounds',
            description: 'A sound when Claude is finished or needs you, and when a mascot bursts.',
        });
        page.add(group);

        const enabled = new Adw.SwitchRow({title: 'Play sounds'});
        settings.bind('sounds-enabled', enabled, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(enabled);

        group.add(this._soundRow(settings, window, 'sound-done',
            'Claude is finished', ''));
        group.add(this._soundRow(settings, window, 'sound-waiting',
            'Claude needs you', 'A question, or a permission'));
        group.add(this._soundRow(settings, window, 'sound-burst',
            'A mascot bursts', 'When its window is closed'));

        const volume = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 100, 5);
        volume.draw_value = false;
        volume.valign = Gtk.Align.CENTER;
        volume.set_size_request(220, -1);
        settings.bind('sound-volume', volume.get_adjustment(), 'value',
            Gio.SettingsBindFlags.DEFAULT);
        const volumeRow = new Adw.ActionRow({title: 'Volume'});
        volumeRow.add_suffix(volume);
        group.add(volumeRow);

        return page;
    }

    // One row: a list of sounds to choose from, a button to listen, and a
    // button to take a sound file of your own.
    _soundRow(settings, window, key, title, subtitle) {
        const row = new Adw.ComboRow({title, subtitle});
        const volume = () => settings.get_int('sound-volume');

        let entries = [];       // what the list offers: [{name, path}]
        let busy = false;       // true while the list itself is being changed

        // Make the list show what the setting says.
        const show = () => {
            const current = settings.get_string(key);
            let index = entries.findIndex(e => e.path === current);
            busy = true;
            if (index < 0) {
                // First time, or a file of your own: write the list anew.
                entries = [{name: 'No sound', path: ''}, ...soundChoices()];
                index = entries.findIndex(e => e.path === current);
                if (index < 0) {
                    entries.push({name: GLib.path_get_basename(current), path: current});
                    index = entries.length - 1;
                }
                row.model = Gtk.StringList.new(entries.map(e => e.name));
            }
            row.selected = index;
            busy = false;
        };
        show();

        row.connect('notify::selected', () => {
            const entry = entries[row.selected];
            if (busy || !entry || entry.path === settings.get_string(key))
                return;
            settings.set_string(key, entry.path);
            playSound(entry.path, volume());    // so you hear what you chose
        });
        const id = settings.connect(`changed::${key}`, show);
        window.connect('close-request', () => {
            settings.disconnect(id);
            return false;
        });

        const listen = new Gtk.Button({
            icon_name: 'media-playback-start-symbolic',
            tooltip_text: 'Listen',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
        });
        listen.connect('clicked', () => playSound(settings.get_string(key), volume()));
        row.add_suffix(listen);

        const own = new Gtk.Button({
            icon_name: 'folder-open-symbolic',
            tooltip_text: 'Use a sound file of your own',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
        });
        own.connect('clicked', () => this._chooseSoundFile(window, path => {
            settings.set_string(key, path);
            playSound(path, volume());
        }));
        row.add_suffix(own);

        return row;
    }

    _chooseSoundFile(window, done) {
        const filter = new Gtk.FileFilter({name: 'Sounds'});
        filter.add_mime_type('audio/*');
        const filters = new Gio.ListStore({item_type: Gtk.FileFilter});
        filters.append(filter);

        const dialog = new Gtk.FileDialog({
            title: 'Choose a sound',
            modal: true,
            filters,
            default_filter: filter,
        });
        dialog.open(window, null, (_dialog, result) => {
            try {
                const path = dialog.open_finish(result)?.get_path();
                if (path)
                    done(path);
            } catch {
                // closed without choosing a file
            }
        });
    }

    // ---- coins and looks ------------------------------------------------

    _looksPage(settings, window) {
        const page = new Adw.PreferencesPage({
            name: 'looks',
            title: 'Looks',
            icon_name: 'starred-symbolic',
        });
        widen(page);

        const purse = new Adw.PreferencesGroup();
        const purseRow = new Adw.ActionRow();
        purseRow.add_prefix(coinPicture());
        purse.add(purseRow);
        page.add(purse);

        // What the coins can buy, then what you already have: tiles side
        // by side, so all of it can be seen at once.
        const shop = new Adw.PreferencesGroup({
            title: 'Unlock with coins',
            description: 'Hold the mouse over a look to see it at work.',
        });
        const mine = new Adw.PreferencesGroup({
            title: 'Your looks',
            description: 'A new mascot wears one of these. ' +
                'To choose the look of a mascot, right-click it.',
        });
        const forSale = tileGrid();
        const owned = tileGrid();
        shop.add(forSale);
        mine.add(owned);
        page.add(shop);
        page.add(mine);
        page.add(this._folderLooksGroup(settings, window));

        // The cheapest first.
        const names = Object.keys(PROPS).sort((a, b) =>
            (PROPS[a].price ?? 0) - (PROPS[b].price ?? 0));
        const tiles = [];
        for (const name of names) {
            const prop = PROPS[name];
            if (isOwned(name, settings.get_strv('unlocked'))) {
                addTile(owned, lookTile(name));
                continue;
            }

            // Its price, on the button that unlocks it.
            const price = new Gtk.Box({spacing: 5, halign: Gtk.Align.CENTER});
            price.append(coinIcon());
            price.append(new Gtk.Label({label: String(prop.price)}));
            const unlock = new Gtk.Button({child: price, halign: Gtk.Align.CENTER});
            unlock.connect('clicked', () => this._unlock(settings, window, name));

            // A look that is unlocked while the window is open stays where
            // it is and gets a tick, so the tiles do not jump. The next
            // time the window opens, it is under "Your looks".
            const tick = new Gtk.Image({
                icon_name: 'object-select-symbolic',
                halign: Gtk.Align.CENTER,
                margin_top: 8,
                margin_bottom: 9,
                tooltip_text: 'Unlocked',
            });

            const below = new Gtk.Box({halign: Gtk.Align.CENTER});
            below.append(unlock);
            below.append(tick);
            const tile = lookTile(name, below);
            addTile(forSale, tile);
            tiles.push({name, prop, tile, tick, unlock});
        }
        shop.visible = tiles.length > 0;

        // Make the page show the coins and what they can buy.
        const refresh = () => {
            const coins = coinsLeft(settings);
            const unlocked = settings.get_strv('unlocked');
            purseRow.title = `You have ${coinsText(coins)}`;
            // And how many there ever were.
            const earned = coinsEarned();
            const spent = earned - coins;
            purseRow.subtitle = `${coinsText(earned)} collected in all` +
                `${spent > 0 ? `, ${spent} of them spent on looks` : ''}. ` +
                'Every message you send to Claude earns one coin.';

            for (const {name, prop, tile, tick, unlock} of tiles) {
                const isMine = isOwned(name, unlocked);
                tick.visible = isMine;
                unlock.visible = !isMine;
                if (isMine) {
                    tile.tooltip_text = 'Unlocked. Right-click a mascot to wear it.';
                    continue;
                }
                const enough = coins >= prop.price;
                tile.tooltip_text = enough ? `Unlock for ${coinsText(prop.price)}`
                    : `${coinsText(prop.price)} · ${prop.price - coins} more to go`;
                unlock.sensitive = enough;
                if (enough)
                    unlock.add_css_class('suggested-action');
                else
                    unlock.remove_css_class('suggested-action');
            }
        };
        refresh();

        // Keep it up to date while the window is open: a message to Claude
        // adds a coin right away.
        const file = coinsFile();
        let monitor = null;
        try {
            GLib.mkdir_with_parents(file.get_parent().get_path(), 0o700);
            monitor = file.monitor_file(Gio.FileMonitorFlags.NONE, null);
            monitor.connect('changed', refresh);
        } catch (e) {
            console.warn(`claude-mascots: cannot watch the coins: ${e}`);
        }
        const ids = ['unlocked', 'coins-spent'].map(key =>
            settings.connect(`changed::${key}`, refresh));
        window.connect('close-request', () => {
            monitor?.cancel();
            ids.forEach(id => settings.disconnect(id));
            return false;
        });

        return page;
    }

    // ---- coming and going ----------------------------------------------

    _animationsPage(settings, window) {
        const page = new Adw.PreferencesPage({
            name: 'animations',
            title: 'Animations',
            icon_name: 'applications-games-symbolic',
        });
        widen(page);

        const coming = new Adw.PreferencesGroup({
            title: 'A new mascot',
            description: 'What you see when you start Claude in a window: choose one. ' +
                '(A fallen angel falls out of the sky instead, unless new mascots just ' +
                'pop up.)',
        });
        page.add(coming);

        // One tile for every way, each with a picture of it: the one that
        // is pressed in is the one that is used.
        const choices = new Gtk.Box({spacing: 10, halign: Gtk.Align.CENTER});
        const buttons = new Map();
        for (const [value, title, more] of SPAWN_STYLES) {
            const inside = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6});
            inside.append(spawnPicture(value));
            inside.append(new Gtk.Label({label: title}));
            const button = new Gtk.ToggleButton({
                child: inside,
                tooltip_text: more,
                halign: Gtk.Align.CENTER,
                css_classes: ['flat', 'claude-mascots-choice'],
            });
            // (Only one of them at a time.)
            const [first] = buttons.values();
            if (first)
                button.set_group(first);
            button.connect('toggled', () => {
                if (button.active && settings.get_string('spawn-animation') !== value)
                    settings.set_string('spawn-animation', value);
            });
            buttons.set(value, button);
            choices.append(button);
        }
        const show = () => {
            const button = buttons.get(settings.get_string('spawn-animation')) ??
                buttons.get(SPAWN_STYLES[0][0]);
            button.active = true;
        };
        show();
        const id = settings.connect('changed::spawn-animation', show);
        window.connect('close-request', () => {
            settings.disconnect(id);
            return false;
        });
        coming.add(choices);

        const going = new Adw.PreferencesGroup({
            title: 'A closed window',
            description: 'To clean a mascot, use /clear in its Claude, or ' +
                'right-click it and choose “Wash off the blood”.',
        });
        page.add(going);

        const explode = new Adw.SwitchRow({
            title: 'The mascot bursts',
            subtitle: 'The mascot next to it strikes it, and gets blood on it. ' +
                'The more windows you close, the bloodier it gets: after five ' +
                'it is bathed in blood and drips. ' +
                'Off: it just shrinks away, and the blood is gone.',
        });
        settings.bind('explode', explode, 'active', Gio.SettingsBindFlags.DEFAULT);
        going.add(explode);

        page.add(this._extrasGroup(settings));
        return page;
    }

    // The extras: more of a show, and off until you switch them on.
    _extrasGroup(settings) {
        const group = new Adw.PreferencesGroup({
            title: 'Extras',
            description: 'More of a show. All of it is off until you switch it on.',
        });
        // Graves and shots are about mascots that burst.
        const needsBursting = row =>
            settings.bind('explode', row, 'sensitive', Gio.SettingsBindFlags.GET);

        const graves = new Adw.SwitchRow({
            title: 'Graves',
            subtitle: 'A mascot that bursts leaves something behind, somewhere in ' +
                'the bar: a gravestone, a cross, a sword in the ground, a torn banner, ' +
                'one of the fallen. After a long day the bar is a battlefield. It is ' +
                'cleared when you log out, or when you switch this off.',
        });
        settings.bind('graves', graves, 'active', Gio.SettingsBindFlags.DEFAULT);
        needsBursting(graves);
        group.add(graves);

        const weather = new Adw.SwitchRow({
            title: 'Weather over the graves',
            subtitle: `From ${WEATHER.fogFrom} graves on, fog drifts over them, thicker ` +
                `with every grave. From ${WEATHER.rainFrom} on it rains as well, and now ` +
                'and then there is lightning. On a new grave, rays of light fall ' +
                'across the bar for a moment.',
        });
        settings.bind('weather', weather, 'active', Gio.SettingsBindFlags.DEFAULT);
        settings.bind('graves', weather, 'sensitive', Gio.SettingsBindFlags.GET);
        group.add(weather);

        // How see-through the weather is over the rest of the bar.
        const through = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 100, 5);
        through.draw_value = true;
        through.value_pos = Gtk.PositionType.LEFT;
        through.set_format_value_func((_scale, value) => `${Math.round(value)} %`);
        through.valign = Gtk.Align.CENTER;
        through.set_size_request(220, -1);
        settings.bind('weather-transparency', through.get_adjustment(), 'value',
            Gio.SettingsBindFlags.DEFAULT);
        const throughRow = new Adw.ActionRow({
            title: 'Transparency behind the buttons',
            subtitle: 'The weather goes on over the whole bar, behind the clock and ' +
                'the buttons. There it is more see-through, so they stay easy to ' +
                'read. At 100 % it stays over the graves.',
        });
        throughRow.add_suffix(through);
        const needsWeather = () => {
            throughRow.sensitive = settings.get_boolean('graves') &&
                settings.get_boolean('weather');
        };
        for (const key of ['graves', 'weather']) {
            const id = settings.connect(`changed::${key}`, needsWeather);
            throughRow.connect('destroy', () => settings.disconnect(id));
        }
        needsWeather();
        group.add(throughRow);

        const ranged = new Adw.SwitchRow({
            title: 'Shots from afar',
            subtitle: 'A mascot is shot from across the bar, if another one has a ' +
                'look that can do that. This comes first: the mascot next to it only ' +
                'strikes it when nobody can shoot. Bow and archer hat: an ' +
                'arrow. Magic staff: a fireball. Wizard hat: a bolt of lightning. Halo ' +
                'and sun crown: a beam of light. Fallen angel: the same beam, in ' +
                'violet. Samurai: one cut, right across the bar. Necromancer: bones ' +
                'come out of the ground and crush it. Demon: fire runs along the ' +
                'ground to it. Pistol: three bullets. Whip: its ' +
                'lash. Dark helmet: a laser. Potion: a ball of plasma. Magic orb: the ' +
                'orb itself. The one that shoots gets blood on it too, from however ' +
                'far away.',
        });
        settings.bind('ranged', ranged, 'active', Gio.SettingsBindFlags.DEFAULT);
        needsBursting(ranged);
        group.add(ranged);

        const fate = new Adw.SwitchRow({
            title: 'Strokes of fate',
            subtitle: 'A mascot with nobody next to it does not burst by itself. ' +
                'Lightning comes in from both ends of the top bar and strikes it, ' +
                'and for a moment one bolt crosses the whole bar. Or it turns to ' +
                'dust, and the wind carries it off along the bar. If another ' +
                'mascot could shoot it from afar, fate is still faster one time ' +
                'in three.',
        });
        settings.bind('fate', fate, 'active', Gio.SettingsBindFlags.DEFAULT);
        needsBursting(fate);
        group.add(fate);

        const chains = new Adw.SwitchRow({
            title: 'Ball and chain',
            subtitle: 'A mascot whose chat has grown long drags a chain and walks ' +
                'slower. With a very long chat it drags an iron ball as well. Hover ' +
                'over a mascot to see how long its chat is. /compact and /clear ' +
                'make a chat short again.',
        });
        settings.bind('chains', chains, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(chains);

        // From how long a chat on, in thousands of tokens.
        const lengths = [
            ['chain-from', 'A chain from'],
            ['ball-from', 'A ball as well from'],
        ];
        for (const [key, title] of lengths) {
            const row = new Adw.SpinRow({
                title,
                subtitle: 'thousand tokens',
                adjustment: new Gtk.Adjustment({
                    lower: 1, upper: 2000, step_increment: 10, page_increment: 100,
                }),
            });
            settings.bind(key, row.adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);
            settings.bind('chains', row, 'sensitive', Gio.SettingsBindFlags.GET);
            group.add(row);
        }

        return group;
    }

    // ---- who gets a mascot ----------------------------------------------

    _mascotsPage(settings) {
        const page = new Adw.PreferencesPage({
            name: 'mascots',
            title: 'Mascots',
            icon_name: 'view-grid-symbolic',
        });
        const group = new Adw.PreferencesGroup({
            title: 'Who gets a mascot',
            description: 'At first there is one mascot for every window with Claude ' +
                'in it. Tabs and background chats in that window share it.',
        });
        page.add(group);

        const perChat = new Adw.SwitchRow({
            title: 'One mascot for every chat',
            subtitle: 'For the Claude app, where all your chats are in one window: ' +
                'every chat gets a mascot of its own. A click on any of them opens ' +
                'the app. In a terminal, every tab and every background chat gets ' +
                'its own then, too.',
        });
        settings.bind('per-chat', perChat, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(perChat);

        const windows = new Adw.PreferencesGroup({
            title: 'Windows',
            description: 'To tell your Claude windows apart at a glance, not only ' +
                'their mascots.',
        });
        page.add(windows);

        const tint = new Adw.SwitchRow({
            title: 'Tint the window in the colour of its chat',
            subtitle: 'A window with a Claude in it takes a soft shade of the colour ' +
                'you gave the chat with /color, title bar and all. The text stays ' +
                'as it is. Made for dark windows. With several chats in one window, ' +
                'it is the one you last wrote to.',
        });
        settings.bind('window-tint', tint, 'active', Gio.SettingsBindFlags.DEFAULT);
        windows.add(tint);

        return page;
    }

    // The folders that keep a look of their own. They are added in the menu
    // of a mascot; here they can be seen and taken away again.
    _folderLooksGroup(settings, window) {
        const group = new Adw.PreferencesGroup({
            title: 'Looks for folders',
            description: 'A Claude you start in one of these folders always ' +
                'wears this look, and no other mascot gets it. To add a folder, ' +
                'right-click the mascot of a Claude there and switch on ' +
                '“Keep this look for …”.',
        });

        const home = GLib.get_home_dir();
        let rows = [];
        const show = () => {
            rows.forEach(row => group.remove(row));
            rows = [];

            const looks = settings.get_value('folder-looks').deepUnpack();
            for (const folder of Object.keys(looks).sort()) {
                const name = looks[folder];
                const row = new Adw.ActionRow({
                    title: folder.startsWith(`${home}/`)
                        ? `~${folder.slice(home.length)}` : folder,
                    subtitle: PROPS[name]?.name ?? name,
                    use_markup: false,
                });
                if (PROPS[name]) {
                    const picture = lookPicture(name);
                    picture.margin_top = 6;
                    picture.margin_bottom = 6;
                    row.add_prefix(picture);
                }

                const remove = new Gtk.Button({
                    icon_name: 'user-trash-symbolic',
                    tooltip_text: 'This folder no longer keeps a look',
                    valign: Gtk.Align.CENTER,
                    css_classes: ['flat'],
                });
                remove.connect('clicked', () => {
                    const left = settings.get_value('folder-looks').deepUnpack();
                    delete left[folder];
                    settings.set_value('folder-looks', new GLib.Variant('a{ss}', left));
                });
                row.add_suffix(remove);

                group.add(row);
                rows.push(row);
            }

            if (rows.length === 0) {
                const none = new Adw.ActionRow({title: 'No folder keeps a look yet'});
                group.add(none);
                rows.push(none);
            }
        };
        show();

        const id = settings.connect('changed::folder-looks', show);
        window.connect('close-request', () => {
            settings.disconnect(id);
            return false;
        });
        return group;
    }

    _unlock(settings, window, name) {
        const prop = PROPS[name];
        const unlocked = settings.get_strv('unlocked');
        if (!prop?.price || unlocked.includes(name) || coinsLeft(settings) < prop.price)
            return;

        settings.set_strv('unlocked', [...unlocked, name]);
        settings.set_int('coins-spent', settings.get_int('coins-spent') + prop.price);
        window.add_toast(new Adw.Toast({
            title: `${prop.name} unlocked. Right-click a mascot to wear it.`,
        }));
    }
}
