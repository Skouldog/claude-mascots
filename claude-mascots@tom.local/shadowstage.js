// SPDX-License-Identifier: GPL-3.0-or-later

/* What is to be seen of the people of the kings besides themselves (they are
 * mascots, see extension.js): what flies to them and what is left of them, the
 * place where that waits, one who is just arising and one who just dies.
 * flow.js says what happens when, and ways.js how it looks with each king. (For
 * the shadow king those are ravens and a branch. What the others have instead is
 * called a raven in here, too.)
 *
 * Every raven and every scene is a small picture of its own, so only that is
 * painted anew. All places are in pixels of a 100 % screen, from the top left
 * corner of the bar.
 */
import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {CHANGE, drawChange, makeChange} from './change.js';
import {CRUSH, drawCrush, makeCrush} from './crush.js';
import {withoutBlood} from './gore.js';
import {within} from './painter.js';
import {SHADOW_BIRD, birdSits} from './ravens.js';
import {ravenStep} from './royal.js';
import {Sketch} from './sketch.js';
import {BLOOD_FULL, BODY} from './sprites.js';
import {wayFor} from './ways.js';
import {drawWing, planWing, wingAt} from './wing.js';

const TICK = 0.11;              // seconds between two steps
// The picture of a raven: so much of it is behind the middle of its body (its
// smoke), and so much in front of it.
const BEHIND = 46;
const AHEAD = 16;
// It sits this far from the top of its picture to its feet, and to the left.
const SITS = [7, 10];
const ROOM = 24;                // a place is at most so much longer than all who
                                // are there are wide
const COUNT_PAD = 8;            // room around the number of them all,
const APART = 6;                // and between a place and whoever is next
const LANDS = 1;                // seconds: a sign has just come, and still moves
const WIDER = 48;               // pictures get wider or narrower in such steps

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
        this.pixelWidth = wayFor(raven.lord).place.wide * px;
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
        this._places = new Map();       // a way (see ways.js) -> the place where its
                                        // ravens wait: see _newPlace
        this.perches = new Map();       // raven -> its Perch
        this.width = 0;                 // how much room all of it takes in the corner
        this.edge = null;               // where the first place comes out of
        this.bloody = true;             // false: no blood is to be seen
        this._left = 0;
        this._top = 0;
        this._height = 0;

        // In front of all mascots: scenes, and over them the ravens.
        this._front = new St.Widget({layout_manager: new Clutter.FixedLayout(), width: 0, height: 0});
        this._sky = new St.Widget({layout_manager: new Clutter.FixedLayout(), width: 0, height: 0});
        layer.add_child(this._front);
        layer.add_child(this._sky);
    }

    // A picture that is painted anew each time. `paint(cr, dot)`:
    // dot(colour, x, y, w, h, alpha) paints one square.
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

    // A picture that is only painted anew if it looks different (see sketch.js),
    // and that is as wide as it has to be.
    _drawing() {
        const area = new St.DrawingArea({reactive: false, visible: false});
        Object.assign(area, {sketch: new Sketch(), from: 0, to: 0, at: 0, top: 0});
        area.connect('repaint', () => {
            const cr = area.get_context();
            cr.setAntialias(Cairo.Antialias.NONE);
            area.sketch.paint(cr, this._px, -area.from * this._px, area.top * this._px);
            cr.$dispose();
        });
        return area;
    }

    // Can anybody see it? Not while a window covers the bar. Then nothing is
    // painted until the bar is back.
    get _isSeen() {
        return this._layer.mapped;
    }

    // What it shows now: `draw(dot)`, with x measured from `at`, and y from `top`.
    _draw(area, draw, at, top = this._top) {
        const {sketch} = area;
        sketch.draw(dot => (this.bloody ? draw(dot) : withoutBlood(() => draw(dot))));
        area.visible = sketch.from < sketch.to;
        if (!area.visible)
            return;
        const from = Math.floor(sketch.from / WIDER) * WIDER;
        const to = Math.ceil(sketch.to / WIDER) * WIDER;
        const height = Math.max(1, this._height * this._px);
        if (to - from !== area.to - area.from || height !== area.height)
            area.set_size((to - from) * this._px, height);
        if (sketch.isNew || from !== area.from || to !== area.to || top !== area.top)
            area.queue_repaint();
        Object.assign(area, {from, to, at, top});
        this._move(area);
    }

    _move(area) {
        area.translation_x = this._left + (area.at + area.from) * this._px;
    }

    // ---- where they wait --------------------------------------------------------

    /* Those of each kind of king have a place of their own, next to each other: a
     * branch, a rail with baskets, and so on.
     *   ravens   who is there, or comes there: the first one is next to the edge
     *   seats    where, and how far that reaches (see `whole` in ways.js)
     *   reach    how far it has grown until now
     *   wants    so far from the edge it begins,
     *   off      and there it is right now
     *   count    the number of them (a label), if they are too many for names
     */
    _newPlace(way) {
        const seats = way.place.seats(0, []);
        const place = {
            way, seats, ravens: [], reach: seats.reach.map(() => 0), grows: false,
            wants: 0, off: 0, count: null, area: this._drawing(), key: '',
        };
        this._layer.insert_child_at_index(place.area, 0);
        this._places.set(way, place);
        return place;
    }

    /* Who waits where, once it is known how much room their names have.
     *   ravens   the first one is next to the edge
     *   count    count(place): the label with the number of them, or null
     */
    arrange(ravens, count) {
        const px = this._px;
        for (const {lord} of ravens) {
            if (!this._places.has(wayFor(lord)))
                this._newPlace(wayFor(lord));
        }
        this.width = 0;
        for (const place of this._places.values()) {
            const {way} = place;
            place.ravens = ravens.filter(({lord}) => wayFor(lord) === way);
            place.seats = way.place.seats(place.ravens.length,
                place.ravens.map(raven => (this.perches.get(raven)?.tagRoom ?? 0) / px));
            place.count = count(place);
            place.wants = this.width;
            // (Nothing of it is to be seen yet.)
            if (place.reach.every(reach => !reach))
                place.off = place.wants;
            const {width} = place.seats;
            const number = place.count ? Math.ceil(place.count.width / px) + COUNT_PAD : 0;
            this.width += width ? width + number + APART : 0;
        }
    }

    // Are there so many of the same kind as this one that they have no names?
    static crowded(ravens, {lord}) {
        const way = wayFor(lord);
        return ravens.filter(raven => wayFor(raven.lord) === way).length > way.place.row;
    }

    // How much room they need at the most, without their names.
    static roomFor(ravens) {
        let room = 0;
        for (const way of new Set(ravens.map(({lord}) => wayFor(lord)))) {
            const {length} = ravens.filter(({lord}) => wayFor(lord) === way);
            room += length > way.place.row ? way.place.full(length) : length * way.place.wide + ROOM;
        }
        return room;
    }

    // The number of them, if they are many. (Of the first place where they are.)
    get count() {
        return [...this._places.values()].find(place => place.count)?.count ?? null;
    }

    // Where this raven is when it is there, or null: {place, x, y, above}.
    _seatOf(raven) {
        const place = this._places.get(wayFor(raven.lord));
        const i = place?.ravens.indexOf(raven) ?? -1;
        return i < 0 || this.edge === null ? null : {place, ...place.seats.list[i]};
    }

    // Where its feet are then.
    seat(raven) {
        const seat = this._seatOf(raven);
        return seat ? [this.edge - seat.place.wants + seat.x, this._topOf(seat.place.way) + seat.y] : [raven.x, raven.y];
    }

    // (What hangs from the upper edge of the bar does so in a high bar, too.)
    _topOf(way) {
        return way.place.hangs ? 0 : this._top;
    }

    /* Where the bar is on the screen.
     *   left     from the layer to the left end of the bar, in real pixels
     *   edge     where the first place comes out of: the first icon of the tray
     *   top      where the pictures of the mascots begin
     *   height   how high the bar is
     */
    settle({left, edge, top, height}, flow) {
        // (All of it moves along with the edge, and all who wait there.)
        const known = this.edge !== null;
        const moved = known ? [edge - this.edge, top - this._top] : [0, 0];
        if (height !== this._height) {
            this._height = height;
            for (const area of [...this._birds.values(), ...this._scenes])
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
        for (const {area, off} of this._places.values()) {
            area.at = this.edge - Math.round(off);
            this._move(area);
        }
        for (const scene of this._scenes) {
            if (scene.sketch)
                this._move(Object.assign(scene, {at: Math.round(scene.stands())}));
            else
                scene.translation_x = this._left + (Math.round(scene.stands()) - scene.room) * px;
        }
        for (const [raven, perch] of this.perches) {
            const seat = this._seatOf(raven);
            perch.visible = Boolean(seat);
            if (!seat)
                continue;
            const {place: {ravens, wants, way: {place}}, above} = seat;
            // (Of many, some may sit above the others.)
            const many = ravens.length > place.row;
            const two = many && seat.place.seats.list.some(one => one.above);
            const [from, to] = !two ? [0, this._height] : above ? [0, 14] : [14, this._height];
            const wide = many ? place.closeOf(ravens.length) : 2 * place.hit;
            const x = this.edge - wants + seat.x;
            perch.set_size(wide * px, (to - from) * px);
            perch.translation_x = this._left + (x - (two || !many ? place.hit : wide / 2)) * px;
            perch.translation_y = from * px;
            if (perch.tag) {
                perch.tag.translation_x = this._left + (x + place.name) * px + this._gap;
                perch.tag.translation_y = Math.round((this._height * px - perch.tag.height) / 2);
            }
        }
        for (const {count, wants, seats} of this._places.values()) {
            if (!count)
                continue;
            count.translation_x = this._left + (this.edge - wants - seats.width) * px - count.width - COUNT_PAD / 2 * px;
            count.translation_y = Math.round((this._height * px - count.height) / 2);
        }
    }

    // How a place grows, moves on to its spot, and what is to be seen of it.
    _grow(place, seconds, atOnce, tick) {
        if (this.edge === null)
            return;
        const {way, seats: {reach: wants}, reach, area} = place;
        const isThere = () => place.off === place.wants && wants.every((far, i) => far === reach[i]);
        // (It was not looked at for a while when that begins.)
        const goes = place.grows ? seconds : Math.min(seconds, 1 / 60);
        const nearer = (from, to, least, much) => {
            const off = to - from;
            const step = Math.max(least, Math.abs(off) * much) * goes;
            return atOnce || Math.abs(off) <= step ? to : from + Math.sign(off) * step;
        };
        place.grows = !isThere();
        if (place.grows) {
            wants.forEach((far, i) => (reach[i] = nearer(reach[i], far, 60, 5)));
            place.off = nearer(place.off, place.wants, 90, 6);
        }
        const at = this.edge - Math.round(place.off);
        const list = place.ravens.filter(raven => raven.at === 'branch').map(raven => ({x: Math.round(raven.x) - at}));
        const gore = Math.max(0, ...place.ravens.map(raven => this._goreOf(raven.lord)));
        const t = way.place.moves && list.length ? tick * TICK : 0;
        const key = `${reach}/${list.map(({x}) => x)}/${gore}/${t}/${this.bloody}/${this._top}/${this._height}`;
        if (key !== place.key && this._isSeen) {
            place.key = key;
            this._draw(area, dot => reach.some(far => far >= 1) && way.drawPlace(dot, reach, {list, gore, t}), at, this._topOf(way));
        }
    }

    // How much blood there is where the people of this king wait: all but that
    // of the first one who has died.
    _goreOf(lord) {
        return this.bloody ? within((lord?.slain ?? 0) - 1, 0, BLOOD_FULL) : 0;
    }

    // ---- scenes -----------------------------------------------------------------

    // What has come down turns into him. `stands()`: where his body begins.
    turns(man, design, now, stands) {
        const {way, seed, wing} = man;
        if (way.ravens) {
            const change = makeChange(SHADOW_BIRD, design, wing.way);
            this._play(man, now, CHANGE, stands,
                (cr, left, top, t) => drawChange(cr, change, left, top, this._px, t));
            return;
        }
        const come = way.makeCome({design, seed, way: wing.way, room: wing.room ?? null});
        this._draws(man, now, way.come, stands, (dot, t) => way.drawCome(dot, come, t));
    }

    /* He dies: his vines crush him, or whatever else his king does.
     *   design   what he wears, and
     *   pose     how he stands
     *   gore     how much blood there is: that of so many
     *   bursts   false: he does not burst
     *   time     how he counts his steps
     */
    dies({way, seed}, {design, pose, gore, bursts, time}, now, x) {
        if (way.ravens) {
            const crush = makeCrush(design, pose, gore, bursts);
            this._play(null, now, CRUSH, () => x,
                (cr, left, top, t) => drawCrush(cr, crush, left, top, this._px, t, time + Math.floor(t / TICK)));
            return;
        }
        const make = () => way.makeDeath({design, pose, gore, seed});
        const death = bursts ? make() : withoutBlood(make);
        this._draws(null, now, way.die, () => x, (dot, t) => way.drawDeath(dot, death, t));
    }

    _play(man, now, {seconds, room}, stands, paint) {
        const px = this._px;
        const scene = this._picture(BODY.width + 2 * room, cr => paint(cr, room * px, this._top * px, (this._now ?? now) - now));
        this._begin(scene, {man, room, stands, ends: now + seconds});
    }

    _draws(man, now, {seconds}, stands, draw) {
        this._begin(this._drawing(), {man, stands, ends: now + seconds, draw: dot => draw(dot, this._now - now)});
    }

    _begin(scene, more) {
        Object.assign(scene, more);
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
        if (area?.sketch) {
            this._hideRaven(raven);
            area = null;
        }
        if (!area) {
            area = this._picture(BEHIND + AHEAD, (cr, dot) => this._paintRaven(raven, dot));
            this._birds.set(raven, area);
            this._sky.add_child(area);
        }
        // (Its smoke is behind it.)
        bird.from = Math.round(bird.x) - ((bird.wing?.way ?? 1) > 0 ? BEHIND : AHEAD);
        area.bird = bird;
        area.translation_x = this._left + bird.from * this._px;
        if (area.key !== key && this._isSeen) {
            area.key = key;
            area.queue_repaint();
        }
    }

    // Shows something else that flies, or that waits: `draw(dot)`, as in _draw.
    _showSign(raven, draw, at, top) {
        let area = this._birds.get(raven);
        if (area && !area.sketch) {
            this._hideRaven(raven);
            area = null;
        }
        if (!area) {
            area = this._drawing();
            this._birds.set(raven, area);
            this._sky.add_child(area);
        }
        this._draw(area, draw, at, top);
    }

    // It waits at its place, and moves a little by itself.
    _showWaiting(raven, place, tick) {
        const {way} = place;
        const age = this._now - raven.since;
        const at = this.edge - Math.round(place.off);
        const x = Math.round(raven.x) - at;
        const [time, gore, base] = [tick + raven.time, this._goreOf(raven.lord), raven.lord?.colour ?? null];
        const key = `${time}/${x}/${at}/${gore}/${base}/${this.bloody}/${this._left}/${this._top}/${this._height}`;
        const area = this._birds.get(raven);
        if (!this._isSeen || (area?.key === key && age > LANDS))
            return;
        this._showSign(raven, dot => way.drawSign(dot, x, {t: time * TICK, age, seed: raven.seed, gore, base}), at, this._topOf(way));
        this._birds.get(raven).key = key;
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
        for (const place of this._places.values()) {
            // (Ravens that sit there already have not come right now: it is there.)
            const sits = place.reach.every(reach => !reach) && place.ravens.some(raven => raven.at === 'branch');
            this._grow(place, seconds, atOnce || sits, tick);
        }

        const seen = new Set();
        const flies = (one, wing, t) => {
            if (t < 0 || t >= wing.lands)
                return;
            seen.add(one);
            if (!one.way.ravens) {
                // (It knows no other height of the bar than the usual one.)
                const top = this._top;
                const down = ([x, y]) => [x, y - top];
                if (this._isSeen)
                    this._showSign(one, dot => one.way.draw(dot, {...wing, from: down(wing.from), to: down(wing.to)}, t), 0, top);
                return;
            }
            const [x] = wingAt(wing, t);
            this._showRaven(one, {x, wing, t}, now);
        };
        for (const raven of flow.ravens.values()) {
            if (raven.at === 'air') {
                flies(raven, raven.wing, now - raven.leaves);
            } else if (raven.at === 'branch' && !raven.way.ravens) {
                seen.add(raven);
                if (this.edge !== null)
                    this._showWaiting(raven, this._places.get(raven.way), tick);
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
            } else if (!this._isSeen) {
                continue;
            } else if (scene.sketch) {
                this._draw(scene, scene.draw, Math.round(scene.stands()));
            } else {
                scene.queue_repaint();
            }
        }
        this._lands = flow.branch.some(raven => raven.at === 'branch' && !raven.way.ravens && now - raven.since < LANDS);
        this.place();
    }

    // Is anything here still moving that the flow is done with?
    get busy() {
        return this._scenes.size > 0 || this._lands || this.edge !== null && [...this._places.values()].some(({reach, seats, off, wants}) =>
            off !== wants || reach.some((far, i) => far !== seats.reach[i]));
    }

    destroy() {
        for (const perch of this.perches.values()) {
            perch.tag?.destroy();
            perch.destroy();
        }
        this.perches.clear();
        for (const {count, area} of this._places.values()) {
            count?.destroy();
            area.destroy();
        }
        this._places.clear();
        for (const actor of [this._front, this._sky])
            actor.destroy();
        this._birds.clear();
        this._scenes.clear();
    }
}
