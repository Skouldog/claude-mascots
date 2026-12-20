#!/usr/bin/env bash
# Tests install.sh and uninstall.sh in a throwaway home folder with its own
# settings (its own D-Bus session), so the real desktop and the real Claude
# settings are never touched.
#
#   dev/test-install.sh        prints PASS or FAIL for every check

set -u

repo=$(dirname "$(dirname "$(readlink -f "$0")")")
uuid=claude-mascots@tom.local

if [ "${1:-}" != --inside ]; then
    box=$(mktemp -d "${TMPDIR:-/tmp}/claude-mascots-install-test.XXXXXX")
    mkdir -p "$box/home" "$box/run" "$box/bin"
    chmod 700 "$box/run"
    env -i HOME="$box/home" PATH="/usr/local/bin:/usr/bin:/bin" LANG=C.UTF-8 \
        XDG_RUNTIME_DIR="$box/run" BOX="$box" \
        dbus-run-session -- bash "$0" --inside
    status=$?
    rm -rf "$box"
    exit $status
fi

# ---- from here on: inside the throwaway home ------------------------------

fails=0
check() {   # check "what" command...
    local what=$1
    shift
    if "$@" >/dev/null 2>&1; then
        echo "PASS  $what"
    else
        echo "FAIL  $what"
        fails=$((fails + 1))
    fi
}
not() { ! "$@"; }

settings="$HOME/.claude/settings.json"
ext="$HOME/.local/share/gnome-shell/extensions/$uuid"
ours() { jq -e --arg m "$uuid/hooks/mascot-hook.sh" "$1" "$settings"; }
count_ours='[.hooks[][] | .hooks[] | select(.command | contains($m))] | length'
enabled() { gsettings get org.gnome.shell enabled-extensions | grep -q "$uuid"; }
mascot_setting() { gsettings --schemadir "$ext/schemas" "$1" org.gnome.shell.extensions.claude-mascots "${@:2}"; }
reset() { rm -rf "$HOME/.claude" "$HOME/.local" "$HOME/.cache"; gsettings reset org.gnome.shell enabled-extensions; gsettings reset org.gnome.shell disabled-extensions; }

echo "== fresh computer, Claude Code never configured"
reset
check "install runs" "$repo/install.sh"
check "extension copied" test -f "$ext/extension.js"
check "dev tools not copied" not test -e "$ext/dev"
check "hook script can be run" test -x "$ext/hooks/mascot-hook.sh"
check "settings window copied" test -f "$ext/prefs.js"
check "settings prepared" test -s "$ext/schemas/gschemas.compiled"
check "settings can be read, sounds are off" test "$(mascot_setting get sounds-enabled)" = false
check "extras copied" test -f "$ext/extras.js" -a -f "$ext/graves.js" -a -f "$ext/weather.js" -a -f "$ext/cloth.js" -a -f "$ext/fate.js"
check "films copied, with their license" test -f "$ext/films.js" -a -f "$ext/films/orb.js" -a -f "$ext/films/pixelfx-LICENSE"
check "all films copied" test "$(ls "$ext/films" | grep -c '\.js$')" = "$(ls "$repo/$uuid/films" | grep -c '\.js$')" -a -f "$ext/films/portal.js"
check "the extras are off" test "$(mascot_setting get graves) $(mascot_setting get ranged) $(mascot_setting get chains)" = "false false false"
check "weather comes with the graves" test "$(mascot_setting get weather)" = true
check "one mascot per window" test "$(mascot_setting get per-chat)" = false
check "settings created, private" test "$(stat -c %a "$settings")" = 600
check "nine hooks added" ours "$count_ours == 9"
check "question hook has its matcher" ours '.hooks.PreToolUse[0].matcher == "AskUserQuestion|ExitPlanMode"'
check "no unknown hook event" ours '.hooks | has("Interrupt") | not'
check "extension switched on" enabled

echo "== run it again"
cp "$settings" "$HOME/before.json"
check "install runs again" "$repo/install.sh"
check "settings unchanged" cmp -s "$settings" "$HOME/before.json"
check "no backup made" not ls "$HOME"/.claude/settings.json.before-claude-mascots-*
check "listed once in GNOME" test "$(gsettings get org.gnome.shell enabled-extensions | grep -o "$uuid" | wc -l)" = 1

echo "== the hook writes a status note"
printf '%s' '{"session_id":"abc-123","hook_event_name":"UserPromptSubmit","cwd":"/tmp"}' |
    sh -c "$(jq -r '.hooks.UserPromptSubmit[0].hooks[0].command' "$settings")"
check "note written" jq -e '.status == "working" and .session_id == "abc-123"' "$HOME/.cache/claude-mascots/abc-123.json"
check "one coin for the message" test "$(stat -c %s "$HOME/.local/share/claude-mascots/coins")" = 1
check "a chat with nothing in it yet has no length" jq -e '.ctx == 0' "$HOME/.cache/claude-mascots/abc-123.json"
# What Claude Code notes with an answer: how much it was given to read. A
# helper agent's answer (isSidechain) does not count.
{
    echo '{"type":"assistant","isSidechain":false,"message":{"usage":{"input_tokens":4,"cache_creation_input_tokens":1000,"cache_read_input_tokens":300000,"output_tokens":96}}}'
    echo '{"type":"assistant","isSidechain":true,"message":{"usage":{"input_tokens":900000,"output_tokens":1}}}'
} > "$HOME/chat.jsonl"
printf '%s' "{\"session_id\":\"abc-123\",\"hook_event_name\":\"Stop\",\"cwd\":\"/tmp\",\"transcript_path\":\"$HOME/chat.jsonl\"}" |
    sh -c "$(jq -r '.hooks.Stop[0].hooks[0].command' "$settings")"
check "no coin for Claude's answer" test "$(stat -c %s "$HOME/.local/share/claude-mascots/coins")" = 1
check "the note says how long the chat is" jq -e '.status == "done" and .ctx == 301100' "$HOME/.cache/claude-mascots/abc-123.json"
echo '{"type":"system","subtype":"compact_boundary"}' >> "$HOME/chat.jsonl"
printf '%s' "{\"session_id\":\"abc-123\",\"hook_event_name\":\"UserPromptSubmit\",\"cwd\":\"/tmp\",\"transcript_path\":\"$HOME/chat.jsonl\"}" |
    sh -c "$(jq -r '.hooks.UserPromptSubmit[0].hooks[0].command' "$settings")"
check "after /compact the chat is short again" jq -e '.status == "working" and .ctx == 0' "$HOME/.cache/claude-mascots/abc-123.json"
printf '%s' '{"session_id":"abc-123","hook_event_name":"SessionEnd","reason":"clear","cwd":"/tmp"}' |
    sh -c "$(jq -r '.hooks.SessionEnd[0].hooks[0].command' "$settings")"
check "/clear keeps the note" test -e "$HOME/.cache/claude-mascots/abc-123.json"
printf '%s' '{"session_id":"abc-123","hook_event_name":"SessionStart","source":"clear","cwd":"/tmp"}' |
    sh -c "$(jq -r '.hooks.SessionStart[0].hooks[0].command' "$settings")"
check "the note says the chat was cleared" jq -e '.source == "clear" and .status == "idle"' "$HOME/.cache/claude-mascots/abc-123.json"
printf '%s' '{"session_id":"abc-123","hook_event_name":"SessionEnd","reason":"prompt_input_exit","cwd":"/tmp"}' |
    sh -c "$(jq -r '.hooks.SessionEnd[0].hooks[0].command' "$settings")"
check "the end of Claude removes the note" not test -e "$HOME/.cache/claude-mascots/abc-123.json"

echo "== uninstall on that computer"
mascot_setting set sounds-enabled true
mascot_setting set unlocked "['torch']"
check "a setting was saved" test "$(dconf read /org/gnome/shell/extensions/claude-mascots/sounds-enabled)" = true
check "uninstall runs" "$repo/uninstall.sh"
check "coins removed" not test -e "$HOME/.local/share/claude-mascots"
check "settings removed" test -z "$(dconf dump /org/gnome/shell/extensions/claude-mascots/)"
check "hooks gone, file is empty again" jq -e '. == {}' "$settings"
check "extension removed" not test -e "$ext"
check "status notes removed" not test -e "$HOME/.cache/claude-mascots"
check "switched off in GNOME" not enabled

echo "== existing settings with other hooks and an old Claude Mascots install"
reset
mkdir -p "$HOME/.claude"
old="\"\$HOME/.local/share/gnome-shell/extensions/$uuid/hooks/mascot-hook.sh\" 2>/dev/null || true"
jq -n --arg old "$old" '{
  model: "x", env: {A: "1"},
  hooks: {
    Stop: [{hooks: [{type: "command", command: "play-sound", async: true}]},
           {hooks: [{type: "command", command: $old, timeout: 5}]}],
    Interrupt: [{hooks: [{type: "command", command: $old, timeout: 5}]}],
    PreToolUse: [{matcher: "Bash", hooks: [{type: "command", command: "my-check"}]}],
    PreCompact: []
  }}' > "$settings"
chmod 640 "$settings"
cp "$settings" "$HOME/original.json"
gsettings set org.gnome.shell enabled-extensions "['other@example.com']"
gsettings set org.gnome.shell disabled-extensions "['$uuid']"
check "install runs" "$repo/install.sh"
check "other settings kept" jq -e '.model == "x" and .env.A == "1"' "$settings"
check "sound hook kept, first" jq -e '.hooks.Stop[0].hooks[0].command == "play-sound"' "$settings"
check "own check kept" jq -e '.hooks.PreToolUse[0].hooks[0].command == "my-check"' "$settings"
check "empty list of the user kept" jq -e '.hooks.PreCompact == []' "$settings"
check "old unknown event removed" ours '.hooks | has("Interrupt") | not'
check "nine hooks, none twice" ours "$count_ours == 9"
check "file permissions kept" test "$(stat -c %a "$settings")" = 640
check "backup is the original" cmp -s "$HOME/original.json" "$HOME"/.claude/settings.json.before-claude-mascots-*
check "other extension still on" sh -c "gsettings get org.gnome.shell enabled-extensions | grep -q other@example.com"
check "extension switched on" enabled
check "no longer on the off list" not sh -c "gsettings get org.gnome.shell disabled-extensions | grep -q $uuid"
sleep 1
check "uninstall runs" "$repo/uninstall.sh"
check "only the user's hooks are left" jq -e '.hooks == {Stop: [{hooks: [{type: "command", command: "play-sound", async: true}]}], PreToolUse: [{matcher: "Bash", hooks: [{type: "command", command: "my-check"}]}], PreCompact: []}' "$settings"
check "other extension still on" sh -c "gsettings get org.gnome.shell enabled-extensions | grep -q other@example.com"

echo "== an update keeps coins, settings and unlocked looks"
reset
"$repo/install.sh" >/dev/null 2>&1
mkdir -p "$HOME/.local/share/claude-mascots"
printf ccccc > "$HOME/.local/share/claude-mascots/coins"
mascot_setting set unlocked "['torch']"
mascot_setting set coins-spent 3
check "install runs again" "$repo/install.sh"
check "coins kept" test "$(stat -c %s "$HOME/.local/share/claude-mascots/coins")" = 5
check "unlocked look kept" test "$(mascot_setting get unlocked)" = "['torch']"
check "spent coins kept" test "$(mascot_setting get coins-spent)" = 3

echo "== broken settings file"
reset
mkdir -p "$HOME/.claude"
echo '{ "model": ' > "$settings"
cp "$settings" "$HOME/broken.json"
check "install refuses" not "$repo/install.sh"
check "file untouched" cmp -s "$settings" "$HOME/broken.json"
check "nothing installed" not test -e "$ext"

echo "== settings file is a link (dotfiles)"
reset
mkdir -p "$HOME/.claude" "$HOME/dotfiles"
echo '{"theme": "dark"}' > "$HOME/dotfiles/claude.json"
ln -s "$HOME/dotfiles/claude.json" "$settings"
check "install runs" "$repo/install.sh"
check "still a link" test -L "$settings"
check "real file changed" jq -e '.theme == "dark" and (.hooks | length) == 9' "$HOME/dotfiles/claude.json"

echo "== other GNOME versions"
fake() { printf '#!/bin/sh\necho "GNOME Shell %s"\n' "$1" > "$BOX/bin/gnome-shell"; chmod +x "$BOX/bin/gnome-shell"; }
reset
fake 42.9
check "GNOME 42 is refused" not env PATH="$BOX/bin:$PATH" "$repo/install.sh"
check "nothing installed" not test -e "$ext"
fake 46.0
check "GNOME 46 installs" env PATH="$BOX/bin:$PATH" "$repo/install.sh"
fake 99.0
check "a newer GNOME installs, with a note" sh -c "PATH='$BOX/bin:$PATH' '$repo/install.sh' | grep -q 'newer than'"

echo
[ "$fails" -eq 0 ] && echo "All checks passed." || echo "$fails check(s) FAILED."
exit "$fails"
