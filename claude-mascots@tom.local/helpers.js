// SPDX-License-Identifier: GPL-3.0-or-later

/* The helper agents of a chat: what they are called on the bar.
 *
 * A chat can hand out work to helper agents that go on in the background,
 * inside the chat itself. Each of them has a mascot of its own (see
 * extension.js), and next to it stands a short name. Claude Code only knows
 * the whole name of a job, like "Tests for the login page". There is no
 * room for that in the bar, and the jobs of one chat often begin alike. So
 * the name on the bar is one word of it: the one that tells it from the
 * others.
 */

// Words that say what is done, or join others, but not what it is about.
const DULL = new Set((
    'the and for with from into about look check read find fetch get make build fix test review ' +
    'write update page pages view task agent helper prototype prototypes new ' +
    'der die das den dem des ein eine einen für und oder mit von vom zur zum als auf aus bei nach ' +
    'nicht wie seite seiten bau bauen baut prüfen prüft lesen suchen zeigt machen neu neue neuer ' +
    'prototyp prototypen aufgabe').split(' '));

const wordsOf = name => name.split(/[^\p{L}\p{N}_.+#-]+/u)
    .map(word => word.replace(/^[-.]+|[-.]+$/g, ''))
    .filter(word => word.length > 2);

// Do two words mean the same thing? ("Prototyp", "Prototypen")
function alike(a, b) {
    const [short, long] = [a.toLowerCase(), b.toLowerCase()].sort((x, y) => x.length - y.length);
    return short === long || (short.length > 4 && long.startsWith(short));
}

/* The short name of a job. `others`: the whole names of the other jobs of the
 * same chat. The longer a word, and the nearer to the beginning, the better.
 */
export function shortName(name, others = []) {
    const taken = others.flatMap(wordsOf);
    const words = wordsOf(name);
    let best = null;
    let most = -Infinity;
    words.forEach((word, i) => {
        const points = Math.min(word.length, 14) - 1.5 * i -
            (DULL.has(word.toLowerCase()) ? 40 : 0) -
            (/^\p{Ll}/u.test(word) ? 4 : 0) -
            (taken.some(other => alike(word, other)) ? 20 : 0);
        if (points > most) {
            best = word;
            most = points;
        }
    });
    return best ?? name.trim();
}

// How long ago that was, in words ('' if it is less than a minute). `since`
// is a time in milliseconds.
export function howLong(since, now = Date.now()) {
    const minutes = Math.max(0, Math.round((now - since) / 60000));
    if (minutes < 1)
        return '';
    if (minutes < 60)
        return `${minutes} min`;
    return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
