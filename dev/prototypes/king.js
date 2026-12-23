// The king's crown, and how his raven brings a job. (Chosen: the spires. The
// raven now lands and stays, see royal.js; its first version is kept here.)
import {FILM_FPS, TICKS, dice, drawMascot, poseAt, poses} from './kit.js';
import {drawFlight, makeFlight} from './raven-styles.js';
import {CHAT_COLORS, PROPS} from '../../claude-mascots@tom.local/sprites.js';

const L = [1.00, 0.95, 0.66], G = [0.949, 0.757, 0.306], M = [0.80, 0.56, 0.20], D = [0.55, 0.35, 0.14];
const gold = {Y: L, y: G, z: M, Z: D, w: [1, 1, 1]};
const glint = spots => ({frames: spots.map(([x, y]) => [[x, y, 'w']]), every: 2, rest: 26});

PROPS.protoVelvet = {
    name: 'King',
    royal: true,
    on: 'head',
    colors: {
        Y: [1.00, 0.95, 0.66], y: G, z: [0.80, 0.56, 0.20], Z: [0.55, 0.35, 0.14], w: [1, 1, 1],
        r: [0.80, 0.13, 0.19],                              // velvet
        E: [0.98, 0.97, 0.94], e: [0.80, 0.79, 0.80],       // white fur
        k: [0.16, 0.14, 0.18],
    },
    accent: 'r',
    tints: {R: 0.3, q: -0.32, Q: -0.55},
    sink: 3,
    art: [
        '...........wY...........',
        '..Yy......YYyz......Yy..',
        '..yz.....RRyzrq.....yz..',
        '.YYyz..RRRrYyrrqq..Yyzz.',
        '.YyyzRRRrrrYyrrrqqqYyyz.',
        '.YYyyyRrrrYYyyrrqqyyyzz.',
        '..YyyyyrrYYyyyzrqyyyyz..',
        '..YyRryyyYyRryyzyyRqyz..',
        '..zyrqyyyyyrqyyyyyrqzZ..',
        '..EEEkEEEEkEEEekEEEEke..',
        '...EEEEkEEEEEkEEEEkee...',
    ],
    // Its stones glint, one after the other.
    frames: [
        [[4, 7, 'w']],
        [[11, 7, 'w']],
        [[18, 7, 'w']],
    ],
    every: 2,
    rest: 26,
};
PROPS.protoSpires = {
    name: 'Spires', on: 'head', accent: 'r', tints: {R: 0.45, q: -0.35}, sink: 3,
    colors: {...gold, r: [0.86, 0.16, 0.24]},
    art: [
        '...........Yy...........',
        'Y....Y.....Yy.....Y....Y',
        'Yy...Yy...YYyz...Yy...yz',
        '.Yy..Yyz..YRrz..YYz..yz.',
        '.Yyy.YYyz.YRrz..Yyz.yyz.',
        '.YYyyYyyzYYrqzzYYyzyyyz.',
        '..YyyyyyyYyrqyzyyyyyyz..',
        '..YYyyyyyyyyyyyyyyyyzz..',
        '..YyRryyyyRrrqyyyyRqyZ..',
        '..YyrqyyyyyrqyyyyyrqzZ..',
        '...ZzzzzzzzzzzzzzzzzZ...',
    ],
    ...glint([[4, 8], [11, 3], [18, 8]]),
};
PROPS.protoRavenking = {
    name: 'Raven king', on: 'head', accent: 'r', tints: {R: 0.5, q: -0.35}, sink: 3,
    colors: {
        w: [1, 1, 1], r: [0.62, 0.36, 0.95],
        S: [0.80, 0.84, 0.95], s: [0.53, 0.57, 0.72], d: [0.34, 0.36, 0.50], D: [0.20, 0.21, 0.32],
        y: G, Y: L, z: M,
    },
    art: [
        '..S........Ss........s..',
        '.Ss....S...Ss...s....sd.',
        '.Ssd..Ss..SSsd..sd..Ssd.',
        '.SsdD.Ssd.SsdD.Ssd.SsdD.',
        '..SsdDSsdDSRrDSsdDSsdD..',
        '..SssdSssdRRrqSsddssdD..',
        '...SsdDssdRrrqssdDsdD...',
        '...SssdsssdrqdssdddD....',
        '...YYyyyyyYRqyyyyyzz....',
        '...yRqyyyyyyyyyyyRqz....',
        '...zzzzzzzzzzzzzzzzz....',
    ].map(row => row.padEnd(24, '.')),
    ...glint([[2, 1], [11, 0], [21, 1]]),
};
for (const name of ['protoVelvet', 'protoSpires', 'protoRavenking']) {
    PROPS[name].art.forEach((row, i) => {
        if (row.length !== 24)
            throw new Error(`${name}, row ${i}: ${row.length} wide`);
    });
}

const look = prop => ({prop, accent: null});
function delivery(style, {king = 'protoVelvet', length = 330, accent = null, other = 'sword', way = 1} = {}) {
    const [a, b] = way > 0 ? [18, length - 50] : [length - 50, 18];
    const flight = makeFlight([a + 12, 8], [b + 12, 8], {style, colour: accent, random: dice(5)});
    const waits = 0.7;
    return {
        width: length, height: 32, seconds: waits + flight.seconds + 1.2, fps: FILM_FPS,
        draw(cr, t) {
            const n = Math.floor(t * TICKS);
            const got = t - waits >= flight.gives;
            const sends = t > waits - 0.3 && t < waits + 0.4;
            drawMascot(cr, a, sends ? {...poseAt(n), frame: 'armsUp', look: way} : poseAt(n), {prop: king, accent});
            drawMascot(cr, 150, poseAt(n + 9, true), look('wizardHat'));
            const wait = t - waits - flight.gives;
            drawMascot(cr, b, got ? {...poseAt(n, wait > 0.5), lift: wait < 0.12 ? 2 : wait < 0.3 ? 4 : 0}
                : {...poseAt(n + 5), look: -way}, look(other));
            drawFlight(cr, flight, 1, t - waits);
        },
    };
}

const crown = 'King: his crown', raven = 'King: how the raven brings a job';
export const picks = [
    {id: 'king-velvet', group: crown, name: 'A: Royal crown', scene: poses(look('protoVelvet')),
        note: 'Gold with velvet and a white fur rim. The velvet takes the colour of the chat.'},
    {id: 'king-spires', group: crown, name: 'B: Tall spires', scene: poses(look('protoSpires')),
        note: 'All gold, wide and pointed, with big stones in the colour of the chat.'},
    {id: 'king-raven', group: crown, name: 'C: Raven king', scene: poses(look('protoRavenking')),
        note: 'Dark steel spikes on a gold ring, with a glowing stone. Darker, and closer to the raven.'},
    {id: 'king-colours', group: crown, name: 'The three in a blue chat', only: true, note: 'A, B, C.', scene: {
        width: 120, height: 32, seconds: 6, fps: TICKS,
        draw(cr, t) {
            ['protoVelvet', 'protoSpires', 'protoRavenking'].forEach((prop, i) =>
                drawMascot(cr, 8 + i * 38, poseAt(t * TICKS), {prop, accent: CHAT_COLORS.blue}));
        },
    }},
    {id: 'raven-passes', group: raven, name: 'A: It drops the letter', scene: delivery('passes'),
        note: 'It flies over, lets the letter fall on the mascot, turns round and goes home to the king.'},
    {id: 'raven-lands', group: raven, name: 'B: It lands', scene: delivery('lands'),
        note: 'It sits down on the mascot, calls twice, hands over the letter and flies home. It hides the hat for a second.'},
    {id: 'raven-whirl', group: raven, name: 'C: A whirl of feathers', scene: delivery('whirl'),
        note: 'Feathers whirl together over the king and become the raven. Over the mascot it bursts into feathers again.'},
    {id: 'raven-left', group: raven, name: 'The same to the left, in a blue chat', only: true,
        note: 'The seal of the letter has the colour of the king\'s chat.',
        scene: delivery('passes', {way: -1, accent: CHAT_COLORS.blue, king: 'protoSpires', length: 420})},
];
