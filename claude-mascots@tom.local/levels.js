// SPDX-License-Identifier: GPL-3.0-or-later

/* The legendary looks grow with every death by them, for as long as they live:
 * `felled` in a design counts whom that one mascot has killed since it
 * appeared, and who has died right next to it. Nobody counts twice, and helper
 * agents not at all. When its chat is closed it goes, and the next one begins
 * at 0 again. (The counter that never forgets is another one, and counts only
 * its own kills: see chests.js.)
 *
 * This is the only place that says how many deaths a level takes. A look has as
 * many levels as there are numbers here; what each of them looks like is where
 * the look is drawn:
 *   windRose, stoneWreath, sunWheel, goldenGates    legends.js
 *   nomad                                           desert.js
 *   fallenAngel                                     angel.js
 */
export const LEVELS = {
    nomad: [1, 3, 5],
    fallenAngel: [1, 2, 3, 4, 5],
    windRose: [1, 3, 5],
    stoneWreath: [1, 3, 5],
    sunWheel: [1, 3, 5],
    goldenGates: [1, 3, 5],
};

// Which level a design is on: 0 as it comes out of the chest.
export const levelOf = design =>
    (LEVELS[design?.prop] ?? []).filter(deaths => (design.felled ?? 0) >= deaths).length;
