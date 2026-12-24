// SPDX-License-Identifier: GPL-3.0-or-later

/* What is to be seen of the people of the shadow king besides themselves (they
 * are mascots, see extension.js): his ravens in the air and on the branch, the
 * branch, one who is just arising and one who is just being crushed. flow.js
 * says what happens when.
 *
 * Every raven and every scene is a small picture of its own, so only that is
 * painted anew. All places are in pixels of a 100 % screen, from the top left
 * corner of the bar.
 */
import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {BRANCH, branchTop, drawBranch, seats} from './branch.js';
import {CHANGE, drawChange, makeChange} from './change.js';
import {CRUSH, drawCrush, makeCrush} from './crush.js';
import {SHADOW_BIRD, birdSits} from './ravens.js';
import {ravenStep} from './royal.js';
import {BODY} from './sprites.js';
import {drawWing, planWing, wingAt} from './wing.js';

const TICK = 0.11;              // seconds between two steps
// The picture of a raven: so much of it is behind the middle of its body (its
// smoke), and so much in front of it.
const BEHIND = 46;
const AHEAD = 16;
// It sits this far from the top of its picture to its feet, and to the left.
const SITS = [7, 10];
const PERCH = [9, 9];           // what can be clicked, to each side of its feet
const NAME_AT = 9;              // where its name begins, from its feet
const BRANCH_ROOM = 10;         // room at each end of the picture of the branch
const COUNT_PAD = 8;            // room around the number of them all,
const APART = 6;                // and between the branch and whoever is next

// What a click on a raven on the branch goes to. It stands for a finished
// chat, like a mascot does (see `sessions` and so on there).
export const Perch = GObject.registerClass(
class Perch extends St.Button {
    _init(raven, px) {
        super._init({
            style_class: 'claude-mascot',
            can_focus: false,
            track_hover: true,
            button_mask: St.ButtonMask.ONE | St.ButtonMask.THREE,
        });
        this.raven = raven;
        this.sessions = [];
        this.tag = null;        // its name, see _setTag in extension.js
        this.tagText = '';
        this.tagMark = '';
        this.tagRoom = 0;
        this.pixelWidth = BRANCH.raven * px;
    }
});

export class ShadowStage {
    /* layer   what the mascots are in
     * px      how big a pixel is
     * gap     the room between a raven and its name
     */
    constructor(layer, px, gap) {
        this._layer = layer;
        this._px = px;
        this._gap = gap;
        this._birds = new Map();        // a raven, or a man who still is one -> its picture
        this._scenes = new Set();
        this._reach = [0, 0];           // how far the branch has grown, and
        this._grows = false;            // whether it does right now
        this.perches = new Map();       // raven -> its Perch
        this.count = null;              // the number of them, if they are many
        this.edge = null;               // where the branch comes out of
        this._ravens = [];              // who sits on it, the first one next to
        this._seats = seats(0, []);     // the edge, and where
        this._tops = [];
        this._left = 0;
        this._top = 0;
        this._height = 0;

        this._branch = this._picture(1, (cr, dot) => {
            const right = this._branch.reach + BRANCH_ROOM;
            drawBranch((colour, x, y, w, h, alpha) => dot(colour, right + x, this._top + y, w, h, alpha), this._reach);
        });
        this._branch.reach = 0;
        this._branch.hide();
        layer.insert_child_at_index(this._branch, 0);
        // In front of all mascots: scenes, and over them the ravens.
        this._front = new St.Widget({layout_manager: new Clutter.FixedLayout(), width: 0, height: 0});
        this._sky = new St.Widget({layout_manager: new Clutter.FixedLayout(), width: 0, height: 0});
        layer.add_child(this._front);
        layer.add_child(this._sky);
    }

    // `paint(cr, dot)`: dot(colour, x, y, w, h, alpha) paints one square.
    _picture(width, paint) {
        const area = new St.DrawingArea({reactive: false});
        area.connect('repaint', () => {
            const cr = area.get_context();
            cr.setAntialias(Cairo.Antialias.NONE);
            const px = this._px;
            paint(cr, (colour, x, y, w = 1, h = 1, alpha = 1) => {
                if (alpha <= 0 || y + h <= 0)
                    return;
                cr.setSourceRGBA(...colour, Math.min(1, alpha));
                cr.rectangle(Math.round(x) * px, Math.round(y) * px, w * px, h * px);
                cr.fill();
            });
            cr.$dispose();
        });
        area.wide = width;
        area.set_size(width * this._px, Math.max(1, this._height * this._px));
        return area;
    }

    // ---- the branch -----------------------------------------------------------

    /* Who sits where, once it is known how much room their names have.
     *   ravens   the first one is next to the edge
     *   number   the number of them, as it is written there (a label), if they
     *            are too many for names
     */
    arrange(ravens, number) {
        const px = this._px;
        this._seats = seats(ravens.length, ravens.map(raven => (this.perches.get(raven)?.tagRoom ?? 0) / px));
        const {list, reach} = this._seats;
        this._tops = list.map(({x, limb}) => branchTop(x, limb, reach[limb]));
        this._ravens = [...ravens];
        this.count = number;
    }

    // Are they so many that they have no names?
    static crowded(ravens) {
        return ravens.length > BRANCH.row;
    }

    // How much room it takes in the corner.
    get width() {
        const {width} = this._seats;
        const number = this.count ? Math.ceil(this.count.width / this._px) + COUNT_PAD : 0;
        return width ? width + number + APART : 0;
    }

    // Where the feet of this raven are, when it is there.
    seat(raven) {
        const i = this._ravens.indexOf(raven);
        return i < 0 || this.edge === null ? [raven.x, raven.y] : [this.edge + this._seats.list[i].x, this._top + this._tops[i]];
    }

    /* Where the bar is on the screen.
     *   left     from the layer to the left end of the bar, in real pixels
     *   edge     where the branch comes out of: the first icon of the tray
     *   top      where the pictures of the mascots begin
     *   height   how high the bar is
     */
    settle({left, edge, top, height}, flow) {
        // (The branch moves along with the edge, and all who sit on it.)
        const known = this.edge !== null;
        const moved = known ? [edge - this.edge, top - this._top] : [0, 0];
        if (height !== this._height) {
            this._height = height;
            for (const area of [this._branch, ...this._birds.values(), ...this._scenes])
                area.height = height * this._px;
        }
        Object.assign(this, {_left: left, edge, _top: top});
        for (const raven of flow.branch.filter(one => one.at === 'branch'))
            [raven.x, raven.y] = known ? [raven.x + moved[0], raven.y + moved[1]] : this.seat(raven);
        this.place();
    }

    // Puts everything where it is now.
    place() {
        const px = this._px;
        if (this.edge === null)
            return;
        this._branch.translation_x = this._left + (this.edge - this._branch.reach - BRANCH_ROOM) * px;
        for (const scene of this._scenes)
            scene.translation_x = this._left + (Math.round(scene.at()) - scene.room) * px;
        const many = ShadowStage.crowded(this._ravens);
        for (const [raven, perch] of this.perches) {
            const i = this._ravens.indexOf(raven);
            perch.visible = i >= 0;
            if (i < 0)
                continue;
            const {x, limb} = this._seats.list[i];
            // (Of many, some sit above the others.)
            const [from, to] = !many ? [0, this._height] : limb ? [0, 14] : [14, this._height];
            perch.set_size((many ? BRANCH.close : PERCH[0] + PERCH[1]) * px, (to - from) * px);
            perch.translation_x = this._left + (this.edge + x - PERCH[0]) * px;
            perch.translation_y = from * px;
            if (perch.tag) {
                perch.tag.translation_x = this._left + (this.edge + x + NAME_AT) * px + this._gap;
                perch.tag.translation_y = Math.round((this._height * px - perch.tag.height) / 2);
            }
        }
        if (this.count) {
            this.count.translation_x = this._left + (this.edge - this._seats.width) * px - this.count.width - COUNT_PAD / 2 * px;
            this.count.translation_y = Math.round((this._height * px - this.count.height) / 2);
        }
    }

    _grow(seconds, atOnce) {
        const wants = this._seats.reach;
        this._grows = wants.some((reach, limb) => reach !== this._reach[limb]);
        if (!this._grows)
            return;
        this._reach = this._reach.map((reach, limb) => {
            const off = wants[limb] - reach;
            const step = Math.max(60, Math.abs(off) * 5) * seconds;
            return atOnce || Math.abs(off) <= step ? wants[limb] : reach + Math.sign(off) * step;
        });
        this._branch.reach = Math.ceil(Math.max(...this._reach));
        this._branch.visible = this._branch.reach > 0;
        this._branch.set_size((this._branch.reach + 2 * BRANCH_ROOM) * this._px, Math.max(1, this._height * this._px));
        this._branch.queue_repaint();
    }

    // ---- scenes -----------------------------------------------------------------

    // The raven that is down turns into him. `at()`: where his body begins.
    turns(man, design, now, at) {
        const change = makeChange(SHADOW_BIRD, design, man.wing.way);
        this._play(man, now, CHANGE.seconds, CHANGE.room, at,
            (cr, left, top, t) => drawChange(cr, change, left, top, this._px, t));
    }

    /* The vines crush him.
     *   pose     how he stands
     *   gore     how many they have killed before
     *   bursts   false: he does not burst
     *   time     how he counts his steps
     */
    dies({design, pose, gore, bursts, time}, now, x) {
        const crush = makeCrush(design, pose, gore, bursts);
        this._play(null, now, CRUSH.seconds, CRUSH.room, () => x,
            (cr, left, top, t) => drawCrush(cr, crush, left, top, this._px, t, time + Math.floor(t / TICK)));
    }

    _play(man, now, seconds, room, at, paint) {
        const px = this._px;
        const scene = this._picture(BODY.width + 2 * room, cr => paint(cr, room * px, this._top * px, (this._now ?? now) - now));
        Object.assign(scene, {man, room, at, ends: now + seconds});
        this._front.add_child(scene);
        this._scenes.add(scene);
    }

    // Nothing more of him arising: something else has become of him.
    stop(man) {
        for (const scene of [...this._scenes].filter(one => one.man === man)) {
            this._scenes.delete(scene);
            scene.destroy();
        }
    }

    // ---- the ravens ---------------------------------------------------------------

    _paintRaven(raven, dot) {
        const {bird} = this._birds.get(raven);
        const put = (colour, x, y, ...rest) => dot(colour, x - bird.from, y, ...rest);
        if (bird.wing) {
            drawWing(put, bird.wing, bird.t);
            return;
        }
        birdSits(put, SHADOW_BIRD, bird.x - SITS[0], bird.y - SITS[1], ravenStep(bird.time) === 1, bird.time * TICK, 9, bird.base);
    }

    // Shows a raven: `bird` is how it is seen right now, and `key` tells
    // whether that is another picture than before.
    _showRaven(raven, bird, key) {
        let area = this._birds.get(raven);
        if (!area) {
            area = this._picture(BEHIND + AHEAD, (cr, dot) => this._paintRaven(raven, dot));
            this._birds.set(raven, area);
            this._sky.add_child(area);
        }
        // (Its smoke is behind it.)
        bird.from = Math.round(bird.x) - ((bird.wing?.way ?? 1) > 0 ? BEHIND : AHEAD);
        area.bird = bird;
        area.translation_x = this._left + bird.from * this._px;
        if (area.key !== key) {
            area.key = key;
            area.queue_repaint();
        }
    }

    _hideRaven(raven) {
        this._birds.get(raven)?.destroy();
        this._birds.delete(raven);
    }

    // ---- what is seen right now ------------------------------------------------------

    // Shows what the flow has come to. `tick` counts the steps of all that
    // moves by itself.
    show(flow, tick, atOnce = false) {
        const {now} = flow;
        const seconds = Math.min(0.1, Math.max(0, now - (this._now ?? now)));
        this._now = now;
        // (Mascots that came later must not be in front of the ravens.)
        if (this._layer.get_last_child() !== this._sky) {
            this._layer.set_child_above_sibling(this._front, null);
            this._layer.set_child_above_sibling(this._sky, null);
        }
        // (It was not looked at for a while when it begins to grow. And ravens
        // that sit there already have not come right now: it is there.)
        const sits = this._reach.every(reach => !reach) && flow.branch.some(raven => raven.at === 'branch');
        this._grow(this._grows ? seconds : Math.min(seconds, 1 / 60), atOnce || sits);

        const seen = new Set();
        const flies = (one, wing, t) => {
            if (t < 0 || t >= wing.lands)
                return;
            seen.add(one);
            const [x] = wingAt(wing, t);
            this._showRaven(one, {x, wing, t}, now);
        };
        for (const raven of flow.ravens.values()) {
            if (raven.at === 'air') {
                flies(raven, raven.wing, now - raven.leaves);
            } else if (raven.at === 'branch') {
                seen.add(raven);
                const base = raven.lord?.colour ?? null;
                if (raven.hops) {
                    const spot = [raven.x, raven.y - 1];
                    const wing = {...planWing(SHADOW_BIRD, spot, [raven.x + 1, raven.y - 1], 'moves', {base}), lands: 99, to: spot};
                    this._showRaven(raven, {x: raven.x, wing, t: 0.01 + now % 0.4}, now);
                } else {
                    const time = tick + raven.time;
                    this._showRaven(raven, {x: Math.round(raven.x), y: Math.round(raven.y), time, base}, `${time}/${raven.y}`);
                }
            }
        }
        for (const man of flow.men) {
            if (man.state === 'called' && man.wing)
                flies(man, man.wing, now - man.leaves);
        }
        for (const one of [...this._birds.keys()]) {
            if (!seen.has(one))
                this._hideRaven(one);
        }

        for (const scene of [...this._scenes]) {
            if (now >= scene.ends) {
                this._scenes.delete(scene);
                scene.destroy();
            } else {
                scene.queue_repaint();
            }
        }
        this.place();
    }

    // Is anything here still moving that the flow is done with?
    get busy() {
        return this._scenes.size > 0 || this._seats.reach.some((reach, limb) => reach !== this._reach[limb]);
    }

    destroy() {
        for (const perch of this.perches.values()) {
            perch.tag?.destroy();
            perch.destroy();
        }
        this.perches.clear();
        this.count?.destroy();
        for (const actor of [this._branch, this._front, this._sky])
            actor.destroy();
        this._birds.clear();
        this._scenes.clear();
    }
}
