// SPDX-License-Identifier: GPL-3.0-or-later

/* The settings window of Claude Mascots. It opens with a right click on a
 * mascot and "Settings", or from the Extensions app.
 *
 * Three pages:
 *   Sounds       on or off, which sound for "finished", which for "needs
 *                you" and which for a mascot that bursts, and how loud
 *   Looks        your coins, the folders that keep a look of their own,
 *                and the looks the coins unlock
 *   Animations   how a mascot turns up, and what happens when its window
 *                is closed
 */
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {coinsFile, coinsLeft, playSound, soundChoices} from './shared.js';
import {COIN, MASCOT_COLORS, PROPS, canvasSize, drawArt, drawSprite, isOwned} from './sprites.js';

const ZOOM = 2;                         // the pictures are twice as big as in the bar
const TILE_COLOR = [0.075, 0.075, 0.075];   // like the top bar
const TILE_PAD = 8;
const WIDEST = 32;                      // the widest look, in pixels of the bar
const STILL = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};

// A mascot with one look, on a dark tile like the top bar.
function lookPicture(prop) {
    const design = {prop, accent: null};
    const size = canvasSize(design);
    const area = new Gtk.DrawingArea({
        content_width: WIDEST * ZOOM + 2 * TILE_PAD,
        content_height: size.height * ZOOM + 2 * TILE_PAD,
        valign: Gtk.Align.CENTER,
        margin_top: 6,
        margin_bottom: 6,
    });
    area.set_draw_func((_area, cr, width, height) => {
        const radius = 8;
        cr.arc(width - radius, radius, radius, -Math.PI / 2, 0);
        cr.arc(width - radius, height - radius, radius, 0, Math.PI / 2);
        cr.arc(radius, height - radius, radius, Math.PI / 2, Math.PI);
        cr.arc(radius, radius, radius, Math.PI, 1.5 * Math.PI);
        cr.closePath();
        cr.setSourceRGB(...TILE_COLOR);
        cr.fill();

        cr.translate(TILE_PAD, TILE_PAD);
        drawSprite(cr, size.width * ZOOM, size.height * ZOOM, STILL,
            MASCOT_COLORS, design);
        cr.$dispose();
    });
    return area;
}

function coinPicture() {
    const cell = 4;
    const area = new Gtk.DrawingArea({
        content_width: COIN.art[0].length * cell,
        content_height: COIN.art.length * cell,
        valign: Gtk.Align.CENTER,
        margin_top: 10,
        margin_bottom: 10,
        margin_end: 4,
    });
    area.set_draw_func((_area, cr) => {
        drawArt(cr, COIN, 0, 0, cell);
        cr.$dispose();
    });
    return area;
}

function coinsText(n) {
    return n === 1 ? '1 coin' : `${n} coins`;
}

export default class ClaudeMascotsPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        window.add(this._soundsPage(settings, window));
        window.add(this._looksPage(settings, window));
        window.add(this._animationsPage(settings, window));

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

        const purse = new Adw.PreferencesGroup();
        const purseRow = new Adw.ActionRow({
            subtitle: 'Every message you send to Claude earns one coin.',
        });
        purseRow.add_prefix(coinPicture());
        purse.add(purseRow);
        page.add(purse);

        // What the coins can buy, then what you already have.
        const shop = new Adw.PreferencesGroup({title: 'Unlock with coins'});
        const mine = new Adw.PreferencesGroup({
            title: 'Your looks',
            description: 'A new mascot wears one of these. ' +
                'To choose the look of a mascot, right-click it.',
        });
        // The few folders with a look of their own come before the long lists.
        page.add(this._folderLooksGroup(settings, window));
        page.add(shop);
        page.add(mine);

        const rows = [];
        for (const [name, prop] of Object.entries(PROPS)) {
            const row = new Adw.ActionRow({title: prop.name});
            row.add_prefix(lookPicture(name));

            // A look that is unlocked while the window is open stays where
            // it is and gets a tick, so the list does not jump. The next
            // time the window opens, it is under "Your looks".
            const owned = isOwned(name, settings.get_strv('unlocked'));
            (owned ? mine : shop).add(row);
            if (owned)
                continue;

            const tick = new Gtk.Image({
                icon_name: 'object-select-symbolic',
                valign: Gtk.Align.CENTER,
                margin_end: 12,
            });
            row.add_suffix(tick);

            const unlock = new Gtk.Button({label: 'Unlock', valign: Gtk.Align.CENTER});
            unlock.connect('clicked', () => this._unlock(settings, window, name));
            row.add_suffix(unlock);

            rows.push({name, prop, row, tick, unlock});
        }
        shop.visible = rows.length > 0;

        // Make the page show the coins and what they can buy.
        const refresh = () => {
            const coins = coinsLeft(settings);
            const unlocked = settings.get_strv('unlocked');
            purseRow.title = `You have ${coinsText(coins)}`;

            for (const {name, prop, row, tick, unlock} of rows) {
                const owned = isOwned(name, unlocked);
                tick.visible = owned;
                unlock.visible = !owned;
                if (owned) {
                    row.subtitle = 'Unlocked';
                    continue;
                }
                const enough = coins >= prop.price;
                row.subtitle = enough ? coinsText(prop.price)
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

        const coming = new Adw.PreferencesGroup({
            title: 'A new mascot',
            description: 'What you see when you start Claude in a window.',
        });
        page.add(coming);

        // What the list offers, and what the setting is called for each.
        const styles = [
            ['random', 'Portal or dot, by chance'],
            ['portal', 'Whirls out of a portal'],
            ['dot', 'Whirls up from an orange dot'],
            ['pop', 'Just pops up'],
        ];
        const style = new Adw.ComboRow({
            title: 'It turns up like this',
            model: Gtk.StringList.new(styles.map(([, label]) => label)),
        });
        const show = () => {
            const index = styles.findIndex(([value]) =>
                value === settings.get_string('spawn-animation'));
            style.selected = Math.max(0, index);
        };
        show();
        style.connect('notify::selected', () => {
            const value = styles[style.selected]?.[0];
            if (value && value !== settings.get_string('spawn-animation'))
                settings.set_string('spawn-animation', value);
        });
        const id = settings.connect('changed::spawn-animation', show);
        window.connect('close-request', () => {
            settings.disconnect(id);
            return false;
        });
        coming.add(style);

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
                if (PROPS[name])
                    row.add_prefix(lookPicture(name));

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
