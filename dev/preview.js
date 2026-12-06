/* Draws every design in every pose into one big picture, so the pixel art in
 * sprites.js can be checked without the top bar.
 *
 *   gjs -m dev/preview.js [FILE.png]      (default: docs/props.png)
 *
 * One row per prop, one column per pose. After the poses come the sparkle
 * and the prop with its accent in other colours (like a chat colour).
 */
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';

import {FRAMES, PROPS, canvasSize, drawSprite, twinkles} from '../claude-mascots@tom.local/sprites.js';

const ZOOM = 5;
const PAD = 14;
const LABEL_WIDTH = 120;
const BAR = [0.075, 0.075, 0.075];              // the colour of the top bar
const COLORS = {body: [0.851, 0.467, 0.341], eye: [0.13, 0.09, 0.07]};

const here = GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0]);
const out = System.programArgs[0] ?? GLib.build_filenamev([here, '..', 'docs', 'props.png']);

const designs = Object.keys(PROPS).map(prop => ({prop, accent: null}));

const poses = Object.keys(FRAMES).map(frame => ({frame, lift: 0}));
poses.push({frame: 'armsUp', lift: 5, label: 'hop'});
poses.push({frame: 'workA', lift: 0, twinkle: true, label: 'sparkle'});
poses.push({frame: 'stand', lift: 0, accent: [0.90, 0.28, 0.30], label: 'red'});
poses.push({frame: 'stand', lift: 0, accent: [0.36, 0.72, 0.38], label: 'green'});
poses.push({frame: 'stand', lift: 0, accent: [0.31, 0.56, 0.97], label: 'blue'});
poses.push({frame: 'stand', lift: 0, accent: [0.95, 0.80, 0.25], label: 'yellow'});

const widest = Math.max(...designs.map(d => canvasSize(d).width)) * ZOOM;
const tall = canvasSize(designs[0]).height * ZOOM;
const colWidth = widest + PAD;
const rowHeight = tall + PAD;
const header = 30;

const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32,
    LABEL_WIDTH + poses.length * colWidth + PAD,
    header + designs.length * rowHeight + PAD);
const cr = new Cairo.Context(surface);

cr.setSourceRGB(...BAR);
cr.paint();

cr.selectFontFace('sans-serif', Cairo.FontSlant.NORMAL, Cairo.FontWeight.NORMAL);
cr.setFontSize(14);
cr.setSourceRGB(0.75, 0.75, 0.75);
poses.forEach((pose, i) => {
    cr.moveTo(LABEL_WIDTH + i * colWidth, 20);
    cr.showText(pose.label ?? pose.frame);
});

designs.forEach((design, d) => {
    const y = header + d * rowHeight;
    const size = canvasSize(design);

    cr.setSourceRGB(0.75, 0.75, 0.75);
    cr.moveTo(PAD, y + tall / 2 + 5);
    cr.showText(design.prop);

    poses.forEach((pose, i) => {
        if (pose.twinkle && !twinkles(design))
            return;
        cr.save();
        cr.translate(LABEL_WIDTH + i * colWidth, y);
        cr.rectangle(0, 0, size.width * ZOOM, size.height * ZOOM);
        cr.clip();
        // A slightly lighter box shows where the edge of the drawing is.
        cr.setSourceRGB(0.11, 0.11, 0.11);
        cr.paint();
        drawSprite(cr, size.width * ZOOM, size.height * ZOOM, pose, COLORS,
            {...design, accent: pose.accent ?? null});
        cr.restore();
    });
});

cr.$dispose();
surface.writeToPNG(out);
print(out);
