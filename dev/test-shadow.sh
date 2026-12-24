#!/bin/bash
# Tests what the shadow king does with his people, in the hidden test desktop
# (see test-desktop.sh), which is restarted for that: from the notes of the
# chats and agents to the mascots, the ravens and the branch. What happens when
# is tested without a screen, and faster, by test-flow.js.
#
#   dev/test-shadow.sh         prints PASS or FAIL for every check
#   dev/test-shadow.sh -k      keeps the test desktop running afterwards
#
# Your own notes, settings and coins are not touched.
here=$(dirname "$(readlink -f "$0")")
desk="$here/test-desktop.sh"
notes="${XDG_CACHE_HOME:-$HOME/.cache}/claude-mascots-test/home/.cache/claude-mascots"

fails=0
check() {   # check "what" WANTED FOUND
    if [ "$2" = "$3" ]; then
        echo "PASS  $1"
    else
        echo "FAIL  $1: wanted “$2”, found “$3”"
        fails=$((fails + 1))
    fi
}

js() { "$desk" eval "$1" | sed -e "s/^(true, '\"//" -e "s/\"')\$//" -e "s/^(true, '//" -e "s/')\$//"; }
note() { "$desk" note "$@"; }
agent() { "$desk" agent "$@"; }
set_() { "$desk" set "$@"; }
# A chat that the king started in the background: chat ID STATUS
chat() { note "$1" "$2" Test "$HOME/Example" "" bg 0 "" 0 king; }
# Throw away the notes of the test desktop.
no_notes() { rm -f "${notes:?}"/*.json; }

# Who is where, in one line. Behind everyone at work: what the vines do.
probe='globalThis.S = {
    get e() { return T.Main.extensionManager.lookup("claude-mascots@tom.local").stateObj; },
    id: m => m.key.replace(/^s:/, "").replace(/^king\./, ""),
    get busy() {
        const {e} = this;
        return e._scanId > 0 || e._layoutId > 0 || e._flow.busy || e._shadows.busy || e._dying.size > 0 || e._effects.size > 0 ||
            e._walkLoop.is_playing() || [...e._mascots.values()].some(m => m.raven === "coming" || m.waits || m.absX === null);
    },
    get who() {
        const {e} = this;
        const list = l => l.map(m => this.id(m) + (m.man ? ":" + m.man.state : "") + (m.raven ? "+" : "")).join(" ");
        const ravens = [...e._flow.ravens.values()].filter(r => r.at === "air").map(r => r.id.replace(/^king\./, "") + ">" + r.to).join(" ");
        return ["left", e._home, "middle", e._middle, "right", e._corner]
            .map((v, i, all) => (i % 2 && v.length ? all[i - 1] + " " + list(v) : null)).filter(v => v)
            .concat(e._flow.branch.length ? ["branch " + e._flow.branch.map(r => r.id.replace(/^king\./, "")).join(" ")] : [])
            .concat(ravens ? ["air " + ravens] : []).join(", ") || "nobody";
    },
    get blood() {
        return [...this.e._mascots.values()].map(m => this.id(m) + " " + (m.design.kills ?? 0) + (m.man ? "/" + m.gore : "")).join(", ");
    },
    // How many deaths count for the king, and for the one that is called rose.
    get felled() { return ["king", "rose"].map(id => this.m(id)?.design.felled ?? 0).join(" "); },
    m(id) { return [...this.e._mascots.values()].find(m => this.id(m) === id); },
    perch(id) { return [...this.e._shadows.perches].find(([r]) => r.id.replace(/^king\./, "") === id)?.[1]; },
    names() {
        const {e} = this;
        const of = m => m.tag ? m.tagText : "-";
        return [...e._home, ...e._corner].filter(m => m.man && !m.man.over).map(of).concat(e._flow.branch.map(r => of(e._shadows.perches.get(r)))).join(", ");
    },
    menu(actor) {
        const {e} = this;
        if (actor.raven?.id) e._openRavenMenu(actor, actor.sessions[0]);
        else if (actor === e._shadows.count) e._openRavenMenu(actor);
        else e._openMenu(actor);
        return e._menu;
    },
    // (What is in the menu that is open, without what is in every menu.)
    get items() {
        return this.e._menu._getMenuItems().map(i => i.label?.text).filter(t => t && !/coin|^Sounds$|^Settings$/.test(t)).join(", ");
    },
    pick(text) {
        this.e._menu._getMenuItems().find(i => i.label?.text === text).activate(T.Clutter.get_current_event());
    },
}; 1'

who() { js 'S.who'; }
# Wait until that says something, for two seconds at most: until_who TEXT
until_who() {
    local end=$(($(date +%s%3N) + 2000))
    while [ "$(date +%s%3N)" -lt "$end" ]; do
        case "$(who)" in *"$1"*) return ;; esac
        sleep 0.02
    done
}
# Wait until nothing goes on any more (for 20 seconds at most).
settle() {
    local _
    sleep 0.25
    for _ in $(seq 1 100); do
        [ "$(js 'S.busy')" = false ] && return
        sleep 0.2
    done
    check "it comes to an end" yes "$(js 'S.who')"
}
# The menu of an actor: what it offers, or a click on one of that.
menu() {    # menu ACTOR [TEXT]
    js "S.menu($1); 1" > /dev/null
    sleep 0.5
    js 'S.items'
    if [ -n "$2" ]; then js "S.pick('$2'); 1"; else js 'S.e._closeMenu(); 1'; fi > /dev/null
    sleep 0.5
}
fresh() {   # nobody there, and then a king at work
    no_notes
    settle
    js 'S.e.disable(); S.e.enable(); 1' > /dev/null
    note king working
    settle
}

# A window that covers the whole screen, bar and all.
cover() {
    "$desk" app gjs -m "$window" > /dev/null 2>&1 &
    for _ in $(seq 1 50); do
        [ "$(js 'S.e._layer.mapped')" = false ] && break
        sleep 0.1
    done
    sleep 0.5
}
uncover() {
    js 'global.get_window_actors().forEach(a => a.meta_window.delete(0)); 1' > /dev/null
    for _ in $(seq 1 50); do
        [ "$(js 'S.e._layer.mapped')" = true ] && break
        sleep 0.1
    done
}
# How often the screen is drawn anew within three seconds.
frames() {
    js 'S.frames = 0; S.counts ??= global.stage.connect("after-update", () => S.frames++); 1' > /dev/null
    sleep 3
    js 'S.frames < 15 ? "hardly ever" : `${S.frames} times`'
}
# Take a mascot with the mouse and pull it X, Y pixels away: hold ID X Y
hold() {
    js "S.hold('$1', $2, $3); 1" > /dev/null
    sleep 0.9
    js '`${!!S.e._drag}`'
}
let_go() { js 'S.button(false); 1' > /dev/null; sleep 1; }
# Whose is the mouse? And does a click arrive elsewhere?
owner() { js '`${T.Main.modalCount} ${global.stage.get_grab_actor() ?? "nobody"}`'; }
free() { js 'S.click(); 1' > /dev/null; sleep 0.8; js '`${T.Main.modalCount} ${global.stage.get_grab_actor() ?? "nobody"}, ${S.clicks} click`'; }
mouse='(() => {
    const {Clutter, GLib, St, Main} = T;
    const device = Clutter.get_default_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const now = () => GLib.get_monotonic_time();
    S.move = (x, y) => device.notify_absolute_motion(now(), x, y);
    S.button = down => device.notify_button(now(), Clutter.BUTTON_PRIMARY, down ? Clutter.ButtonState.PRESSED : Clutter.ButtonState.RELEASED);
    // One after the other, with time for each.
    const play = steps => steps.forEach((step, i) => GLib.timeout_add(0, 40 * i, () => { step(); return false; }));
    S.hold = (id, dx, dy) => {
        const [x, y] = S.m(id).get_transformed_position(), [w, h] = S.m(id).get_transformed_size();
        const at = p => S.move(x + w / 2 + dx * p, y + h * 0.7 + dy * p);
        play([() => at(0), () => at(0), () => S.button(true), () => {}, ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => () => at(i / 8))]);
    };
    S.target = new St.Button({x: 600, y: 180, width: 200, height: 80});
    S.target.connect("clicked", () => S.clicks++);
    Main.uiGroup.add_child(S.target);
    S.click = () => {
        S.clicks = 0;
        play([() => S.move(700, 220), () => S.move(701, 220), () => {}, () => S.button(true), () => {}, () => S.button(false)]);
    };
})(); 1'

# Somebody dies while the desktop still starts, and gets another width.
mkdir -p "$notes"
no_notes
note early done
"$desk" start | grep -v ready
js "$probe" > /dev/null
found=$(who)
no_notes
settle
check "one who dies while the desktop starts comes to an end" "right early, nobody 0" "$found, $(who) $(js 'S.e._effects.size')"
js 'S.e.disable(); S.e.enable(); 1' > /dev/null
window="${notes:?}/../window.js"
cat > "$window" <<'WINDOW'
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
Gtk.init();
const loop = new GLib.MainLoop(null, false);
const window = new Gtk.Window({title: 'Full screen'});
window.connect('close-request', () => loop.quit());
window.fullscreen();
window.present();
loop.run();
WINDOW
set_ king true; set_ agent-names true; set_ explode true; set_ graves true; set_ king-look "'shadowKing'"
set_ spawn-animation "'random'"; set_ fate true

echo "== one agent"
fresh
agent king a working "Tests for the login"
# (The king may still be busy arriving.)
until_who air
check "he is called: nothing but his name" "left king a:called, air a>arm" "$(who)"
check "his name is there at once" "Tests" "$(js 'S.names()')"
settle
check "vines hold him, and the raven sits on his arm" "left king a:held+" "$(who)"
check "the king has a crown" shadowKing "$(js 'S.m("king").design.prop')"
graves=$(js 'S.e._field?.get_children().length')
agent king a done "Tests for the login"
sleep 0.3
check "finished: his raven leaves" "left king a:dies, branch a, air a>branch" "$(who)"
check "his name is on the branch at once" "✓ Tests" "$(js 'S.names()')"
settle
check "only the raven is left" "left king, branch a" "$(who)"
check "no grave for him" "$graves" "$(js 'S.e._field?.get_children().length')"
check "blood on the king" "king 1" "$(js 'S.blood')"
js 'S.e._openWindow(S.perch("a")); 1' > /dev/null
sleep 0.2
check "you click on it: it flies home" "left king, air a>home" "$(who)"
settle
check "nothing is left" "left king" "$(who)"
check "its note is thrown away" no "$([ -e "$notes/king.a.json" ] && echo yes || echo no)"

echo "== one that only looks something up, and new work"
agent king b working "Look something up"
settle
agent king b gone
sleep 0.3
check "its note is gone: the raven flies straight home" "left king b:dies, air b>home" "$(who)"
settle
check "nothing is left" "left king" "$(who)"
agent king b working "Look something up"
sleep 0.1
agent king b gone
settle
check "come and gone in a moment" "left king" "$(who)"
agent king c working "Numbers"
settle
agent king c done "Numbers"
settle
agent king c working "Numbers"
sleep 0.3
check "new work: the raven comes back" "left king c:called, air c>arm" "$(who)"
settle
check "to a new one" "left king c:held+" "$(who)"
agent king c done "Numbers"
sleep 0.5
agent king c working "Numbers"
settle
check "new work while he dies" "left king c:held+" "$(who)"

echo "== one that needs you"
agent king c waiting "Numbers"
settle
check "he goes to the corner" "left king, right c:held+" "$(who)"
check "and says so" "! Numbers" "$(js 'S.names()')"
check "the vines hold him there" 1 "$(js 'S.m("c").man.grown')"
agent king c working "Numbers"
settle
check "he goes back" "left king c:held+" "$(who)"
agent king c waiting "Numbers"
sleep 0.5
agent king c done "Numbers"
sleep 0.3
check "finished on the way: he gets there first" "left king, right c:held, branch c, air c>branch" "$(who)"
before=$(js 'S.blood')
settle
check "and dies there" "left king, branch c" "$(who)"
check "far from the king" "$before" "$(js 'S.blood')"
agent king d waiting "Straight to you"
settle
check "one that needs you from the beginning" "left king, right d:held+, branch c" "$(who)"
note king done
settle
check "the king in the corner is next to the branch" "right king d:held+, branch c" "$(who)"
note king watching
settle
check "or he is in the middle" "middle king, right d:held+, branch c" "$(who)"
agent king d working "Straight to you"
settle
check "his people work at the left" "left d:held+, middle king, branch c" "$(who)"
js 'S.e._dismiss(S.e._finishedOf(S.m("king"))); 1' > /dev/null
sleep 0.2
check "the raven flies to him" "left d:held+, middle king, air c>home" "$(who)"
settle

echo "== chats that he started"
fresh
chat w1 working
settle
check "a chat is one of his people, too" "left king w1:held+" "$(who)"
chat w1 watching
settle
check "it waits for agents of its own: it stays" "left king w1:held+" "$(who)"
chat w1 done
settle
check "finished: a raven" "left king, branch w1" "$(who)"
check "a chat has no short name" "✓" "$(js 'S.names()')"
check "but you can read whose it is" "✓ Example · just finished" "$(js 'S.e._tipText(S.perch("w1"))')"
js 'S.e._openWindow(S.perch("w1")); 1' > /dev/null
settle
check "you have seen it" "left king" "$(who)"
check "its note is still there" yes "$([ -e "$notes/w1.json" ] && echo yes || echo no)"
note king working
settle
check "and it does not come back by itself" "left king" "$(who)"
js 'S.e.disable(); S.e.enable(); 1' > /dev/null
settle
check "not even after the lock screen" "left king" "$(who)"
chat w1 working
settle
check "new work" "left king w1:held+" "$(who)"
chat w1 calling
settle
check "it is your turn: a raven" "left king, branch w1" "$(who)"
js 'S.e._openWindow(S.perch("w1")); 1' > /dev/null
settle
check "you have been there" "left king" "$(who)"
chat w1 working
settle
chat w1 done
settle
note w1 gone
settle
check "a chat ends: its raven flies home" "left king" "$(who)"
chat w2 idle
settle
check "a chat that has nothing to do yet is not there" "left king" "$(who)"
chat w2 working
settle
note w2 idle SessionStart "$HOME/Example" "" bg 0 clear 0 king
settle
check "/clear in one of them: he dies" "left king" "$(who)"
note w2 gone
settle

echo "== the king goes"
fresh
agent king a working "One"
agent king b working "Two"
agent king c working "Three"
chat w1 working
settle
agent king c done "Three"
settle
check "at work" "left king a:held+ b:held+ w1:held+, branch c" "$(who)"
note king gone
settle
check "his agents go with him, a chat goes on without him" "left w1" "$(who)"
check "and is an ordinary mascot" "undefined null" "$(js 'S.m("w1").design.own + " " + S.m("w1").man')"

echo "== another king"
fresh
agent king a working "One"
agent king b working "Two"
settle
agent king b done "Two"
settle
set_ king-look "'fireKing'"
settle
check "the fire king has them as he always had" "left king a+, right b" "$(who)"
check "nobody has burst for that" "king 0, a 1, b 0" "$(js 'S.blood')"
set_ king-look "'shadowKing'"
sleep 0.3
check "back: the vines take the one at work" "left king a:grows+, branch b" "$(who)"
settle
check "and hold him" "left king a:held+, branch b" "$(who)"
js 'S.e._chooseCostume(S.m("king"), "moonKing"); 1' > /dev/null
settle
check "chosen in his menu" "left king a+, right b" "$(who)"
note other working
settle
agent other x working "Else"
settle
check "two kings, each with a way of his own" "left king a+ other other.x:held+, right b" "$(who)"
agent other x done "Else"
agent king a done "One"
settle
check "and with their finished agents" "left king other, right b a, branch other.x" "$(who)"
js 'S.e._chooseCostume(S.m("king"), "shadowKing"); 1' > /dev/null
settle
check "two shadow kings, one branch" "left king other, branch other.x a b" "$(js 'S.who.replace("b a", "a b")')"
agent king z working "Mine"
agent other y working "Yours"
settle
check "everyone stands next to his own king" "left king z:held+ other other.y:held+, branch other.x a b" "$(js 'S.who.replace("b a", "a b")')"
note king gone
settle
check "one of them goes" "left other other.y:held+, branch other.x" "$(who)"
set_ king false
settle
check "no kings at all" "left other" "$(who)"
set_ king true
settle

echo "== blood"
fresh
for i in 1 2 3 4 5 6; do agent king $i working "Job$i"; done
settle
# (One after the other: each of them is the one next to the king.)
for i in 1 2; do agent king $i done "Job$i"; settle; done
check "two have died: on the king, on the next one, and on all vines" "king 2, 3 2/2, 4 0/2, 5 0/2, 6 0/2" "$(js 'S.blood')"
for i in 3 4 5; do agent king $i done "Job$i"; settle; done
check "five have died" "king 5, 6 5/5" "$(js 'S.blood')"
menu 'S.m("6")' 'Wash off the blood' > /dev/null
check "washed: all of them, and the vines" "king 0, 6 0/0" "$(js 'S.blood')"
check "and nobody is to be washed any more" "Send 5 finished agents home" "$(menu 'S.m("king")' | sed 's/, .*//')"
agent king 7 working "Job7"
settle
agent king 6 done "Job6"
settle
check "he begins to count anew" "king 1, 7 1/1" "$(js 'S.blood')"
set_ explode false
agent king 8 working "Job8"
settle
agent king 7 done "Job7"
settle
check "no blood, if you do not want any" "king 1, 8 0/0" "$(js 'S.blood')"
set_ explode true
check "it is there again" "king 1, 8 0/1" "$(js 'S.blood')"

echo "== who counts (see levels.js)"
fresh
note rose working
settle
js 'S.e._setLook(S.m("rose"), "windRose"); 1' > /dev/null
agent king a working "One"
settle
check "one of his people between him and a legendary look" "left king a:held+ rose" "$(who)"
agent king a done "One"
settle
check "crushed: blood on both of them" "king 1, rose 1" "$(js 'S.blood')"
check "but it counts for nobody" "0 0" "$(js 'S.felled')"
agent king b working "Two"
settle
agent king b gone
settle
chat w1 working
settle
chat w1 done
settle
check "nor does one that only looked something up, or a chat that the king started" "king 3, rose 3 / 0 0" "$(js 'S.blood') / $(js 'S.felled')"
fresh
note other working
note rose working
settle
js 'S.e._setLook(S.m("rose"), "windRose"); 1' > /dev/null
agent king a working "One"
settle
js 'S.e._crownKings(); 1' > /dev/null
check "an ordinary chat between them" "left king a:held+ other rose" "$(who)"
agent king a gone
settle
check "(one was crushed for that)" "0 0" "$(js 'S.felled')"
note other gone
settle
check "its window is closed: it counts once for each of them" "left king rose / 1 1" "$(who) / $(js 'S.felled')"

echo "== many of them"
fresh
for i in 1 2 3 4 5 6 7 8; do agent king $i working "Job$i"; done
settle
for i in 1 2 3 4 5 6 7; do agent king $i done "Job$i"; done
settle
check "seven on the branch: no names" "Job8, -, -, -, -, -, -, -" "$(js 'S.names()')"
check "but their number" "✓ 7" "$(js 'S.e._shadows.count.text')"
check "the menu of one raven" "Send it home, Send all 7 finished agents home" "$(menu 'S.perch("3")')"
check "the menu of all of them" "Send all 7 finished agents home" "$(menu 'S.e._shadows.count')"
menu 'S.perch("3")' 'Send it home' > /dev/null
settle
check "one sent home: now they have names" "Job8, ✓ Job1, ✓ Job2, ✓ Job4, ✓ Job5, ✓ Job6, ✓ Job7" "$(js 'S.names()')"
menu 'S.m("king")' 'Send 6 finished agents home' > /dev/null
settle
check "all sent home" "left king 8:held+" "$(who)"
check "the menu of one at work: no looks to choose from" "Wash off the blood" "$(menu 'S.m("8")')"
fresh
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do agent king $i working "Job$i"; done
settle
check "twelve of them" "king, 12 held" "$(js 'S.id(S.e._home[0]) + ", " + S.e._home.filter(m => m.man?.state === "held").length + " held"')"
check "all of them left of the clock" true "$(js 'S.e._home.every(m => m.rightEdge <= T.Main.panel._centerBox.get_transformed_position()[0])')"
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do agent king $i done "Job$i"; done
settle
check "all finished" "king, 12" "$(js 'S.e._home.map(S.id).join(" ") + ", " + S.e._flow.branch.length')"

echo "== one goes, and one of the same width comes in the same moment"
fresh
set_ explode false
set_ king false
# (Then the bar does not get wider, and GNOME has nothing to report. All of
# them wear the look of their folder.)
set_ folder-looks "{'/x/Example': 'crown'}"
js 'S.swap = (from, to) => {
    const dir = T.GLib.get_user_cache_dir() + "/claude-mascots/";
    T.GLib.unlink(`${dir}${from}.json`);
    T.GLib.file_set_contents(`${dir}${to}.json`, JSON.stringify({session_id: to, status: "working",
        event: "Test", cwd: "/x/Example", color: "", kind: "", by: "", pid: 0, ctx: 0, ts: Date.now()}));
    S.e._scan();
}; S.swap("nobody", "s0"); 1' > /dev/null
settle
wide=$(js 'S.e._homeSlot.width')
for i in 1 2 3 4; do
    js "S.swap('s$((i - 1))', 's$i'); 1" > /dev/null
    settle
    check "the next one is there, and the bar is as wide as before" "left king s$i / $wide" "$(who) / $(js 'S.e._homeSlot.width')"
done
set_ folder-looks "{}"
set_ explode true
set_ king true

echo "== pulled out of the bar"
fresh
agent king a working "One"
settle
js 'const m = S.m("a"); m.droppedAt = [300, 150]; S.e._kill(m); 1' > /dev/null
settle
check "he bursts there, and his raven flies home" "left king" "$(who)"
check "the king has nothing to do with that" "king 0" "$(js 'S.blood')"

echo "== without a show"
fresh
agent king a working "One"
settle
agent king b working "Two"
settle
agent king c done "Three"
settle
agent king b done "Two"
settle
check "before the lock screen" "left king a:held+, branch c b / king 0, a 1/1" "$(who) / $(js 'S.blood')"
js 'S.e.disable(); S.e.enable(); 1' > /dev/null
sleep 0.4
check "and after it" "left king a:held+, branch b c / king 0, a 1/1" "$(js 'S.who.replace("c b", "b c")') / $(js 'S.blood')"
check "nothing goes on" false "$(js 'S.e._flow.busy')"
js 'T.St.Settings.get().inhibit_animations(); 1' > /dev/null
agent king a done "One"
agent king d working "Four"
sleep 0.3
check "no animations: all of it at once" "left king d:held+" "$(js 'S.who.replace(/, branch.*/, "")')"
check "the ravens, too" "false 3" "$(js 'S.e._flow.busy + " " + S.e._flow.branch.length')"
js 'S.e._dismiss(S.e._finishedOf(S.m("king"))); 1' > /dev/null
sleep 0.2
check "and home" "left king d:held+" "$(who)"
js 'T.St.Settings.get().uninhibit_animations(); 1' > /dev/null
agent king d done "Four"
sleep 0.4
js 'S.e.disable(); S.e.enable(); 1' > /dev/null
sleep 0.4
check "locked while one dies: he is gone, his raven is there" "left king, branch d" "$(who)"

echo "== a window covers the bar"
fresh
agent king a working "One"
settle
cover
check "the bar is covered" false "$(js 'S.e._layer.mapped')"
agent king b working "Two"
agent king c working "Three"
sleep 1.5
check "they are called" "left king a:held+ b:called c:called" "$(who)"
check "nothing is drawn as long as nobody can see it" "hardly ever" "$(frames)"
agent king b done "Two"
sleep 1
uncover
settle
check "then it goes on" "left king a:held+ c:held+, branch b" "$(who)"
cover
js 'S.e.disable(); S.e.enable(); 1' > /dev/null
sleep 1
check "after the lock screen nobody has a place" true "$(js '[...S.e._mascots.values()].every(m => m.absX === null)')"
agent king a done "One"
sleep 1
check "finished meanwhile: gone at once" "left king c:held+, branch b a, 0" "$(js 'S.who + ", " + S.e._dying.size')"
agent king c done "Three"
js 'S.e._dismiss(S.e._finishedOf(S.m("king")).slice(0, 1)); 1' > /dev/null
agent king d working "Four"
sleep 1
check "nothing is drawn then, either" "hardly ever" "$(frames)"
uncover
settle
check "and all is right when the bar is back" "left king d:held+, branch a c, 0" "$(js 'S.who + ", " + S.e._dying.size')"
check "each raven has a seat of its own" "true true 2" "$(js '(b => `${b.every(r => S.e._shadows.perches.get(r).visible)} ${b.every(r => r.x > 1000)} ${new Set(b.map(r => r.x)).size}`)(S.e._flow.branch)')"

agent king d done "Four"
note one working
settle
cover
js 'S.e._addEffect(0.3, 60, () => {}).play(); 1' > /dev/null
sleep 3
check "a picture waits until it can be seen" 1 "$(js 'S.e._effects.size')"
uncover
settle
check "and comes to its end then" 0 "$(js 'S.e._effects.size')"

echo "== the bar gets shorter while somebody dies"
# (Those in the right corner are then where there is no screen any more.)
width() { "$desk" app gdctl set --logical-monitor --primary --scale "$1" --monitor Meta-0 > /dev/null 2>&1; }
# How they die: shorter "what" SHOOTER STRIKER [clear]
shorter() {
    fresh
    width 1
    sleep 1
    for id in one two three; do note $id idle; sleep 0.1; done
    settle
    js "S.m('three').design.prop = 'bow'; S.e._findShooter = () => $2; S.e._findStriker = () => $3; 1" > /dev/null
    if [ "$4" = clear ]; then note one idle SessionStart "$HOME/Example" "" "" 0 clear; else rm -f "${notes:?}/one.json"; fi
    for _ in $(seq 1 50); do [ "$(js 'S.e._dying.size')" = 1 ] && break; done
    was=$(js '`${S.e._dying.size} ${[...S.e._dying].every(m => m.absX > 1500)}`')
    width 2
    sleep 1
    settle
    check "$1" "1 true, right ${4:+one }two three, 0 0, all there" \
        "$was, $(who | sed 's/.*right/right/'), $(js '`${S.e._dying.size} ${S.e._effects.size}, ${[...S.e._mascots.values()].every(m => m.visible && m.opacity === 255 && m.absX < T.Main.panel.width) ? "all there" : "not all there"}`')"
}
set_ fate false
if width 1; then
    shorter "somebody is shot" 'S.m("three")' null
    shorter "/clear: the next one gets his place" 'S.m("three")' null clear
    shorter "somebody is struck" null 'S.m("two")'
    shorter "somebody swells up" null null
    js 'delete S.e._findShooter; delete S.e._findStriker; S.e._addLooseEffect(0.3, 5000, 50, 60, 60, () => {}).play(); 1' > /dev/null
    settle
    check "a picture on no screen ends" 0 "$(js 'S.e._effects.size')"
    width "${MASCOTS_TEST_SCALE:-2}"
    sleep 1
else
    echo "(left out: needs gdctl, GNOME 48 or newer)"
fi
set_ fate true

echo "== held in your hand"
js "$mouse" > /dev/null
fresh
agent king a working "One"
note other working
note third working
settle
js 'S.click(); 1' > /dev/null
sleep 0.5
check "a click arrives" "0 nobody, 1 click" "$(free)"
for who in other king.a; do
    id=${who#king.}
    check "$id hangs on the mouse" true "$(hold "$id" 150 0)"
    let_go
    check "dropped in the bar: still there" "true, 0 nobody, 1 click" "$(js "!!S.m('$id')"), $(free)"
    settle
    check "$id hangs on the mouse again" true "$(hold "$id" 90 90)"
    if [ "$id" = a ]; then agent king a done "One"; else rm -f "${notes:?}/$who.json"; fi
    sleep 1.5
    check "its Claude ends: the mouse is free at once" "0 nobody" "$(owner)"
    let_go
    check "and clicks arrive again" "0 nobody, 1 click" "$(free)"
    settle
done
check "the third one hangs on the mouse" true "$(hold third 150 0)"
let_go
settle
check "and again" true "$(hold third 90 90)"
js 'S.e.disable(); S.e.enable(); 1' > /dev/null
sleep 1
check "the screen is locked: the mouse is free" "0 nobody" "$(owner)"
let_go
check "and clicks arrive again" "0 nobody, 1 click" "$(free)"
settle
check "and it is there" "left king third, branch a" "$(who)"

echo "== whatever comes, in any order"
fresh
RANDOM=7
for _ in $(seq 1 90); do
    i=$((RANDOM % 7))
    case $((RANDOM % 6)) in
    0 | 1) agent king $i working "Job$i" ;;
    2 | 3) agent king $i done "Job$i" ;;
    4) agent king $i waiting "Job$i" ;;
    5) agent king $i gone ;;
    esac
    case $((RANDOM % 27)) in
    0) note king working ;;
    1) note king done ;;
    2) note king watching ;;
    esac
    sleep 0.0$((RANDOM % 9))
    [ $((RANDOM % 6)) = 0 ] && sleep 0.6
done
settle
want() { cat "$notes"/king.*.json 2>/dev/null | jq -r --arg s "$1" 'select(.status == $s) | .agent' | sort | xargs; }
check "those at work" "$(want working)" "$(js 'S.e._home.filter(m => m.man).map(S.id).sort().join(" ")')"
check "those that need you" "$(want waiting)" "$(js 'S.e._corner.filter(m => m.man).map(S.id).sort().join(" ")')"
check "those that are finished" "$(want done)" "$(js 'S.e._flow.branch.map(r => r.id.replace("king.", "")).sort().join(" ")')"
check "nobody else" true "$(js 'S.e._flow.men.length === [...S.e._mascots.values()].filter(m => m.man).length')"
no_notes
settle
check "and in the end" nobody "$(who)"

# (Not those of other programs in the hidden desktop.)
check "no errors" "" "$("$desk" log | grep -v '^(process:')"
[ "$1" = -k ] || "$desk" stop > /dev/null
echo
[ "$fails" = 0 ] && echo "All checks passed." || echo "$fails checks failed."
exit $((fails > 0))
