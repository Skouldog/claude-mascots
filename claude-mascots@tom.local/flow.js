// SPDX-License-Identifier: GPL-3.0-or-later

/* What becomes of those who work for a king, step by step. Each king has a way
 * of his own to do it (ways.js), but these steps are the same for all of them:
 *
 *   called   there is work: something leaves the king
 *   turns    it comes down, and somebody rises from it
 *   held     something holds him. There he works, or needs you.
 *   dies     he is finished, and that is his end. What is left of him, his sign,
 *            goes to the right end of the bar. There it waits until you send it
 *            home, or until there is new work: then it flies back, and becomes
 *            him again.
 *
 * The shadow king (`ravens` in his way) sends two ravens each time. The first
 * one turns into the helper (change.js). The second one takes its time, and
 * lands on his arm. Then there is one more step:
 *
 *   grows    vines come out of the ground (bound.js), until they hold him
 *
 * His sign is that second raven: it leaves at once when he is finished, before
 * the vines crush him (crush.js), and sits on a branch (branch.js). When it
 * comes back, another raven comes with it.
 *
 * So one agent is a man, for as long as it works, and a sign, for as long as you
 * have not seen that it is finished. The signs of all kings are called `ravens`
 * here, and the place where they wait is the `branch`. Nobody is cut short: one
 * who is finished while he still arises is there first, and dies then. Of
 * several who are finished at the same time one dies shortly after the other.
 *
 * A raven (`at`) is in the 'air', on the 'arm' of a man, on the 'branch', or
 * still in 'him' who dies. `to` says where it goes from there.
 *
 * This file knows no screen, only one clock, in seconds. It asks and tells the
 * `stage` (see shadowstage.js, and extension.js):
 *
 *   ready(man)    is his king there, to send something?
 *   head(lord)    where that leaves the king and comes home to, [x, y], or null
 *                 if he is no longer there
 *   spot(man)     {x, top, arm}: where his body begins, where the top of his
 *                 picture is, and where a raven sits on him. Null if he has
 *                 no place yet: he can wait to be sent for, but whatever else
 *                 becomes of him has happened at once, and nobody sees it.
 *   room(man)     {sides: how far it is from his middle to that of the room
 *                 between him and the next one, or to the end of all room, to
 *                 the left and to the right, ends: [x, x], from where to where
 *                 there is room at all}, or null if he has no place yet
 *   seat(raven)   its place on the branch, [x, y]
 *   middle        where the middle of the bar is
 *
 *   sends(lord, way)   something leaves, to the right (1) or to the left (-1)
 *   turns(man)    what becomes him is down
 *   whole(man)    he is there himself
 *   holds(man)    and is held
 *   dies(man)     his end begins
 *   bursts(man)   nothing is left of him
 *   gone(man)     and his place is free
 *   lands(raven)  it is on his arm, or on the branch
 *   greets(raven) it is home
 *   branched()    another raven has a place on the branch, or one of them has
 *                 none any more
 *
 * `lord` is whatever the stage knows a king by. `look` says which king it is (the
 * shadow king, if nothing is said). It can have a `colour`: that of the king's
 * chat, for the eyes of his signs.
 */
import {part, smooth, within} from './painter.js';
import {wayFor} from './ways.js';
import {wingAt} from './wing.js';

// (A way can have `times` of its own.)
export const TIMES = {
    apart: 0.16,        // so long after one of them the next one is sent,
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
const AWAY = 220;       // so far a sign flies off that has no king any more,
const ABOVE = -30;      // and out of the bar
const LONG_AGO = 99;

const timesOf = way => ({...TIMES, ...way.times});

export class Flow {
    constructor(stage, random = Math.random) {
        this.stage = stage;
        this.random = random;
        this.now = 0;
        this.men = [];              // all who are there, or are called
        this.ravens = new Map();    // id of the agent -> its sign
        this.branch = [];           // the signs that wait there, or are on their
                                    // way, or still in one who dies, the oldest first
        this._calls = [];           // men for whom nothing has been sent yet
        this._crowd = 0;            // the most of them at a time
        this._nextCall = 0;
        this._queue = [];           // men who are finished, and will die
        this._lastDeath = -Infinity;
    }

    // ---- what the agents do -------------------------------------------------

    // There is work for the agent `id`: a helper for it. Returns the man.
    //   quiet   true: he is simply there (and his raven, too)
    //   body    whatever the stage knows him by
    call(id, lord, {quiet = false, body = null} = {}) {
        const way = wayFor(lord);
        const man = {
            id, lord, way, body, state: quiet ? 'held' : 'called', since: this.now, over: false,
            seed: 1 + Math.floor(this.random() * 900),
            grown: quiet ? 1 : 0,       // how far the vines have grown out of the ground,
            bound: quiet ? 1 : 0,       // and around his body
            leaving: false,             // they have to let go, he walks (the
                                        // stage says so)
            wing: null, leaves: 0,      // what becomes him, on its way
        };
        this.men.push(man);
        const sign = this.ravens.get(id);
        if (quiet && way.ravens) {
            this._sitsOn(this._ravenOf(id, lord), man);
        } else if (quiet) {
            if (sign)
                this._throwAway(sign);
        } else {
            // (The one before him still dies. What is left of him comes here.)
            if (sign?.at === 'him') {
                this._offBranch(sign);
                sign.to = 'man';
            }
            this._calls.push(man);
            this._crowd = Math.max(this._crowd, this._calls.length);
        }
        return man;
    }

    // He was there before, as another mascot. Now he is held. (The vines take
    // their time for that.)
    //   perched   true: there is a raven on his arm already
    adopt(id, lord, {perched = false, quiet = false, body = null} = {}) {
        const man = this.call(id, lord, {quiet: true, body});
        if (!quiet && man.way.ravens)
            this._grows(man, perched);
        return man;
    }

    // The vines take one who is there already, and a raven comes.
    _grows(man, perched = false) {
        const spot = this.stage.spot(man);
        if (!spot)
            return;
        Object.assign(man, {state: 'grows', since: this.now, grown: 0, bound: 0});
        if (!perched) {
            const {id, lord} = man;
            const {x, arm} = spot;
            Object.assign(this.ravens.get(id), {at: 'air', to: 'arm', leaves: this.now,
                wing: this._plan(man, this.stage.head(lord) ?? [x - AWAY, arm], [x, arm], 'sent')});
        }
    }

    // A king has put on something else, and does it all in another way from now
    // on. (Or somebody has another king: then his `lord` is that one already.)
    // Whoever is just arising or dying is not disturbed by that.
    follow({quiet = false} = {}) {
        for (const man of this.men.filter(m => !m.over && ['held', 'grows'].includes(m.state)))
            this._takes(man, quiet);
        const waiting = [...this.ravens.values()].filter(raven => raven.at === 'branch' && raven.way !== wayFor(raven.lord));
        for (const raven of waiting)
            Object.assign(raven, {way: wayFor(raven.lord), hops: false, since: this.now - LONG_AGO});
        if (!waiting.length)
            return;
        this.stage.branched();
        for (const raven of waiting)
            [raven.x, raven.y] = this.stage.seat(raven);
    }

    _takes(man, quiet = false) {
        const {id, lord, way: was} = man;
        man.way = wayFor(lord);
        if (man.way === was)
            return;
        man.leaving = false;
        const raven = this.ravens.get(id);
        if (raven?.man === man)
            this._goesHome(raven, quiet);
        if (man.way.ravens)
            this._sitsOn(this._ravenOf(id, lord), man);
        if (man.way.ravens && !quiet) {
            this._grows(man);
        } else {
            this._holds(man);
        }
    }

    // His agent is finished. He dies, and his sign goes to where it waits.
    //   stays   true: to the branch, where you see it. Else straight home.
    //   quiet   true: all that has happened already
    finish(man, {stays = true, quiet = false} = {}) {
        if (man.over)
            return;
        man.over = true;
        let raven = this.ravens.get(man.id);
        const early = this._calls.includes(man);
        quiet ||= !early && !this.stage.spot(man);
        if (!man.way.ravens && !early) {
            // (It is still in him.)
            raven = this._ravenOf(man.id, man.lord);
            Object.assign(raven, {at: 'him', to: 'home', man, way: man.way, wing: null});
        }
        if (early || (raven && raven.man === man)) {
            if (stays)
                this.rest(man.id, man.lord, {quiet});
            else if (raven?.at === 'him' && !quiet && this._calls.some(m => m !== man && m.id === man.id))
                raven.to = 'man';
            else if (raven)
                this._goesHome(raven, quiet);
        }
        // (Nobody has seen anything of him yet.)
        if (quiet || early)
            this._remove(man);
        else
            this._queue.push(man);
    }

    // An agent that is finished: its sign is where it waits, or on its way.
    rest(id, lord, {quiet = false} = {}) {
        const isNew = !this.ravens.has(id);
        const raven = this._ravenOf(id, lord);
        if (!this.branch.includes(raven)) {
            this.branch.push(raven);
            this.stage.branched();
        }
        const head = isNew ? this.stage.head(lord) : null;
        raven.then = null;
        if (quiet || (isNew && !head) || this._unseen(raven)) {
            // (It has not come right now: it is there.)
            Object.assign(raven, {at: 'branch', to: null, man: null, way: wayFor(lord), since: this.now - LONG_AGO, wing: null});
            [raven.x, raven.y] = this.stage.seat(raven);
        } else if (raven.at === 'him') {
            raven.to = 'branch';
            return raven;
        } else if (isNew) {
            Object.assign(raven, {at: 'air', to: 'branch', leaves: this.now,
                wing: this._plan(raven, head, this.stage.seat(raven), 'sent')});
        } else if (raven.to !== 'branch' && raven.at !== 'branch') {
            this._fly(raven, 'branch');
        }
        raven.man = null;
        return raven;
    }

    // You have seen that this agent is finished: its sign flies home.
    dismiss(id, {quiet = false} = {}) {
        const raven = this.ravens.get(id);
        const called = this._calls.some(man => man.id === id);
        if (raven && (!raven.man || raven.at === 'him') && raven.to !== 'home' && !called)
            this._goesHome(raven, quiet);
    }

    // He is no longer theirs: something else becomes of him.
    //   keeps   true: his raven, too. Else that flies home.
    drop(man, {keeps = false, quiet = false} = {}) {
        this._calls = this._calls.filter(m => m !== man);
        this._queue = this._queue.filter(m => m !== man);
        this.men = this.men.filter(m => m !== man);
        const raven = this.ravens.get(man.id);
        if (raven?.man !== man)
            return;
        if (keeps)
            this.ravens.delete(man.id);
        else
            this._goesHome(raven, quiet);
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
        const man = this._calls.find(m => this.stage.spot(m) && this._isFree(m) &&
            (this.stage.ready(m) || this.now - m.since > TIMES.patience));
        if (!man)
            return;
        const way = wayFor(man.lord);
        const {apart, crowd} = timesOf(way);
        // (Counted from when it should have been, so a slow screen does not add up.)
        const due = this.now - this._nextCall < apart ? this._nextCall : this.now;
        this._nextCall = due + Math.min(apart, crowd / this._crowd);
        this._send(man, way.ravens ? null : this.ravens.get(man.id));
    }

    // Can his sign come back, if he has one? (Only a raven can turn round in the
    // air. The others get to where they wait first.)
    _isFree({id, lord}) {
        const sign = this.ravens.get(id);
        if (!sign || sign.at === 'branch')
            return true;
        return wayFor(lord).ravens && sign.way.ravens;
    }

    // Something leaves, and becomes him: from the king, or it is his `sign`, that
    // waited until now.
    _send(man, sign = null) {
        this._uncall(man);
        const {lord} = man;
        const {x, arm} = this.stage.spot(man);
        const head = this.stage.head(lord);
        const from = head ?? [x - AWAY, arm];
        man.leaves = this.now;
        if (sign) {
            man.way = sign.way;
            man.wing = this._plan(man, [sign.x, sign.y], this._downTo(man), 'back');
            this._throwAway(sign);
            return;
        }
        man.way = wayFor(lord);
        man.wing = this._plan(man, from, this._downTo(man), 'sent');
        if (head)
            this.stage.sends(lord, man.wing.way);
        if (!man.way.ravens)
            return;
        const {perch} = man.way.come;
        const raven = this.ravens.get(man.id);
        if (raven) {
            // It sat on the branch, and comes back. The king sends only one.
            raven.man = man;
            this._fly(raven, 'arm');
            raven.wing.lands = Math.max(raven.wing.lands,
                this._plan(man, from, [x, arm], 'sent').lands + perch + 0.05);
        } else {
            // (It flies lower, and is slower: until there is an arm.)
            Object.assign(this._ravenOf(man.id, lord), {
                at: 'air', to: 'arm', man, leaves: this.now + TIMES.second,
                wing: this._plan(man, from, [x, arm], 'sent', {later: perch - 0.05, low: 6}),
            });
        }
    }

    _uncall(man) {
        this._calls = this._calls.filter(m => m !== man);
        if (!this._calls.length)
            this._crowd = 0;
    }

    // Where that comes down.
    _downTo(man) {
        const {x, top} = this.stage.spot(man);
        const [dx, dy] = man.way.lands;
        return [x + dx, top + dy];
    }

    _lives(man, seconds) {
        const age = this.now - man.since;
        const {come, die} = man.way;
        const enter = state => {
            man.state = state;
            man.since = this.now;
        };
        if (man.state === 'called' && man.wing) {
            man.wing.to = this._downTo(man);
            if (man.way.spreads)
                man.wing.room = this.stage.room(man);
            if (this.now - man.leaves >= man.wing.lands) {
                enter('turns');
                this.stage.turns(man);
            }
        } else if (man.state === 'turns' && age >= come.whole) {
            enter('grows');
            man.wing = null;
            this.stage.whole(man);
            // (His king may have become another one meanwhile. One who is
            // finished already dies in the way he came.)
            if (!man.over && man.way !== wayFor(man.lord))
                this._takes(man);
            else if (!man.way.ravens)
                this._holds(man);
        } else if (man.state === 'grows') {
            const s = part(age, 0, TIMES.grows);
            man.grown = man.bound = 0.4 * smooth(s) + 0.6 * s;
            if (s >= 1)
                this._holds(man);
        } else if (man.state === 'held') {
            man.grown = man.leaving ? Math.max(0, man.grown - seconds / TIMES.lets)
                : Math.min(1, man.grown + seconds / TIMES.regrows);
        } else if (man.state === 'dies') {
            if (!man.burst && age >= die.bursts) {
                man.burst = true;
                this.stage.bursts(man);
            }
            if (!man.left && age >= die.leaves) {
                man.left = true;
                this._leavesHim(man);
            }
            if (age >= die.free)
                this._remove(man);
        }
    }

    _holds(man) {
        Object.assign(man, {state: 'held', since: this.now, grown: 1, bound: 1});
        this.stage.holds(man);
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
        if (this.now - this._lastDeath < timesOf(man.way).wave / Math.max(1, this._queue.length / TIMES.many))
            return;
        this._queue.shift();
        this._lastDeath = this.now;
        man.state = 'dies';
        man.since = this.now;
        // (The sign of the shadow king's people has left already.)
        Object.assign(man, {burst: false, left: man.way.ravens});
        this.stage.dies(man);
    }

    // What is left of him leaves: for where it waits, or straight home, or to the
    // next one who is him.
    _leavesHim(man) {
        const raven = [...this.ravens.values()].find(one => one.at === 'him' && one.man === man);
        if (!raven)
            return;
        const spot = this.stage.spot(man);
        const next = raven.to === 'man' && this._calls.find(m => m.id === man.id);
        const to = raven.to === 'branch' || (next && spot && !this.stage.spot(next)) ? 'branch' : 'home';
        Object.assign(raven, {at: 'left', to: null, man: null});
        if (!spot) {
            this._offBranch(raven);
            this._throwAway(raven);
            if (to === 'branch')
                this.rest(raven.id, raven.lord, {quiet: true});
            return;
        }
        [raven.x, raven.y] = [Math.round(spot.x) + man.way.die.from[0], spot.top + man.way.die.from[1]];
        if (next && to !== 'branch')
            this._send(next, raven);
        else if (to === 'branch')
            this.rest(raven.id, raven.lord);
        else
            this._goesHome(raven);
    }

    _remove(man) {
        this.men = this.men.filter(m => m !== man);
        this._uncall(man);
        man.state = 'gone';
        this.stage.gone(man);
    }

    // ---- the ravens, and the signs of the other kings ---------------------------

    // Plans a flight for a man or for a sign.
    _plan({lord, way, seed}, from, to, kind, more = {}) {
        return way.plan(from, to, kind, {base: lord?.colour ?? null, seed, ...more});
    }

    _ravenOf(id, lord) {
        let raven = this.ravens.get(id);
        if (!raven) {
            // (It does not call at the same time as the others.)
            raven = {id, key: id, at: null, to: null, man: null, since: this.now, time: Math.floor(this.random() * 60),
                seed: 1 + Math.floor(this.random() * 900), x: 0, y: 0,
                way: wayFor(lord),          // that is what it looks like,
                then: null};                // and what it does when it has landed
            this.ravens.set(id, raven);
        }
        raven.lord = lord;
        return raven;
    }

    _throwAway(raven) {
        this._offBranch(raven);
        this.ravens.delete(raven.key);
    }

    _sitsOn(raven, man) {
        this._offBranch(raven);
        Object.assign(raven, {at: 'arm', to: null, man, way: man.way, since: this.now, wing: null});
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
            return raven.then === 'home' ? raven.wing.to : this.stage.seat(raven);
        const spot = this.stage.spot(raven.man);
        return spot && [spot.x, spot.arm];
    }

    // Does it sit on one who has no place yet? (Then it cannot leave from
    // there, either.)
    _unseen(raven) {
        return ['arm', 'him'].includes(raven.at) && !this.stage.spot(raven.man);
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
        raven.wing = this._plan(raven, from, goal ?? [from[0] + this._outwards(from[0]), raven.way.ravens ? from[1] : ABOVE],
            to === 'home' ? 'home' : 'moves', {low: to === 'branch' ? 3 : 0, lost: !goal});
        raven.wing.lost = !goal;
    }

    // (Without a king it flies up and away, over the longer part of the bar.)
    _outwards(x) {
        return x < (this.stage.middle ?? 0) ? AWAY : -AWAY;
    }

    _goesHome(raven, quiet = false) {
        if (quiet || this._unseen(raven)) {
            this._throwAway(raven);
            return;
        }
        if (raven.at === 'him') {
            this._offBranch(raven);
            raven.to = 'home';
            return;
        }
        if (!raven.way.ravens && raven.at === 'air') {
            // (It gets to where it was going first: see _isFree.)
            this._offBranch(raven);
            raven.then = 'home';
            return;
        }
        this._fly(raven, 'home');
        raven.man = null;
        // (It has nothing more to do with its agent. That may already be somebody
        // else again.)
        if (!raven.way.ravens || !wayFor(raven.lord).ravens) {
            this.ravens.delete(raven.key);
            raven.key = raven;
            this.ravens.set(raven, raven);
        }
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
            this.ravens.delete(raven.key);
            this.stage.greets(raven);
            return;
        }
        Object.assign(raven, {at: raven.to, to: null, since: this.now, wing: null});
        if (raven.at === 'branch')
            raven.way = wayFor(raven.lord);
        this.stage.lands(raven);
        if (raven.then === 'home' && !this._calls.some(man => man.id === raven.id))
            this._goesHome(raven);
        raven.then = null;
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
        // (While it does, a raven beats its wings.)
        raven.hops = hops();
    }
}
