// SPDX-License-Identifier: GPL-3.0-or-later

/* The chests: how looks are won, and what they cost if you do not want to
 * wait for luck.
 *
 * A chest costs coins, and there is always one look in it. How rare a look is
 * says its tier (see PROPS in sprites.js). What the chances are is no secret:
 * the settings window shows them, and this file is all there is to it.
 *
 *   - The chances are the same for every chest, whatever came before.
 *   - Only one thing helps after bad luck: the 20th chest without a legendary
 *     look is sure to hold one.
 *   - An epic or legendary look never comes twice while one of its tier is
 *     missing. For any look you have already you get some coins back.
 *
 * What was in a chest is settled and saved the moment it is paid for; the
 * settings window only shows it afterwards (see chestfilm.js). So it does not
 * matter what happens to the window meanwhile.
 *
 * Coins are earned with messages to Claude. They cannot be bought.
 */
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {coinsLeft} from './shared.js';
import {PROPS, isOwned} from './sprites.js';

export const CHEST = {
    price: 400,
    sure: 20,       // so many chests without a legendary look there are never
};

/* The tiers, the most common first.
 *   chance   how many of 100 chests hold one
 *   back     the coins you get for one you have already
 *   price    what a look costs without a chest: about twice of what it costs
 *            with chests on average (all looks together: 48000 and 24000)
 *   once     true: none comes twice while one is missing
 *   counts   true: it counts whom it kills, for ever
 */
export const TIERS = {
    common: {name: 'Common', chance: 55, back: 100, price: 600, colour: [0.60, 0.64, 0.72]},
    rare: {name: 'Rare', chance: 28, back: 200, price: 1200, colour: [0.29, 0.55, 0.94]},
    epic: {name: 'Epic', chance: 13, back: 400, price: 2400, colour: [0.64, 0.36, 0.95], once: true},
    legendary: {
        name: 'Legendary', chance: 4, back: 1000, price: 4400, colour: [0.95, 0.70, 0.20],
        once: true, counts: true,
    },
};

// The looks of each tier: {tier: [names]}.
export const IN_CHESTS = Object.fromEntries(Object.keys(TIERS).map(tier =>
    [tier, Object.keys(PROPS).filter(name => PROPS[name].tier === tier)]));

export const tierOf = name => TIERS[PROPS[name]?.tier] ?? null;

/* What a look can do, for the ladder of the tiers in the settings. This is the
 * only place that says so: change it here when a look learns something.
 * (dev/test-looks.js checks what can be checked.)
 *   word    what it is called
 *   says    what that means
 *   from    the lowest tier that is meant to have it. All above have it, too.
 *   looks   which looks have it. Without this: all from that tier on.
 *           The settings show how many of a tier do, if it is not all of them.
 */
export const SKILLS = {
    look: {word: 'Own look', says: 'Drawn for this look alone', from: 'common'},
    idle: {word: 'Idle', says: 'Calm while Claude rests: it blinks, and lies down until you ask something', from: 'common'},
    work: {word: 'Work', says: 'Busy while Claude works, and it hops when Claude needs you', from: 'common'},
    gear: {
        word: 'Gear works, too', says: 'What it wears or holds moves differently while Claude works', from: 'rare',
        looks: ['banner', 'necroStaff', 'halo', 'samurai', 'frostStag', 'fallenAngel', 'zeus', 'nomad',
            'windRose', 'stoneWreath', 'sunWheel', 'goldenGates'],
    },
    effect: {word: 'Own effect', says: 'Something about it lives, also at rest', from: 'epic'},
    kill: {
        word: 'Own kill', says: 'It kills in a way that was made for it', from: 'epic',
        looks: ['halo', 'samurai', 'demon', 'fallenAngel', 'zeus', 'nomad', 'windRose', 'stoneWreath', 'sunWheel',
            'goldenGates', 'frostStag'],
    },
    place: {word: 'Own place', says: 'If mascots stand in the title bars, it does so in a place of its own', from: 'legendary'},
    count: {word: 'Kill counter', says: 'It counts whom it kills, for ever', from: 'legendary'},
    change: {
        word: 'Deaths change it',
        says: 'With all it kills and all that die right next to it, it looks mightier, until its chat is closed',
        from: 'legendary',
    },
};

// Which looks of a tier have this skill.
export function whoCan(skill, tier) {
    const order = Object.keys(TIERS);
    const {from, looks} = SKILLS[skill];
    if (order.indexOf(tier) < order.indexOf(from))
        return [];
    return IN_CHESTS[tier].filter(name => !looks || looks.includes(name));
}

const pick = (list, random) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

// A tier by chance. `random` gives numbers from 0 up to 1, without 1.
export function rollTier(random = Math.random) {
    const names = Object.keys(TIERS);
    let left = random() * names.reduce((sum, name) => sum + TIERS[name].chance, 0);
    return names.find(name => (left -= TIERS[name].chance) < 0) ?? names[0];
}

/* What is in a chest.
 *   unlocked   the looks you have
 *   dry        how many chests in a row had no legendary look
 * Returns {name, tier, isNew, back, dry}: `back` are the coins you get back,
 * and `dry` is the new count. */
export function fillChest(unlocked, dry, random = Math.random) {
    const tier = dry + 1 >= CHEST.sure ? 'legendary' : rollTier(random);
    const all = IN_CHESTS[tier];
    const missing = all.filter(name => !unlocked.includes(name));
    const name = pick(TIERS[tier].once && missing.length > 0 ? missing : all, random);
    const isNew = !unlocked.includes(name);
    return {
        name, tier, isNew,
        back: isNew ? 0 : TIERS[tier].back,
        dry: tier === 'legendary' ? 0 : dry + 1,
    };
}

export const isComplete = unlocked =>
    Object.values(IN_CHESTS).flat().every(name => unlocked.includes(name));

// Change several settings at once: all of it is saved, or nothing.
function saveTogether(settings, change) {
    const all = new Gio.Settings({
        settings_schema: settings.settings_schema, backend: settings.backend,
    });
    all.delay();
    change(all);
    all.apply();
    Gio.Settings.sync();
}

/* Pays for a chest and puts what was in it among your looks. Returns what
 * fillChest() returns, or null if there are not enough coins, or nothing is
 * missing any more. */
export function openChest(settings, random = Math.random) {
    const unlocked = settings.get_strv('unlocked');
    if (isComplete(unlocked) || coinsLeft(settings) < CHEST.price)
        return null;
    const found = fillChest(unlocked, settings.get_int('chests-dry'), random);
    const spent = settings.get_int('coins-spent') + CHEST.price - found.back;
    saveTogether(settings, all => {
        all.set_int('coins-spent', spent);
        all.set_int('chests-dry', found.dry);
        if (found.isNew)
            all.set_strv('unlocked', [...unlocked, found.name]);
    });
    return found;
}

// Buys a look without a chest. Returns false if that is not possible.
export function buyLook(settings, name) {
    const unlocked = settings.get_strv('unlocked');
    const price = tierOf(name)?.price;
    if (!price || isOwned(name, unlocked) || coinsLeft(settings) < price)
        return false;
    saveTogether(settings, all => {
        all.set_int('coins-spent', settings.get_int('coins-spent') + price);
        all.set_strv('unlocked', [...unlocked, name]);
    });
    return true;
}

// ---- how many it has killed --------------------------------------------------

export const countsKills = name => Boolean(tierOf(name)?.counts);

// (A look that counted once and does not any more keeps its number, but it is
// not shown.)
export function killsOf(settings, name) {
    if (!countsKills(name))
        return 0;
    return settings?.get_value('kills').deepUnpack()[name] ?? 0;
}

// One more. Returns how many it has now, or 0 if this look does not count.
export function countKill(settings, name) {
    if (!settings || !countsKills(name))
        return 0;
    const kills = settings.get_value('kills').deepUnpack();
    kills[name] = (kills[name] ?? 0) + 1;
    settings.set_value('kills', new GLib.Variant('a{su}', kills));
    return kills[name];
}
