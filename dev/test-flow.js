/* Tests what becomes of those who work for the shadow king (flow.js), and
 * where they stand (row.js), without a screen: a stage that only writes down
 * what it is told, and a clock that is moved by hand.
 *
 *   gjs -m dev/test-flow.js        prints PASS or FAIL for every check
 */
import System from 'system';

import {Flow, TIMES} from '../claude-mascots@tom.local/flow.js';
import {lineUp, nextTo} from '../claude-mascots@tom.local/row.js';
import {seats} from '../claude-mascots@tom.local/branch.js';
import {CRUSH} from '../claude-mascots@tom.local/crush.js';

let failed = 0;
function check(what, wanted, found) {
    const [a, b] = [wanted, found].map(v => (typeof v === 'string' ? v : JSON.stringify(v)));
    print(`${a === b ? 'PASS' : 'FAIL'}  ${what}${a === b ? '' : `: wanted “${a}”, found “${b}”`}`);
    failed += a === b ? 0 : 1;
}
const between = (what, from, to, found) => check(`${what} (${found.toFixed(2)})`, true, found >= from && found <= to);

// A bar with the king at the left. Everybody who comes stands further right.
function play({random = Math.random} = {}) {
    const told = [];
    let places = 0;
    const king = {slain: 0, x: 70, there: true, seen: true};
    // (While `bar.covered`, whoever comes gets no place.)
    const bar = {covered: false};
    const x = man => (man.x ??= bar.covered ? undefined : 120 + 54 * (places++ % 12));
    const stage = {
        middle: 720,
        ready: man => man.lord.seen,
        head: lord => (lord.there ? [lord.x, 8] : null),
        spot: man => (x(man) === undefined ? null : {x: man.x, top: 0, arm: 14}),
        seat: raven => [1300 - 16 * (flow.branch.indexOf(raven) + 1), 22],
        branched() {},
    };
    for (const what of ['sends', 'turns', 'whole', 'holds', 'dies', 'bursts', 'gone', 'lands', 'greets'])
        stage[what] = (one, way) => told.push({what, id: one.id ?? 'king', one, way, at: flow.now});
    const flow = new Flow(stage, random);
    let now = 0;
    return {
        flow, king, told, bar,
        // Let so many seconds pass, as the screen does: picture by picture.
        wait(seconds, each = 1 / 60) {
            for (const end = now + seconds; now < end - 1e-9;) {
                now = Math.min(end, now + each);
                flow.step(now);
            }
        },
        // Until nothing goes on any more. How long did that take?
        settle(most = 60) {
            const from = now;
            while (flow.busy && now - from < most)
                this.wait(1 / 60);
            return now - from;
        },
        // What was told since the last time.
        news: () => told.splice(0).map(({what, id}) => `${what} ${id}`).join(', '),
        states: () => flow.men.map(man => man.state).join(' '),
        where: id => {
            const raven = flow.ravens.get(id);
            return !raven ? 'nowhere' : raven.at === 'air' ? `to ${raven.to}` : raven.at;
        },
    };
}

print('== one agent, from the beginning to the end');
let one = play();
let a = one.flow.call('a', one.king);
check('nothing is seen of him at first', 'called', a.state);
one.wait(0.1);
check('two ravens leave', 'sends king', one.news());
let took = 0.1 + one.settle();
check('one turns into him, the other one lands, the vines come and hold him',
    'turns a, lands a, whole a, holds a', one.news());
between('that takes about two and a half seconds', 2.3, 2.9, took);
check('they have grown', [1, 1, 'held'], [a.grown, a.bound, a.state]);
check('the raven sits on his arm', 'arm', one.where('a'));
one.wait(600);
check('nothing else happens while he works', '', one.news());

one.flow.finish(a);
check('finished: his raven leaves at once', 'to branch', one.where('a'));
one.wait(CRUSH.bursts + 0.05);
check('he bursts', 'dies a, bursts a', one.news());
one.settle();
check('nothing is left of him, and the raven is on the branch', 'gone a, lands a', one.news());
check('nobody is there', '', one.states());
one.wait(3600);
check('there it stays', 'branch', one.where('a'));
one.flow.dismiss('a');
check('you send it home', 'to home', one.where('a'));
one.settle();
check('and it is there', 'greets a', one.news());
check('nothing is left', [0, 0, false], [one.flow.ravens.size, one.flow.branch.length, one.flow.busy]);

print('== fast coming and going');
one = play();
a = one.flow.call('a', one.king);
one.flow.finish(a, {stays: false});
check('gone before a raven left: nobody has seen anything', 'gone a', one.news());
one.settle();
check('and nothing comes', '', one.news());
a = one.flow.call('a', one.king);
one.flow.finish(a);
one.settle();
check('the same, but finished: only a raven, to the branch', 'gone a, lands a', one.news());
one.flow.dismiss('a');
one.settle();
one.news();

a = one.flow.call('a', one.king);
one.wait(0.5);
one.flow.finish(a);
one.settle();
check('finished while his ravens fly: he arises first, then he dies',
    'sends king, turns a, whole a, holds a, dies a, bursts a, gone a', one.news().replace(', lands a', ''));
check('his raven does not wait for that', 'branch', one.where('a'));
one.flow.dismiss('a');
one.settle();
one.news();

a = one.flow.call('a', one.king);
one.settle();
one.news();
one.flow.finish(a, {stays: false});
check('one who only looked something up: his raven flies straight home', 'to home', one.where('a'));
one.settle();
check('and he is crushed like the others', 'dies a, bursts a, gone a', one.news().replace('greets a, ', ''));

print('== new work');
one = play();
a = one.flow.call('a', one.king);
one.settle();
one.flow.finish(a);
one.settle();
one.news();
let b = one.flow.call('a', one.king);
one.wait(0.1);
check('his raven comes back from the branch', 'to arm', one.where('a'));
check('and leaves its place there', 0, one.flow.branch.length);
one.settle();
check('it is on the arm of a new one', ['arm', true, 'held'], [one.where('a'), one.flow.ravens.get('a').man === b, b.state]);
check('the king sent another one, that became him', 'sends king, turns a, whole a, holds a', one.news().replace('lands a, ', ''));

one.flow.finish(b);
one.wait(0.4);
let c = one.flow.call('a', one.king);
check('while the old one dies, the new one is called', 'dies called', one.states());
one.settle();
check('one dies, the other one arises', ['held', true], [one.states(), one.flow.men[0] === c]);
check('nobody bursts twice', 1, one.told.filter(({what}) => what === 'bursts').length);
one.news();
one.flow.finish(c);
one.flow.dismiss('a');
one.wait(0.2);
check('sent home at once', 'to home', one.where('a'));
c = one.flow.call('a', one.king);
one.wait(0.2);
check('new work: it turns round in the air', 'to arm', one.where('a'));
one.settle();
check('and one of them is left', 'held', one.states());

print('== many of them');
for (const [count, comes, goes] of [[5, 3.4, 2.7], [12, 4.6, 3.6]]) {
    one = play();
    const men = Array.from({length: count}, (_, i) => one.flow.call(`${i}`, one.king));
    between(`${count} called together are all held soon`, comes - 0.8, comes + 0.1, one.settle());
    one.news();
    men.forEach(man => one.flow.finish(man));
    const from = one.flow.now;
    let first = null, last = null, together = 0;
    while (one.flow.men.length) {
        one.wait(1 / 60);
        together = Math.max(together, one.flow.men.filter(m => m.state === 'dies').length);
    }
    for (const {what, at} of one.told.filter(news => news.what === 'dies')) {
        first ??= at - from;
        last = what && at - from;
    }
    between(`${count} finished together are all gone soon`, goes - 0.9, goes + 0.1, one.flow.now - from);
    check('the first one dies at once', true, first < 0.05);
    check('and the others one after the other', true, last > 0.7);
    check('in the order in which they were finished', men.map(m => m.id).join(' '),
        one.told.filter(({what}) => what === 'dies').map(({id}) => id).join(' '));
    one.settle();
    check('all their ravens sit on the branch, the oldest first', men.map(m => m.id).join(' '),
        one.flow.branch.map(raven => (raven.at === 'branch' ? raven.id : '?')).join(' '));
    one.news();
    men.forEach(man => one.flow.dismiss(man.id));
    one.settle();
    check('all of them sent home', [count, 0], [one.told.filter(({what}) => what === 'greets').length, one.flow.ravens.size]);
}
one = play();
const early = one.flow.call('early', one.king);
one.settle();
const late = one.flow.call('late', one.king);
one.wait(0.6);
one.flow.finish(late);
one.flow.finish(early);
one.wait(0.3);
check('nobody waits for one who has to arise first', 'dies', early.state);

print('== the king');
one = play();
one.king.seen = false;
a = one.flow.call('a', one.king);
one.wait(2);
check('he is not there yet: nothing comes', ['called', ''], [one.states(), one.news()]);
one.king.seen = true;
one.settle();
check('now it does', 'held', one.states());
one.king.there = false;
one.flow.finish(a, {stays: false});
one.wait(0.1);
check('he is gone: the raven is lost', true, one.flow.ravens.get('a').wing.lost);
one.settle();
check('and flies off', 0, one.flow.ravens.size);
one = play();
one.king.seen = one.king.there = false;
a = one.flow.call('a', one.king);
one.settle();
check('he never comes: his people arise all the same', 'held', one.states());
one = play();
a = one.flow.call('a', one.king);
one.wait(0.3);
one.king.x = 900;
one.settle();
check('he walks: nobody minds', ['held', 'arm'], [a.state, one.where('a')]);
one.flow.finish(a);
one.settle();
one.flow.dismiss('a');
one.wait(0.3);
one.king.x = 300;
one.wait(0.3);
check('a raven on its way home follows him', 300, one.flow.ravens.get('a').wing.to[0]);
// Two of them.
const other = {slain: 0, x: 400, there: true, seen: true};
a = one.flow.call('one', one.king);
b = one.flow.call('two', other);
one.settle();
one.news();
one.flow.finish(a);
one.flow.finish(b);
one.settle();
check('two kings: their ravens sit on one branch', 'one two', one.flow.branch.map(raven => raven.id).join(' '));
check('and know whose they are', [true, true], [one.flow.branch[0].lord === one.king, one.flow.branch[1].lord === other]);

print('== he walks to the corner, and back');
one = play();
a = one.flow.call('a', one.king);
one.settle();
one.news();
a.leaving = true;
one.wait(TIMES.lets + 0.05);
check('the vines let go of the ground, not of him', [0, 1], [a.grown, a.bound]);
one.flow.finish(a);
one.wait(3);
check('finished meanwhile: he gets there first', 'held', a.state);
a.leaving = false;
one.settle();
check('they hold him again, and he dies there', 'dies a, bursts a, gone a', one.news().replace('lands a, ', ''));

print('== without a show');
one = play();
a = one.flow.call('a', one.king, {quiet: true});
b = one.flow.rest('b', one.king, {quiet: true});
check('all is as it was before the lock screen', ['held', 1, 'arm', 'branch', false], [a.state, a.grown, one.where('a'), one.where('b'), one.flow.busy]);
one.wait(10);
check('and nothing is played again', '', one.news());
one.flow.finish(a, {quiet: true});
one.flow.dismiss('b', {quiet: true});
one.flow.align();
check('no animations: gone at once', ['gone a', 'branch', 'nowhere', false], [one.news(), one.where('a'), one.where('b'), one.flow.busy]);
a = one.flow.call('a', one.king, {quiet: true});
check('new work: there at once', ['arm', 0], [one.where('a'), one.flow.branch.length]);
one.flow.rest('c', one.king);
check('one that is found finished: a raven, from the king', 'to branch', one.where('c'));
one.settle();
one.news();
// The computer had no time for hours.
b = one.flow.call('d', one.king);
one.flow.finish(a);
one.wait(20000, 20000);
check('a long break: all of it has happened, in order', ['held', 'branch', false], [one.states(), one.where('a'), one.flow.busy]);
check('and nothing was left out', 'bursts d', one.news().includes('bursts a') ? 'bursts d' : 'nothing');

print('== a window covers the bar');
// After the lock screen nobody has a place yet, and gets none as long as the
// bar is not there.
one = play();
one.bar.covered = true;
a = one.flow.call('a', one.king, {quiet: true});
one.flow.finish(a);
check('finished without a place: gone at once, his raven is on the branch',
    ['gone a', 0, 'branch', false], [one.news(), one.flow.men.length, one.where('a'), one.flow.busy]);
a = one.flow.call('b', one.king, {quiet: true});
one.flow.finish(a, {stays: false});
check('one that only looked something up: nothing is left', ['gone b', 'nowhere'], [one.news(), one.where('b')]);
a = one.flow.call('c', one.king, {quiet: true});
one.flow.drop(a);
check('without a king: his raven is gone, too', [0, 'nowhere'], [one.flow.men.length, one.where('c')]);
a = one.flow.adopt('d', one.king);
check('with another one: held at once', ['held', 'arm', false], [a.state, one.where('d'), one.flow.busy]);
a = one.flow.call('e', one.king);
one.wait(60);
check('one who is called waits', 'called', a.state);
one.bar.covered = false;
one.news();
one.settle();
check('until the bar is there again', 'sends king, turns e, lands e, whole e, holds e', one.news());

print('== another king is chosen');
one = play();
a = one.flow.adopt('a', one.king, {perched: true});
check('the vines take one who was there already', ['grows', 'arm'], [a.state, one.where('a')]);
one.settle();
check('and hold him', 'holds a', one.news());
one.flow.drop(a, {keeps: true});
check('they let him go, and he keeps his raven', [0, 'nowhere', false], [one.flow.men.length, one.where('a'), one.flow.busy]);
a = one.flow.adopt('a', one.king);
check('one without a raven gets one', 'to arm', one.where('a'));
one.wait(0.2);
one.flow.drop(a);
check('and without him it turns round', 'to home', one.where('a'));
one.settle();
check('nothing is left', [0, 0], [one.flow.men.length, one.flow.ravens.size]);

print('== whatever happens, in any order');
let seed = 11;
const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647;
let trouble = '';
for (let round = 0; round < 40 && !trouble; round++) {
    one = play({random: dice});
    const men = new Map();      // id -> the man who lives
    for (let i = 0; i < 250 && !trouble; i++) {
        const id = `${Math.floor(dice() * 12)}`;
        const man = men.get(id);
        const what = dice();
        if (what < 0.35 && !man) {
            men.set(id, dice() < 0.8 ? one.flow.call(id, one.king, {quiet: dice() < 0.1}) : one.flow.adopt(id, one.king));
        } else if (what < 0.65 && man) {
            one.flow.finish(man, {stays: dice() < 0.7, quiet: dice() < 0.1});
            men.delete(id);
        } else if (what < 0.8) {
            one.flow.dismiss(id, {quiet: dice() < 0.1});
        } else if (what < 0.84 && man) {
            one.flow.drop(man, {keeps: dice() < 0.5});
            men.delete(id);
        } else if (what < 0.87) {
            one.king.there = dice() < 0.7;
        } else if (what < 0.92 && man?.state === 'held') {
            man.leaving = !man.leaving;
        } else if (what < 0.95) {
            one.bar.covered = !one.bar.covered;
        }
        one.wait(dice() * (dice() < 0.1 ? 4 : 0.4), 1 / 30);
        const {flow} = one;
        if (new Set(flow.branch).size !== flow.branch.length)
            trouble = 'a raven sits there twice';
        for (const raven of flow.branch) {
            if (flow.ravens.get(raven.id) !== raven)
                trouble = 'a raven on the branch that is not there';
        }
        for (const raven of flow.ravens.values()) {
            if (![raven.x, raven.y, ...raven.wing ? raven.wing.to : []].every(Number.isFinite))
                trouble = 'a raven that is nowhere';
            if (raven.at === 'arm' && !flow.men.includes(raven.man))
                trouble = 'a raven on nobody';
        }
        for (const [key, living] of men) {
            if (!flow.men.includes(living) || living.over)
                trouble = `${key} is lost`;
        }
    }
    one.flow.men.forEach(man => (man.leaving = false));
    one.bar.covered = false;
    one.settle(120);
    if (one.flow.busy)
        trouble ||= 'it never ends';
    if (one.flow.men.length !== men.size)
        trouble ||= `${one.flow.men.length} are left instead of ${men.size}`;
    for (const news of ['bursts', 'gone']) {
        const all = one.told.filter(({what}) => what === news).map(({one: man}) => man);
        if (new Set(all).size !== all.length)
            trouble ||= `${news} twice`;
    }
}
check('10 000 things in any order', '', trouble);

print('== where they stand');
const man = (at = null, more = {}) => ({width: 50, left: 13, name: 0, man: true, dies: false, at, ...more});
const plain = (at = null, more = {}) => ({width: 32, left: 0, name: 0, man: false, dies: false, at, ...more});
const PAD = 4;
let row = lineUp([plain(), man(), man()], {pad: PAD, room: 600});
check('one next to the other', [[4, 53, 107], 148], [row.at, row.width]);
row = lineUp([plain(), man(null, {name: 60}), man()], {pad: PAD, room: 600});
check('names take room', [[4, 53, 167], 208], [row.at, row.width]);
check('nobody there', 0, lineUp([], {pad: PAD, room: 600}).width);
row = lineUp([plain(), ...Array.from({length: 12}, () => man())], {pad: PAD, room: 500});
check('little room: they stand closer', true, row.width <= 501 && row.at[0] === 4);
row = lineUp([plain(), ...Array.from({length: 12}, () => man())], {pad: PAD, room: 100});
check('but never on top of each other', true, row.at.every((at, i) => i < 2 || at - row.at[i - 1] >= 11));
row = lineUp([plain(4), man(53, {dies: true, name: 40}), man(147)], {pad: PAD, room: 600});
check('one dies: nobody moves', [[4, 53, 147], 188], [row.at, row.width]);
row = lineUp([plain(4), man(53, {dies: true}), man(107), man(), man()], {pad: PAD, room: 600});
check('and who comes now stands behind them', [4, 53, 107, 161, 215], row.at);
row = lineUp([plain(4), man(53, {dies: true}), man(107), man(), man()], {pad: PAD, room: 220});
check('closer, if there is little room', true, row.at[3] < 161 && row.at[4] - row.at[3] < 54 && row.at[4] > row.at[3]);
row = lineUp([plain(4), man(53), man(107), man(161)], {pad: PAD, room: 600});
check('then the others move up', [4, 53, 107, 161], row.at);

print('== who is next to him');
const here = (from, to, more = {}) => ({from, to, name: 0, gone: false, ...more});
const REACH = 60;
const him = here(200, 250, {gone: true, name: 80});
const names = list => list.map(found => found?.is ?? null);
check('one on each side, also with a name in between', ['left', 'right'], names(nextTo(
    [here(50, 100, {name: 90, is: 'left'}), him, here(334, 384, {is: 'right'}), here(390, 440, {is: 'far'})], him, REACH)));
check('one who dies as well does not count', [null, 'right'], names(nextTo(
    [him, here(334, 384, {gone: true, name: 70}), here(460, 510, {is: 'right'})], him, REACH)));
check('one at the other end of the bar stays clean', [null, null], names(nextTo(
    [him, here(1200, 1250, {is: 'far'})], him, REACH)));
check('nobody there', [null, null], nextTo([him], him, REACH));

print('== the branch');
let {list, reach} = seats(3, [40, 0, 60]);
check('the first one sits next to the edge', true, list[0].x > list[1].x && list[1].x > list[2].x);
check('all on one limb', [0, 0, 0], list.map(seat => seat.limb));
check('it reaches further than the last one', true, reach[0] > -list[2].x);
({list, reach} = seats(12, []));
check('many: on two limbs', 6, list.filter(seat => seat.limb === 1).length);
check('that need less room than their names would', true, Math.max(...reach) < 140);
check('nobody there: no branch', [0, 0], seats(0, []).reach);

print(failed ? `\n${failed} checks failed.` : '\nAll checks passed.');
System.exit(failed ? 1 : 0);
