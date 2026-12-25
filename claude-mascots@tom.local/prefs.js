// SPDX-License-Identifier: GPL-3.0-or-later

/* The settings window of Claude Mascots. It opens with a right click on a
 * mascot and "Settings", or from the Extensions app.
 *
 * Four pages:
 *   Sounds       on or off, which sound for "finished", which for "needs
 *                you" and which for a mascot that bursts, and how loud
 *   Looks        your coins and the chests they open, what each tier can
 *                do, the looks that can be
 *                in one (in colour: you have it) and the free ones, as tiles
 *                side by side, and the folders that keep a look of their own
 *   Animations   how a mascot turns up (tiles to choose from, each shows
 *                what it looks like), what happens when its window is
 *                closed, and the extras (dust, graves and their weather,
 *                ball and chain)
 *   Mascots      one mascot for every window, or one for every chat (for
 *                the Claude app), and whether a window with a Claude in it
 *                takes the colour of its chat
 */
import Adw from 'gi://Adw';
import Cairo from 'cairo';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {DOT, PORTAL, drawDot, drawEmerging, drawPortal} from './effects.js';
import {WEATHER} from './weather.js';
import {FILM, drawChest, drawFilm, makeFilm} from './chestfilm.js';
import {
    CHEST, IN_CHESTS, SKILLS, TIERS, buyLook, countsKills, isComplete, killsOf, openChest, tierOf, whoCan,
} from './chests.js';
import {COURTS, KINGS} from './court.js';
import {
    coinsEarned, coinsFile, coinsLeft, folderColors, playSound, soundChoices,
} from './shared.js';
import {
    BODY, CHAT_COLORS, COIN_FPS, COIN_STEPS, MASCOT_COLORS, PLAIN, PROPS, UNBORN, canvasSize,
    drawCoin, drawSprite, isOwned, landingPose, spriteGrid,
} from './sprites.js';

const WINDOW_SIZE = [980, 820];         // room for all legendary looks side by side, and four rows
const PAGE_WIDTH = 900;                 // how wide a page with tiles may get
const ZOOM = 2;                         // the pictures are twice as big as in the bar
const TILE_COLOR = [0.075, 0.075, 0.075];   // like the top bar
const TILE_PAD = 8;
const ROOM = 36;                        // for a look, in pixels of the bar (some are wider)
const STILL = {frame: 'stand', lift: 0, eyesClosed: false, look: 0, twinkle: false};
const STEP_MS = 110;                    // the mascots move this often, as in the top bar
const COIN_ROOM = 40;                   // the room of the coin
const COIN_ZOOM = 4;                    // and how big the coin is painted in it
const FILM_ZOOM = 3;                    // the film of a chest
const SKIPS_FROM = 0.6;                 // seconds: a click before that is the second half of a double click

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
.claude-mascots-look { padding: 0; min-width: 0; min-height: 0; border-radius: 12px; font-weight: normal; }
.claude-mascots-look .claude-mascots-tile { background: none; box-shadow: none; }
.claude-mascots-look.missing label { opacity: 0.6; }
.claude-mascots-chest { padding: 18px; border-radius: 14px; }
.claude-mascots-film { background: #131313; }
.claude-mascots-choice { padding: 8px 8px 6px; border-radius: 14px; }
.claude-mascots-choice:checked { box-shadow: inset 0 0 0 2px @accent_bg_color; }
.claude-mascots-tier { padding: 12px 10px; border-radius: 14px; }
.claude-mascots-skill { padding: 3px 6px; border-radius: 8px; }
.claude-mascots-color { padding: 5px; min-width: 0; min-height: 0; border-radius: 99px; }
.claude-mascots-color:checked { box-shadow: inset 0 0 0 2px @accent_bg_color; }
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

// A round spot of one colour.
function colorDot(rgb) {
    const area = new Gtk.DrawingArea({content_width: 16, content_height: 16});
    area.set_draw_func((_area, cr, width, height) => {
        cr.arc(width / 2, height / 2, width / 2 - 1, 0, 2 * Math.PI);
        cr.setSourceRGB(...rgb);
        cr.fill();
        cr.$dispose();
    });
    return area;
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
 * does what it does then). area.setMissing(true): you do not have this one
 * yet, so it is grey until it moves.
 */
function lookPicture(prop) {
    const design = {prop, accent: null};
    const size = canvasSize(design);
    const area = new Gtk.DrawingArea({
        content_width: Math.max(ROOM, size.width) * ZOOM + 2 * TILE_PAD,
        content_height: size.height * ZOOM + 2 * TILE_PAD,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
    });
    let moving = false;
    let missing = false;
    let n = 0;
    area.set_draw_func((_area, cr, width, height) => {
        roundTile(cr, width, height);
        cr.save();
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
        cr.restore();
        if (missing && !moving) {
            // (Not up to the edge: the corners are round.)
            cr.rectangle(2, 2, width - 4, height - 4);
            cr.clip();
            cr.setOperator(Cairo.Operator.HSL_SATURATION);
            cr.setSourceRGB(0.5, 0.5, 0.5);
            cr.paint();
            cr.setOperator(Cairo.Operator.OVER);
            cr.setSourceRGBA(...TILE_COLOR, 0.55);
            cr.paint();
        }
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
    area.setMissing = on => {
        missing = on;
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
    tile.picture = picture;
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

// The chest on the page. It is open while there are enough coins for it:
// chest.setOpen(true).
function chestPicture() {
    const area = new Gtk.DrawingArea({
        content_width: 76 * FILM_ZOOM,
        content_height: 48 * FILM_ZOOM,
        valign: Gtk.Align.CENTER,
    });
    let open = false;
    area.set_draw_func((_area, cr, width, height) => {
        roundTile(cr, width, height);
        cr.setAntialias(Cairo.Antialias.NONE);
        cr.scale(FILM_ZOOM, FILM_ZOOM);
        drawChest(cr, Math.round(width / FILM_ZOOM / 2), 42, open ? 1 : 0, open ? 0.9 : 0, TIERS.common.colour);
        cr.$dispose();
    });
    area.setOpen = on => {
        open = on;
        area.queue_draw();
    };
    return area;
}

// How the chances are: one bar, a piece for every tier.
function chancesBar() {
    const area = new Gtk.DrawingArea({content_height: 10, hexpand: true});
    area.set_draw_func((_area, cr, width, height) => {
        const all = Object.values(TIERS);
        const sum = all.reduce((n, tier) => n + tier.chance, 0);
        let x = 0;
        for (const {chance, colour} of all) {
            const wide = width * chance / sum;
            cr.rectangle(x, 0, wide - (x + wide < width - 1 ? 2 : 0), height);
            cr.setSourceRGB(...colour);
            cr.fill();
            x += wide;
        }
        cr.$dispose();
    });
    const words = new Gtk.Box({spacing: 18});
    for (const {name, chance, colour} of Object.values(TIERS)) {
        const one = new Gtk.Box({spacing: 6});
        one.append(colorDot(colour));
        one.append(new Gtk.Label({label: `${name} ${chance} %`}));
        words.append(one);
    }
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 8});
    box.append(area);
    box.append(words);
    return box;
}

// The signs of what a look can do (see SKILLS in chests.js).
const SIGNS = {
    look: ['...###...', '..#####..', '..#####..', '.#######.', '#########', '.........', '..#...#..', '..#...#..', '.........'],
    idle: ['.....####', '.......#.', '......#..', '.....####', '.###.....', '...#.....', '..#......', '.###.....', '.........'],
    work: ['.####....', '######...', '######...', '.####....', '..###....', '....##...', '.....##..', '......##.', '.......#.'],
    gear: ['....#....', '.#.###.#.', '..#####..', '.##...##.', '###...###', '.##...##.', '..#####..', '.#.###.#.', '....#....'],
    effect: ['....#....', '....#....', '...###...', '.#######.', '...###...', '....#....', '.#..#..#.', '.........', '..#...#..'],
    kill: ['.......##', '......###', '.....###.', '....###..', '#..###...', '.####....', '..##.....', '.#.##....', '#....#...'],
    place: ['....#....', '..#####..', '#########', '.........', '.##.#.##.', '.##.#.##.', '.##.#.##.', '.........', '#########'],
    count: ['.........', '#########', '#.......#', '#.#.#.#.#', '#.#.#.#.#', '#.#.#.#.#', '#.......#', '#########', '.........'],
    change: ['....#....', '...##....', '...###...', '..####.#.', '.#######.', '.###.###.', '.##...##.', '..##.##..', '...###...'],
};
function signPicture(skill, colour) {
    const area = new Gtk.DrawingArea({content_width: 18, content_height: 18, valign: Gtk.Align.CENTER});
    area.set_draw_func((widget, cr) => {
        const {red, green, blue} = widget.get_color();
        cr.setSourceRGB(...colour ?? [red, green, blue]);
        SIGNS[skill].forEach((row, y) => [...row].forEach((letter, x) => {
            if (letter === '#')
                cr.rectangle(x * 2, y * 2, 2, 2);
        }));
        cr.fill();
        cr.$dispose();
    });
    return area;
}

/* What each tier can do: four cards side by side. What a tier has from the
 * ones below is grey, what is new in it has its colour. If not every look of
 * the tier can do it, it says how many can (and which: hold the mouse there).
 */
function tierLadder() {
    const box = new Gtk.Box({spacing: 10, homogeneous: true});
    for (const [tier, {name: tierName, colour}] of Object.entries(TIERS)) {
        const card = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL, spacing: 2, css_classes: ['card', 'claude-mascots-tier'],
        });
        card.append(new Gtk.Label({
            label: `<span foreground="${hexOf(colour)}">${tierName}</span>`,
            use_markup: true, xalign: 0, margin_start: 6, margin_bottom: 4, css_classes: ['heading'],
        }));
        for (const [skill, {word, says, from}] of Object.entries(SKILLS)) {
            const able = whoCan(skill, tier);
            if (able.length === 0)
                continue;
            const isNew = from === tier;
            const all = able.length === IN_CHESTS[tier].length;
            const line = new Gtk.Box({
                spacing: 8, css_classes: ['claude-mascots-skill'],
                tooltip_text: all ? says : `${says}. So far: ${able.map(name => PROPS[name].name).join(', ')}`,
            });
            line.append(signPicture(skill, isNew ? colour : null));
            line.append(new Gtk.Label({
                label: isNew ? `<b>${word}</b>` : word, use_markup: true, xalign: 0, hexpand: true,
            }));
            if (!all)
                line.append(new Gtk.Label({label: `${able.length} of ${IN_CHESTS[tier].length}`, css_classes: ['caption', 'dim-label']}));
            if (!isNew)
                line.opacity = 0.6;
            card.append(line);
        }
        box.append(card);
    }
    return box;
}

const hexOf = colour => `#${colour.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

// What was in a chest, in words.
function foundText({tier, isNew, back}) {
    const {name, counts} = TIERS[tier];
    return isNew ? `${name} · new${counts ? ' · counts its kills' : ''}`
        : `${name} · you have it already · ${coinsText(back)} back`;
}

/* The window in which a chest opens.
 *   next()        opens a chest: what openChest() returns
 *   canOpen()     true if there are coins for another one
 *   shown(found, early)   everyone can see now what it is, or the window was
 *                 closed before that (`early`)
 *   closed()      it is gone
 */
function chestDialog({next, canOpen, shown, closed}) {
    const area = new Gtk.DrawingArea({
        content_width: FILM.width * FILM_ZOOM,
        content_height: FILM.height * FILM_ZOOM,
        halign: Gtk.Align.CENTER,
        css_classes: ['claude-mascots-film'],
    });
    const title = new Gtk.Label({css_classes: ['title-1'], margin_top: 18});
    const words = new Gtk.Label({use_markup: true, margin_top: 4});
    const again = new Gtk.Button({
        label: `Open another · ${CHEST.price}`, css_classes: ['pill', 'suggested-action'],
    });
    const done = new Gtk.Button({label: 'Done', css_classes: ['pill']});
    const buttons = new Gtk.Box({
        spacing: 12, halign: Gtk.Align.CENTER, margin_top: 18, margin_bottom: 24,
    });
    buttons.append(again);
    buttons.append(done);
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
    for (const part of [area, title, words, buttons])
        box.append(part);
    const dialog = new Adw.Dialog({title: 'Chest', child: box, follows_content_size: true});

    let film = null;
    let began = 0;              // on the clock of the window, in seconds
    let time = 0;
    let isShown = true;
    const show = () => {
        // The room for the words and the buttons is always there, so
        // nothing jumps.
        const {name, tier} = film.found;
        title.label = isShown ? PROPS[name].name : ' ';
        words.label = isShown ? `<span foreground="${hexOf(TIERS[tier].colour)}">${foundText(film.found)}</span>`
            : 'Click to skip';
        words.opacity = isShown ? 1 : 0.5;
        buttons.opacity = isShown ? 1 : 0;
        buttons.sensitive = isShown;
        again.sensitive = isShown && canOpen();
    };
    const start = found => {
        film = makeFilm(found);
        const still = !Gtk.Settings.get_default().gtk_enable_animations;
        began = 0;
        time = still ? film.seconds : 0;
        isShown = false;
        show();
        area.queue_draw();
    };
    area.set_draw_func((_area, cr) => {
        cr.scale(FILM_ZOOM, FILM_ZOOM);
        if (film)
            drawFilm(cr, film, time);
        cr.$dispose();
    });
    area.add_tick_callback((_area, clock) => {
        const now = clock.get_frame_time() / 1e6;
        began ||= now - time;
        time = now - began;
        if (!isShown && time >= film.shows) {
            isShown = true;
            shown(film.found, false);
            show();
        }
        area.queue_draw();
        return GLib.SOURCE_CONTINUE;
    });
    const click = new Gtk.GestureClick();
    click.connect('pressed', () => {
        if (!isShown && time > SKIPS_FROM)
            began -= film.shows - time;
    });
    area.add_controller(click);

    again.connect('clicked', () => {
        const found = isShown ? next() : null;
        if (found)
            start(found);
    });
    done.connect('clicked', () => dialog.close());
    dialog.connect('closed', () => {
        if (!isShown) {
            isShown = true;
            shown(film.found, true);
        }
        closed();
    });
    dialog.start = start;
    // The coins have changed.
    dialog.refresh = () => {
        again.sensitive = isShown && canOpen();
    };
    return dialog;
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

// A switch for a setting. What more there is to say comes up when the mouse
// rests on it, so the page itself stays short.
function switchRow(settings, key, title, hint) {
    const row = new Adw.SwitchRow({title, tooltip_text: hint});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function coinsText(n) {
    return n === 1 ? '1 coin' : `${n.toLocaleString('en-US')} coins`;
}

const killsText = n => (n === 1 ? '1 kill' : `${n.toLocaleString('en-US')} kills`);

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

        // The chest, and what is in one how often.
        const chest = chestPicture();
        const purse = new Gtk.Label({xalign: 0, css_classes: ['title-3']});
        const earned = new Gtk.Label({xalign: 0, wrap: true, css_classes: ['dim-label']});
        const open = new Gtk.Button({halign: Gtk.Align.START, css_classes: ['pill', 'suggested-action']});
        const promise = new Gtk.Label({xalign: 0, wrap: true, css_classes: ['dim-label']});
        const money = new Gtk.Box({spacing: 10});
        money.append(coinPicture());
        const sums = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, valign: Gtk.Align.CENTER});
        sums.append(purse);
        sums.append(earned);
        money.append(sums);
        const right = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 10, hexpand: true});
        for (const part of [money, open, promise, chancesBar()])
            right.append(part);
        const card = new Gtk.Box({spacing: 20, css_classes: ['card', 'claude-mascots-chest']});
        card.append(chest);
        card.append(right);
        const top = new Adw.PreferencesGroup();
        top.add(card);
        page.add(top);

        // What was in a chest is saved when it is paid for. Until the film
        // shows it, the page keeps quiet about it.
        let secret = null;      // what openChest() returned, and `before`: what chests-dry was
        let dialog = null;
        const now = () => {
            const unlocked = settings.get_strv('unlocked');
            return {
                coins: coinsLeft(settings) - (secret?.back ?? 0),
                unlocked: secret?.isNew ? unlocked.filter(name => name !== secret.name) : unlocked,
                dry: secret?.before ?? settings.get_int('chests-dry'),
            };
        };
        const next = () => {
            const before = settings.get_int('chests-dry');
            const found = openChest(settings);
            if (found)
                secret = {...found, before};
            refresh();
            return found;
        };
        const canOpen = () => coinsLeft(settings) >= CHEST.price && !isComplete(settings.get_strv('unlocked'));
        open.connect('clicked', () => {
            const found = dialog ? null : next();
            if (!found)
                return;
            dialog = chestDialog({
                next, canOpen,
                shown: ({name, ...rest}, early) => {
                    secret = null;
                    refresh();
                    if (early)
                        window.add_toast(new Adw.Toast({title: `In the chest: ${PROPS[name].name} (${foundText(rest)})`}));
                },
                closed: () => {
                    dialog = null;
                    refresh();
                },
            });
            refresh();
            dialog.start(found);
            dialog.present(window);
        });

        const ladder = new Adw.PreferencesGroup({
            title: 'What a tier can do',
            description: 'Every mascot shows what Claude does: calm at rest, busy at work. Each tier adds to that.',
        });
        ladder.add(tierLadder());
        page.add(ladder);

        // The looks that can be in one, by tier: in colour if you have it.
        const inChests = new Adw.PreferencesGroup({
            title: 'In the chests',
            description: 'Hold the mouse over a look to see it at work. Grey: you do not have it yet.',
        });
        const tiers = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 14});
        const tiles = [];
        const counts = [];
        for (const [tier, {name: tierName, colour}] of Object.entries(TIERS)) {
            const grid = tileGrid();
            // (Some looks are wider. Each column is as wide as it needs to be.)
            if (IN_CHESTS[tier].some(look => canvasSize({prop: look}).width > ROOM)) {
                grid.homogeneous = false;
                grid.halign = Gtk.Align.START;
            }
            for (const name of IN_CHESTS[tier]) {
                const tile = this._chestLook(settings, window, name);
                addTile(grid, tile);
                tiles.push(tile);
            }
            const count = new Gtk.Label({use_markup: true, xalign: 0, css_classes: ['heading']});
            counts.push(({unlocked}) => {
                const all = IN_CHESTS[tier];
                count.label = `<span foreground="${hexOf(colour)}">${tierName}</span>` +
                    `  <span alpha="55%">${all.filter(name => unlocked.includes(name)).length} of ${all.length}</span>`;
            });
            const part = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6});
            part.append(count);
            part.append(grid);
            tiers.append(part);
        }
        inChests.add(tiers);
        page.add(inChests);

        const free = new Adw.PreferencesGroup({
            title: 'Free looks',
            description: 'A new mascot wears one of the looks you have. ' +
                'To choose the look of a mascot, right-click it.',
        });
        const freeGrid = tileGrid();
        for (const name of Object.keys(PROPS).filter(look => isOwned(look)))
            addTile(freeGrid, lookTile(name));
        free.add(freeGrid);
        page.add(free);
        page.add(this._kingsGroup(settings, window));
        page.add(this._folderLooksGroup(settings, window));
        page.add(this._folderColorsGroup(settings, window));

        const refresh = () => {
            const state = now();
            const {coins, unlocked, dry} = state;
            const complete = isComplete(unlocked);
            const enough = coins >= CHEST.price;
            purse.label = `You have ${coinsText(coins)}`;
            earned.label = `${coinsEarned().toLocaleString('en-US')} collected in all. Messages to Claude earn them, money never does.`;
            chest.setOpen(enough && !complete);
            open.label = complete ? 'You have every look' : `Open a chest · ${CHEST.price}`;
            open.sensitive = enough && !complete && !dialog;
            const sure = CHEST.sure - dry;
            promise.label = complete ? 'There is nothing left to find in the chests.'
                : (enough ? '' : `${coinsText(CHEST.price - coins)} more to go. `) +
                    (sure === 1 ? 'The next chest is sure to hold a legendary look.'
                        : `A legendary look is sure within the next ${sure} chests.`);
            tiles.forEach(tile => tile.refresh(state));
            counts.forEach(show => show(state));
            dialog?.refresh();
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
        const ids = ['unlocked', 'coins-spent', 'chests-dry', 'kills'].map(key =>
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

        const coming = new Adw.PreferencesGroup({title: 'New mascot'});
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

        page.add(this._goingGroup(settings, window));
        page.add(this._longChatsGroup(settings));
        return page;
    }

    // What happens when a window is closed. What belongs to a switch is only
    // there while that switch is on.
    _goingGroup(settings, window) {
        const group = new Adw.PreferencesGroup({title: 'Closed window'});
        group.add(switchRow(settings, 'explode', 'Burst with blood',
            'Off: the mascot just shrinks away'));
        const fate = switchRow(settings, 'fate', 'Turn to dust',
            'When no other mascot is there to kill it');
        const graves = switchRow(settings, 'graves', 'Graves',
            'They stay in the bar until you log out');
        const weather = switchRow(settings, 'weather', 'Weather over the graves',
            `Fog from ${WEATHER.fogFrom} graves on, rain from ${WEATHER.rainFrom}`);

        // How see-through the weather is over the rest of the bar.
        const scale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 100, 5);
        scale.draw_value = true;
        scale.value_pos = Gtk.PositionType.LEFT;
        scale.set_format_value_func((_scale, value) => `${Math.round(value)} %`);
        scale.valign = Gtk.Align.CENTER;
        scale.set_size_request(220, -1);
        settings.bind('weather-transparency', scale.get_adjustment(), 'value',
            Gio.SettingsBindFlags.DEFAULT);
        const through = new Adw.ActionRow({
            title: 'Weather transparency',
            tooltip_text: 'Behind the clock and the buttons',
        });
        through.add_suffix(scale);

        for (const row of [fate, graves, weather, through])
            group.add(row);

        const show = () => {
            const bursts = settings.get_boolean('explode');
            const buries = bursts && settings.get_boolean('graves');
            fate.visible = graves.visible = bursts;
            weather.visible = buries;
            through.visible = buries && settings.get_boolean('weather');
        };
        show();
        const ids = ['explode', 'graves', 'weather'].map(key =>
            settings.connect(`changed::${key}`, show));
        window.connect('close-request', () => {
            ids.forEach(id => settings.disconnect(id));
            return false;
        });
        return group;
    }

    _longChatsGroup(settings) {
        const group = new Adw.PreferencesGroup({title: 'Long chats'});
        group.add(switchRow(settings, 'chains', 'Ball and chain',
            'A mascot with a long chat drags them, and walks slower'));

        // From how long a chat on, in thousands of tokens.
        for (const [key, title] of [
            ['chain-from', 'Chain from (thousand tokens)'],
            ['ball-from', 'Ball from (thousand tokens)'],
        ]) {
            const row = new Adw.SpinRow({
                title,
                adjustment: new Gtk.Adjustment({
                    lower: 1, upper: 2000, step_increment: 10, page_increment: 100,
                }),
            });
            settings.bind(key, row.adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);
            settings.bind('chains', row, 'visible', Gio.SettingsBindFlags.GET);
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
        const group = new Adw.PreferencesGroup({title: 'Top bar'});
        group.add(switchRow(settings, 'per-chat', 'One mascot per chat',
            'Good for the Claude app. Off: one per window'));
        group.add(switchRow(settings, 'king', 'King and helpers',
            'A chat with others or agents at work wears a crown, and each of them has a mascot of its own'));
        const names = switchRow(settings, 'agent-names', 'Names next to agents',
            'One word of the job, so you see who is who');
        settings.bind('king', names, 'visible', Gio.SettingsBindFlags.GET);
        group.add(names);
        page.add(group);

        const windows = new Adw.PreferencesGroup({title: 'Windows'});
        windows.add(switchRow(settings, 'window-tint', 'Tint in the chat’s colour',
            'The colour you set with /color'));
        windows.add(switchRow(settings, 'title-bar', 'Mascot and usage in the title bar',
            'Your 5-hour and weekly limits'));
        page.add(windows);

        return page;
    }

    // The folders whose chats begin with a colour.
    _folderColorsGroup(settings, window) {
        const group = new Adw.PreferencesGroup({
            title: 'Colours for folders',
            description: 'A chat that begins in one of these folders, or in one inside ' +
                'it, has this colour from the start, as if you had typed /color. ' +
                'A colour you choose in the chat yourself counts more.',
        });
        const change = edit => {
            const colors = folderColors(settings);
            edit(colors);
            settings.set_value('folder-colors', new GLib.Variant('a{ss}', colors));
        };

        const add = new Gtk.Button({
            icon_name: 'list-add-symbolic',
            tooltip_text: 'Add a folder',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
        });
        add.connect('clicked', () => {
            const dialog = new Gtk.FileDialog({title: 'A colour for the chats in this folder'});
            dialog.select_folder(window, null, (_dialog, result) => {
                try {
                    const folder = dialog.select_folder_finish(result).get_path();
                    if (folder)
                        change(colors => (colors[folder] ??= Object.keys(CHAT_COLORS)[0]));
                } catch {
                    // cancelled
                }
            });
        });
        group.set_header_suffix(add);

        const home = GLib.get_home_dir();
        let rows = [];
        const show = () => {
            rows.forEach(row => group.remove(row));
            rows = [];
            const colors = folderColors(settings);
            for (const folder of Object.keys(colors).sort()) {
                const row = new Adw.ActionRow({
                    title: folder.startsWith(`${home}/`)
                        ? `~${folder.slice(home.length)}` : folder,
                    use_markup: false,
                });
                const dots = new Gtk.Box({valign: Gtk.Align.CENTER});
                let first = null;
                for (const [name, rgb] of Object.entries(CHAT_COLORS)) {
                    const dot = new Gtk.ToggleButton({
                        child: colorDot(rgb),
                        tooltip_text: name,
                        active: colors[folder] === name,
                        css_classes: ['flat', 'claude-mascots-color'],
                    });
                    if (first)
                        dot.set_group(first);
                    first ??= dot;
                    dot.connect('toggled', () => {
                        if (dot.active && folderColors(settings)[folder] !== name)
                            change(all => (all[folder] = name));
                    });
                    dots.append(dot);
                }
                row.add_suffix(dots);

                const remove = new Gtk.Button({
                    icon_name: 'user-trash-symbolic',
                    tooltip_text: 'Chats in this folder begin without a colour again',
                    valign: Gtk.Align.CENTER,
                    css_classes: ['flat'],
                });
                remove.connect('clicked', () => change(all => delete all[folder]));
                row.add_suffix(remove);
                group.add(row);
                rows.push(row);
            }
            if (rows.length === 0) {
                const none = new Adw.ActionRow({title: 'No folder has a colour yet'});
                group.add(none);
                rows.push(none);
            }
        };
        show();

        // (Not while a button in a row is still busy with the click.)
        let soon = 0;
        const id = settings.connect('changed::folder-colors', () => {
            soon ||= GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                soon = 0;
                show();
                return GLib.SOURCE_REMOVE;
            });
        });
        window.connect('close-request', () => {
            settings.disconnect(id);
            if (soon)
                GLib.source_remove(soon);
            return false;
        });
        return group;
    }

    // Which king a chat with others, or with agents, at work becomes. Each
    // tile shows him with one of his people.
    _kingsGroup(settings, window) {
        const group = new Adw.PreferencesGroup({
            title: 'The king',
            description: 'What a chat wears while it has agents at work. All who work for him, ' +
                'and his place in the title bar, go with it. To change one king only, right-click him.',
        });
        const grid = tileGrid();
        const buttons = new Map();
        for (const name of KINGS) {
            const inside = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6});
            const pictures = new Gtk.Box({spacing: 4, halign: Gtk.Align.CENTER});
            pictures.append(lookPicture(name));
            pictures.append(lookPicture(COURTS[name][0] ?? 'sword'));
            inside.append(pictures);
            inside.append(new Gtk.Label({label: PROPS[name].name}));
            const button = new Gtk.ToggleButton({
                child: inside,
                halign: Gtk.Align.CENTER,
                css_classes: ['flat', 'claude-mascots-choice'],
            });
            const [first] = buttons.values();
            if (first)
                button.set_group(first);
            button.connect('toggled', () => {
                if (button.active && settings.get_string('king-look') !== name)
                    settings.set_string('king-look', name);
            });
            buttons.set(name, button);
            addTile(grid, button);
        }
        const show = () => buttons.get(settings.get_string('king-look'))?.set_active(true);
        show();
        group.add(grid);

        const id = settings.connect('changed::king-look', show);
        window.connect('close-request', () => {
            settings.disconnect(id);
            return false;
        });
        settings.bind('king', group, 'visible', Gio.SettingsBindFlags.GET);
        return group;
    }

    // The folders that keep a look of their own. They are added in the menu
    // of a mascot; here they can be seen and taken away again.
    _folderLooksGroup(settings, window) {
        const group = new Adw.PreferencesGroup({
            title: 'Looks for folders',
            description: 'A Claude you start in one of these folders always ' +
                'wears this look, and no other mascot gets it. To add a folder, ' +
                'right-click the mascot of a Claude there and switch on ' +
                '“Keep look for …”.',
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

    /* A look that can be in a chest. A click on it says more, and only there
     * it can be bought without a chest: the chests are the way to the looks.
     * tile.refresh({coins, unlocked}) brings it up to date.
     */
    _chestLook(settings, window, name) {
        const {name: tierName, colour, price} = tierOf(name);
        const line = new Gtk.DrawingArea({content_height: 2, margin_start: 4, margin_end: 4});
        line.set_draw_func((_area, cr) => {
            cr.setSourceRGB(...colour);
            cr.paint();
            cr.$dispose();
        });
        const tile = lookTile(name, countsKills(name) ? new Gtk.Label({css_classes: ['caption', 'dim-label']}) : null);
        const kills = countsKills(name) ? tile.get_last_child() : null;
        tile.insert_child_after(line, tile.picture);
        const button = new Gtk.MenuButton({
            child: tile,
            always_show_arrow: false,
            halign: Gtk.Align.CENTER,
            valign: Gtk.Align.START,
            css_classes: ['flat'],
        });
        button.get_first_child().add_css_class('claude-mascots-look');

        const words = new Gtk.Label({wrap: true, max_width_chars: 30, justify: Gtk.Justification.CENTER});
        const buy = new Gtk.Button({
            label: `Buy directly · ${price.toLocaleString('en-US')}`, halign: Gtk.Align.CENTER, css_classes: ['small'],
        });
        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL, spacing: 8,
            margin_top: 8, margin_bottom: 8, margin_start: 8, margin_end: 8,
        });
        box.append(new Gtk.Label({label: PROPS[name].name, css_classes: ['heading']}));
        box.append(words);
        box.append(buy);
        const popover = new Gtk.Popover({child: box});
        button.popover = popover;
        buy.connect('clicked', () => {
            popover.popdown();
            if (buyLook(settings, name)) {
                window.add_toast(new Adw.Toast({
                    title: `${PROPS[name].name} is yours. Right-click a mascot to wear it.`,
                }));
            }
        });

        button.refresh = ({coins, unlocked}) => {
            const isMine = unlocked.includes(name);
            const killed = killsOf(settings, name);
            tile.picture.setMissing(!isMine);
            if (isMine)
                button.get_first_child().remove_css_class('missing');
            else
                button.get_first_child().add_css_class('missing');
            if (kills)
                kills.label = isMine ? killsText(killed) : ' ';
            buy.visible = !isMine;
            buy.sensitive = coins >= price;
            words.label = isMine
                ? `${tierName}. It is yours: right-click a mascot to wear it.`
                : `${tierName}. You find it in a chest.` +
                    (coins >= price ? '' : `\nTo buy it directly, ${coinsText(price - coins)} are missing.`);
        };
        return button;
    }
}
