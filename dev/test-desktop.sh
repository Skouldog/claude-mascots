#!/bin/bash
# A hidden test desktop for trying changes to Claude Mascots without logging
# out. It is a second GNOME Shell with no screen, its own home folder and its
# own settings, so nothing here can touch the real desktop.
#
#   test-desktop.sh start            start (or restart) it with the current code
#   test-desktop.sh stop             stop it and everything it started
#   test-desktop.sh note ID STATUS [EVENT] [FOLDER] [COLOUR] [KIND] [PID] [SOURCE] [TOKENS] [BY]
#                                    fake a Claude session (STATUS: idle, working,
#                                    done, waiting, watching for one that waits
#                                    for its agents, calling for one that says it
#                                    is your turn, or "gone" to end it; KIND: bg
#                                    for a background chat; SOURCE: how it began,
#                                    "clear" for a chat that follows /clear;
#                                    TOKENS: how long the chat is, for the chain;
#                                    BY: the ID of the session that started it;
#                                    with the EVENT "Job" a raven flies)
#   test-desktop.sh agent KING ID STATUS [NAME]
#                                    fake a helper agent of the session KING
#                                    (STATUS: working, done, waiting, or "gone")
#   test-desktop.sh set KEY VALUE    change a setting of the mascots (see the
#                                    schema), for example: set graves true
#   test-desktop.sh shot NAME [X Y W H]
#                                    photo of the screen -> prints the file name
#   test-desktop.sh click X Y [right]
#                                    click there with the mouse (right: the
#                                    right button)
#   test-desktop.sh scroll X Y N     turn the mouse wheel there, N notches down
#                                    (up, if N is negative)
#   test-desktop.sh coins N          pretend that N coins were earned
#   test-desktop.sh eval 'JS'        run JavaScript inside the test shell
#   test-desktop.sh app COMMAND...   open a program inside the test desktop
#   test-desktop.sh record DIR COUNT MS X Y W H
#                                    COUNT photos of a part of the screen, one
#                                    every MS milliseconds, into DIR (for a GIF)
#   test-desktop.sh log              errors of the extension, if any
#
# The screen is 2880 x 600 at 200 % unless you say otherwise:
#   MASCOTS_TEST_SIZE=1920x400 MASCOTS_TEST_SCALE=1 test-desktop.sh start
#
# Every program that watches folders takes a few of the 128 watchers that Linux
# gives to one user. If they are used up, the icons on your real desktop vanish,
# and the test desktop does not see its notes. This one takes about 7 instead of
# 23 (GNOME's plain look, no desktop icons, no helpers in the background):
#   MASCOTS_TEST_LEAN=1 test-desktop.sh start
#
# X, Y, W and H are counted in pixels of a 100 % screen: at 200 % the screen
# above is 1440 x 300 of them, and the top bar is 32 high. A photo of a spot
# outside the screen makes the test desktop crash.
#
# The test desktop has no loudspeaker. To see which sounds would be played,
# put a stand-in for "pw-play" (a script that writes down how it was called)
# into a folder and name that folder when you start:
#   MASCOTS_TEST_BIN=/some/folder test-desktop.sh start

here=$(dirname "$(readlink -f "$0")")
uuid=claude-mascots@tom.local
size=${MASCOTS_TEST_SIZE:-2880x600}
scale=${MASCOTS_TEST_SCALE:-2}
# Ubuntu's own look (dock, colours), if this computer has it.
mode=''
[ -e /usr/share/gnome-shell/modes/ubuntu.json ] && mode='--mode=ubuntu'
desktop=ubuntu:GNOME
[ -n "${MASCOTS_TEST_LEAN:-}" ] && mode='' && desktop=GNOME
root="${XDG_CACHE_HOME:-$HOME/.cache}/claude-mascots-test"
ext="$root/home/.local/share/gnome-shell/extensions"
mark="XDG_RUNTIME_DIR=$root/run"

run_in() {
    env -i HOME="$root/home" PATH=/usr/local/bin:/usr/bin:/bin LANG=en_US.UTF-8 \
        XDG_RUNTIME_DIR="$root/run" XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=ubuntu:GNOME \
        XDG_DATA_DIRS="/usr/share/ubuntu:/usr/share/gnome:/usr/local/share/:/usr/share/" \
        DBUS_SESSION_BUS_ADDRESS="$(cat "$root/bus-address" 2>/dev/null)" \
        WAYLAND_DISPLAY=wayland-mt GDK_BACKEND=wayland "$@"
}

js() {
    DBUS_SESSION_BUS_ADDRESS=$(cat "$root/bus-address") gdbus call --session \
        --dest org.gnome.Shell --object-path /org/gnome/Shell \
        --method org.gnome.Shell.Eval "$1"
}

stop() {
    for p in $(pgrep -u "$(id -u)"); do
        grep -qz -- "$mark" "/proc/$p/environ" 2>/dev/null && kill "$p" 2>/dev/null
    done
    sleep 1
}

case "$1" in
start)
    stop
    mkdir -p "$ext" "$root/run" "$root/shots" "$root/home/Desktop" "$root/home/.cache/claude-mascots"
    chmod 700 "$root/run"
    ln -sfn "$(dirname "$here")/$uuid" "$ext/$uuid"
    ln -sfn "$here/testhelper@test" "$ext/testhelper@test"
    # The settings need a compiled description (install.sh does the same).
    glib-compile-schemas "$(dirname "$here")/$uuid/schemas"
    rm -f "$root/bus-address"
    # (Without the helpers: a bus that can start nothing but the settings.)
    bus=()
    if [ -n "${MASCOTS_TEST_LEAN:-}" ]; then
        mkdir -p "$root/services"
        cp /usr/share/dbus-1/services/ca.desrt.dconf.service "$root/services/"
        cat > "$root/bus.conf" <<BUS
<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-Bus Bus Configuration 1.0//EN"
 "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">
<busconfig>
  <type>session</type>
  <listen>unix:tmpdir=/tmp</listen>
  <auth>EXTERNAL</auth>
  <servicedir>$root/services</servicedir>
  <policy context="default">
    <allow send_destination="*" eavesdrop="true"/>
    <allow eavesdrop="true"/>
    <allow own="*"/>
  </policy>
</busconfig>
BUS
        bus=(--config-file="$root/bus.conf")
    fi
    setsid nohup env -i HOME="$root/home" \
        PATH="${MASCOTS_TEST_BIN:+$MASCOTS_TEST_BIN:}/usr/local/bin:/usr/bin:/bin" LANG=en_US.UTF-8 \
        XDG_RUNTIME_DIR="$root/run" XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP="$desktop" \
        XDG_DATA_DIRS="/usr/share/ubuntu:/usr/share/gnome:/usr/local/share/:/usr/share/" \
        ${MASCOTS_TEST_LEAN:+GTK_A11Y=none NO_AT_BRIDGE=1} \
        ROOT="$root" UUID="$uuid" SIZE="$size" MODE="$mode" dbus-run-session "${bus[@]}" -- bash -c '
            echo "$DBUS_SESSION_BUS_ADDRESS" > "$ROOT/bus-address"
            gsettings set org.gnome.shell enabled-extensions "[\"testhelper@test\", \"$UUID\"]"
            gsettings set org.gnome.shell disable-user-extensions false
            gsettings set org.gnome.desktop.interface enable-animations true
            # (As on Ubuntu: the mouse opens nothing in the corner, and the
            # clock is no wider than there.)
            gsettings set org.gnome.desktop.interface enable-hot-corners false
            [ -n "$MODE" ] || gsettings set org.gnome.desktop.interface clock-show-date false
            gsettings set org.gnome.mutter experimental-features "[\"scale-monitor-framebuffer\"]"
            exec gnome-shell --headless $MODE --wayland-display=wayland-mt \
                --virtual-monitor "$SIZE" --force-animations
        ' > "$root/shell.log" 2>&1 &
    for _ in $(seq 1 40); do
        if [ -s "$root/bus-address" ] && js 'typeof T' 2>/dev/null | grep -q object; then
            if [ "$scale" != 1 ]; then
                run_in gdctl set --logical-monitor --primary --scale "$scale" --monitor Meta-0 >/dev/null 2>&1 ||
                    echo "could not set the scale to $scale (needs gdctl, GNOME 48 or newer)"
                sleep 1
            fi
            echo "test desktop ready"
            exit 0
        fi
        sleep 0.5
    done
    echo "test desktop did not start; see $root/shell.log"
    exit 1
    ;;
stop)
    stop
    echo "test desktop stopped"
    ;;
note)
    d="$root/home/.cache/claude-mascots"
    if [ "$3" = gone ]; then
        rm -f "$d/$2.json"
    else
        jq -cn --arg id "$2" --arg status "$3" --arg event "${4:-Test}" \
            --arg cwd "${5:-$HOME/Example}" --arg color "${6:-}" --arg kind "${7:-}" \
            --arg source "${9:-}" --arg by "${11:-}" --argjson pid "${8:-0}" --argjson ctx "${10:-0}" \
            --argjson ts "$(date +%s%3N)" \
            '{session_id: $id, status: $status, event: $event, source: $source, cwd: $cwd, color: $color, kind: $kind, by: $by, pid: $pid, ctx: $ctx, ts: $ts}
                | if .status == "watching" then . + {status: "done", turn: false, tasks: 1, agents: ""}
                  elif .status == "calling" then . + {status: "done", turn: true} else . end' \
            > "$d/.$2.tmp" && mv -f "$d/.$2.tmp" "$d/$2.json"
    fi
    ;;
agent)
    d="$root/home/.cache/claude-mascots"
    if [ "$4" = gone ]; then
        rm -f "$d/$2.$3.json"
    else
        jq -cn --arg id "$2.$3" --arg by "$2" --arg agent "$3" --arg status "$4" --arg name "${5:-$3}" \
            --arg cwd "$HOME/Example" --argjson ts "$(date +%s%3N)" \
            '{session_id: $id, status: $status, event: "Test", cwd: $cwd, color: "", kind: "", by: $by,
              agent: $agent, name: $name, sort: "general-purpose", pid: 0, ctx: 0, ts: $ts}' \
            > "$d/.$2.$3.tmp" && mv -f "$d/.$2.$3.tmp" "$d/$2.$3.json"
    fi
    ;;
shot)
    file="$root/shots/$2.png"
    if [ -n "$3" ]; then
        js "T.shot('$file', $3, $4, $5, $6)" >/dev/null
    else
        js "T.shot('$file')" >/dev/null
    fi
    sleep 0.5
    echo "$file"
    ;;
record)
    mkdir -p "$2"
    js "T.record('$2', $3, $4, $5, $6, $7, $8)" >/dev/null
    echo "$2"
    ;;
click)
    button=1
    [ "$4" = right ] && button=3
    js "T.click($2, $3, $button)" >/dev/null
    sleep 0.6
    ;;
scroll)
    js "T.scroll($2, $3, $4)" >/dev/null
    sleep 1
    ;;
coins)
    mkdir -p "$root/home/.local/share/claude-mascots"
    head -c "$2" /dev/zero | tr '\0' c > "$root/home/.local/share/claude-mascots/coins"
    ;;
set)
    run_in gsettings --schemadir "$(dirname "$here")/$uuid/schemas" \
        set org.gnome.shell.extensions.claude-mascots "$2" "$3"
    ;;
eval)
    js "$2"
    ;;
app)
    shift
    run_in "$@"
    ;;
log)
    # (Without what others say: the desktop icons, services that the lean start
    # leaves out, GNOME about every window that opens covering the whole
    # screen, and Ubuntu's dock, which often looks for its own parts too early
    # while the desktop starts. These are its parts; no mascot has such.)
    dock='Gjs_ubuntu-dock_[^]]*|Gjs_ui_iconGrid_BaseIcon\.overview-icon[^]]*'
    dock="$dock|St[A-Za-z]*[^] ]* \"dashtodock[A-Za-z]*\"|St(Button|Icon)\.show-apps[^]]*"
    dock="$dock|StWidget\.(dash-background|vhandle)[^]]*|St(Bin|BoxLayout):insensitive|StBin \"trough\"|StScrollBar"
    grep -iE "$uuid|JS ERROR|CRITICAL" "$root/shell.log" |
        grep -vE 'DING|not provided by any \.service|meta_window_set_stack_position_no_sync' |
        grep -vE "st_widget_get_theme_node called on the widget \[0x[0-9a-f]+ ($dock)\] which is not in the stage" | tail -20
    ;;
*)
    sed -n '2,/^$/p' "$0"
    ;;
esac
