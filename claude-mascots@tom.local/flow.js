// SPDX-License-Identifier: GPL-3.0-or-later

/* What becomes of those who work for the shadow king, step by step.
 *
 *   called   there is work: two ravens leave the king
 *   turns    the first one comes down and turns into a helper (change.js); the
 *            second one takes its time, and lands on his arm
 *   grows    vines come out of the ground (bound.js)
 *   held     and hold him. There he works, or needs you.
 *   dies     he is finished: they crush him (crush.js). His raven left at
 *            once, for the branch at the right end of the bar (branch.js). It
 *            sits there until you send it home, or until there is new work:
 *            then it comes back, and another helper with it.
 *
 * So one agent is a man, for as long as it works, and a raven, for as long as
 * you have not seen that it is finished. Nobody is cut short: one who is
 * finished while he still arises is there first, and dies then. Of several
 * who are finished at the same time one dies shortly after the other.
 *
 * This file knows no screen, only one clock, in seconds. It asks and tells the
 * `stage` (see shadowstage.js, and extension.js):
 *
 *   ready(man)    is his king there, to send ravens?
 *   head(lord)    where the ravens leave that king and come home to, [x, y],
 *                 or null if he is no longer there
 *   spot(man)     {x, top, arm}: where his body begins, where the top of his
 *                 picture is, and where a raven sits on him. Null if he has
 *                 no place yet: he can wait to be sent for, but whatever else
 *                 becomes of him has happened at once, and nobody sees it.
 *   seat(raven)   its place on the branch, [x, y]
 *   middle        where the middle of the bar is
 *
 *   sends(lord, way)   two ravens leave, to the right (1) or to the left (-1)
 *   turns(man)    the raven that becomes him is down
 *   whole(man)    he is there, and the vines come
 *   holds(man)    they hold him
 *   dies(man)     they begin to crush him
 *   bursts(man)   nothing is left of him
 *   gone(man)     and nothing of the vines: his place is free
 *   lands(raven)  it is on his arm, or on the branch
 *   greets(raven) it is home
 *   branched()    another raven has a place on the branch, or one of them has
 *                 none any more
 *
 * `lord` is whatever the stage knows a king by. It can have a `colour`: that of
 * the king's chat, for the eyes of his ravens.
 */
import {CHANGE} from './change.js';
import {CRUSH} from './crush.js';
import {part, smooth, within} from './painter.js';
import {SHADOW_BIRD} from './ravens.js';
import {planWing, wingAt} from './wing.js';

export const TIMES = {
    apart: 0.16,        // so long after one pair of ravens the next one leaves,
    crowd: 0.9,         // and all that are called together within this time
    second: 0.12,       // the second raven of a pair leaves so much later
    patience: 4,        // a king who is not to be seen is waited for so long
    grows: 0.75,        // the vines take so long to grow,
    lets: 0.25,         // to let go of the ground, before he walks,
    regrows: 0.5,       // and to hold him again where he went
    wave: 0.2,          // so long after one the next one dies,
    many: 5,            // and faster, if more than so many wait
};
// Longer than this no step is: nothing is skipped.
const STEP = 1 / 30;
const MOST_STEPS = 240;
// How fast a raven moves up on the branch, in pixels a second, at least.
const SIDLES = 90;
const AWAY = 220;       // so far a raven flies off that has no king any more

export class Flow {
    constructor(stage, random = Math.random) {
        this.stage = stage;
        this.random = random;
        this.now = 0;
        this.men = [];              // all who are there, or are called
        this.ravens = new Map();    // id of the agent -> its raven
        this.branch = [];           // the ravens that sit there, or fly there,
                                    // the oldest first
        this._calls = [];           // men whose ravens have not left yet
        this._crowd = 0;            // the most of them at a time
        this._nextCall = 0;
        this._queue = [];           // men who are finished, and will die
        this._lastDeath = -Infinity;
    }

    // ---- what the agents do -------------------------------------------------

    // There is work for the agent `id`: a helper for it. Returns the man.
    //   quiet   true: he is simply there, and his raven, too
    //   body    whatever the stage knows him by
    call(id, lord, {quiet = false, body = null} = {}) {
        const man = {
            id, lord, body, state: quiet ? 'held' : 'called', since: this.now, over: false,
            grown: quiet ? 1 : 0,       // how far the vines have grown out of the ground,
            bound: quiet ? 1 : 0,       // and around his body
            leaving: false,             // they have to let go, he walks (the
                                        // stage says so)
            wing: null, leaves: 0,      // the raven that becomes him
        };
        this.men.push(man);
        if (quiet) {
            this._sitsOn(this._ravenOf(id, lord), man);
        } else {
            this._calls.push(man);
            this._crowd = Math.max(this._crowd, this._calls.length);
        }
        return man;
    }

    // He was there before, as another mascot. The vines take him.
    //   perched   true: there is a raven on his arm already
    adopt(id, lord, {perched = false, quiet = false, body = null} = {}) {
        const man = this.call(id, lord, {quiet: true, body});
        const spot = this.stage.spot(man);
        if (quiet || !spot)
            return man;
        Object.assign(man, {state: 'grows', grown: 0, bound: 0});
        if (!perched) {
            const raven = this.ravens.get(id);
            const {x, arm} = spot;
            Object.assign(raven, {at: 'air', to: 'arm', leaves: this.now,
                wing: this._plan(lord, this.stage.head(lord) ?? [x - AWAY, arm], [x, arm], 'sent')});
        }
        return man;
    }

    // His agent is finished. The vines crush him, and his raven flies.
    //   stays   true: to the branch, where you see it. Else straight home.
    //   quiet   true: all that has happened already
    finish(man, {stays = true, quiet = false} = {}) {
        if (man.over)
            return;
        man.over = true;
        const raven = this.ravens.get(man.id);
        const early = this._calls.includes(man);
        quiet ||= !early && !this.stage.spot(man);
        if (early || (raven && raven.man === man)) {
            if (stays)
                this.rest(man.id, man.lord, {quiet});
            else if (raven)
                this._goesHome(raven, quiet);
        }
        // (Nobody has seen anything of him yet.)
        if (quiet || early)
            this._remove(man);
        else
            this._queue.push(man);
    }

    // An agent that is finished: its raven is on the branch, or flies there.
    rest(id, lord, {quiet = false} = {}) {
        const isNew = !this.ravens.has(id);
        const raven = this._ravenOf(id, lord);
        if (!this.branch.includes(raven)) {
            this.branch.push(raven);
            this.stage.branched();
        }
        const head = isNew ? this.stage.head(lord) : null;
        if (quiet || (isNew && !head) || this._unseen(raven)) {
            Object.assign(raven, {at: 'branch', to: null, man: null, since: this.now, wing: null});
            [raven.x, raven.y] = this.stage.seat(raven);
        } else if (isNew) {
            Object.assign(raven, {at: 'air', to: 'branch', leaves: this.now,
                wing: this._plan(lord, head, this.stage.seat(raven), 'sent')});
        } else if (raven.to !== 'branch' && raven.at !== 'branch') {
            this._fly(raven, 'branch');
        }
        raven.man = null;
        return raven;
    }

    // You have seen that this agent is finished: its raven flies home.
    dismiss(id, {quiet = false} = {}) {
        const raven = this.ravens.get(id);
        const called = this._calls.some(man => man.id === id);
        if (raven && !raven.man && raven.to !== 'home' && !called)
            this._goesHome(raven, quiet);
    }

    // He is no longer theirs: something else becomes of him.
    //   keeps   true: his raven, too. Else it flies home.
    drop(man, {keeps = false, quiet = false} = {}) {
        this._calls = this._calls.filter(m => m !== man);
        this._queue = this._queue.filter(m => m !== man);
        this.men = this.men.filter(m => m !== man);
        const raven = this.ravens.get(man.id);
        if (raven?.man !== man)
            return;
        if (keeps) {
            this.ravens.delete(man.id);
        } else {
            this._goesHome(raven, quiet);
            raven.man = null;
        }
    }

    // Those on the branch sit where they belong at once.
    align() {
        for (const raven of this.branch.filter(one => one.at === 'branch')) {
            [raven.x, raven.y] = this.stage.seat(raven);
            raven.hops = false;
        }
    }

    // ---- the clock ----------------------------------------------------------

    // Is anything going on? (If not, nothing changes with time.)
    get busy() {
        return this._calls.length > 0 || this._queue.length > 0 ||
            this.men.some(man => man.state !== 'held' || man.grown !== (man.leaving ? 0 : 1)) ||
            [...this.ravens.values()].some(raven => raven.at === 'air' ||
                (raven.at === 'branch' && this._sidles(raven)));
    }

    // It is now `now`. (To be called before anything is told, too.)
    step(now) {
        let left = now - this.now;
        const slice = Math.max(STEP, left / MOST_STEPS);
        while (left > 1e-6 && this.busy) {
            const seconds = Math.min(left, slice);
            this.now += seconds;
            left -= seconds;
            this._step(seconds);
        }
        this.now = Math.max(this.now, now);
    }

    _step(seconds) {
        this._sendNext();
        for (const man of [...this.men])
            this._lives(man, seconds);
        for (const raven of [...this.ravens.values()])
            this._moves(raven, seconds);
        this._killNext();
    }

    // ---- those who come -----------------------------------------------------

    _sendNext() {
        if (!this._calls.length || this.now < this._nextCall)
            return;
        const man = this._calls.find(m => this.stage.spot(m) &&
            (this.stage.ready(m) || this.now - m.since > TIMES.patience));
        if (!man)
            return;
        // (Counted from when it should have been, so a slow screen does not add up.)
        const due = this.now - this._nextCall < TIMES.apart ? this._nextCall : this.now;
        this._nextCall = due + Math.min(TIMES.apart, TIMES.crowd / this._crowd);
        this._calls.splice(this._calls.indexOf(man), 1);
        if (!this._calls.length)
            this._crowd = 0;

        const {lord} = man;
        const {x, arm} = this.stage.spot(man);
        const head = this.stage.head(lord);
        const from = head ?? [x - AWAY, arm];
        man.wing = this._plan(lord, from, this._downTo(man), 'sent');
        man.leaves = this.now;
        const raven = this.ravens.get(man.id);
        if (raven) {
            // It sat on the branch, and comes back. The king sends only one.
            raven.man = man;
            this._fly(raven, 'arm');
            raven.wing.lands = Math.max(raven.wing.lands,
                this._plan(lord, from, [x, arm], 'sent').lands + CHANGE.perch + 0.05);
        } else {
            // (It flies lower, and is slower: until there is an arm.)
            Object.assign(this._ravenOf(man.id, lord), {
                at: 'air', to: 'arm', man, leaves: this.now + TIMES.second,
                wing: this._plan(lord, from, [x, arm], 'sent', {later: CHANGE.perch - 0.05, low: 6}),
            });
        }
        if (head)
            this.stage.sends(lord, man.wing.way);
    }

    // Where the raven that becomes him comes down.
    _downTo(man) {
        const {x, top} = this.stage.spot(man);
        return [x + CHANGE.lands[0], top + CHANGE.lands[1] + 4];
    }

    _lives(man, seconds) {
        const age = this.now - man.since;
        const enter = state => {
            man.state = state;
            man.since = this.now;
        };
        if (man.state === 'called' && man.wing) {
            man.wing.to = this._downTo(man);
            if (this.now - man.leaves >= man.wing.lands) {
                enter('turns');
                this.stage.turns(man);
            }
        } else if (man.state === 'turns' && age >= CHANGE.whole) {
            enter('grows');
            man.wing = null;
            this.stage.whole(man);
        } else if (man.state === 'grows') {
            const s = part(age, 0, TIMES.grows);
            man.grown = man.bound = 0.4 * smooth(s) + 0.6 * s;
            if (s >= 1) {
                enter('held');
                this.stage.holds(man);
            }
        } else if (man.state === 'held') {
            man.grown = man.leaving ? Math.max(0, man.grown - seconds / TIMES.lets)
                : Math.min(1, man.grown + seconds / TIMES.regrows);
        } else if (man.state === 'dies') {
            if (!man.burst && age >= CRUSH.bursts) {
                man.burst = true;
                this.stage.bursts(man);
            }
            if (age >= CRUSH.sunk)
                this._remove(man);
        }
    }

    // ---- those who go ---------------------------------------------------------

    _killNext() {
        const [man] = this._queue;
        if (!man)
            return;
        if (man.state !== 'held' || man.leaving || man.grown < 1) {
            // (He is not ready to die yet. The others do not wait for him.)
            this._queue.push(this._queue.shift());
            return;
        }
        if (this.now - this._lastDeath < TIMES.wave / Math.max(1, this._queue.length / TIMES.many))
            return;
        this._queue.shift();
        this._lastDeath = this.now;
        man.state = 'dies';
        man.since = this.now;
        man.burst = false;
        this.stage.dies(man);
    }

    _remove(man) {
        this.men = this.men.filter(m => m !== man);
        this._calls = this._calls.filter(m => m !== man);
        if (!this._calls.length)
            this._crowd = 0;
        man.state = 'gone';
        this.stage.gone(man);
    }

    // ---- the ravens -----------------------------------------------------------

    _plan(lord, from, to, kind, more = {}) {
        return planWing(SHADOW_BIRD, from, to, kind, {base: lord?.colour ?? null, ...more});
    }

    _ravenOf(id, lord) {
        let raven = this.ravens.get(id);
        if (!raven) {
            // (It does not call at the same time as the others.)
            raven = {id, at: null, to: null, man: null, since: this.now, time: Math.floor(this.random() * 60), x: 0, y: 0};
            this.ravens.set(id, raven);
        }
        raven.lord = lord;
        return raven;
    }

    _sitsOn(raven, man) {
        this._offBranch(raven);
        Object.assign(raven, {at: 'arm', to: null, man, since: this.now, wing: null});
    }

    _offBranch(raven) {
        if (!this.branch.includes(raven))
            return;
        this.branch = this.branch.filter(r => r !== raven);
        this.stage.branched();
    }

    // Where it wants to be, or null if there is no such place any more.
    _goal(raven) {
        if (raven.to === 'home')
            return this.stage.head(raven.lord);
        if (raven.to === 'branch')
            return this.stage.seat(raven);
        const spot = this.stage.spot(raven.man);
        return spot && [spot.x, spot.arm];
    }

    // Does it sit on one who has no place yet? (Then it cannot leave from
    // there, either.)
    _unseen(raven) {
        return raven.at === 'arm' && !this.stage.spot(raven.man);
    }

    // It leaves for `to`, from wherever it is.
    _fly(raven, to) {
        let from = [raven.x, raven.y];
        if (raven.at === 'air') {
            const [x, y] = wingAt(raven.wing, Math.max(0, this.now - raven.leaves));
            from = [x, y + 4];
        } else if (raven.at === 'arm') {
            const {x, arm} = this.stage.spot(raven.man);
            from = [x, arm];
        }
        if (to !== 'branch')
            this._offBranch(raven);
        Object.assign(raven, {at: 'air', to, leaves: this.now});
        const goal = this._goal(raven);
        raven.wing = this._plan(raven.lord, from, goal ?? [from[0] + this._outwards(from[0]), from[1]],
            to === 'home' ? 'home' : 'moves', {low: to === 'branch' ? 3 : 0, lost: !goal});
    }

    // (Without a king it flies up and away, over the longer part of the bar.)
    _outwards(x) {
        return x < (this.stage.middle ?? 0) ? AWAY : -AWAY;
    }

    _goesHome(raven, quiet = false) {
        if (quiet || this._unseen(raven)) {
            this._offBranch(raven);
            this.ravens.delete(raven.id);
            return;
        }
        this._fly(raven, 'home');
        raven.man = null;
    }

    _moves(raven, seconds) {
        if (raven.at === 'branch') {
            this._sidle(raven, seconds);
            return;
        }
        if (raven.at !== 'air')
            return;
        if (this.now < raven.leaves) {
            raven.wing.from = this.stage.head(raven.lord) ?? raven.wing.from;
            return;
        }
        if (!raven.wing.lost)
            raven.wing.to = this._goal(raven) ?? raven.wing.to;
        if (this.now - raven.leaves < raven.wing.lands)
            return;
        [raven.x, raven.y] = raven.wing.to;
        if (raven.to === 'home') {
            this.ravens.delete(raven.id);
            this.stage.greets(raven);
            return;
        }
        Object.assign(raven, {at: raven.to, to: null, since: this.now, wing: null});
        this.stage.lands(raven);
    }

    // Others have come or gone: does it have to move on the branch?
    _sidles(raven) {
        const [x, y] = this.stage.seat(raven);
        return x !== raven.x || y !== raven.y;
    }

    _sidle(raven, seconds) {
        const [x, y] = this.stage.seat(raven);
        const off = x - raven.x;
        const step = Math.max(SIDLES, Math.abs(off) * 6) * seconds;
        const hops = () => Math.abs(x - raven.x) > 0.5 || Math.abs(y - raven.y) > 1.5;
        raven.y = hops() ? raven.y + within(y - raven.y, -60 * seconds, 60 * seconds) : y;
        raven.x = Math.abs(off) <= step ? x : raven.x + Math.sign(off) * step;
        // (While it does, it beats its wings.)
        raven.hops = hops();
    }
}
