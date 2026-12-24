// SPDX-License-Identifier: GPL-3.0-or-later

/* The kings and their courts.
 *
 * A chat that hands out work is a king (see royal.js). There are a few to
 * choose from, and each has a court: whoever works for him does not wear one
 * of the usual looks, but one of a small group that goes with his. So you see
 * who belongs to whom, and the lights of all of them have the colour of the
 * king's chat.
 *
 * These looks are costumes. Unlike a prop, which is one picture, a costume is
 * painted in layers: something behind the body (a cloak), the body itself in
 * less light, its eyes, and something in front of it (a hood, a lantern).
 *
 *   name       what it is called
 *   royal      true: a king. Nobody else wears it.
 *   vines      true: a king who has his people bound and crushed (see flow.js)
 *   court      the name of the king it belongs to. Only his people wear it.
 *   accent, colors   as with a prop: what takes the colour of the chat
 *   costume    {left, right    how far it reaches out to each side of the body
 *               bare           the same without what it has sent off, while
 *                              that is away (see `away` in sprites.js)
 *               hops           how high it hops, compared to the others (1):
 *                              a tall hat would leave the bar
 *               dim(r, c)      how dark square c of row r of the body is, 0 to 1
 *               tone           and the colour of that darkness
 *               skin(c)        or a picture of what its body is made of
 *               frame(pose)    if it cannot move as others do: which picture
 *                              of its body is seen instead (or null)
 *               acts(pose)     if it does something else than the others: the
 *                              pose that is seen instead. (`up` in it is how
 *                              many pixels it is off the ground.)
 *               rests          at rest a new picture every so many steps
 *                              is enough (default 1)
 *               behind(c), eyes(c), front(c)      paint its layers}
 *
 * The layers get the painter `c`, see painter(). All sizes are in pixels of a
 * 100 % screen, x from the left edge of the body, y from the top of the
 * picture, for a mascot that stands: its body begins at y = 8 and its feet
 * are on the row above y = 26. The painter moves all of it with the mascot.
 */
import {
    BONE_BIRD, FALLEN_BIRD, FIRE_BIRD, ICE_BIRD, MOON_BIRD, RAVEN_BIRD, SHADOW_BIRD,
} from './ravens.js';
import {vines} from './bound.js';
import {CAPTIVES} from './captives.js';
import {fireKing, iceKing, moonKing} from './elements.js';
import {LEGENDS} from './legends.js';
import {dark, dusk, hex, lit, noise, palette, shiningEyes, within} from './painter.js';
// ---- the shadow king -----------------------------------------------------------

const NIGHT = palette({
    E: '#8f9bd2', e: '#474f78', k: '#272b45', K: '#141623', H: '#535e94', h: '#23273f', d: '#151728', D: '#0b0c14',
    x: [0.03, 0.03, 0.07, 0.62], X: [0.03, 0.03, 0.07, 0.32],
});
const SHADOW_HOOD = [
    '..E..........EE..........E..',
    '..Ee....E....Ee....E....Ee..',
    '...Ee...Ee..EEek...Ee...ek..',
    '...EekEEekk.EBAK.EEekk.Eek..',
    '...EeekeeekkEBAkKeeekkeekK..',
    '....EeeeeeeeeAbkeeeeeeekK...',
    '....KKkkKKkkKKKkkKKkkKKK....',
    '.....HHhhhhhhhhhhhhhhhd.....',
    '....HhhhddddDDDDddddhhhd....',
    '...HhhddDDDDxxxxDDDDddhhd...',
    '..HhhdDDDxxxxxxxxxxDDDdhhd..',
    '..HhddDDxxxxxxxxxxxxDDddhd..',
    '.HhhdDDxxX........XxxDDdhhd.',
    '.HhddDDxX..........XxDDddhd.',
    '.HhddDDx............xDDddhd.',
    '.HhddDDX............XDDddhd.',
    '.HhhddDDX..........XDDddhhd.',
    '..HhhddDDXX......XXDDddhhd..',
    '..HhhhddDDDXX..XXDDDddhhhd..',
    '...HHhhhddDDDDDDDDddhhhhd...',
];
const SHADOW_CLOAK = [
    '....Hhhdddddddddddddddddddhd....',
    '...HHhhddddddddddddddddddhhdd...',
    '...HhhhdddddddddddddddddddhhdD..',
    '..HHhhddddddddddddddddddddhhdD..',
    '..HhhhdddddddddddddddddddddhddD.',
    '..HhhdddddddddddddddddddddhhddD.',
    '.HHhhdddddddddddddddddddddhhhdD.',
    '.HhhhddddddddddddddddddddddhhddD',
];
const shadowKing = {
    hops: 0.5, rests: 2,
    left: 8, right: 8,
    tone: [0.03, 0.03, 0.07],
    dim: (r, c) => r < 5 ? (c < 3 || c > 8 || r < 2 ? 0.85 : 0.68) : within(0.62 + (r - 5) * 0.07, 0, 0.9),
    behind(c) {
        // (Only a little smoke while he rests. It gets thick while Claude works.)
        const colors = [NIGHT.H, NIGHT.h, NIGHT.e];
        const how = [{high: 15, count: 5, slow: 3}, {high: 23, count: 14}, {high: 23, count: 14}][c.lively];
        c.smoke(-6, 24, 8, colors, {seed: 3, ...how});
        c.smoke(23, 24, 7, colors, {seed: 8, ...how});
        c.art(SHADOW_CLOAK, NIGHT, -4, 18);
        // At its hem the cloak goes up in smoke.
        for (let i = 0; i < 34; i++) {
            const k = noise(i, Math.floor(c.step / (c.lively ? 2 : 8)), 3);
            if (k > 0.35)
                c.dot(NIGHT[i < 5 ? 'H' : 'h'], -5 + i, 24 + Math.floor(k * 1.9), 1, 1, 0.9 - k * 0.5, 'floor');
        }
    },
    front(c) {
        c.art(SHADOW_HOOD, NIGHT, -2, 0);
        // Slanted eyes that shine out of the hood. (At work their glow comes
        // and goes.)
        const flares = c.lively && c.step % 8 < 4;
        c.where.eyes.forEach(([x, y], i) => {
            c.dot(c.base, x - 1, y, 4, 5, flares ? 0.42 : 0.18);
            if (flares)
                c.dot(c.base, x - 2, y + 1, 6, 3, 0.2);
            c.dot(c.base, x, y + 1, 2, 3);
            c.dot(c.base, x + (i ? 2 : -1), y, 1, 2, 0.9);
            c.dot(lit(c.base, 0.85), x + (i ? 0 : 1), y + 2, 1, 2);
            c.dot(lit(c.base, 0.85), x + (i ? 1 : 0), y + 1, 1, 2);
        });
    },
};

// (Who works for him: see bound.js.)

// ---- the bone king -------------------------------------------------------------

const BONE = palette({
    I: '#ece4cc', i: '#b5a98d', j: '#776b58', J: '#453d36', k: '#15110f',
    H: '#46504c', h: '#2a322f', d: '#1a201e',
});
const BONE_CROWN = [
    '...I................i...',
    '..Ii.....IIIIII.....Ii..',
    '.Ii...I.IIIIIIIi.i...Ii.',
    '.Ii..Ii.IkkIIkki.Ii..Ii.',
    '.Iij.Ii.IkAIIkAi.Ii.Iij.',
    '..Ii.Iij.iIkkIi.Iij.Ii..',
    '..IijIij.IkIkIi.IijIij..',
    '...IiIIijiJiJijIIijIi...',
    '...IIIIiIIIIiIIIIiIIi...',
    '...ijJIiijJIiijJIiijJ...',
    '....J.JJ.J..J.JJ.J.J....',
];
const SHROUD = [
    '.....HHh................hhd.....',
    '....HHhhhh............hhhddd....',
    '...HHhhhddd..........hhhdddd....',
    '...Hhhhddddd........hhhddddd....',
    '...Hhhhdddddddddddddhhhdddddd...',
    '..HHhhhdddddddddddddhhhdhhddd...',
    '..Hhhhddddddddddddddhhhddhddd...',
    '..Hhh.dddd.ddddddd.dhh.ddhd.d...',
    '..Hh..ddd..ddd.ddd.dh..dd.d.....',
    '..Hh..dd....dd..dd.dh..d..d.....',
    '..H...d.....d...d...h..d........',
];
const RIBS = [
    '.IIi................iij.',
    'IiijI..............IijiJ',
    '.J.Iij............Iij.J.',
    '....J..............J....',
];
const boneKing = {
    hops: 0.5,
    left: 4, right: 4,
    tone: [0.03, 0.05, 0.05],
    dim: dusk(0.10, 0.66),
    behind: c => c.art(SHROUD, BONE, -4, 15),
    eyes: c => shiningEyes(c),
    front(c) {
        c.art(RIBS, BONE, 0, 17);
        c.art(BONE_CROWN, BONE, 0, 1);
        // Fire burns in the skull.
        const flick = 0.55 + 0.35 * noise(c.step, 4);
        for (const x of [9, 13]) {
            c.dot(dark(c.base, 0.4), x, 4, 2, 2, flick);
            c.dot(c.glow, x + 1, 5);
            const f = (c.t * 1.7 + x) % 1;
            c.dot(c.base, x + (f > 0.5 ? 1 : 0), 4 - f * 3, 1, 1, (1 - f) * 0.8);
        }
    },
};
// One of his: a small skeleton with a club.
const SKULLCAP = [
    '......IIIIIIIIIIIi......',
    '.....IIIIIIIIIIIIii.....',
    '....IIIIIIIIIIIIIIij....',
    '....IIkkkkIIIIkkkkij....',
    '....IIkkkkIIIIkkkkij....',
    '....IIkkkkIIIIkkkkij....',
    '....IIIkkIIkkIIkkIij....',
    '.....IIIIIIkkIIIIij.....',
    '.....iIkIkIIkIkIijj.....',
    '......IiIiIiIiIijj......',
];
const skeleton = {
    hops: 0.8,
    left: 2, right: 8,
    tone: [0.05, 0.05, 0.06],
    dim: (r, c) => within(dusk(0.42, 0.72)(r, c), 0, 1),
    behind() {},
    eyes() {},
    front(c) {
        c.art(SKULLCAP, BONE, 0, 7);
        c.where.eyes.forEach(([x, y]) => {
            c.dot(c.base, x, y - 1, 2, 2);
            c.dot(c.glow, x, y - 1);
        });
        // Its ribs, and the bones in its arms and legs.
        for (let i = 0; i < 2; i++) {
            c.dot(BONE.I, 7, 18 + i * 2, 4, 1);
            c.dot(BONE.i, 13, 18 + i * 2, 4, 1);
        }
        c.dot(BONE.I, 11, 17, 2, 5);
        c.dot(BONE.I, 1, 15, 3, 1);
        c.dot(BONE.i, 20, 15, 3, 1);
        for (const x of [4, 8, 14, 18])
            c.dot(BONE[x < 10 ? 'I' : 'i'], x, 22, 1, 4, 1, 'floor');
        c.art(['.II...', 'IIIi..', 'IIIij.', '.iIij.', '..Iij.', '..Ii..', '.Iij..', '.Ii...', '.Ii...', '.Ij...', '.ij...'],
            BONE, 23, 6, {to: 'hand'});
        c.dot(c.base, 24, 8, 2, 1, c.busy ? 1 : 0.6, 'hand');
    },
};

// ---- the raven king ------------------------------------------------------------

const FEATHERS = palette({
    S: '#aab0d4', s: '#5d6286', d: '#363953', D: '#1d1e2f', L: '#7469a8', l: '#3b335c', p: '#241f39', k: '#15121f',
    K: '#100e18', F: '#8d8798', f: '#4f4a5c', N: '#2a2734',
});
const BEAK_CROWN = [
    '.S....................s.',
    '.Ss........Ss........sd.',
    '..Ss..S....Ss....s..Ssd.',
    '..Ssd.Ss..SSsd..sd..Ssd.',
    '..SSd.Ssd.SBAD.Ssd.SSd..',
    '...Ssd.SsdSBADSsd.SsdD..',
    '...SssdSssSssdssdSssdD..',
    '...sSSssssFFffssssssdD..',
    '....dsddsFFFfffdsddDD...',
    '.....DD.FFFFfffN.DD.....',
    '........FNFFffNN........',
    '.........FFFffN.........',
    '..........FFfN..........',
    '..........FffN..........',
    '...........fN...........',
];
const COLLAR = [
    '...L..........',
    '...Ll...L.....',
    '.L.Llp..Ll....',
    '.Ll.Llpk.Llp..',
    '.Llp.Llpk.Llpk',
    'L.LlpkLlpkkLlp',
    'LlkLlpkklpkkkl',
    '.LlpkllpkkpkkK',
    '..LlpkkplkkkkK',
    'LLkLlpkkkpkkkK',
    '.LllkllpkkkkkK',
    '..kLllkkpkkkkK',
    '...LlllpkkkkkK',
    '....kLlllpkkkK',
    '...LLkkLllpkkK',
    '....Lllpkllpkk',
    '.....kLlpkklpk',
    '......Llk.Llpk',
    '.......L...Llk',
];
const ravenKing = {
    hops: 0.5,
    left: 10, right: 10,
    tone: [0.05, 0.03, 0.10],
    dim: dusk(0.16, 0.72),
    behind(c) {
        const puff = c.busy ? (c.step >> 3) % 2 : (c.step >> 3) % 4 === 0 ? 1 : 0;
        c.art(COLLAR, FEATHERS, -8 - puff, 7);
        c.art(COLLAR, FEATHERS, 18 + puff, 7, {mirrored: true});
        for (let i = 0; i < 24; i++)
            c.dot(FEATHERS[noise(i, 3) > 0.6 ? 'p' : 'k'], i, 17, 1, 7 + (i % 3 === 0 ? 1 : 0));
    },
    eyes(c) {
        shiningEyes(c);
        c.where.eyes.forEach(([x, y], i) => c.dot([1, 1, 1], x + (i ? 0 : 1), y + 1));
    },
    front(c) {
        c.art(BEAK_CROWN, FEATHERS, 0, 0);
        c.dot([1, 1, 1], 11, 4, 1, 1, 0.35 + 0.35 * Math.sin(c.t * 2));
    },
};
// One of his: feathers all over, and a mask with a long beak.
const PLUMES = [
    '.....L....L....L..l.....',
    '....LlL..Lll..Lll.lL....',
    '....LllLLlllLLlllLllL...',
    '...LLlplLllplLllplLlpL..',
    '...LllppLlppplppplllpL..',
    '...Llpppplppppppppplpk..',
];
const BEAK_MASK = [
    '.....SSSSSSSSSSssssd....',
    '....SAAAASsssSdAAAAsd...',
    '....SAbbASFFffdAbbAsd...',
    '....SAbbAFFFfffAbbAd....',
    '....SAAAAFNFfNfAAAAd....',
    '.....sssFFFFfffNdd......',
    '........FFFFffNN........',
    '.........FFFffN.........',
    '..........FFfN..........',
    '..........FffN..........',
    '...........fN...........',
];
const plumed = {
    hops: 0.6,
    left: 6, right: 6,
    tone: [0.05, 0.03, 0.10],
    dim: dusk(0.10, 0.52),
    behind(c) {
        const puff = c.busy ? (c.step >> 2) % 2 : 0;
        c.art(COLLAR.slice(6), FEATHERS, -5 - puff, 12);
        c.art(COLLAR.slice(6), FEATHERS, 15 + puff, 12, {mirrored: true});
    },
    eyes() {},
    front(c) {
        c.art(PLUMES, FEATHERS, 0, 5);
        c.art(BEAK_MASK, FEATHERS, 0, 10);
        c.where.eyes.forEach(([x, y], i) => c.dot(c.glow, x, y, 2, 1));
    },
};

// ---- the fallen king -----------------------------------------------------------

const RUIN = palette({
    Y: '#c9a964', y: '#8f7340', z: '#5f4a2c', Z: '#3a2c1f', o: '#1e1613', g: '#5d7a68', G: '#3d5349',
    V: '#7c2430', c: '#511723', d: '#320f19', D: '#1f0a11', w: '#fff0c0',
    K: '#0d0a0b', M: '#b4b2b0', m: '#7f7b7a', n: '#54504f', N: '#322f30', u: '#8d5236', U: '#5c3425',
});
const BROKEN_CROWN = [
    '....................Y...',
    '.Y..................Yy..',
    '.Yy................YYz..',
    '..Yy.......o.o....oYyz..',
    '..Yyz......Yozo..oYyzz..',
    '..YYyz.Yo..YyoZ.o.YyzZ..',
    '...YyyoYyo.YBAzo.YygzZ..',
    '...YgyyyozYyAbzzYygyzZ..',
    '...YyyyyoyYyyyzyyyyzzZ..',
    '...GgzooyyozzyyzoozzZZ..',
    '....ZzzZZzzZoZzzZZzZZ...',
];
const TORN_CAPE = [
    '.....VVc................ccd.....',
    '....VVccc..............ccddd....',
    '...VVcccc..............cccddD...',
    '..VVcccddd............cccdddD...',
    '..Vccdddddd..........ccddddDD...',
    '..Vccddcdddd........cccddcddD...',
    '.VVccddcddddddddddddcccddcdDD...',
    '.Vcccdddcdddddddddddddccddcddd..',
    '.Vcccddccddddcddddcddddcddcddd..',
    '.Vccc.ccdddcddddddcddd.cdccdd...',
    'VVcdd.ccdd.cdddd.dcdd..cd.cddd..',
    'Vccd..cc.d.cd.dd.dc.d..cd..cdd..',
];
const fallenKing = {
    hops: 0.5,
    left: 4, right: 4,
    tone: [0.10, 0.03, 0.05],
    dim: dusk(0.08, 0.60),
    behind: c => c.art(TORN_CAPE, RUIN, -4, 14),
    eyes(c) {
        shiningEyes(c, [0]);
        const eye = c.where.eyes[1];            // this one is blind
        if (eye) {
            c.dot([0.50, 0.47, 0.44], eye[0], eye[1] + 1, 2, 2);
            c.dot([0.74, 0.71, 0.66], eye[0], eye[1] + 1);
        }
    },
    front(c) {
        c.art(BROKEN_CROWN, RUIN, 0, 1);
        c.dot(c.glow, 12, 7, 1, 1, 0.5 + 0.5 * Math.sin(c.t * 2.2));
        [[19, 10], [19, 11], [18, 12], [17, 13], [17, 14], [16, 15], [15, 16], [15, 17]].forEach(([x, y]) => {
            c.dot([0.30, 0.06, 0.07], x, y);
            if (y > 14 || y < 12)
                c.dot([0.72, 0.36, 0.30], x - 1, y);
        });
    },
};
// One of his: a knight who has seen better days.
const DENTED_HELM = [
    '...........bAA..........',
    '.......A..bAAb.A........',
    '......MMMbAAbmnn........',
    '....MMmmmmAAmmmmnn......',
    '...MMmmmommmmmmmmnnN....',
    '...MmUmmmommmmmmmnnN....',
    '...MmUUmmmommmmmmnnN....',
    '...MMMMMMMMMMMMMMMnN....',
    '...NKKKKKKKMKKKKKKKN....',
    '...NKKKKKKKMKKKKKKKN....',
    '...NKKKKKKKMKKKKKKKN....',
    '...MmmmNKKMmKKNmmmnN....',
    '...Mmo.mNKMmKNmmmmnN....',
    '...Mo...mNMmNmmUmnN.....',
    '....m...mmMmmmmUnN......',
    '.........mMmnnnN........',
];
const knight = {
    hops: 0.6,
    left: 4, right: 10,
    tone: [0.10, 0.03, 0.05],
    dim: dusk(0.08, 0.50),
    behind: c => c.art(TORN_CAPE.slice(3), RUIN, -4, 16),
    eyes() {},
    front(c) {
        c.art(DENTED_HELM, RUIN, 0, 3);
        c.where.eyes.forEach(([x, y]) => {
            c.dot(c.base, x, y, 2, 1);
            c.dot(c.glow, x, y);
        });
        // A tabard in the colour of the chat, torn at the hem,
        c.art(['AAAAAbbbbb', 'AAAAAbbbbC', 'AbAAAbbCbC', 'A.AbAb.CbC', 'b..A.b..C.'], RUIN, 7, 19);
        // and a sword that broke off.
        c.art(['....M', '..MMm', '..Mmn', '..Mmn', '..Mmn', '..Mmn', 'zYYyzZ', '..uU.', '..uU.', '..yz.'], RUIN, 22, 8, {to: 'hand'});
    },
};

// ---- all of them -------------------------------------------------------------

const look = (name, base, costume, more) => ({
    name, on: 'body', accent: 'A', colors: {A: hex(base)}, costume, ...more,
});
const ICE = '#59b7e8', SOUL = '#45e08f', VIOLET = '#a56bf5', EMBER = '#e0342c';
const FLAME = '#ff8f26', FROST = '#7fe3ff', MOON = '#c9cdee';

// What the kings and their people wear, by name (they join PROPS).
export const COSTUMES = {
    shadowKing: look('Shadow king', ICE, shadowKing, {royal: true, vines: true}),
    boneKing: look('Bone king', SOUL, boneKing, {royal: true}),
    ravenKing: look('Raven king', VIOLET, ravenKing, {royal: true}),
    fallenKing: look('Fallen king', EMBER, fallenKing, {royal: true}),
    // (See elements.js.)
    fireKing: look('Fire king', FLAME, fireKing, {royal: true}),
    iceKing: look('Ice king', FROST, iceKing, {royal: true}),
    moonKing: look('Moon king', MOON, moonKing, {royal: true}),

    // (See bound.js, and flow.js for what becomes of them.)
    shadowThorns: look('Bound by thorns', ICE, vines, {court: 'shadowKing'}),

    boneClub: look('Skeleton', SOUL, skeleton, {court: 'boneKing'}),
    ravenMask: look('Plumed one', VIOLET, plumed, {court: 'ravenKing'}),
    fallenKnight: look('Broken knight', EMBER, knight, {court: 'fallenKing'}),

    // (See captives.js.)
    fireAblaze: look('Ablaze', FLAME, CAPTIVES.ablaze, {court: 'fireKing'}),
    fireChains: look('In glowing chains', FLAME, CAPTIVES.chained, {court: 'fireKing'}),
    fireAshes: look('To ashes', FLAME, CAPTIVES.toAshes, {court: 'fireKing'}),
    iceBlock: look('In a block of ice', FROST, CAPTIVES.frozen, {court: 'iceKing'}),
    iceHalf: look('Half frozen', FROST, CAPTIVES.halfFrozen, {court: 'iceKing'}),
    moonThreads: look('On the threads of the moon', MOON, CAPTIVES.onThreads, {court: 'moonKing'}),
    moonCrescent: look('Chained to the crescent', MOON, CAPTIVES.toCrescent, {court: 'moonKing'}),
    moonDark: look('Swallowed by the new moon', MOON, CAPTIVES.swallowed, {court: 'moonKing'}),

    // Looks for everyone, from the chests: they have a tier. (See legends.js.)
    windRose: look('Wind rose', '#e0463a', LEGENDS.windRose, {tier: 'legendary'}),
    stoneWreath: look('Stone wreath', '#7fe25c', LEGENDS.stoneWreath, {tier: 'legendary'}),
    sunWheel: look('Sun wheel', '#d9432f', LEGENDS.sunWheel, {tier: 'legendary'}),
    goldenGates: look('Golden gates', '#f0b93a', LEGENDS.goldenGates, {tier: 'legendary'}),
    frostStag: look('Frost stag', '#abcada', LEGENDS.frostStag, {tier: 'epic'}),
};

// The kings there are to choose from. (The golden one is a prop, see sprites.js.
// His people wear the usual looks.)
export const KINGS = [
    ...Object.keys(COSTUMES).filter(name => COSTUMES[name].royal), 'king',
];

// Who works for which king: {name of the king: [names of the looks]}.
export const COURTS = Object.fromEntries(KINGS.map(king =>
    [king, Object.keys(COSTUMES).filter(name => COSTUMES[name].court === king)]));

// The ravens of each king (see ravens.js). The golden king has the plain one.
export const BIRD_OF = {
    shadowKing: SHADOW_BIRD, boneKing: BONE_BIRD, ravenKing: RAVEN_BIRD, fallenKing: FALLEN_BIRD,
    fireKing: FIRE_BIRD, iceKing: ICE_BIRD, moonKing: MOON_BIRD,
};
