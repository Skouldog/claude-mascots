/* Draws the prototypes: art to choose from, that is not in the mascots yet.
 *
 *   gjs -m make.js page FILE.html NAME...
 *       One page with all of NAME.js in this folder, moving and enlarged.
 *   gjs -m make.js strip FILE.png NAME ID FROM TO COUNT [ZOOM]
 *       COUNT pictures of one of them, from second FROM to second TO, below
 *       each other in one file. For looking closely.
 *
 * NAME.js exports `picks`: a list of
 *   {id, group, name, note, scene}     (scene: see kit.js)
 * Those with the same `group` are alternatives; one of them is chosen.
 * `only: true` in a pick means there is nothing to choose, only to see.
 */
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';

const SCALE = 2;
const BAR = [0.075, 0.075, 0.075];
const MOST_ROWS = 64;

const [what, file, ...rest] = System.programArgs;
const load = async name => (await import(`./${name}.js`)).picks;

function paintOne(cr, scene, x, y, t) {
    cr.save();
    cr.translate(x, y);
    cr.rectangle(0, 0, scene.width, scene.height);
    cr.clip();
    cr.setSourceRGB(...BAR);
    cr.paint();
    scene.draw(cr, t);
    cr.restore();
}

function surfaceOf(w, h, zoom) {
    const surface = new Cairo.ImageSurface(Cairo.Format.ARGB32, w * zoom, h * zoom);
    surface.setDeviceScale(zoom, zoom);
    const cr = new Cairo.Context(surface);
    cr.setAntialias(Cairo.Antialias.NONE);
    return [surface, cr];
}

if (what === 'strip') {
    const [name, id, from, to, count, zoom = '4'] = rest;
    const pick = (await load(name)).find(p => p.id === id);
    if (!pick)
        throw new Error(`no ${id} in ${name}.js`);
    const {scene} = pick;
    const [surface, cr] = surfaceOf(scene.width, (scene.height + 2) * count, Number(zoom));
    for (let i = 0; i < count; i++) {
        const t = Number(from) + (Number(to) - Number(from)) * i / Math.max(1, count - 1);
        paintOne(cr, scene, 0, i * (scene.height + 2), t);
    }
    cr.$dispose();
    surface.writeToPNG(file);
} else if (what === 'page') {
    const groups = new Map();
    for (const name of rest) {
        for (const pick of await load(name)) {
            const {scene} = pick;
            const count = Math.max(1, Math.round(scene.seconds * scene.fps));
            const rows = Math.min(count, MOST_ROWS);
            const [surface, cr] = surfaceOf(scene.width * Math.ceil(count / rows), scene.height * rows, SCALE);
            for (let n = 0; n < count; n++) {
                paintOne(cr, scene, Math.floor(n / rows) * scene.width, (n % rows) * scene.height,
                    n / scene.fps);
            }
            cr.$dispose();
            const temp = `${file}.${pick.id}.png`;
            surface.writeToPNG(temp);
            const [, bytes] = GLib.file_get_contents(temp);
            GLib.unlink(temp);
            if (!groups.has(pick.group))
                groups.set(pick.group, []);
            groups.get(pick.group).push({...pick, count, rows,
                w: scene.width * SCALE, h: scene.height * SCALE, fps: scene.fps,
                src: `data:image/png;base64,${GLib.base64_encode(bytes)}`});
        }
    }
    const [, template] = GLib.file_get_contents(
        GLib.build_filenamev([GLib.path_get_dirname(import.meta.url.slice(7)), 'page.html']));
    const data = [...groups].map(([group, picks]) => ({group,
        picks: picks.map(({id, name, note, only, count, rows, w, h, fps, src}) =>
            ({id, name, note, only, count, rows, w, h, fps, src}))}));
    GLib.file_set_contents(file, new TextDecoder().decode(template)
        .replace('/*DATA*/[]', () => JSON.stringify(data).replaceAll('<', '\\u003c')));
    print(file);
}
