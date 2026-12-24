// SPDX-License-Identifier: GPL-3.0-or-later

/* Whose turn is it?
 *
 * "Turn: True" as the last line of an answer: it is yours. The mascot goes to
 * the corner and hops there ("calling"), until you have been to see it, write
 * something, or Claude goes on. Without such a line it hops once, as ever.
 *
 * A chat that hands out work often finishes an answer only to say that it
 * waits for its helper agents. Then it is not your turn, and its mascot does
 * not go to the corner: it sits down in the middle of the bar and watches
 * them ("watching").
 *
 * Only Claude knows that, so Claude says it, with "Turn: False" as the last
 * line of its answer. The hook puts it into the note of the chat:
 *   status   'done', as ever
 *   turn     true: it is your turn, false: it is not
 *   tasks    how much else the chat had going on in the background: commands,
 *            timers and so on, everything that is not a helper
 *   agents   the folder where the conversations of its helpers are kept
 *
 * The chat goes on by itself as soon as a helper reports back, and that ends
 * it. But a helper can also vanish without a word (it crashed, or was
 * stopped), and then nobody would ever tell you. So Claude is only believed
 * for as long as somebody is at work for it, and shows a sign of life now and
 * then. If not, it is your turn after all.
 */
import Gio from 'gi://Gio';

// When nobody is at work any more, the chat has this long to go on.
const PATIENCE_MS = 60 * 1000;
// Somebody who works, but was not heard of for this long, is not counted. (A
// command can take ten minutes, and some thoughts take twenty.)
const SILENCE_MS = 30 * 60 * 1000;

const BUSY = ['working', 'waiting', 'watching'];

// Since when nobody works for a chat that waits (chat and time of its note ->
// milliseconds since 1970).
const alone = new Map();

// The calls you have been to see (chat -> time of the note with that call).
// Kept here, outside the extension object, so nobody begins to hop anew after
// the lock screen.
const seen = new Map();

export function seeCall(id, stamp) {
    seen.set(id, stamp);
}

/* Finds the chats that call you and those that wait for their helpers, and
 * makes 'calling' and 'watching' of their status. `notes` are the notes of all
 * chats and helpers.
 */
export function settleTurns(notes, now = Date.now()) {
    for (const note of notes) {
        if (note.status === 'done' && note.turn === true && seen.get(note.session_id) !== (Number(note.ts) || 0))
            note.status = 'calling';
    }
    const waiting = new Map(notes
        .filter(note => note.status === 'done' && note.turn === false)
        // (First those that others wait for in turn.)
        .sort((a, b) => Boolean(b.by) - Boolean(a.by))
        .map(note => [`${note.session_id}/${note.ts}`, note]));
    for (const key of [...alone.keys()]) {
        if (!waiting.has(key))
            alone.delete(key);
    }
    for (const [key, note] of waiting) {
        if (atWork(note, notes, now))
            alone.delete(key);
        else if (!alone.has(key))
            alone.set(key, now);
        if (!alone.has(key) || now - alone.get(key) < PATIENCE_MS)
            note.status = 'watching';
    }
}

// Is anybody at work for this chat?
function atWork(chat, notes, now) {
    // (Those it started, and those it sent a message with a job.)
    const people = notes.filter(note => note.by === chat.session_id ||
        (Number(note.from) > 0 && note.from === chat.pid));
    const busy = people.filter(note => BUSY.includes(note.status));
    // A chat of its own always tells when it is finished, and a helper that
    // needs you hops until you come.
    if (busy.some(note => !note.agent || note.status === 'waiting'))
        return true;
    if (!busy.length && !(chat.tasks > 0))
        return false;
    const heard = Math.max(...[chat, ...people].map(note => Number(note.ts) || 0));
    return now - heard < SILENCE_MS || now - lastWord(chat.agents) < SILENCE_MS;
}

// When one of the helpers last said or did something: every step of theirs is
// added to the file of their conversation. (0: not known.)
function lastWord(folder) {
    let latest = 0;
    if (typeof folder !== 'string' || !folder)
        return latest;
    try {
        const files = Gio.File.new_for_path(folder).enumerate_children(
            'standard::name,time::modified', Gio.FileQueryInfoFlags.NONE, null);
        let info;
        while ((info = files.next_file(null))) {
            if (info.get_name().endsWith('.jsonl'))
                latest = Math.max(latest, info.get_attribute_uint64('time::modified') * 1000);
        }
        files.close(null);
    } catch {
        // (There is no such folder.)
    }
    return latest;
}
