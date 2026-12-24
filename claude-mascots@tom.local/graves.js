// SPDX-License-Identifier: GPL-3.0-or-later

/* The graves (one of the extras, see extras.js): what is left of a mascot
 * that burst. A gravestone, a cross that leans, a sword in the ground, a
 * torn banner in the wind, one of the fallen, a dead tree. They stand all
 * over the top bar and stay until you log out, so after a long day the bar
 * looks like a battlefield.
 *
 * This file only draws. extension.js decides what stands where, and
 * dev/preview-motion.js shows all of it on a page.
 *
 * All sizes here are in pixels of a 100 % screen. `px` is how many real
 * pixels that is (2 on a 200 % screen).
 */
import Cairo from 'cairo';

import {waved} from './cloth.js';

/* The battlefield is seen at dusk: stone and steel are cold and blue, and
 * only wood, cloth, blood and the fallen have a warm colour of their own.
 * Every material has a few shades, from where the light falls on it to
 * where it is in the dark. The light comes from the upper left. What
 * stands far away is small and has one colour, like in a haze.
 */
const COLOURS = {
    // Stone: lit edge, light, middle, shade, and what is carved or dark.
    1: [0.82, 0.85, 0.92],
    2: [0.64, 0.67, 0.77],
    3: [0.48, 0.51, 0.62],
    4: [0.34, 0.36, 0.48],
    5: [0.21, 0.22, 0.32],
    // Steel: a glint, lit, middle, shade, dark.
    A: [0.93, 0.95, 1.00],
    a: [0.72, 0.77, 0.88],
    s: [0.52, 0.57, 0.71],
    d: [0.35, 0.39, 0.53],
    D: [0.20, 0.22, 0.33],
    // Wood: lit, middle, shade, dark.
    N: [0.69, 0.58, 0.51],
    n: [0.53, 0.44, 0.41],
    w: [0.38, 0.32, 0.33],
    v: [0.24, 0.20, 0.25],
    // Rope.
    t: [0.70, 0.64, 0.50],
    // Earth: dug up not long ago, as it lies, and in the shade.
    q: [0.50, 0.43, 0.42],
    m: [0.34, 0.30, 0.33],
    M: [0.22, 0.20, 0.26],
    // Moss.
    G: [0.47, 0.62, 0.43],
    g: [0.31, 0.45, 0.35],
    j: [0.20, 0.30, 0.28],
    // Bone.
    B: [0.92, 0.91, 0.86],
    b: [0.73, 0.72, 0.69],
    c: [0.50, 0.49, 0.53],
    // One of the fallen: a mascot, with the life gone out of it.
    O: [0.72, 0.45, 0.35],
    o: [0.60, 0.35, 0.27],
    u: [0.42, 0.24, 0.20],
    x: [0.10, 0.07, 0.07],
    // Blood: fresh, and old.
    R: [0.72, 0.11, 0.13],
    r: [0.50, 0.07, 0.09],
    // A raven, and the sheen on its feathers.
    p: [0.15, 0.16, 0.24],
    P: [0.37, 0.39, 0.53],
    // A flame, the one warm light on the field: its heart, its body, its
    // edge.
    i: [1.00, 0.94, 0.68],
    y: [0.99, 0.68, 0.23],
    Y: [0.87, 0.36, 0.15],
    // Gold.
    Z: [1.00, 0.90, 0.55],
    z: [0.84, 0.66, 0.29],
    // The haze that all is in which stands far away, and its lit edge.
    H: [0.36, 0.40, 0.53],
    h: [0.26, 0.29, 0.39],
};
const OLD_CLOTH = [0.62, 0.13, 0.15];   // a banner, if the chat had no colour

// Cloth takes the colour of the mascot that fell (the colour of its chat),
// worn and dirty, or a dark red. These are its shades, from the brightest:
// each letter, and how much of that colour it has.
const CLOTH = [['F', 1.28], ['f', 1], ['e', 0.68], ['E', 0.44]];
const CLOTH_LETTERS = CLOTH.map(([letter]) => letter).join('');

/* What can stand on the battlefield. The pictures are made of letters like
 * the props in sprites.js, but one letter is one pixel here, not a square
 * of four: they are finer than a mascot, and the tall ones are as high as
 * the bar. They stand in the background, behind the mascots. The letters
 * are those of COLOURS, and F, f, e, E for cloth (see CLOTH). The bottom
 * row of every picture is on the ground.
 *
 *   far     true: it stands far away. It is dimmer, stands a little
 *           higher, and what is near can stand in front of it.
 *   leans   it can lean, up to so many pixels at its top, to either side
 *           (every one of them a little differently)
 *   windy   true: it shows where the wind comes from, so it is never seen
 *           from the other side
 *   cloth   its cloth is in the wind and waves:
 *             swing    so many pixels up and down, at its loose end
 *             wave     how long one wave is, in pixels
 *   frames  more pictures of it, shown one after the other and round and
 *           round (for a flame): each a list of rows like `art`, which is
 *           the first of them
 *   fps     how many pictures a second it shows then (default 4.5)
 */
export const RELICS = {
    // ---- stones ---------------------------------------------------------

    // A gravestone, with moss at its foot.
    stone: {
        leans: 2,
        art: [
            '......555555......',
            '....5511111155....',
            '..55112222222355..',
            '.5112222222222345.',
            '.5122222222222345.',
            '.5124444444442345.',
            '.5124333333332345.',
            '.5124333553332345.',
            '.5124335555332345.',
            '.5124333553332345.',
            '.5124333553332345.',
            '.5124333333332345.',
            '.5124355555532345.',
            '.5124333333332345.',
            '.5124355553332345.',
            '.5124333333332345.',
            '.5122222222222345.',
            '.5122222222223345.',
            '.5G22g222222g3345.',
            'mGgg22222222g3G45m',
            'MmmmmmmmmmmmmmmmmM',
        ],
    },
    // A cross of stone, on two steps.
    cross: {
        leans: 2,
        art: [
            '.....555555.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.55555122455555.',
            '.51111122222245.',
            '.51222222222345.',
            '.51233333333445.',
            '.55555123455555.',
            '.....512345.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '...5551224555...',
            '...5111111145...',
            '...5122222345...',
            '.55555555555555.',
            '.51111111111145.',
            '.51222222223345.',
            'mGg2222222334gMm',
            'MmmmmmmmmmmmmmmM',
        ],
    },
    // The same, lower, with a raven on it.
    raven: {
        leans: 1,
        art: [
            '......pp........',
            '....cpPp........',
            '.....pppPpp.....',
            '.....ppppPpp....',
            '.....5pp5.ppp...',
            '.....512245.....',
            '.....512245.....',
            '.55555122455555.',
            '.51111122222245.',
            '.51222222222345.',
            '.51233333333445.',
            '.55555123455555.',
            '.....512345.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '...5551224555...',
            '...5111111145...',
            '...5122222345...',
            '.55555555555555.',
            '.51111111111145.',
            '.51222222223345.',
            'mGg2222222334gMm',
            'MmmmmmmmmmmmmmmM',
        ],
    },
    // An old cross with a ring, overgrown.
    celtic: {
        leans: 2,
        art: [
            '.....555555.....',
            '.....512245.....',
            '...5551224555...',
            '..512G12245345..',
            '.51gG.12245.G45.',
            '.5Gg5512245g5G5.',
            '.51G1122222gG45.',
            '.512222222g2345.',
            '.512333333g3G45.',
            '.5g55512345555g.',
            '.5Gj.512245.3G5.',
            '..5g3512245345..',
            '...55G12245g5...',
            '.....5g2245.....',
            '.....512245.....',
            '.....51224g.....',
            '.....512245.....',
            '.....512245.....',
            '.....512245.....',
            '...5551224555...',
            '...511G1111g5...',
            '..55122g22345g..',
            '.5111111G111145.',
            'mGg22222g2334gMm',
            'MmmmmmmmmmmmmmmM',
        ],
    },
    // A tall stone with a point.
    obelisk: {
        leans: 1,
        art: [
            '.....55.....',
            '....5145....',
            '....5145....',
            '...512345...',
            '...512345...',
            '..51223445..',
            '..55555555..',
            '..51223345..',
            '..51223345..',
            '..51253345..',
            '..51555345..',
            '..51253345..',
            '..51253345..',
            '..51223345..',
            '..51223345..',
            '..51223345..',
            '..51223345..',
            '..51223345..',
            '..51223345..',
            '..51223345..',
            '.5555555555.',
            '.5111111145.',
            '.5122223345.',
            'mGg22223344m',
            'MmmmmmmmmmmM',
        ],
    },
    // A stone with its top broken off. The top lies next to it.
    broken: {
        leans: 1,
        art: [
            '..55..............',
            '.5115.............',
            '.51225............',
            '.512325...........',
            '.5123335..5.......',
            '.51233335545......',
            '.512333333345.....',
            '.512353333345.....',
            '.512553333345..55.',
            '.5123533333455125.',
            '.51G33333334512345',
            'mGgg3333334452334m',
            'MmmmmmmmmmmmmmmmmM',
        ],
    },

    // ---- wood and earth -------------------------------------------------

    // Two planks, tied into a cross.
    marker: {
        leans: 3,
        art: [
            '....vvvv....',
            '....Nnwv....',
            '....Nnwv....',
            '....Nnwv....',
            '.vvvNtnvvvv.',
            '.NNNtNtnnnwv',
            '.nnnNtnwwwwv',
            '.vvvtntvvvv.',
            '....Nnwv....',
            '....Nnwv....',
            '....Nnwv....',
            '....Nwwv....',
            '....Nnwv....',
            '....Nnwv....',
            '....Nnwv....',
            '....Nnwv....',
            '....Nnwv....',
            '..mqNnwvmm..',
            '.MmmmmmmmmM.',
        ],
    },
    // A fresh grave: a mound of earth, with a cross at its head.
    mound: {
        art: [
            '...vv.................',
            '...Nw.................',
            '.vvNwvv...............',
            '.NNNnnw...............',
            '.vvNwvv...............',
            '...Nw.....qqqqqq......',
            '...Nw..qqqqqqmqqqqq...',
            '...NwqqqqmqqqqqqmmmmM.',
            '..mNqqmqqqqqqmmmmmmMMM',
            '.MmmmmmmmmmmmmmmmmmMMM',
        ],
    },
    // The same, without one. Someone has left flowers.
    heap: {
        art: [
            '......qqqqqqq.......',
            '....qqqqqmqqqqqq....',
            '..qqqqBqqqqqRqmmmm..',
            '.qqmqqgqqmqqgqqmmmM.',
            'MmmmmmmmmmmmmmmmmmMM',
        ],
    },
    // A dead tree, and a raven in it.
    tree: {
        art: [
            '........n...........',
            '........n....n......',
            '..n.....nw...n......',
            '..n.....nw...n..pp..',
            '...n.....w..nw.cpPp.',
            '...nw.n..nw.n...ppp.',
            '....nwn..nw.nwnnnwpp',
            '.....nw...nwnw......',
            '.....nnw..nnw.......',
            '......nw..nw........',
            '......nnw.nw........',
            '.......nnwnw........',
            '........Nnww........',
            '........Nnwv........',
            '........Nnwv........',
            '........Nnwv........',
            '........Nwwv........',
            '........Nnwv........',
            '........Nnwv........',
            '........Nnwv........',
            '.......NNnwv........',
            '.......Nnnwv........',
            '......NNnnwvv.......',
            '....mmNnnwwvvmm.....',
            '...MmmmmmmmmmmmM....',
        ],
    },
    // A candle that someone has lit, on a small stone.
    candle: {
        fps: 6,
        art: [
            '....Y....',
            '...YyY...',
            '...yiy...',
            '....B....',
            '....Bc...',
            '....Bc...',
            '..51Bc45.',
            '.5122345.',
            'MmmmmmmmM',
        ],
        frames: [
            [
                '.........',
                '....y....',
                '...YiY...',
                '....B....',
                '....Bc...',
                '....Bc...',
                '..51Bc45.',
                '.5122345.',
                'MmmmmmmmM',
            ],
            [
                '.....Y...',
                '....yY...',
                '...yiy...',
                '....B....',
                '....Bc...',
                '....Bc...',
                '..51Bc45.',
                '.5122345.',
                'MmmmmmmmM',
            ],
            [
                '...Y.....',
                '...Yy....',
                '...yiY...',
                '....B....',
                '....Bc...',
                '....Bc...',
                '..51Bc45.',
                '.5122345.',
                'MmmmmmmmM',
            ],
        ],
    },

    // ---- arms -----------------------------------------------------------

    // A great sword, driven deep into the ground.
    greatsword: {
        leans: 2,
        art: [
            '....DzD....',
            '....zZz....',
            '....vNv....',
            '....vwv....',
            '....vNv....',
            '.DDDDwDDDD.',
            '.aAaaasssd.',
            '.DsDasdDdD.',
            '....asd....',
            '....asd....',
            '....asd....',
            '....asd....',
            '....asd....',
            '....asd....',
            '....asd....',
            '....asd....',
            '...qasdm...',
            '..mqqsmmm..',
            '.MmmmmmmmM.',
        ],
    },
    // A sword where it was dropped: it leans, half in the ground.
    sword: {
        art: [
            '..........Dz..',
            '.........vNzD.',
            '.........vwv..',
            '......D.vNv...',
            '.....DaAasD...',
            '......DsasdD..',
            '.......asdDD..',
            '.......asd....',
            '......asd.....',
            '......asd.....',
            '.....asd......',
            '.....asd......',
            '....asd.......',
            '...qasdm......',
            '..mqqsmmm.....',
            '.MmmmmmmmM....',
        ],
    },
    // A spear with what is left of its pennant.
    spear: {
        windy: true,
        cloth: {swing: 1, wave: 7},
        art: [
            '..A..........',
            '.Aas.........',
            '.asd.........',
            '.asd.........',
            '..sD.........',
            '..NwFff.e....',
            '..NwfffeffE..',
            '..Nwffeff....',
            '..Nwe.fE.....',
            '...Nw........',
            '...Nw........',
            '...Nw........',
            '...Nw........',
            '...Nw........',
            '....Nw.......',
            '....Nw.......',
            '....Nw.......',
            '....Nw.......',
            '....Nw.......',
            '.....Nw......',
            '.....Nw......',
            '.....Nw......',
            '.....Nw......',
            '...mqNwmm....',
            '..MmmmmmmM...',
        ],
    },
    // A long banner on a pole that leans, torn, in the wind.
    banner: {
        windy: true,
        cloth: {swing: 2, wave: 15},
        art: [
            '.z......................',
            '.NwFFFFFFFFFffffff......',
            '.NwfFFFFffffffffffffff..',
            '.NwffffffffffeffffffffF.',
            '.NwffffffeffffffffeffffE',
            '.NwfffeffffffffeffffffE.',
            '..NwffffffeefffffffeE...',
            '..Nwfeffffff.ffeffE.....',
            '..NweEeffeE...feE.......',
            '..Nw..eE.......E........',
            '..Nw....................',
            '..Nw....................',
            '...Nw...................',
            '...Nw...................',
            '...Nw...................',
            '...Nw...................',
            '...Nw...................',
            '...Nw...................',
            '....Nw..................',
            '....Nw..................',
            '....Nw..................',
            '....Nw..................',
            '....Nw..................',
            '....Nw..................',
            '..mqNwmm................',
            '.MmmmmmmM...............',
        ],
    },
    // A battle axe.
    axe: {
        leans: 2,
        art: [
            '.......vv..',
            '.DD....Nw..',
            'DAaD...Nw..',
            'DAaaDDDNw..',
            'DaasssssdD.',
            'DaassssddD.',
            'DasdDDDNw..',
            'DsdD...Nw..',
            '.DD....Nw..',
            '.......Nw..',
            '.......Nw..',
            '.......Nw..',
            '.......Nw..',
            '.......Nw..',
            '.....mqNwm.',
            '....MmmmmmM',
        ],
    },
    // Three arrows that missed.
    arrows: {
        art: [
            'B......B....B',
            'bB.....Bb..Bb',
            '.bn....bn..b.',
            '..n....n..n..',
            '..nw...n..n..',
            '...n...nw.n..',
            '...nw..n.nw..',
            '....n..n.n...',
            '..mqnm.nmnqm.',
            '.MmmmmmmmmmmM',
        ],
    },
    // A shield, split.
    shield: {
        leans: 2,
        art: [
            '.DDDDDDDDDDD.',
            'DaAaaasssssdD',
            'DaFfffDfeeedD',
            'DafffDffeeedD',
            'Dafffz5zeeedD',
            'DaffDfzeeesdD',
            'DsffDffeeedD.',
            '.DsffDfeeedD.',
            '.DsffDeeedD..',
            '..DsfeDedD...',
            '...DsdDdD....',
            '..mqDDDDmm...',
            '.MmmmmmmmmM..',
        ],
    },
    // A helmet on a stake.
    helmet: {
        leans: 2,
        art: [
            '...DDDDD...',
            '..DaAassD..',
            '.DaAasssdD.',
            '.DaasssddD.',
            'DaassssdddD',
            'DasDDsDDddD',
            'DsssssdddDD',
            '.DsdNwDdD..',
            '..DDNwDD...',
            '..vvNwvv...',
            '....Nw.....',
            '....Nw.....',
            '....Nw.....',
            '..mqNwmm...',
            '.MmmmmmmM..',
        ],
    },
    // The staff of a wizard. Its light is nearly out.
    staff: {
        leans: 2,
        art: [
            '..NfN..',
            '.NFffw.',
            '.NfFew.',
            '..Nww..',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '..Nw...',
            '.mNwm..',
            'MmmmmM.',
        ],
    },

    // ---- the fallen -----------------------------------------------------

    // One of the fallen, on a spear.
    impaled: {
        art: [
            '......A......',
            '.....Aas.....',
            '.....asd.....',
            '......sD.....',
            '......Nw.....',
            '..OOOONwOOO..',
            '..OoooNwooo..',
            '..oxooooooxu.',
            'OooxooooooxuO',
            'ouooooooooouu',
            'u.oooooooou.u',
            '..ouuuRuuuu..',
            '..u.u.Rr.u.u.',
            '..u.u.rw.u.u.',
            '......Rw.....',
            '......Nr.....',
            '......Nw.....',
            '......Nw.....',
            '......Nw.....',
            '......Nw.....',
            '......Nw.....',
            '......Nw.....',
            '......Nw.....',
            '....mqNwmm...',
            '...MmmmmmmM..',
        ],
    },
    // One of the fallen, with three arrows in its back.
    fallen: {
        art: [
            '....B......B....',
            '....bB..B..Bb...',
            '....n...bB.n....',
            '.....n..n..n....',
            '.....nw.n.nw....',
            '.....nw.nwn.....',
            '...OOOnOOnOOOO..',
            '...OooooooooooO.',
            '...oxooooooxoou.',
            '.OoooooooooooouO',
            '.oooooooooouuuuu',
            '..uooooouuuuuu..',
            'rRmuuuuuuuuuumr.',
            '.rrMmmmmmmmmMrr.',
        ],
    },
    // Three skulls.
    skulls: {
        art: [
            '.....BBBb.....',
            '....BBBBbc....',
            '....B5B5bc....',
            '....BBbBbc....',
            '.BBb.b5bc.BBb.',
            'BBBbc.cc.BBBbc',
            'B5B5c.B.cB5B5c',
            'BBbBbcbcBBbBbc',
            '.b5bcMmmM.b5bc',
        ],
    },

    // ---- far away -------------------------------------------------------

    farSword: {
        far: true,
        leans: 1,
        art: [
            '..H..',
            '..h..',
            '..h..',
            'HHhhh',
            '..h..',
            '..h..',
            '..h..',
            '..h..',
            '..h..',
            '..h..',
            '..h..',
            '..h..',
        ],
    },
    farSpear: {
        far: true,
        windy: true,
        cloth: {swing: 1, wave: 6},
        art: [
            '.H.....',
            '.H.....',
            '.Hh....',
            '..h....',
            '..hfff.',
            '..hffe.',
            '..hfe..',
            '...h...',
            '...h...',
            '...h...',
            '...h...',
            '....h..',
            '....h..',
            '....h..',
            '....h..',
            '.....h.',
            '.....h.',
        ],
    },
    farBanner: {
        far: true,
        windy: true,
        cloth: {swing: 1, wave: 10},
        art: [
            '.H.............',
            '.hfFFFFfffff...',
            '.hfffffeffffff.',
            '.hffffffffeffe.',
            '.hffeffffffe...',
            '..hfe.fef......',
            '..h............',
            '..h............',
            '..h............',
            '..h............',
            '...h...........',
            '...h...........',
            '...h...........',
            '...h...........',
            '...h...........',
            '....h..........',
            '....h..........',
        ],
    },
    farImpaled: {
        far: true,
        art: [
            '...H...',
            '...h...',
            '...h...',
            '.OOhoo.',
            '.ooooo.',
            'ooooouu',
            'u.ouu.u',
            '.u.h.u.',
            '...h...',
            '...h...',
            '...h...',
            '...h...',
            '...h...',
            '...h...',
            '...h...',
            '...h...',
        ],
    },
    farStone: {
        far: true,
        leans: 1,
        art: [
            '..HHHh..',
            '.HHhhhh.',
            '.Hhhhhh.',
            '.Hhhhhh.',
            '.Hhhhhh.',
            '.Hhhhhh.',
            '.Hhhhhh.',
            '.Hhhhhh.',
            'hhhhhhhh',
        ],
    },
    farCross: {
        far: true,
        leans: 1,
        art: [
            '...Hh...',
            '...Hh...',
            '...Hh...',
            'HHHHhhhh',
            'hhhHhhhh',
            '...Hh...',
            '...Hh...',
            '...Hh...',
            '...Hh...',
            '...Hh...',
            '...Hh...',
            '..hhhh..',
        ],
    },
    farTree: {
        far: true,
        art: [
            '.....H.....',
            '..H..H..h..',
            '..H..Hh.h..',
            '...H..h.h..',
            '...Hh.Hh...',
            '....h.h....',
            '....Hhh....',
            '.....Hh....',
            '.....Hh....',
            '.....Hh....',
            '.....Hh....',
            '.....Hh....',
            '.....Hh....',
            '.....Hh....',
            '....HHhh...',
            '...hhhhhh..',
        ],
    },
};

// What some looks leave behind (the names are those of PROPS and RELICS).
const LEFT_BY = {
    sword: 'sword',
    axe: 'axe',
    bow: 'arrows',
    archerHat: 'arrows',
    banner: 'banner',
    shield: 'shield',
    staff: 'staff',
    wizardHat: 'staff',
    darkHelmet: 'helmet',
    knightHelmet: 'helmet',
    torch: 'candle',
    halo: 'candle',
    sunCrown: 'candle',
    fallenAngel: 'raven',
    samurai: 'sword',
    necroStaff: 'skulls',
    demon: 'impaled',
    zeus: 'spear',
    nomad: 'mound',
    windRose: 'banner',
    stoneWreath: 'obelisk',
    sunWheel: 'candle',
    goldenGates: 'greatsword',
    frostStag: 'tree',
};

// What any mascot can leave behind, near and far. The more often a name is
// here, the more often it turns up.
const NEAR = [
    'stone', 'stone', 'stone', 'cross', 'cross', 'celtic', 'celtic', 'raven', 'obelisk',
    'marker', 'marker', 'mound', 'mound', 'heap', 'broken', 'broken',
    'greatsword', 'greatsword', 'sword', 'sword', 'spear', 'banner', 'banner',
    'impaled', 'fallen', 'skulls', 'helmet', 'shield', 'arrows', 'axe', 'tree',
    'candle',
];
const FAR = [
    'farSword', 'farSword', 'farSpear', 'farSpear', 'farBanner', 'farBanner',
    'farImpaled', 'farStone', 'farStone', 'farCross', 'farCross', 'farTree',
];
const FAR_SHARE = 0.34;         // so many of them stand far away
const FAR_HIGHER = 3;           // pixels: so much higher they stand
const FAR_DIM = 0.5;            // so much of their own colour is lost in the haze
const WAVE_STEPS = 8;           // pictures of a cloth that waves
const FPS = 4.5;                // pictures a second, of what moves

function any(list) {
    return list[Math.floor(Math.random() * list.length)];
}

/* Make up what is left of a mascot.
 *   prop     the look it had (a name from PROPS, or null)
 *   accent   the colour of its chat, or null
 *   kind     a name from RELICS, if it is not to be left to chance
 * Returns {kind, colour, flipped, lean}: a name from RELICS, the colour of
 * its cloth, whether it is seen from the other side, and how many pixels
 * its top leans to the right.
 */
export function makeRelic(prop = null, accent = null, kind = null) {
    const own = LEFT_BY[prop];
    if (!kind && own && Math.random() < 0.4)
        kind = own;
    kind ??= any(Math.random() < FAR_SHARE ? FAR : NEAR);
    const picture = RELICS[kind] ?? RELICS.stone;
    const leans = picture.leans ?? 0;
    return {
        kind,
        // Worn and dirty: darker than it was.
        colour: accent ? accent.map(v => v * 0.66) : OLD_CLOTH,
        flipped: !picture.windy && Math.random() < 0.5,
        lean: Math.round((Math.random() * 2 - 1) * leans),
    };
}

function pictureOf(relic) {
    return RELICS[relic.kind] ?? RELICS.stone;
}

// How big a relic is, in pixels: {width, height}. (Its picture, as it
// stands: one that leans or waves needs a little more room, see relicRoom.)
export function relicSize(relic) {
    const {art} = pictureOf(relic);
    return {width: art[0].length, height: art.length};
}

// Does it stand far away? (Then what is near may stand in front of it.)
export function isFar(relic) {
    return Boolean(pictureOf(relic).far);
}

// How many pictures a relic has: one, if nothing about it moves.
export function relicFrames(relic) {
    const picture = pictureOf(relic);
    if (picture.frames)
        return 1 + picture.frames.length;
    return picture.cloth ? WAVE_STEPS : 1;
}

// Which of its pictures is seen after so many seconds.
export function relicFrame(relic, seconds) {
    return Math.floor(seconds * (pictureOf(relic).fps ?? FPS)) % relicFrames(relic);
}

// How much room all pictures of a relic need: {width, height}, with its
// middle in the middle and its foot on the bottom edge.
export function relicRoom(relic) {
    const picture = pictureOf(relic);
    const {width, height} = relicSize(relic);
    return {
        width: width + 2 * Math.abs(relic.lean ?? 0),
        height: height + (picture.cloth?.swing ?? 0) + (picture.far ? FAR_HIGHER : 0),
    };
}

// The pictures of every kind that were worked out already.
const made = new Map();

/* Picture n of a kind of relic, as a list of rows (each a list of letters).
 * A cloth that waves is worked out (see cloth.js); such a picture has
 * `swing` more rows at its top than the art, for the cloth to rise into.
 */
function rowsOf(kind, n) {
    const key = `${kind}/${n}`;
    let rows = made.get(key);
    if (!rows) {
        const picture = RELICS[kind] ?? RELICS.stone;
        if (picture.cloth) {
            rows = waved(picture.art, CLOTH_LETTERS, picture.cloth.swing, picture.cloth.wave,
                n, WAVE_STEPS);
        } else {
            rows = (n > 0 && picture.frames ? picture.frames[n - 1] : picture.art)
                .map(row => [...row]);
        }
        made.set(key, rows);
    }
    return rows;
}

/* Draws a relic.
 *   x        where its middle is
 *   ground   the bottom edge of what is near (one pixel under the feet of
 *            the mascots)
 *   risen    how far it has come out of the ground, 0 to 1
 *   n        which of its pictures (see relicFrame)
 */
export function drawRelic(cr, relic, x, ground, px, risen = 1, n = 0) {
    const picture = pictureOf(relic);
    const rows = rowsOf(relic.kind, n % relicFrames(relic));
    const width = rows[0].length;
    const height = rows.length;
    // Only its top is out of the ground yet.
    const out = Math.round(height * Math.max(0, Math.min(1, risen)));
    if (out <= 0)
        return;

    // What is far away has less colour of its own.
    const haze = COLOURS.h;
    const tone = colour => (picture.far
        ? colour.map((v, i) => v + (haze[i] - v) * FAR_DIM) : colour);
    const colours = new Map();
    const colourOf = letter => {
        if (!colours.has(letter)) {
            const cloth = CLOTH.find(([shade]) => shade === letter);
            let colour = cloth
                ? relic.colour.map(v => Math.min(1, v * cloth[1])) : COLOURS[letter];
            if (colour && letter !== 'h' && letter !== 'H')
                colour = tone(colour);
            colours.set(letter, colour);
        }
        return colours.get(letter);
    };

    // Squares of one colour are painted in one go.
    const lists = new Map();
    const lean = relic.lean ?? 0;
    for (let r = 0; r < out; r++) {
        // The higher up, the more it leans. (Its foot stays where it is.)
        const above = height - 1 - r;
        const shift = above > 2 ? Math.round(lean * (above - 2) / Math.max(1, height - 3)) : 0;
        for (let c = 0; c < width; c++) {
            const colour = colourOf(rows[r][relic.flipped ? width - 1 - c : c]);
            if (!colour)
                continue;
            if (!lists.has(colour))
                lists.set(colour, []);
            lists.get(colour).push(c + shift, r - out);
        }
    }
    const left = Math.round(x - width * px / 2);
    const top = ground - (picture.far ? FAR_HIGHER * px : 0);
    cr.setAntialias(Cairo.Antialias.NONE);
    for (const [colour, list] of lists) {
        for (let i = 0; i < list.length; i += 2)
            cr.rectangle(left + list[i] * px, Math.round(top + list[i + 1] * px), px, px);
        cr.setSourceRGB(...colour);
        cr.fill();
    }
}
