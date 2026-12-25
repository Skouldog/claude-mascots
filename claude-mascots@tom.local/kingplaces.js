// SPDX-License-Identifier: GPL-3.0-or-later

/* The places of the kings in the title bar. A chat that has become a king
 * lives there for as long as it is one, and goes home afterwards.
 *
 *   shadowKing   a hall that thorns take over, pane by pane
 *   boneKing     the bones of something huge, with fire in them
 *   ravenKing    the tree in which his ravens sleep
 *   fallenKing   a hall, and the last of his knights
 *   king         a pair of scales: gold against lead
 *   fireKing     a hall full of fires, that go out one after the other
 *   iceKing      a palace of ice that melts
 *   moonKing     the moon, held on chains, until it breaks
 *
 * They are made like the places of the legendary looks (see ownplaces.js), and
 * know more:
 *   up      how much higher than the ground he stands, in pixels
 *   moves   (brush, age, time, busy): `busy` says how busy it is there, from 0
 *           (nobody works) to 1. It takes a moment to get there.
 *
 * A king who is not in here lives where his mascot lived before.
 */
import {BONE_PLACE} from './placebone.js';
import {FALLEN_PLACE} from './placefallen.js';
import {FIRE_PLACE} from './placefire.js';
import {GOLD_PLACE} from './placegold.js';
import {ICE_PLACE} from './placeice.js';
import {MOON_PLACE} from './placemoon.js';
import {RAVEN_PLACE} from './placeraven.js';
import {SHADOW_PLACE} from './placeshadow.js';

export const KING_PLACES = {
    shadowKing: SHADOW_PLACE,
    boneKing: BONE_PLACE,
    ravenKing: RAVEN_PLACE,
    fallenKing: FALLEN_PLACE,
    king: GOLD_PLACE,
    fireKing: FIRE_PLACE,
    iceKing: ICE_PLACE,
    moonKing: MOON_PLACE,
};
