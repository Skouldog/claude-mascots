// The second half of dev/test-turn.sh, which starts this in a throwaway folder.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

import {seeCall, settleTurns} from '../claude-mascots@tom.local/turn.js';

const [room] = System.programArgs;
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const START = Date.now();

let failed = 0;
function check(what, wanted, found) {
    const good = wanted === found;
    print(`${good ? 'PASS' : 'FAIL'}  ${what}${good ? '' : `: wanted “${wanted}”, found “${found}”`}`);
    failed += good ? 0 : 1;
}

let count = 0;
const chat = more => ({
    session_id: `chat${count++}`, status: 'done', turn: false, tasks: 0, agents: '', by: '', from: 0,
    pid: 100 + count, ts: START, ...more,
});
const helper = (of, status, more = {}) => ({
    session_id: `${of.session_id}.a${count++}`, agent: `a${count}`, status, by: of.session_id, from: 0, pid: 0,
    ts: START, ...more,
});
// What the mascot of `one` does so long after the start. (The notes are read
// anew every time, as the extension does.)
function at(time, one, ...others) {
    const notes = [one, ...others].map(note => ({...note}));
    settleTurns(notes, START + time);
    return notes[0].status;
}

let a = chat({turn: undefined});
check('a note without that word (also of an older version)', 'done', at(0, a, helper(a, 'working')));
a = chat({turn: true});
check('it is your turn', 'calling', at(0, a, helper(a, 'working')));
check('and is so for hours', 'calling', at(600 * MINUTE, a));
seeCall(a.session_id, a.ts);
check('you have been to see it', 'done', at(601 * MINUTE, a));
check('and it does not call again by itself', 'done', at(900 * MINUTE, a));
check('but with its next answer', 'calling', at(901 * MINUTE, {...a, ts: a.ts + 900 * MINUTE}));
check('the others go on calling', 'calling', at(901 * MINUTE, chat({turn: true}), a));
a = chat({status: 'working'});
check('a chat that works', 'working', at(0, a, helper(a, 'working')));

a = chat();
let two = [helper(a, 'working'), helper(a, 'working')];
check('two helpers work', 'watching', at(0, a, ...two));
check('and still do after 29 minutes', 'watching', at(29 * MINUTE, a, ...two));
two = two.map(note => ({...note, status: 'done', ts: START + 29 * MINUTE}));
check('they are finished: the chat has a moment to go on', 'watching', at(29 * MINUTE + 100, a, ...two));
check('it does not', 'done', at(31 * MINUTE, a, ...two));
check('and that stays so', 'done', at(40 * MINUTE, a, ...two));

a = chat();
check('its helper only looked something up, its note is gone', 'watching', at(50 * MINUTE, a));
check('and the chat does not go on', 'done', at(52 * MINUTE, a));

a = chat();
check('nobody works for it at all', 'watching', at(0, a));
check('that is noticed after a minute', 'done', at(61 * SECOND, a));

// Helpers that vanished: their notes say for ever that they work.
const folder = `${room}/talks`;
GLib.mkdir_with_parents(folder, 0o700);
const talk = `${folder}/agent-a1.jsonl`;
GLib.file_set_contents(talk, '{}\n');
const spokeAt = time => Gio.File.new_for_path(talk).set_attribute_uint64('time::modified',
    Math.floor((START + time) / 1000), Gio.FileQueryInfoFlags.NONE, null);
spokeAt(0);
a = chat({agents: folder});
const lost = helper(a, 'working');
check('a helper works for hours', 'watching', at(5 * MINUTE, a, lost));
spokeAt(100 * MINUTE);
check('and is heard of now and then', 'watching', at(120 * MINUTE, a, lost));
check('it has vanished', 'watching', at(131 * MINUTE, a, lost));
check('a minute later it is your turn', 'done', at(132 * MINUTE + SECOND, a, lost));
spokeAt(140 * MINUTE);
check('there it is again', 'watching', at(141 * MINUTE, a, lost));
check('the computer slept for eight hours', 'watching', at(600 * MINUTE, a, lost));
spokeAt(600 * MINUTE + 20 * SECOND);
check('and the helper goes on', 'watching', at(600 * MINUTE + 30 * SECOND, a, lost));
check('with a minute from the beginning', 'watching', at(631 * MINUTE, a, lost));

a = chat({tasks: 1});
check('a command in the background', 'watching', at(20 * MINUTE, a));
at(31 * MINUTE, a);
check('that never ends', 'done', at(33 * MINUTE, a));

a = chat();
const needy = helper(a, 'waiting');
check('a helper that needs you, for hours', 'watching', at(300 * MINUTE, a, needy));

a = chat();
const own = chat({by: a.session_id, status: 'working', turn: undefined});
check('a chat of its own that it started works, for hours', 'watching', at(300 * MINUTE, a, own));
at(301 * MINUTE, a, {...own, status: 'done'});
check('and is finished', 'done', at(303 * MINUTE, a, {...own, status: 'done'}));
a = chat();
const errand = chat({from: a.pid, status: 'working', turn: undefined});
check('a chat that it only gave a job', 'watching', at(300 * MINUTE, a, errand));
a = chat();
const between = chat({by: a.session_id});
check('one that waits for its own helpers, too', 'watching',
    at(20 * MINUTE, a, between, helper(between, 'working')));

System.exit(failed ? 1 : 0);
