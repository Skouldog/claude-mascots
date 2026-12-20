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
#   idle     session is open, nothing asked yet     -> mascot lies in the corner
#   working  Claude is working                      -> mascot types at the left
#   done     Claude has finished                    -> mascot waits in the corner
#   waiting  Claude needs an answer or a permission -> mascot hops in the corner
#
# The note also carries the colour of the chat (the one set with /color), so
# the mascot can wear it, whether the session is a background chat, and how
# long the chat is by now (a number of tokens), for the ball and chain.
#
# Every message you send also earns one coin (for unlocking new looks). The
# coins are counted in ~/.local/share/claude-mascots/coins.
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

sid='' event='' cwd='' source='' reason='' ntype='' tool='' agent='' transcript=''
eval "$(printf '%s' "$input" | jq -r '@sh "sid=\(.session_id // "") event=\(.hook_event_name // "") cwd=\(.cwd // "") source=\(.source // "") reason=\(.reason // "") ntype=\(.notification_type // "") tool=\(.tool_name // "") agent=\(.agent_id // "") transcript=\(.transcript_path // "")"' 2>/dev/null)" || exit 0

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
        # One coin for this message. The number of coins is the size of the
        # file: adding one letter stays correct even when two Claudes do it
        # at the same moment.
        data="${XDG_DATA_HOME:-$HOME/.local/share}/claude-mascots"
        { mkdir -p "$data" && printf c >> "$data/coins"; } 2>/dev/null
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
            permission_prompt | elicitation_dialog | elicitation_url_dialog)
                status=waiting
                ;;
            agent_needs_input)
                # A background chat needs you. Only the chat itself counts:
                # the Claude that shows the agent view hears this too, and
                # would then never hear that the question was answered.
                [ "${CLAUDE_CODE_SESSION_KIND:-}" = bg ] || exit 0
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
        # /clear and /resume end the chat, but the same Claude goes on with
        # another one. Its mascot stays: the note is left for the extension,
        # which drops it when the note of the next chat is there. (That
        # note says "source": "clear", and the mascot is washed.)
        case "$reason" in
            clear | resume) exit 0 ;;
        esac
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

# Is process $1 a Claude Code program? Its name is "claude", or a version
# number like "2.1.337" when Claude Code started it by its full path.
#
# The Claude app (the desktop program) can be called "claude" as well. It is
# not Claude Code, it only starts it: such a program has its own files in a
# folder "resources" next to it.
is_claude() {
    comm=''
    IFS= read -r comm < "/proc/$1/comm" 2>/dev/null || return 1
    case "$comm" in
        claude)
            exe=$(readlink "/proc/$1/exe" 2>/dev/null)
            [ -e "${exe%/*}/resources/app.asar" ] && return 1
            return 0
            ;;
        [0-9]*.[0-9]*)
            case "$(readlink "/proc/$1/exe" 2>/dev/null)" in
                */claude/*) return 0 ;;
            esac
            ;;
    esac
    return 1
}

# Find the Claude program that runs this session (the nearest one above this
# script), so the extension can notice when it is gone.
#
# If there is a second Claude program above that one, this session was not
# started by hand in a terminal: it is a chat that Claude Code runs in the
# background (its "agent view"), under its background service. The extension
# treats those differently, see "kind" in the note.
pid=0
kind=''
p=$PPID
tries=0
chain=''
while [ "${p:-0}" -gt 1 ] && [ "$tries" -lt 12 ]; do
    # (For ".debug": the programs above this script, nearest first.)
    [ -e "$dir/.debug" ] && chain="$chain $p:$(cat "/proc/$p/comm" 2>/dev/null)"
    if is_claude "$p"; then
        if [ "$pid" -eq 0 ]; then
            pid=$p
        else
            kind=bg
            break
        fi
    fi
    next=''
    while read -r key value; do
        if [ "$key" = PPid: ]; then
            next=$value
            break
        fi
    done < "/proc/$p/status" 2>/dev/null
    p=$next
    tries=$((tries + 1))
done
# Claude Code says so itself, too.
[ "${CLAUDE_CODE_SESSION_KIND:-}" = bg ] && kind=bg
[ -e "$dir/.debug" ] && printf '# programs:%s | claude: %s | kind: %s | entry: %s\n' \
    "$chain" "$pid" "$kind" "${CLAUDE_CODE_ENTRYPOINT:-}" >> "$dir/.debug.log"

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

# How long the chat is by now, in tokens: what Claude was given to read for
# its last answer, plus that answer. Claude Code notes these numbers with
# every answer in the file where it keeps the conversation; only the end of
# that file is read. After /compact the chat is short again. If the end of
# the file says nothing about it, the number from the last note is kept.
ctx=''
if [ -r "$transcript" ]; then
    ctx=$(tail -n 200 "$transcript" 2>/dev/null |
        grep -e '"usage"' -e '"compact_boundary"' | tail -n 20 |
        jq -Rn 'reduce (inputs | fromjson?) as $l (null;
            if $l.subtype? == "compact_boundary" then 0
            elif $l.type? == "assistant" and ($l.isSidechain? | not) and $l.message.usage? != null then
                ($l.message.usage | (.input_tokens // 0) + (.cache_creation_input_tokens // 0)
                    + (.cache_read_input_tokens // 0) + (.output_tokens // 0))
            else . end) // empty' 2>/dev/null)
fi
case "$ctx" in
    '' | *[!0-9]*)
        ctx=0
        # A new chat starts at nothing. Any other keeps what was known.
        if [ "$event" != SessionStart ] && [ -n "$current" ]; then
            ctx=$(printf '%s' "$line" | jq -r '.ctx // 0' 2>/dev/null)
            case "$ctx" in
                '' | *[!0-9]*) ctx=0 ;;
            esac
        fi
        ;;
esac

tmp="$dir/.$sid.$$.tmp"
jq -cn --arg id "$sid" --arg status "$status" --arg event "$event" \
    --arg cwd "$cwd" --arg color "$color" --arg kind "$kind" --arg source "$source" \
    --argjson pid "$pid" --argjson ctx "$ctx" --argjson ts "$(date +%s%3N)" \
    '{session_id: $id, status: $status, event: $event, source: $source, cwd: $cwd, color: $color, kind: $kind, pid: $pid, ctx: $ctx, ts: $ts}' \
    > "$tmp" 2>/dev/null && mv -f "$tmp" "$file"
exit 0
