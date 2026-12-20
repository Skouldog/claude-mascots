// SPDX-License-Identifier: GPL-3.0-or-later

/* The tint of a window with a Claude in it: the whole window takes a soft
 * shade of the chat's colour (/color), title bar and all, so that several
 * Claude windows are easy to tell apart.
 *
 * It is painted by GNOME Shell, on top of what the window draws itself: a
 * terminal cannot tint its own window. Only the dark parts of the picture
 * are tinted, so the background takes the colour and the text stays as
 * bright and as sharp as it was. It is made for dark windows: in a light
 * one there is little that is dark, and little to see of the tint.
 */
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

// The colours Claude Code itself draws a chat's lines in (red, green, blue).
export const TINTS = {
    red: [0.863, 0.149, 0.149],
    orange: [0.918, 0.345, 0.047],
    yellow: [0.792, 0.541, 0.016],
    green: [0.086, 0.639, 0.290],
    cyan: [0.031, 0.569, 0.698],
    blue: [0.145, 0.388, 0.922],
    purple: [0.576, 0.200, 0.918],
    pink: [0.859, 0.153, 0.467],
};

// Is this the name of a colour a chat can have?
export function isTint(name) {
    return typeof name === 'string' && Object.hasOwn(TINTS, name);
}

const NAME = 'claude-mascots-tint';
const STRENGTH = 0.5;       // how much of the tint the darkest parts take

// Older GNOME Shells have this list in Shell, newer ones in Cogl.
const FRAGMENT = (Shell.SnippetHook ?? Cogl.SnippetHook).FRAGMENT;

const DECLARATIONS = 'uniform vec3 tint;\nuniform float amount;';

/* For every pixel of the window: how dark is it? The darker, the more of
 * the tint it takes; from half as bright as white on, none at all. (A pixel
 * that is partly see-through comes with its colours already multiplied by
 * how solid it is, so that is taken out first and put back at the end.) */
const CODE = `
float solid = max(cogl_color_out.a, 0.0001);
vec3 colour = cogl_color_out.rgb / solid;
float brightness = dot(colour, vec3(0.299, 0.587, 0.114));
float share = (1.0 - smoothstep(0.10, 0.50, brightness)) * amount;
colour = mix(colour, colour * 0.6 + tint * 0.25, share);
cogl_color_out.rgb = colour * solid;`;

const Tint = GObject.registerClass(
class Tint extends Shell.GLSLEffect {
    _init(params) {
        super._init(params);
        this._tint = this.get_uniform_location('tint');
        this._amount = this.get_uniform_location('amount');
        this.set_uniform_float(this._amount, 1, [STRENGTH]);
    }

    vfunc_build_pipeline() {
        this.add_glsl_snippet(FRAGMENT, DECLARATIONS, CODE, false);
    }

    setColour(name) {
        if (name === this._name)
            return;
        this._name = name;
        this.set_uniform_float(this._tint, 3, TINTS[name]);
        this.queue_repaint();
    }
});

/* Gives a window (its actor) the tint of the chat colour `name`, or takes
 * the tint off it again if that is not one of the colours above. */
export function tintWindow(actor, name) {
    const tint = actor.get_effect(NAME);
    if (!isTint(name)) {
        if (tint)
            actor.remove_effect(tint);
    } else if (tint) {
        tint.setColour(name);
    } else {
        const fresh = new Tint();
        actor.add_effect_with_name(NAME, fresh);
        fresh.setColour(name);
    }
}
