// How a file of prototypes looks. (An example for whoever writes one.)
import {AIMING, FILM_FPS, SCARED, TICKS, bloodied, burstOf, drawMascot, poseAt, poses} from './kit.js';
import {PROPS} from '../../claude-mascots@tom.local/sprites.js';

// A look that is only a prototype joins the others here, in memory.
PROPS.protoSample = {...PROPS.crown, name: 'Sample'};
const design = {prop: 'protoSample', accent: null};
const burst = burstOf(SCARED);

export const picks = [
    {id: 'sample-look', group: 'Sample: look', name: 'A: the crown', note: '', scene: poses(design)},
    {id: 'sample-kill', group: 'Sample: kill', name: 'A: it bursts', note: '', scene: {
        width: 300, height: 32, seconds: 3, fps: FILM_FPS,
        draw(cr, t) {
            const hits = 1;
            drawMascot(cr, 20, t < hits ? AIMING : poseAt(t * TICKS), t < hits ? design : bloodied(design, 1));
            if (t < hits)
                drawMascot(cr, 240, SCARED, {prop: 'sword', accent: null});
            burst.draw(cr, 240, t - hits);
        },
    }},
];
