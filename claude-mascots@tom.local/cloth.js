// SPDX-License-Identifier: GPL-3.0-or-later

/* Cloth in the wind: works out the pictures of a flag that waves from one
 * picture of it that hangs still. Used for the banners among the graves
 * (graves.js) and for the banner a mascot holds (sprites.js).
 */

/* Picture `n` of `steps` of a cloth that waves.
 *   art      the picture it is in, as a list of rows of letters
 *   shades   the letters that are cloth, from the lightest to the darkest
 *            (all other letters stay where they are)
 *   swing    it moves so many pixels up and down at its loose end
 *   wave     how long one wave is, in pixels
 * Returns the picture as a list of rows, each a list of letters. It has
 * `swing` more rows at its top than the art, for the cloth to rise into.
 *
 * Every column of the cloth hangs a little higher or lower than the one
 * before, in a wave that runs away from the pole (which is where the cloth
 * begins, on the left). Where it turns up to the light it is a shade
 * lighter, and where it turns away a shade darker.
 */
export function waved(art, shades, swing, wave, n, steps) {
    const width = art[0].length;
    const isCloth = letter => shades.includes(letter);
    let first = width;
    let last = 0;
    art.forEach(row => [...row].forEach((letter, c) => {
        if (isCloth(letter)) {
            first = Math.min(first, c);
            last = Math.max(last, c);
        }
    }));

    const empty = () => Array.from({length: width}, () => '.');
    const rows = [...Array.from({length: swing}, empty),
        ...art.map(row => [...row].map(letter => (isCloth(letter) ? '.' : letter)))];
    for (let c = first; c <= last; c++) {
        const along = (c - first) / Math.max(1, last - first);      // 0 at the pole
        const turn = 2 * Math.PI * ((c - first) / wave - n / steps);
        const lift = Math.round(swing * along * Math.sin(turn));
        const light = along > 0.15 ? Math.round(Math.cos(turn) * 0.8) : 0;
        art.forEach((row, r) => {
            if (!isCloth(row[c]))
                return;
            const shade = Math.max(0, Math.min(shades.length - 1,
                shades.indexOf(row[c]) + light));
            const at = r + swing - lift;
            if (rows[at]?.[c] === '.')
                rows[at][c] = shades[shade];
        });
    }
    return rows;
}
