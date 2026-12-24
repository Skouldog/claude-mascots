// The tests of dev/test-chests.sh, which starts this in a throwaway folder.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

import {
    CHEST, IN_CHESTS, TIERS, buyLook, countKill, fillChest, isComplete, killsOf, openChest, rollTier, tierOf,
} from '../claude-mascots@tom.local/chests.js';
import {coinsFile, coinsLeft} from '../claude-mascots@tom.local/shared.js';
import {PROPS, isOwned} from '../claude-mascots@tom.local/sprites.js';

const [room] = System.programArgs;
if (!coinsFile().get_path().startsWith(room))
    throw new Error('these would be your own coins');

let failed = 0;
function check(what, good, more = '') {
    print(`${good ? 'PASS' : 'FAIL'}  ${what}${more ? `  (${more})` : ''}`);
    failed += good ? 0 : 1;
}
// Chance that is the same every time.
function dice(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const schema = Gio.SettingsSchemaSource.new_from_directory(room, null, false)
    .lookup('org.gnome.shell.extensions.claude-mascots', false);
function person({coins = 0, spent = 0, unlocked = [], dry = 0} = {}) {
    GLib.file_set_contents(coinsFile().get_path(), 'c'.repeat(coins));
    const settings = new Gio.Settings({settings_schema: schema, backend: Gio.memory_settings_backend_new()});
    settings.set_int('coins-spent', spent);
    settings.set_strv('unlocked', unlocked);
    settings.set_int('chests-dry', dry);
    return settings;
}
const state = s => JSON.stringify(['coins-spent', 'chests-dry', 'unlocked', 'kills'].map(k => s.get_value(k).recursiveUnpack()));
const ALL = Object.values(IN_CHESTS).flat();
const names = Object.keys(TIERS);

print('== what there is');
check('22 looks in the chests: 6, 5, 5 and 6', names.map(t => IN_CHESTS[t].length).join() === '6,5,5,6');
check('the chances make 100', names.reduce((n, t) => n + TIERS[t].chance, 0) === 100);
check('the free looks are not in them', Object.keys(PROPS).filter(n => isOwned(n)).every(n => !ALL.includes(n)));
check('no king and none of his people are in them', ALL.every(n => !PROPS[n].royal && !PROPS[n].court));
check('all looks without chests: 48000 coins', ALL.reduce((n, l) => n + tierOf(l).price, 0) === 48000);
check('the rarer, the dearer', names.every((t, i) => !i || TIERS[t].price > TIERS[names[i - 1]].price));

print('== the chances');
{
    const random = dice(1), n = 400000, got = Object.fromEntries(names.map(t => [t, 0]));
    for (let i = 0; i < n; i++)
        got[rollTier(random)]++;
    for (const t of names) {
        const share = got[t] / n * 100;
        check(`${TIERS[t].name}: ${TIERS[t].chance} %`, Math.abs(share - TIERS[t].chance) < 0.25, `${share.toFixed(2)} %`);
    }
    const edges = [[0, 'common'], [0.5499, 'common'], [0.5501, 'rare'], [0.8299, 'rare'], [0.8301, 'epic'], [0.9599, 'epic'], [0.9601, 'legendary'], [0.9999999, 'legendary']];
    check('also at the edges', edges.every(([r, t]) => rollTier(() => r) === t));
    // Every look of a tier is as likely as the others.
    const looks = {};
    for (let i = 0; i < n; i++) {
        const f = fillChest(ALL, 0, random);
        looks[f.name] = (looks[f.name] ?? 0) + 1;
    }
    check('every look of a tier is as likely as the others', ALL.every(l => {
        const t = PROPS[l].tier;
        return Math.abs(looks[l] / n * 100 - TIERS[t].chance / IN_CHESTS[t].length) < 0.2;
    }));
}

print('== the promise after bad luck');
{
    const never = () => 0.1;        // always a common one
    let dry = 0, count = 0, found;
    do {
        found = fillChest([], dry, never);
        dry = found.dry;
        count++;
    } while (found.tier !== 'legendary' && count < 100);
    check(`with the worst luck the ${CHEST.sure}th chest is legendary`, count === CHEST.sure, `the ${count}th`);
    check('then it counts from the start again', dry === 0);
    check('the one before that is not', fillChest([], CHEST.sure - 2, never).tier === 'common');
    const random = dice(2);
    let longest = 0, now = 0;
    dry = 0;
    for (let i = 0; i < 200000; i++) {
        const f = fillChest(ALL, dry, random);
        dry = f.dry;
        now++;
        longest = Math.max(longest, now);
        if (f.tier === 'legendary')
            now = 0;
    }
    check('in 200000 chests it never takes longer', longest <= CHEST.sure, `at most ${longest}`);
}

print('== twice');
{
    const random = dice(3);
    let early = 0, wrongBack = 0, wrongNew = 0;
    for (let i = 0; i < 100000; i++) {
        const have = ALL.filter(() => random() < 0.6);
        const f = fillChest(have, Math.floor(random() * CHEST.sure), random);
        const missing = IN_CHESTS[f.tier].some(l => !have.includes(l));
        if (TIERS[f.tier].once && missing && !f.isNew)
            early++;
        if (f.back !== (f.isNew ? 0 : TIERS[f.tier].back))
            wrongBack++;
        if (f.isNew === have.includes(f.name) || PROPS[f.name].tier !== f.tier)
            wrongNew++;
    }
    check('epic and legendary never come twice while one is missing', early === 0);
    check('what comes back is right: 100, 200, 400, 1000', wrongBack === 0 && names.map(t => TIERS[t].back).join() === '100,200,400,1000');
    check('new is what you did not have', wrongNew === 0);
}

print('== paying');
{
    let s = person({coins: 399});
    let before = state(s);
    check('399 coins are not enough', openChest(s) === null && state(s) === before);

    s = person({coins: 400});
    let f = openChest(s, () => 0.1);
    check('400 are, and then there are none left', f?.isNew && coinsLeft(s) === 0 && s.get_strv('unlocked').join() === f.name);
    before = state(s);
    check('a second click right after it does nothing', openChest(s) === null && state(s) === before);

    // What you had stays yours.
    const mine = ['halo', 'whip', 'torch', 'mushroomCap'];
    s = person({coins: 1143, spent: 650, unlocked: mine});
    check('coins and looks from before the chests are still there', coinsLeft(s) === 493 && mine.every(l => isOwned(l, s.get_strv('unlocked'))));
    f = openChest(s, dice(9));
    check('and after a chest, too', coinsLeft(s) === 93 + f.back && mine.every(l => s.get_strv('unlocked').includes(l)));

    // A look you have: 0.1 is a common one, and 0 the first of them.
    s = person({coins: 1000, unlocked: [IN_CHESTS.common[0]]});
    const two = [0.1, 0];
    f = openChest(s, () => two.shift() ?? 0);
    check('a common one twice: 400 paid, 100 back', !f.isNew && coinsLeft(s) === 700 && s.get_strv('unlocked').length === 1);

    s = person({coins: 400, unlocked: ALL.filter(l => l !== 'torch'), dry: CHEST.sure - 1});
    f = openChest(s, () => 0);
    check('more back than was ever spent is not lost', !f.isNew && f.tier === 'legendary' && coinsLeft(s) === 1000);

    s = person({coins: 5000, unlocked: ALL});
    before = state(s);
    check('with all looks there is no chest to pay for', isComplete(ALL) && openChest(s) === null && state(s) === before);
}

print('== without a chest');
{
    let s = person({coins: 4399});
    let before = state(s);
    check('4399 coins are not enough for the fallen angel', !buyLook(s, 'fallenAngel') && state(s) === before);
    s = person({coins: 4400});
    check('4400 are, and it is yours then', buyLook(s, 'fallenAngel') && coinsLeft(s) === 0 && isOwned('fallenAngel', s.get_strv('unlocked')));
    s = person({coins: 9000, unlocked: ['fallenAngel']});
    before = state(s);
    check('nothing is paid twice', !buyLook(s, 'fallenAngel') && state(s) === before);
    check('kings, free looks and nonsense are not for sale', ['shadowKing', 'king', 'sword', 'nonsense'].every(l => !buyLook(s, l)) && state(s) === before);
}

print('== many people, until each has all looks');
{
    const random = dice(7), n = 1500, paid = [];
    let chests = 0;
    for (let i = 0; i < n; i++) {
        let have = [], dry = 0, sum = 0;
        while (!isComplete(have)) {
            const f = fillChest(have, dry, random);
            sum += CHEST.price - f.back;
            dry = f.dry;
            if (f.isNew)
                have = [...have, f.name];
            chests++;
        }
        paid.push(sum);
    }
    paid.sort((a, b) => a - b);
    const mean = paid.reduce((a, b) => a + b, 0) / n;
    check('about 24000 coins on average', Math.abs(mean - 24000) < 700,
        `${Math.round(mean)}, ${(chests / n).toFixed(1)} chests, one in 20 pays ${paid[Math.floor(n * 0.95)]} or more`);

    // And with real settings: open and buy, in any order.
    let below = 0, wrong = 0;
    for (let i = 0; i < 40; i++) {
        const p = person({coins: 30000});
        let left = coinsLeft(p);
        while (!isComplete(p.get_strv('unlocked')) && left >= CHEST.price) {
            const have = p.get_strv('unlocked').length;
            if (random() < 0.04) {
                const l = ALL[Math.floor(random() * ALL.length)];
                if (buyLook(p, l))
                    left -= tierOf(l).price;
            } else {
                const f = openChest(p, random);
                left += f.back - CHEST.price;
                if (p.get_strv('unlocked').length !== have + (f.isNew ? 1 : 0))
                    wrong++;
            }
            const now = p.get_strv('unlocked');
            if (coinsLeft(p) !== left || new Set(now).size !== now.length)
                wrong++;
            if (30000 - p.get_int('coins-spent') < 0)
                below++;
        }
    }
    check('the coins add up after every step, and no look is there twice', wrong === 0);
    check('the coins are never below zero', below === 0);
}

print('== counting kills');
{
    const s = person();
    check('the fallen angel counts', countKill(s, 'fallenAngel') === 1 && countKill(s, 'fallenAngel') === 2 && killsOf(s, 'fallenAngel') === 2);
    check('each for itself', countKill(s, 'nomad') === 1 && killsOf(s, 'fallenAngel') === 2 && killsOf(s, 'windRose') === 0);
    check('the others do not count', countKill(s, 'halo') === 0 && countKill(s, 'sword') === 0 && countKill(null, 'nomad') === 0);

    // Zeus was legendary once. Who has him keeps him, and what he had counted.
    const old = person({coins: 400, unlocked: ['zeus']});
    old.set_value('kills', new GLib.Variant('a{su}', {zeus: 7, nomad: 2}));
    check('Zeus is epic now, and does not count any more', PROPS.zeus.tier === 'epic' && countKill(old, 'zeus') === 0 && killsOf(old, 'zeus') === 0);
    countKill(old, 'nomad');
    check('what he had counted is still there', old.get_value('kills').deepUnpack().zeus === 7 && killsOf(old, 'nomad') === 3);
    check('who has him keeps him', isOwned('zeus', old.get_strv('unlocked')) && !buyLook(old, 'zeus'));
}

print(failed ? `\n${failed} checks failed.` : '\nAll checks passed.');
System.exit(failed ? 1 : 0);
