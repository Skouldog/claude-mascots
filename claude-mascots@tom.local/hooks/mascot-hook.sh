#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Claude Mascots: tells the top-bar mascots what a Claude session is doing.
#
# Claude Code runs this script whenever something happens in a session
# (see "hooks" in ~/.claude/settings.json). It gets the details as JSON on
# standard input and writes one small status note per session into
# ~/.cache/claude-mascots/. The GNOME extension watches that folder.
#
# The four states:
#   idle     session is open, nothing asked yet     -> mascot stands by the clock
#   working  Claude is working                      -> mascot types by the clock
#   done     Claude has finished                    -> mascot waits in the corner
#   waiting  Claude needs an answer or a permission -> mascot hops in the corner
#
# The note also carries the colour of the chat (the one set with /color), so
# the mascot can wear it.
#
# This script must never print anything and never fail: what it prints at
# session start would be read by Claude, and an error could block a prompt.

umask 077
dir="${XDG_CACHE_HOME:-$HOME/.cache}/claude-mascots"
input=$(cat)

command -v jq >/dev/null 2>&1 || exit 0
mkdir -p "$dir" 2>/dev/null || exit 0

# For looking at what Claude sends: create the file ".debug" in that folder.
[ -e "$dir/.debug" ] && printf '%s\n' "$input" >> "$dir/.debug.log"

sid='' event='' cwd='' source='' ntype='' tool='' agent='' transcript=''
eval "$(printf '%s' "$input" | jq -r '@sh "sid=\(.session_id // "") event=\(.hook_event_name // "") cwd=\(.cwd // "") source=\(.source // "") ntype=\(.notification_type // "") tool=\(.tool_name // "") agent=\(.agent_id // "") transcript=\(.transcript_path // "")"' 2>/dev/null)" || exit 0

# The session id becomes a file name, so accept only harmless characters.
case "$sid" in
    '' | *[!A-Za-z0-9_-]*) exit 0 ;;
esac
file="$dir/$sid.json"

# What the note says right now.
current=''
if [ -r "$file" ]; then
    IFS= read -r line < "$file"
    case "$line" in
        *'"status":"idle"'*) current=idle ;;
        *'"status":"working"'*) current=working ;;
        *'"status":"done"'*) current=done ;;
        *'"status":"waiting"'*) current=waiting ;;
    esac
fi

case "$event" in
    SessionStart)
        # Tidying up a long chat ("compact") is not a new session.
        [ "$source" = compact ] && [ -n "$current" ] && exit 0
        status=idle
        ;;
    UserPromptSubmit)
        status=working
        ;;
    PreToolUse)
        # Claude asks a question or shows a plan to approve.
        case "$tool" in
            AskUserQuestion | ExitPlanMode) status=waiting ;;
            *) exit 0 ;;
        esac
        ;;
    PostToolUse | PostToolUseFailure)
        # A helper agent that is still busy in the background does not make
        # a finished session "working" again.
        [ -n "$agent" ] && [ "$current" = done ] && exit 0
        status=working
        ;;
    Notification)
        case "$ntype" in
            permission_prompt | elicitation_dialog | elicitation_url_dialog | agent_needs_input)
                status=waiting
                ;;
            idle_prompt)
                # Claude sits there waiting for you. This also catches a
                # turn you stopped with Esc.
                [ "$current" = working ] || exit 0
                status=done
                ;;
            *) exit 0 ;;
        esac
        ;;
    Stop | StopFailure)
        status=done
        ;;
    SessionEnd)
        rm -f "$file"
        exit 0
        ;;
    *)
        exit 0
        ;;
esac

# Nothing new: do not wake the extension. (Starting a session and sending a
# message are always written, because the extension uses that moment to
# learn which window belongs to the session.)
if [ "$status" = "$current" ]; then
    case "$event" in
        SessionStart | UserPromptSubmit) ;;
        *) exit 0 ;;
    esac
fi

# Find the Claude program this script was started by, so the extension can
# notice when it is gone.
pid=0
p=$PPID
tries=0
while [ "${p:-0}" -gt 1 ] && [ "$tries" -lt 8 ]; do
    comm=''
    IFS= read -r comm < "/proc/$p/comm" 2>/dev/null || break
    if [ "$comm" = claude ]; then
        pid=$p
        break
    fi
    next=''
    while read -r key value; do
        if [ "$key" = PPid: ]; then
            next=$value
            break
        fi
    done < "/proc/$p/status"
    p=$next
    tries=$((tries + 1))
done

# The colour of the chat, if one was set with /color. Claude Code writes it
# into the file where it keeps the conversation; the last entry counts.
color=''
if [ -r "$transcript" ]; then
    color=$(grep '^{"type":"agent-color"' "$transcript" 2>/dev/null | tail -n 1 |
        jq -r '.agentColor // ""' 2>/dev/null)
    case "$color" in
        *[!a-z]*) color='' ;;
    esac
fi

tmp="$dir/.$sid.$$.tmp"
jq -cn --arg id "$sid" --arg status "$status" --arg event "$event" \
    --arg cwd "$cwd" --arg color "$color" --argjson pid "$pid" --argjson ts "$(date +%s%3N)" \
    '{session_id: $id, status: $status, event: $event, cwd: $cwd, color: $color, pid: $pid, ts: $ts}' \
    > "$tmp" 2>/dev/null && mv -f "$tmp" "$file"
exit 0
