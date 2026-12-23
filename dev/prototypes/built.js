// What was built from the prototypes, as the mascots have it now.
import {BAR_HEIGHT, FILM_FPS, TICKS, bloodied, drawMascot, poseAt, poses, walkPose} from './kit.js';
import {FIFTH, fifthParts, fifthPose} from '../../claude-mascots@tom.local/angel.js';
import {drawFlight, makeFlight} from '../../claude-mascots@tom.local/royal.js';
import {CHAT_COLORS, PROPS, paintParts, perchOf} from '../../claude-mascots@tom.local/sprites.js';

const row = (width, paint, seconds = 13) => ({width, height: BAR_HEIGHT, seconds, fps: TICKS,
    draw: (cr, t) => paint(cr, Math.floor(t * TICKS + 1e-6))});
const plain = prop => ({prop, accent: null});
const POSES = [n => poseAt(n, true), n => poseAt(n), n => walkPose(n),
    n => ({...poseAt(n), frame: 'armsUp', lift: 4}), n => ({...poseAt(n), frame: 'loaf'}),
    n => ({...poseAt(n), look: -1}), n => ({...poseAt(n), look: 1})];
const inPoses = design => row(56 * POSES.length, (cr, n) =>
    POSES.forEach((pose, i) => drawMascot(cr, 16 + i * 56, pose(n), design)));

const raven = {width: 300, height: BAR_HEIGHT, seconds: 9, fps: FILM_FPS, draw(cr, t) {
    const n = Math.floor(t * TICKS);
    this.there ??= makeFlight([26, 8], [214, 14], {letter: true, random: () => 0.5});
    this.back ??= makeFlight([214, 14], [26, 8], {random: () => 0.5});
    const [lands, leaves] = [0.6 + this.there.lands, 6.5];
    const sits = t >= lands && t < leaves;
    const pose = poseAt(n, t > 0.5 && t < leaves);
    drawMascot(cr, 14, poseAt(n), plain('king'));
    drawMascot(cr, 130, poseAt(n + 5, true), {...plain('wizardHat'), raven: 'here'});
    drawMascot(cr, 214, pose, {...plain('sword'), raven: sits ? 'here' : 'coming'});
    this.there.to = [214, perchOf(pose)];
    drawFlight(cr, this.there, 1, t - 0.6);
    drawFlight(cr, this.back, 1, t - leaves);
}};
const angel = PROPS.fallenAngel;
const fifth = {width: 160, height: BAR_HEIGHT, seconds: 4.5, fps: FILM_FPS, draw(cr, t) {
    const n = Math.floor(t * TICKS);
    const paint = front => {
        const parts = [];
        fifthParts((...p) => parts.push(p), angel, angel.colors.l, t, front);
        paintParts(cr, parts, 1, 68, 0);
    };
    if (t >= FIFTH.seconds) {
        drawMascot(cr, 68, poseAt(n), bloodied(plain('fallenAngel'), 5));
        return;
    }
    paint(false);
    drawMascot(cr, 68, {...poseAt(n), ...fifthPose(t)}, {...bloodied(plain('fallenAngel'), 5), away: true});
    paint(true);
}};
const kinds = Object.keys(PROPS).filter(name => !name.startsWith('proto'));

export const picks = [
    {id: 'raven', group: 'The king and his raven', only: true, name: 'It stays while the other one works',
        note: 'And flies home to the king when that one is finished.', scene: raven},
    {id: 'raven-all', group: 'The king and his raven', only: true, name: 'With every look', note: '',
        scene: row(48 * kinds.length, (cr, n) => kinds.forEach((prop, i) =>
            drawMascot(cr, 14 + i * 48, poseAt(n, true), {...plain(prop), raven: 'here'})))},
    {id: 'king', group: 'The king and his raven', only: true, name: 'The crown', note: '', scene: poses(plain('king'))},
    {id: 'nomad', group: 'Desert nomad', only: true, name: 'Hood, with its own dark eyes', note: '', scene: inPoses(plain('nomad'))},
    {id: 'nomad-blue', group: 'Desert nomad', only: true, name: 'In a purple chat', note: '',
        scene: inPoses({prop: 'nomad', accent: CHAT_COLORS.purple})},
    {id: 'zeus', group: 'Zeus', only: true, name: 'The thunderbolt', note: '', scene: inPoses(plain('zeus'))},
    {id: 'angel', group: 'Fallen angel', only: true, name: 'After 0 to 5 kills', note: '',
        scene: row(66 * 6, (cr, n) => [0, 1, 2, 3, 4, 5].forEach(k =>
            drawMascot(cr, 22 + k * 66, poseAt(n, k % 2 === 0), bloodied(plain('fallenAngel'), k))))},
    {id: 'angel-poses', group: 'Fallen angel', only: true, name: 'After 4, in all poses', note: '', scene: inPoses(bloodied(plain('fallenAngel'), 4))},
    {id: 'angel-poses-5', group: 'Fallen angel', only: true, name: 'After 5, in all poses', note: '', scene: inPoses(bloodied(plain('fallenAngel'), 5))},
    {id: 'fifth', group: 'Fallen angel', only: true, name: 'The 5th kill: its halo breaks', note: '', scene: fifth},
];
