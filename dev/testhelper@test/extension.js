import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import Shell from 'gi://Shell';
import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class TestHelper extends Extension {
    enable() {
        global.context.unsafe_mode = true;
        globalThis.T = {
            Main, Gio, GLib, Clutter, St, Shell, Meta,
            shot(path, x, y, w, h) {
                const file = Gio.File.new_for_path(path);
                const stream = file.replace(null, false, Gio.FileCreateFlags.NONE, null);
                const shooter = new Shell.Screenshot();
                const done = (o, res, fin) => {
                    try { fin(res); } catch (e) { console.error(`shot failed: ${e}`); }
                    stream.close(null);
                };
                if (w)
                    shooter.screenshot_area(x, y, w, h, stream, (o, res) => done(o, res, r => o.screenshot_area_finish(r)));
                else
                    shooter.screenshot(false, stream, (o, res) => done(o, res, r => o.screenshot_finish(r)));
                return 'ok';
            },
            // Moves the mouse to a spot and clicks there (button 3: right).
            click(x, y, button = 1) {
                const seat = Clutter.get_default_backend().get_default_seat();
                this._mouse ??= seat.create_virtual_device(
                    Clutter.InputDeviceType.POINTER_DEVICE);
                const code = button === 3
                    ? Clutter.BUTTON_SECONDARY : Clutter.BUTTON_PRIMARY;
                const steps = [
                    () => this._mouse.notify_absolute_motion(GLib.get_monotonic_time(), x, y),
                    () => this._mouse.notify_button(GLib.get_monotonic_time(), code,
                        Clutter.ButtonState.PRESSED),
                    () => this._mouse.notify_button(GLib.get_monotonic_time(), code,
                        Clutter.ButtonState.RELEASED),
                ];
                steps.forEach((step, i) => GLib.timeout_add(GLib.PRIORITY_DEFAULT,
                    100 * i, () => {
                        step();
                        return GLib.SOURCE_REMOVE;
                    }));
                return 'ok';
            },
            // Turns the mouse wheel at a spot, `clicks` notches down (or up,
            // if negative).
            scroll(x, y, clicks) {
                const seat = Clutter.get_default_backend().get_default_seat();
                this._mouse ??= seat.create_virtual_device(
                    Clutter.InputDeviceType.POINTER_DEVICE);
                const way = clicks < 0
                    ? Clutter.ScrollDirection.UP : Clutter.ScrollDirection.DOWN;
                this._mouse.notify_absolute_motion(GLib.get_monotonic_time(), x, y);
                for (let i = 1; i <= Math.abs(clicks); i++) {
                    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 60 * i, () => {
                        this._mouse.notify_discrete_scroll(GLib.get_monotonic_time(),
                            way, Clutter.ScrollSource.WHEEL);
                        return GLib.SOURCE_REMOVE;
                    });
                }
                return 'ok';
            },
            // Takes `count` photos of one part of the screen, one every
            // `interval` milliseconds, as 0000.png, 0001.png, ... in `dir`.
            record(dir, count, interval, x, y, w, h) {
                let taken = 0;
                GLib.timeout_add(GLib.PRIORITY_DEFAULT, interval, () => {
                    const name = String(taken++).padStart(4, '0');
                    const file = Gio.File.new_for_path(`${dir}/${name}.png`);
                    const stream = file.replace(null, false, Gio.FileCreateFlags.NONE, null);
                    new Shell.Screenshot().screenshot_area(x, y, w, h, stream, (o, res) => {
                        try {
                            o.screenshot_area_finish(res);
                        } catch (e) {
                            console.error(`record failed: ${e}`);
                        }
                        stream.close(null);
                    });
                    return taken < count ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
                });
                return 'recording';
            },
        };
    }

    disable() {
        delete globalThis.T;
    }
}
