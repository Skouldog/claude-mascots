// SPDX-License-Identifier: GPL-3.0-or-later

/* The row at the left of the bar, where those stand that work: who is where,
 * and who is next to whom. All of it in the pixels of the screen, and none of
 * it knows how a mascot looks.
 */

// What holds the people of a king may reach into each other, if there is no
// other way to find room for all of them, until so much of each is left.
const BARE = 8;
// And one who comes while others die gets so much room, at least.
const LEAST = 24;

/* Lines them up. While one of them dies nobody moves: he keeps his place
 * until nothing is left of him, and whoever comes meanwhile stands behind the
 * last one.
 *   row    [{width, left, name, man, dies, at}], from left to right:
 *            left   how far his body is from the left edge of his picture
 *            name   the room that his name takes next to him
 *            man    true for one who is held by something (the others are
 *                   never moved closer)
 *            dies   true for one who is finished
 *            at     where his body begins now, or null if he has no place yet
 *   pad    the room between two of them
 *   room   how wide all of it may be
 *   px     how big a pixel is
 * Returns {at: where the body of each of them begins, width: of all of it}.
 */
export function lineUp(row, {pad, room, px = 1}) {
    const lessOf = (one, tight) => (one.man ? Math.min(tight, Math.max(0, one.width - BARE * px)) : 0);
    const place = (list, from, tight) => {
        let x = from;
        return list.map(one => {
            const less = lessOf(one, tight);
            const at = Math.round(x + one.left - less / 2);
            x += one.width + one.name + pad - less;
            return at;
        });
    };
    const wide = (list, tight = 0) => list.reduce((sum, one) => sum + one.width + one.name + pad - lessOf(one, tight), 0);
    // How much closer those who are held have to stand, so that all find room.
    const squeeze = (list, short, most) => {
        const men = list.filter(one => one.man).length;
        return men && short > 0 ? Math.min(most, short / men) : 0;
    };

    if (!row.some(one => one.dies)) {
        const tight = squeeze(row, pad + wide(row) - room, Infinity);
        return {at: place(row, pad, tight), width: row.length ? pad + wide(row, tight) : 0};
    }

    const fresh = row.filter(one => one.at === null);
    const there = row.filter(one => one.at !== null);
    const end = Math.max(pad, ...there.map(one => one.at - one.left + one.width + one.name + pad));
    const men = fresh.filter(one => one.man);
    const least = Math.min(...men.map(one => one.width + pad)) - LEAST * px;
    const tight = squeeze(fresh, end + wide(fresh) - room, Math.max(0, least));
    const takes = wide(fresh, tight);
    // (Not even that is enough: then they stand in front of the last ones.)
    const from = fresh.length ? Math.max(pad, Math.min(end, room - takes)) : end;
    const places = place(fresh, from, tight);
    return {
        at: row.map(one => (one.at === null ? places[fresh.indexOf(one)] : one.at)),
        width: Math.max(end, from + takes),
    };
}

/* Who stands next to him, to his left and to his right: the nearest one on
 * each side, or null. That there is a name in between, or somebody who is just
 * being crushed, does not matter, but nobody who is further away than `reach`
 * is next to him.
 *   row   [{from, to, name, gone}], of all in the bar:
 *           from, to   where his picture begins and ends
 *           name       the room that his name takes behind it
 *           gone       true for one who is not to be seen any more
 */
export function nextTo(row, him, reach) {
    const side = (list, gapTo) => {
        let empty = 0;
        let last = him;
        for (const one of list) {
            empty += Math.max(0, gapTo(last, one));
            if (empty > reach)
                return null;
            if (!one.gone)
                return one;
            last = one;
        }
        return null;
    };
    const middle = one => (one.from + one.to) / 2;
    const others = row.filter(one => one !== him).sort((a, b) => middle(a) - middle(b));
    const left = others.filter(one => middle(one) < middle(him)).reverse();
    const right = others.filter(one => middle(one) >= middle(him));
    return [
        side(left, (last, one) => last.from - one.to - one.name),
        side(right, (last, one) => one.from - last.to - last.name),
    ];
}
