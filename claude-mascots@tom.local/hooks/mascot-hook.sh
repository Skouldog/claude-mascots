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
# And one more that only Claude itself can tell: it has finished its answer,
# but it is not your turn, because it waits for its helper agents. It says so
# with a last line of its own: "Turn: False". The note then still says "done"
# (an older extension knows nothing else), and "turn": false next to it. How
# long the extension believes that is decided in turn.js. With "Turn: True" as
# the last line it is "turn": true, and the mascot hops until you come.
#
# The note also carries the colour of the chat (the one set with /color), so
# the mascot can wear it, whether the session is a background chat, and how
# long the chat is by now (a number of tokens), for the ball and chain. And if
# another chat started this one, it says which (for the king and his raven).
#
# A chat can also have helper agents that work in the background, inside the
# chat itself. Each of them gets a small note of its own, called
# "<chat>.<agent>.json", with its name and the chat it belongs to: so it has a
# mascot of its own, with a raven, while the chat may already wait for you.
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

# (`turn`: only the last line of Claude's answer counts, and only its end is
# looked at, so a long answer takes no longer. \x60 is a backtick.)
sid='' event='' typed='' from='' cwd='' source='' reason='' ntype='' tool='' agent='' transcript=''
atype='' sent='' sentname='' listed='' helpers='' turn='' tasks=0
eval "$(printf '%s' "$input" | jq -r '@sh "sid=\(.session_id // "") event=\(.hook_event_name // "") typed=\(if .source then .source == "user" else (.prompt // "") | tostring | test("^\\s*(<task-notification>|<agent-message|<cross-session-message|\\[Cross-session |Another Claude session sent a message:)") | not end) from=\(first((.prompt // "") | tostring | capture("^\\s*<cross-session-message[^>]*/cc-socks/(?<p>[0-9]+)\\.sock").p) // "") cwd=\(.cwd // "") source=\(.source // "") reason=\(.reason // "") ntype=\(.notification_type // "") tool=\(.tool_name // "") agent=\(.agent_id // "") transcript=\(.transcript_path // "") atype=\(.agent_type // "") sent=\(.tool_response | if type == "object" then (if .isAsync == true then .agentId else .resumedAgentId end) // "" else "" end) sentname=\(.tool_response | if type == "object" then .description // "" else "" end | tostring | gsub("\\s+"; " ")) listed=\(.background_tasks | type == "array") helpers=\([.background_tasks[]? | select(.type == "subagent") | "\(.id) \(.description // "" | gsub("\\s+"; " "))"] | join("\n")) turn=\(first(if .hook_event_name == "Stop" then .last_assistant_message | strings | .[-400:] | sub("[\\s*_\\x60]+\\z"; "") | split("\n") | last // "" | capture("\\A[\\s*_\\x60]*turn[\\s*_\\x60]*:[\\s*_\\x60]*(?<t>true|false)\\z"; "i").t | ascii_downcase else empty end) // "") tasks=\([(.background_tasks | arrays | .[] | objects | select(.type != "subagent")), (.session_crons | arrays | .[])] | length)"' 2>/dev/null)" || exit 0

# The session id becomes a file name, so accept only harmless characters.
case "$sid" in
    '' | *[!A-Za-z0-9_-]*) exit 0 ;;
esac
file="$dir/$sid.json"

# Is this a chat that Claude Code runs in the background? Older versions say
# so (CLAUDE_CODE_SESSION_KIND); newer ones name the folder of its job, which
# is called like the first part of the session id.
background=''
[ "${CLAUDE_CODE_SESSION_KIND:-}" = bg ] && background=1
case "${CLAUDE_JOB_DIR:-}" in
    */"${sid%%-*}") background=1 ;;
esac

# When a helper agent or a command in the background is finished, Claude Code
# hands its report to the chat like a message. You did not type that, so it
# earns no coin and says nothing about the window in front. ("source" says who
# sent it; older versions leave that out, then the text gives it away.)
[ "$event" = UserPromptSubmit ] && [ "$typed" = false ] && event=Report

# Was this chat started by another chat (a "master chat" that hands out the
# work)? Claude Code notes that at the top of the file where it keeps the
# conversation. Then `by` is the id of that chat.
by=''
[ -r "$transcript" ] &&
    by=$(head -n 40 "$transcript" 2>/dev/null | grep '^{"type":"derived-from"' |
        jq -rs '[.[].sessions[]? | select(.via == "launch") | .id][0] // ""' 2>/dev/null)
# (With its first message that file is not there yet. Then the background
# service of Claude Code knows it.)
roster="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/daemon/roster.json"
[ -z "$by" ] && [ "$event" = UserPromptSubmit ] && [ -n "$background" ] &&
    [ -r "$roster" ] &&
    by=$(jq -r --arg id "$sid" '[.workers[]? | select(.sessionId == $id)
        | .dispatch.env.CLAUDE_CODE_LAUNCHED_BY_SESSION_IDS // "" | split(",")[]
        | select(. != "")][0] // ""' "$roster" 2>/dev/null)
case "$by" in
    *[!A-Za-z0-9_-]*) by='' ;;
esac

# A job from another chat: the message such a chat begins with, and every
# message that another Claude sends (`from` is the program of that one). You
# did not type those either.
if [ "$event" = UserPromptSubmit ] && [ -n "$by" ] &&
    ! grep -q '"type":"assistant"' "$transcript" 2>/dev/null; then
    event=Job
elif [ "$event" = Report ] && [ -n "$from" ]; then
    event=Job
fi

# What a note says right now: sets `line` and `state`.
look() {
    line='' state=''
    [ -r "$1" ] || return 0
    IFS= read -r line < "$1"
    case "$line" in
        *'"status":"idle"'*) state=idle ;;
        *'"status":"working"'*) state=working ;;
        *'"status":"done"'*) state=done ;;
        *'"status":"waiting"'*) state=waiting ;;
    esac
    # (Claude waits for its helpers, or says that it is your turn.)
    case "$state$line" in
        done*'"turn":false'*) state=watching ;;
        done*'"turn":true'*) state=calling ;;
    esac
}

# ---- helper agents ----------------------------------------------------------

# Helpers that only look something up for the chat. Nobody waits for them, so
# they are gone as soon as they are finished. (All others stay in the corner:
# there may be something for you to look at.)
brief() {
    case "$1" in
        Explore | Plan | claude-code-guide | statusline-setup | web-fetch) return 0 ;;
    esac
    return 1
}

# Write the note of helper $1: its status $2, its name $3 and its kind $4, if
# they are known. (It says "bg", because it has no window of its own.)
helper() {
    case "$1" in
        '' | *[!A-Za-z0-9_-]*) return 0 ;;
    esac
    note="$dir/$sid.$1.json"
    look "$note"
    name=$3 sort=$4
    [ -n "$line" ] && eval "$(printf '%s' "$line" |
        jq -r '@sh "oldname=\(.name // "") oldsort=\(.sort // "")"' 2>/dev/null)"
    [ -n "$line" ] || oldname='' oldsort=''
    # Claude Code keeps its name next to the conversation, too.
    if [ -z "$name$oldname" ] && [ -r "${transcript%.jsonl}/subagents/agent-$1.meta.json" ]; then
        name=$(jq -r '.description // "" | gsub("\\s+"; " ")' \
            "${transcript%.jsonl}/subagents/agent-$1.meta.json" 2>/dev/null)
    fi
    : "${name:=$oldname}" "${sort:=$oldsort}"
    if [ "$2" = done ] && brief "$sort"; then
        rm -f "$note"
        return 0
    fi
    [ "$2" = "$state" ] && [ "$name" = "$oldname" ] && return 0
    tmp="$dir/.$sid.$1.$$.tmp"
    jq -cn --arg id "$sid.$1" --arg status "$2" --arg event Helper --arg cwd "$cwd" \
        --arg color "$mastercolor" --arg by "$sid" --arg agent "$1" --arg name "$name" \
        --arg sort "$sort" --argjson ts "$(date +%s%3N)" \
        '{session_id: $id, status: $status, event: $event, source: "", cwd: $cwd, color: $color, kind: "bg", by: $by, from: 0, pid: 0, ctx: 0, ts: $ts, agent: $agent, name: $name[:200], sort: $sort}' \
        > "$tmp" 2>/dev/null && mv -f "$tmp" "$note"
}

look "$file"
current=$state
own=$line

# The helpers wear the colour of their chat.
mastercolor=''
case "$own" in
    *'"color":"'*)
        mastercolor=${own#*'"color":"'}
        mastercolor=${mastercolor%%'"'*}
        ;;
esac
case "$mastercolor" in
    *[!a-z]*) mastercolor='' ;;
esac

# Something happened inside a helper. That says nothing about the chat itself:
# it may be finished, or have asked you something, while its helpers work on.
if [ -n "$agent" ]; then
    case "$agent" in
        *[!A-Za-z0-9_-]*) exit 0 ;;
    esac
    look "$dir/$sid.$agent.json"
    case "$event" in
        SubagentStart)
            # Only those in the background get a mascot. While one works in
            # the foreground, the chat itself is busy with it. (Claude Code
            # notes which is which, next to the conversation.)
            [ -n "$state" ] || grep -qs '"requestShape":"background"' \
                "${transcript%.jsonl}/subagents/agent-$agent.meta.json" || exit 0
            helper "$agent" working '' "$atype"
            ;;
        SubagentStop)
            [ -n "$state" ] && helper "$agent" done '' "$atype"
            ;;
        PermissionRequest)
            # Claude Code reports a few seconds later that this question is
            # still open, but not who asks. So it is kept here.
            [ -n "$state" ] && printf '%s' "$agent" > "$dir/.$sid.asks"
            ;;
        PreToolUse)
            case "$tool" in
                AskUserQuestion | ExitPlanMode) [ -n "$state" ] && helper "$agent" waiting ;;
            esac
            ;;
        PostToolUse | PostToolUseFailure)
            # You have answered it.
            [ "$state" = waiting ] && helper "$agent" working
            # (One that works in the foreground asked in the name of the chat.)
            [ -z "$state" ] && [ "$current" = waiting ] && case "$own" in
                *'"event":"Notification"'*) agent='' ;;
            esac
            ;;
    esac
    [ -n "$agent" ] && exit 0
fi

case "$event" in
    PostToolUse)
        # The chat has just sent a helper off, or has given one a new job.
        [ -n "$sent" ] && case "$tool" in
            Agent | Task) helper "$sent" working "$sentname" "$(printf '%s' "$input" |
                jq -r '.tool_input.subagent_type? // ""' 2>/dev/null)" ;;
            SendMessage)
                [ -e "$dir/$sid.$sent.json" ] && helper "$sent" working ;;
        esac
        ;;
    Stop)
        # Claude Code says which helpers are still at work. That is the last
        # word: it also catches those that were stopped, or that began before
        # the mascots were installed.
        if [ "$listed" = true ]; then
            busy=' '
            while read -r id name; do
                [ -n "$id" ] || continue
                busy="$busy$id "
                look "$dir/$sid.$id.json"
                [ "$state" = waiting ] || helper "$id" working "$name"
            done <<EOF
$helpers
EOF
            for note in "$dir/$sid".*.json; do
                [ -e "$note" ] || continue
                id=${note#"$dir/$sid."}
                id=${id%.json}
                case "$busy" in
                    *" $id "*) ;;
                    *) helper "$id" done ;;
                esac
            done
        fi
        ;;
    PermissionRequest)
        # The chat itself asks.
        rm -f "$dir/.$sid.asks"
        exit 0
        ;;
    Notification)
        # A helper asks for a permission: then it is the one that needs you.
        if [ "$ntype" = permission_prompt ] && [ -r "$dir/.$sid.asks" ]; then
            asks=''
            IFS= read -r asks < "$dir/.$sid.asks"
            rm -f "$dir/.$sid.asks"
            if [ -n "$asks" ] && [ -e "$dir/$sid.$asks.json" ]; then
                helper "$asks" waiting
                exit 0
            fi
        fi
        ;;
    SessionStart)
        # Helpers whose chat is gone (its window was closed all of a sudden).
        for note in "$dir"/*.*.json; do
            [ -e "$note" ] || continue
            id=${note##*/}
            [ -e "$dir/${id%%.*}.json" ] || rm -f "$note"
        done
        ;;
    SessionEnd)
        rm -f "$dir/$sid".*.json "$dir/.$sid.asks"
        ;;
esac
line=$own

# ---- the chat itself ---------------------------------------------------------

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
    Report | Job)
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
                [ -n "$background" ] || exit 0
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
        case "$turn" in
            false) status=watching ;;
            true) status=calling ;;
        esac
        ;;
    SessionEnd)
        # /clear and /resume end the chat, but the same Claude goes on with
        # another one. Its mascot stays: the note is left for the extension,
        # which drops it when the note of the next chat is there. (After
        # /clear that note says "source": "clear": the mascot is killed, and
        # a new one gets its place.)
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
# learn which window belongs to the session. So is a chat that says again
# whose turn it is: its helpers may be others by now, and you may have seen
# to the last call.)
if [ "$status" = "$current" ]; then
    case "$event/$status" in
        SessionStart/* | UserPromptSubmit/* | Job/* | */watching | */calling) ;;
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
[ -n "$background" ] && kind=bg
[ -e "$dir/.debug" ] && printf '# programs:%s | claude: %s | kind: %s | entry: %s\n' \
    "$chain" "$pid" "$kind" "${CLAUDE_CODE_ENTRYPOINT:-}" >> "$dir/.debug.log"

# The colour of the chat, if one was set with /color. Claude Code writes it
# into the file where it keeps the conversation; the last entry counts.
color=''
entry=''
[ -r "$transcript" ] &&
    entry=$(grep '^{"type":"agent-color"' "$transcript" 2>/dev/null | tail -n 1)
if [ -n "$entry" ]; then
    color=$(printf '%s' "$entry" | jq -r '.agentColor // ""' 2>/dev/null)
else
    # After /clear the new chat says nothing about a colour yet. It keeps
    # the one from before: that is in the old note of the same Claude
    # program, and from then on in its own.
    if [ "$event" = SessionStart ]; then
        [ "$source" = clear ] && [ "$pid" -gt 0 ] &&
            color=$(jq -rs --argjson pid "$pid" \
                'map(select(.pid == $pid)) | max_by(.ts) | .color // ""' "$dir"/*.json 2>/dev/null)
    elif [ -n "$current" ]; then
        color=$(printf '%s' "$line" | jq -r '.color // ""' 2>/dev/null)
    fi
fi
case "$color" in
    *[!a-z]*) color='' ;;
esac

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

# A chat that waits for its helpers also says how much else it had going on in
# the background, and where the conversations of its helpers are kept: as long
# as those grow, somebody is still at work.
agents=''
case "$status" in
    watching)
        status=done
        [ -n "$transcript" ] && agents="${transcript%.jsonl}/subagents"
        ;;
    calling) status=done ;;
    *) turn='' ;;
esac

tmp="$dir/.$sid.$$.tmp"
jq -cn --arg id "$sid" --arg status "$status" --arg event "$event" \
    --arg cwd "$cwd" --arg color "$color" --arg kind "$kind" --arg source "$source" --arg by "$by" \
    --argjson from "${from:-0}" --argjson pid "$pid" --argjson ctx "$ctx" --argjson ts "$(date +%s%3N)" \
    --arg turn "$turn" --argjson tasks "${tasks:-0}" --arg agents "$agents" \
    '{session_id: $id, status: $status, event: $event, source: $source, cwd: $cwd, color: $color, kind: $kind, by: $by, from: $from, pid: $pid, ctx: $ctx, ts: $ts}
        + if $turn == "false" then {turn: false, tasks: $tasks, agents: $agents}
          elif $turn == "true" then {turn: true} else {} end' \
    > "$tmp" 2>/dev/null && mv -f "$tmp" "$file"
exit 0
