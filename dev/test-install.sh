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
helper="$HOME/.claude/skills/mascots-usage"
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
check "extras copied" test -f "$ext/extras.js" -a -f "$ext/graves.js" -a -f "$ext/weather.js" -a -f "$ext/cloth.js" -a -f "$ext/fate.js" -a -f "$ext/royal.js" -a -f "$ext/helpers.js" -a -f "$ext/ravens.js" -a -f "$ext/painter.js" -a -f "$ext/court.js" -a -f "$ext/bound.js" -a -f "$ext/chests.js" -a -f "$ext/chestfilm.js" -a -f "$ext/wings.js" -a -f "$ext/worm.js" -a -f "$ext/spear.js" -a -f "$ext/angel.js" -a -f "$ext/turn.js" -a -f "$ext/levels.js" -a -f "$ext/desert.js" -a -f "$ext/icarus.js" -a -f "$ext/flow.js" -a -f "$ext/row.js" -a -f "$ext/shadowstage.js" -a -f "$ext/branch.js" -a -f "$ext/change.js" -a -f "$ext/crush.js" -a -f "$ext/wing.js" -a -f "$ext/gear.js" -a -f "$ext/kingplaces.js" -a -f "$ext/kingkit.js" -a -f "$ext/placemoon.js" -a -f "$ext/placefire.js"
check "films copied, with their license" test -f "$ext/films.js" -a -f "$ext/films/orb.js" -a -f "$ext/films/pixelfx-LICENSE"
check "all films copied" test "$(ls "$ext/films" | grep -c '\.js$')" = "$(ls "$repo/$uuid/films" | grep -c '\.js$')" -a -f "$ext/films/portal.js"
check "every file copied" test "$(cd "$ext" && echo *.js)" = "$(cd "$repo/$uuid" && echo *.js)"
check "the extras are off" test "$(mascot_setting get graves) $(mascot_setting get fate) $(mascot_setting get chains)" = "false false false"
check "weather comes with the graves" test "$(mascot_setting get weather)" = true
check "title bar copied, and off" test -f "$ext/titlebar.js" -a -f "$ext/places.js" -a -f "$ext/usage.js" -a "$(mascot_setting get title-bar)" = false
check "usage helper copied" test -f "$helper/.claude-plugin/plugin.json" -a -f "$helper/hooks/hooks.json" -a -f "$helper/hooks/register.ts"
check "one mascot per window" test "$(mascot_setting get per-chat)" = false
check "settings created, private" test "$(stat -c %a "$settings")" = 600
check "twelve hooks added" ours "$count_ours == 12"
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
for report in '<task-notification>\n<task-id>x' 'Another Claude session sent a message:\n<agent-message from=\"x\">'; do
    printf '%s' '{"session_id":"abc-123","hook_event_name":"Stop","cwd":"/tmp"}' | "$ext/hooks/mascot-hook.sh"
    printf '%s' "{\"session_id\":\"abc-123\",\"hook_event_name\":\"UserPromptSubmit\",\"cwd\":\"/tmp\",\"prompt\":\"$report\"}" | "$ext/hooks/mascot-hook.sh"
    check "the report of a helper is no message of yours" jq -e '.status == "working" and .event == "Report"' "$HOME/.cache/claude-mascots/abc-123.json"
done
printf '%s' '{"session_id":"abc-123","hook_event_name":"UserPromptSubmit","cwd":"/tmp","source":"system","prompt":"hello"}' | "$ext/hooks/mascot-hook.sh"
check "nor is what Claude Code sends itself" jq -e '.event == "Report"' "$HOME/.cache/claude-mascots/abc-123.json"
check "and earns no coin" test "$(stat -c %s "$HOME/.local/share/claude-mascots/coins")" = 1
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
# A stand-in for Claude Code (a shell with that name): the chat that follows
# /clear is a new one, in the same program, and has no colour of its own yet.
cp "$(readlink -f /bin/bash)" "$BOX/bin/claude"
echo '{"type":"agent-color","agentColor":"red"}' > "$HOME/red.jsonl"
echo '{"type":"agent-color","agentColor":"blue"}' > "$HOME/blue.jsonl"
echo '{"type":"agent-color","agentColor":""}' > "$HOME/none.jsonl"
export hook="$ext/hooks/mascot-hook.sh"
note_color() { jq -r .color "$HOME/.cache/claude-mascots/$1.json"; }
"$BOX/bin/claude" -c '
    tell() { printf "%s" "$1" | "$hook"; }
    tell "{\"session_id\":\"old-1\",\"hook_event_name\":\"UserPromptSubmit\",\"transcript_path\":\"$HOME/red.jsonl\"}"
    tell "{\"session_id\":\"old-1\",\"hook_event_name\":\"SessionEnd\",\"reason\":\"clear\"}"
    tell "{\"session_id\":\"new-1\",\"hook_event_name\":\"SessionStart\",\"source\":\"clear\"}"
    cp "$HOME/.cache/claude-mascots/new-1.json" "$HOME/cleared.json"
    tell "{\"session_id\":\"new-1\",\"hook_event_name\":\"UserPromptSubmit\"}"
    cp "$HOME/.cache/claude-mascots/new-1.json" "$HOME/asked.json"
    tell "{\"session_id\":\"new-1\",\"hook_event_name\":\"Stop\",\"transcript_path\":\"$HOME/blue.jsonl\"}"
    cp "$HOME/.cache/claude-mascots/new-1.json" "$HOME/blue.json"
    tell "{\"session_id\":\"new-1\",\"hook_event_name\":\"UserPromptSubmit\",\"transcript_path\":\"$HOME/none.jsonl\"}"
    tell "{\"session_id\":\"other-1\",\"hook_event_name\":\"SessionStart\",\"source\":\"startup\"}"
    true'
check "the stand-in counts as Claude" jq -e '.pid > 0' "$HOME/cleared.json"
check "after /clear the colour stays" test "$(jq -r .color "$HOME/cleared.json")" = red
check "and with the next message too" test "$(jq -r .color "$HOME/asked.json")" = red
check "a colour of its own comes first" test "$(jq -r .color "$HOME/blue.json")" = blue
check "a colour that was taken off is gone" test -z "$(note_color new-1)"
check "a chat that just starts has no colour" test -z "$(note_color other-1)"
rm -f "$HOME"/.cache/claude-mascots/*-1.json
# A chat that another chat started, and what other Claudes send.
coins() { stat -c %s "$HOME/.local/share/claude-mascots/coins"; }
had=$(coins)
says() { jq -e "$1" "$HOME/.cache/claude-mascots/job-1.json"; }
tell() { printf '%s' "$1" | CLAUDE_JOB_DIR=/x/jobs/job "$hook"; }
mkdir -p "$HOME/.claude/daemon"
echo '{"workers":{"a":{"sessionId":"job-1","dispatch":{"env":{"CLAUDE_CODE_LAUNCHED_BY_SESSION_IDS":"king-1"}}}}}' > "$HOME/.claude/daemon/roster.json"
tell '{"session_id":"job-1","hook_event_name":"UserPromptSubmit","prompt":"do it"}'
check "the first message of a started chat is a job" says '.event == "Job" and .by == "king-1" and .status == "working" and .kind == "bg"'
rm -r "$HOME/.claude/daemon"
printf '%s\n' '{"type":"derived-from","sessions":[{"id":"king-1","via":"launch"}]}' '{"type":"assistant"}' > "$HOME/job.jsonl"
tell "{\"session_id\":\"job-1\",\"hook_event_name\":\"Stop\",\"transcript_path\":\"$HOME/job.jsonl\"}"
check "it still says who started it" says '.status == "done" and .by == "king-1"'
tell "{\"session_id\":\"job-1\",\"hook_event_name\":\"UserPromptSubmit\",\"transcript_path\":\"$HOME/job.jsonl\",\"prompt\":\"<cross-session-message from=\\\"uds:/run/user/1/cc-socks/42.sock\\\">hi\"}"
check "a message of another Claude is a job" says '.event == "Job" and .from == 42'
check "jobs earn no coins" test "$(coins)" = "$had"
tell "{\"session_id\":\"job-1\",\"hook_event_name\":\"UserPromptSubmit\",\"transcript_path\":\"$HOME/job.jsonl\",\"prompt\":\"hi\"}"
check "what you type yourself is no job" says '.event == "UserPromptSubmit" and .from == 0'
check "and earns a coin" test "$(coins)" = "$((had + 1))"
rm -f "$HOME/.cache/claude-mascots/job-1.json"
echo '{"type":"derived-from","sessions":[{"id":"king-1","via":"fork"}]}' > "$HOME/job.jsonl"
tell "{\"session_id\":\"job-1\",\"hook_event_name\":\"UserPromptSubmit\",\"transcript_path\":\"$HOME/job.jsonl\"}"
check "a fork has no king" says '.by == ""'
rm -f "$HOME/.cache/claude-mascots/job-1.json"
# Helper agents: they work inside the chat, in the background.
notes="$HOME/.cache/claude-mascots"
tell() { printf '%s' "{\"session_id\":\"king-2\",\"cwd\":\"/tmp\",$1}" | "$hook"; }
is() { test "$(jq -r '"\(.status) \(.name // "")"' "$notes/$1.json")" = "$2"; }
sends() { tell "\"hook_event_name\":\"PostToolUse\",\"tool_name\":\"Agent\",\"tool_input\":{\"subagent_type\":\"$3\"},\"tool_response\":{\"isAsync\":true,\"status\":\"async_launched\",\"agentId\":\"$1\",\"description\":\"$2\"}"; }
stops() { tell "\"hook_event_name\":\"Stop\",\"background_tasks\":[$1]"; }
one='{"id":"a1","type":"subagent","status":"running","description":"Login page"}'
two='{"id":"a2","type":"subagent","status":"running","description":"It'"'"'s \"$HOME\" `x`"}'
tell '"hook_event_name":"UserPromptSubmit","prompt":"go"'
sends a1 'Login page' general-purpose
check "a helper has a note of its own" jq -e '.status == "working" and .name == "Login page" and .by == "king-2" and .kind == "bg" and .pid == 0' "$notes/king-2.a1.json"
stops "$one,$two"
check "the chat waits for you while its helpers work" is king-2 'done '
check "the helper still works" is king-2.a1 'working Login page'
check "a helper that was not known is found, whatever it is called" is king-2.a2 "working It's \"\$HOME\" \`x\`"
tell '"hook_event_name":"PreToolUse","tool_name":"AskUserQuestion"'
tell '"hook_event_name":"PostToolUse","tool_name":"Bash","agent_id":"a1"'
check "a question stays open while a helper works on" is king-2 'waiting '
stops "$one,$two"
tell '"hook_event_name":"PermissionRequest","tool_name":"Bash","agent_id":"a1"'
tell '"hook_event_name":"Notification","notification_type":"permission_prompt"'
check "a helper that asks for a permission needs you" is king-2.a1 'waiting Login page'
check "and the chat itself does not" is king-2 'done '
tell '"hook_event_name":"PostToolUse","tool_name":"Bash","agent_id":"a2"'
check "another helper does not answer that" is king-2.a1 'waiting Login page'
tell '"hook_event_name":"PostToolUse","tool_name":"Bash","agent_id":"a1"'
check "with the permission it works again" is king-2.a1 'working Login page'
tell '"hook_event_name":"SubagentStop","agent_id":"a1","agent_type":"general-purpose"'
check "a helper is finished" is king-2.a1 'done Login page'
tell '"hook_event_name":"SubagentStop","agent_id":"zzz","agent_type":""'
check "Claude Code's own little agents get no note" not test -e "$notes/king-2.zzz.json"
tell '"hook_event_name":"PostToolUse","tool_name":"SendMessage","tool_response":{"success":true,"resumedAgentId":"a1"}'
check "a new job: it works again" is king-2.a1 'working Login page'
stops "$one"
check "one that was stopped is finished, too" test "$(jq -r .status "$notes/king-2.a2.json")" = done
sends a3 'Look something up' Explore
tell '"hook_event_name":"SubagentStop","agent_id":"a3","agent_type":"Explore"'
check "a helper that only looked something up is gone" not test -e "$notes/king-2.a3.json"
mkdir -p "$HOME/talk/subagents"
echo '{"description":"In front","requestShape":"foreground"}' > "$HOME/talk/subagents/agent-a4.meta.json"
echo '{"description":"Behind","requestShape":"background"}' > "$HOME/talk/subagents/agent-a5.meta.json"
for id in a4 a5; do tell "\"hook_event_name\":\"SubagentStart\",\"agent_type\":\"general-purpose\",\"agent_id\":\"$id\",\"transcript_path\":\"$HOME/talk.jsonl\""; done
check "a helper in the foreground has no note" not test -e "$notes/king-2.a4.json"
check "one in the background has, with its name" is king-2.a5 'working Behind'
tell '"hook_event_name":"SubagentStart","agent_id":"../x","agent_type":"y"'
check "a strange id is no file name" test -z "$(find "$HOME/.cache" -name 'x*')"
rm -f "$notes/king-2.json"
printf '%s' '{"session_id":"other-2","hook_event_name":"SessionStart","source":"startup"}' | "$hook"
check "helpers whose chat is gone are tidied away" not ls "$notes"/king-2.*.json
rm -f "$notes/other-2.json"
tell '"hook_event_name":"UserPromptSubmit","prompt":"go"'
sends a1 'Login page' general-purpose
tell '"hook_event_name":"SessionEnd","reason":"clear"'
check "after /clear the helpers' notes are gone, the chat's is not" test -e "$notes/king-2.json" -a ! -e "$notes/king-2.a1.json"
tell '"hook_event_name":"SessionEnd","reason":"other"'
check "nothing is left" test -z "$(ls "$notes" | grep king-2)"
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
check "usage helper removed" not test -e "$helper"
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
check "twelve hooks, none twice" ours "$count_ours == 12"
check "file permissions kept" test "$(stat -c %a "$settings")" = 640
check "backup is the original" cmp -s "$HOME/original.json" "$HOME"/.claude/settings.json.before-claude-mascots-*
check "other extension still on" sh -c "gsettings get org.gnome.shell enabled-extensions | grep -q other@example.com"
check "extension switched on" enabled
check "no longer on the off list" not sh -c "gsettings get org.gnome.shell disabled-extensions | grep -q $uuid"
sleep 1
check "uninstall runs" "$repo/uninstall.sh"
check "only the user's hooks are left" jq -e '.hooks == {Stop: [{hooks: [{type: "command", command: "play-sound", async: true}]}], PreToolUse: [{matcher: "Bash", hooks: [{type: "command", command: "my-check"}]}], PreCompact: []}' "$settings"
check "other extension still on" sh -c "gsettings get org.gnome.shell enabled-extensions | grep -q other@example.com"

echo "== a folder of the user with the name of the usage helper"
reset
mkdir -p "$helper"
echo mine > "$helper/SKILL.md"
check "install runs" "$repo/install.sh"
check "it is left alone" test "$(ls -A "$helper")" = SKILL.md
check "uninstall runs" "$repo/uninstall.sh"
check "it is still there" test "$(cat "$helper/SKILL.md")" = mine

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
check "real file changed" jq -e '.theme == "dark" and (.hooks | length) == 12' "$HOME/dotfiles/claude.json"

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
