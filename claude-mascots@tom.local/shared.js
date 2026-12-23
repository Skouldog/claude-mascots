// SPDX-License-Identifier: GPL-3.0-or-later

/* Things that both the top bar (extension.js) and the settings window
 * (prefs.js) need: the coins, the colours of folders and the sounds.
 *
 * Coins: the hook adds one letter to the file "coins" for every message you
 * send to Claude. The size of that file is the number of coins ever earned.
 * What was spent on looks is kept in the settings, so
 *     coins you have = coins earned - coins spent
 */
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const DATA_DIR = 'claude-mascots';

// The file the hook counts the coins in.
export function coinsFile() {
    return Gio.File.new_for_path(
        GLib.build_filenamev([GLib.get_user_data_dir(), DATA_DIR, 'coins']));
}

// How many coins were ever earned.
export function coinsEarned() {
    try {
        const info = coinsFile().query_info('standard::size',
            Gio.FileQueryInfoFlags.NONE, null);
        return info.get_size();
    } catch {
        return 0;   // no message sent yet
    }
}

// How many coins there are to spend. `settings` may be null.
export function coinsLeft(settings) {
    const spent = settings?.get_int('coins-spent') ?? 0;
    return Math.max(0, coinsEarned() - spent);
}

/* Colours for folders: a chat that begins in one of them has that colour. The
 * list is kept in the settings (folder-colors); the part that runs inside
 * Claude Code (hooks/usage-helper) cannot read those, so there is a copy of
 * it in the file "folder-colors". */
export function folderColors(settings) {
    return settings?.get_value('folder-colors').deepUnpack() ?? {};
}

// The colour of the folder that `cwd` is in, or ''. (The nearest one counts.)
export function colorForFolder(cwd, colors) {
    const around = Object.keys(colors)
        .filter(folder => cwd === folder ||
            cwd.startsWith(folder.endsWith('/') ? folder : `${folder}/`))
        .sort((a, b) => b.length - a.length);
    return around.length ? colors[around[0]] : '';
}

export function noteFolderColors(settings) {
    const file = coinsFile().get_parent().get_child('folder-colors');
    const colors = folderColors(settings);
    try {
        if (Object.keys(colors).length) {
            GLib.mkdir_with_parents(file.get_parent().get_path(), 0o700);
            GLib.file_set_contents(file.get_path(), JSON.stringify(colors));
        } else if (file.query_exists(null)) {
            file.delete(null);
        }
    } catch (e) {
        console.warn(`claude-mascots: cannot write the colours of the folders: ${e}`);
    }
}

/* The sounds that come with this extension, in its folder "sounds" (made by
 * dev/make-burst-sound.sh). The settings keep only their file name, without
 * a folder, so they are found wherever the extension is installed. */
const OWN_SOUNDS = [
    ['Explosion', 'explosion.oga'],
];

// The folder this file is in: the folder of the extension.
const HERE = GLib.path_get_dirname(Gio.File.new_for_uri(import.meta.url).get_path());

/* The sounds to choose from: the short ones that come with Ubuntu and GNOME.
 * Only those that are on this computer are offered. */
const SOUNDS = [
    ['Complete', 'freedesktop/stereo/complete.oga'],
    ['Bell', 'freedesktop/stereo/bell.oga'],
    ['Message', 'freedesktop/stereo/message.oga'],
    ['New message', 'freedesktop/stereo/message-new-instant.oga'],
    ['Attention', 'freedesktop/stereo/window-attention.oga'],
    ['Plug', 'freedesktop/stereo/device-added.oga'],
    ['Ubuntu: complete', 'Yaru/stereo/complete.oga'],
    ['Ubuntu: bell', 'Yaru/stereo/bell.oga'],
    ['Ubuntu: message', 'Yaru/stereo/message.oga'],
    ['Ubuntu: new message', 'Yaru/stereo/message-new-instant.oga'],
    ['Ubuntu: question', 'Yaru/stereo/dialog-question.oga'],
    ['Ubuntu: plug', 'Yaru/stereo/device-added.oga'],
    ['GNOME: click', 'gnome/default/alerts/click.ogg'],
    ['GNOME: string', 'gnome/default/alerts/string.ogg'],
    ['GNOME: swing', 'gnome/default/alerts/swing.ogg'],
    ['GNOME: hum', 'gnome/default/alerts/hum.ogg'],
];

// The file of a sound as the settings keep it: a full path, or the name of
// one of the extension's own sounds.
export function soundFile(sound) {
    if (!sound || GLib.path_is_absolute(sound))
        return sound;
    return GLib.build_filenamev([HERE, 'sounds', sound]);
}

// [{name, path}] of the sounds that exist here. `path` is what the settings
// keep (see soundFile()).
export function soundChoices() {
    const choices = OWN_SOUNDS
        .filter(([, file]) => GLib.file_test(soundFile(file), GLib.FileTest.IS_REGULAR))
        .map(([name, path]) => ({name, path}));
    for (const [name, file] of SOUNDS) {
        for (const dir of GLib.get_system_data_dirs()) {
            const path = GLib.build_filenamev([dir, 'sounds', file]);
            if (GLib.file_test(path, GLib.FileTest.IS_REGULAR)) {
                choices.push({name, path});
                break;
            }
        }
    }
    return choices;
}

// The command that plays a sound file, or null if this computer has no
// program for it. `volume` is in percent.
export function playCommand(path, volume = 100) {
    const loud = Math.max(0, Math.min(100, Number(volume) || 0)) / 100;
    const players = [
        ['pw-play', `--volume=${loud.toFixed(2)}`, path],
        ['paplay', `--volume=${Math.round(loud * 65536)}`, path],
        ['canberra-gtk-play', '-f', path],
    ];
    return players.find(argv => GLib.find_program_in_path(argv[0])) ?? null;
}

// Play a sound, as the settings keep it (see soundFile()). Returns false if
// that was not possible.
export function playSound(sound, volume = 100) {
    const path = soundFile(sound);
    if (!path || !GLib.file_test(path, GLib.FileTest.IS_REGULAR))
        return false;
    const argv = playCommand(path, volume);
    if (!argv)
        return false;
    try {
        Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_SILENCE |
            Gio.SubprocessFlags.STDERR_SILENCE);
        return true;
    } catch {
        return false;
    }
}
