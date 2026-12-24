#!/bin/bash
# Tests whose turn it is: what the hook reads out of the last line of Claude's
# answer, what it writes into the note of the chat, and how long the mascots
# believe that a chat only waits for its helper agents (turn.js). All of it in
# a throwaway folder: your own notes and coins are not touched.
#
#   dev/test-turn.sh           prints PASS or FAIL for every check
repo=$(dirname "$(dirname "$(readlink -f "$0")")")
hook="$repo/claude-mascots@tom.local/hooks/mascot-hook.sh"
room=$(mktemp -d "${TMPDIR:-/tmp}/test-turn.XXXXXX")
trap 'rm -rf "$room"' EXIT
notes="$room/cache/claude-mascots"
note="$notes/chat.json"
talk="$room/projects/chat.jsonl"
mkdir -p "${talk%.jsonl}/subagents"
: > "$talk"

fails=0
check() {   # check "what" WANTED FOUND
    if [ "$2" = "$3" ]; then
        echo "PASS  $1"
    else
        echo "FAIL  $1: wanted “$2”, found “$3”"
        fails=$((fails + 1))
    fi
}

# Run the hook with this on its standard input. It must never say anything
# and never fail.
run() {
    said=$(env -u CLAUDE_CODE_SESSION_KIND -u CLAUDE_JOB_DIR XDG_CACHE_HOME="$room/cache" \
        XDG_DATA_HOME="$room/data" CLAUDE_CONFIG_DIR="$room/claude" "$hook" 2>&1)
    local code=$?
    [ "$code$said" = 0 ] || check "the hook is silent and does not fail" 0 "$code$said"
}
# Something happens in the chat: event EVENT [more JSON]
event() {
    jq -cn --arg e "$1" --arg t "$talk" --argjson more "${2:-{\}}" \
        '{session_id: "chat", hook_event_name: $e, transcript_path: $t, cwd: "/tmp/Example"} + $more' | run
}
# Claude finishes an answer that is on standard input: stop [more JSON]
stop() {
    jq -Rsc --arg t "$talk" --argjson more "${1:-{\}}" \
        '{session_id: "chat", hook_event_name: "Stop", transcript_path: $t, cwd: "/tmp/Example",
          last_assistant_message: ., background_tasks: [], session_crons: []} + $more' | run
}
says() { jq -r "$1" "$note" 2>/dev/null; }
# What the note says after this answer (always out of the working state).
after() {   # after "what" WANTED ANSWER
    event UserPromptSubmit '{"prompt": "Hello"}'
    printf '%s' "$3" | stop
    check "$1" "$2" "$(says '"\(.status) \(.turn)"')"
}

echo "== the last line of an answer"
nl=$'\n'
after "Turn: False" "done false" "I wait for two agents.${nl}${nl}Turn: False"
after "Turn: True" "done true" "Please try it.${nl}${nl}Turn: True"
after "no such line" "done null" "All of it is ready."
after "in small letters, without a space" "done false" "Text${nl}turn:false"
after "Turn: True, written in another way" "done true" "Text${nl}**TURN:** \`true\`${nl}"
after "with stars around it" "done false" "Text${nl}**Turn: False**"
after "with stars around the word" "done false" "Text${nl}**Turn:** False  "
after "as code, with empty lines after it" "done false" "Text${nl}\`Turn: False\`${nl}${nl} ${nl}"
after "as a block of code" "done false" "Text${nl}\`\`\`${nl}Turn: False${nl}\`\`\`${nl}"
after "with the line ends of Windows" "done false" $'Text\r\nTurn: False\r\n'
after "nothing but that line" "done false" "Turn: False"
after "the line in the middle of the text" "done null" "Text${nl}Turn: False${nl}But then I went on."
after "at the end of a sentence" "done null" "Text${nl}I end every answer with Turn: False"
after "both, the last one counts" "done true" "Turn: False${nl}Turn: True"
after "something else after it" "done null" "Text${nl}Turn: False, I think"
after "a word that only looks like it" "done null" "Text${nl}Return: False"
after "another word than these two" "done null" "Text${nl}Turn: Truely"
after "an empty answer" "done null" ""
after "only empty lines" "done null" "${nl}${nl}  ${nl}"
odd="Zürich, 日本, 👑🐦‍⬛ \"quoted\" 'single' \$(touch $room/oops) \`touch $room/oops\` \\ \\n %s \"turn\":false <b>&amp;</b>"
after "special characters" "done false" "$odd${nl}Turn: False"
after "special characters, no such line" "done null" "$odd"
check "nothing of an answer is ever run" no "$([ -e "$room/oops" ] && echo yes || echo no)"

long=$(head -c 3000000 /dev/zero | tr '\0' 'x' | fold -w 100)
event UserPromptSubmit '{"prompt": "Hello"}'
printf '%s\n\nTurn: False\n' "$long" | stop
check "a very long answer (3 MB)" "done false" "$(says '"\(.status) \(.turn)"')"
event UserPromptSubmit '{"prompt": "Hello"}'
{ printf '%s' "$long" | tr -d '\n'; printf ' Turn: False'; } | stop
check "one very long line that ends with it" "done null" "$(says '"\(.status) \(.turn)"')"

for odd in null 7 '["Turn: False"]' '{"a": 1}'; do
    event UserPromptSubmit '{"prompt": "Hello"}'
    event Stop "{\"last_assistant_message\": $odd}"
    check "an answer that is no text: $odd" "done null" "$(says '"\(.status) \(.turn)"')"
done
event UserPromptSubmit '{"prompt": "Hello"}'
event Stop
check "an older Claude Code that does not tell the answer" "done null" "$(says '"\(.status) \(.turn)"')"
event UserPromptSubmit '{"prompt": "Hello"}'
event StopFailure '{"last_assistant_message": "Turn: False"}'
check "an answer that broke off is your turn" "done null" "$(says '"\(.status) \(.turn)"')"

echo "== what ends it"
waits='{"background_tasks": [{"id": "a1", "type": "subagent", "status": "running", "description": "First job"},
    {"id": "a2", "type": "subagent", "status": "running", "description": "Second job"},
    {"id": "b1", "type": "shell", "status": "running", "description": "server", "command": "sleep 1"}],
    "session_crons": [{"id": "c1", "schedule": "0 9 * * *", "recurring": true, "prompt": "Look"}]}'
wait_now() { event UserPromptSubmit '{"prompt": "Hello"}'; printf 'Turn: False' | stop "$waits"; }
wait_now
check "what else goes on is counted, without the helpers" 2 "$(says .tasks)"
check "where its helpers talk" "${talk%.jsonl}/subagents" "$(says .agents)"
check "the helpers have notes of their own" "working working" \
    "$(jq -rs 'map(.status) | join(" ")' "$notes/chat.a1.json" "$notes/chat.a2.json")"
before=$(says .ts)
event Notification '{"notification_type": "idle_prompt"}'
check "Claude Code says that the chat rests: nothing changes" "done false $before" "$(says '"\(.status) \(.turn) \(.ts)"')"
event SubagentStop '{"agent_id": "a1", "agent_type": "general-purpose"}'
check "one helper is finished: nothing changes either" "done false $before" "$(says '"\(.status) \(.turn) \(.ts)"')"
# (The `date` of some systems is wrong by up to a second in its milliseconds.)
sleep 1
printf 'Turn: False' | stop
check "it says so again: the note is written anew" "done false 0 yes" \
    "$(says "\"\\(.status) \\(.turn) \\(.tasks) \\(if .ts > $before then \"yes\" else \"no\" end)\"")"
event UserPromptSubmit '{"source": "system", "prompt": "<task-notification>finished</task-notification>"}'
check "a helper reports back" "working null Report" "$(says '"\(.status) \(.turn) \(.event)"')"
printf 'Turn: True' | stop
check "and then it is your turn" "done true Stop" "$(says '"\(.status) \(.turn) \(.event)"')"
check "without a word about helpers" "false" "$(says 'has("tasks") or has("agents")')"
before=$(says .ts)
event Notification '{"notification_type": "idle_prompt"}'
check "Claude Code says that the chat rests: nothing changes" "done true $before" "$(says '"\(.status) \(.turn) \(.ts)"')"
sleep 1
printf 'Turn: True' | stop
check "it says so again: that is a new call" yes "$(says "if .ts > $before then \"yes\" else \"no\" end")"
event UserPromptSubmit '{"prompt": "Hello"}'
check "you write something" "working null" "$(says '"\(.status) \(.turn)"')"
printf 'Turn: True' | stop
event PostToolUse '{"tool_name": "Bash"}'
check "Claude goes on" "working null" "$(says '"\(.status) \(.turn)"')"
printf 'Turn: True' | stop
printf 'Ready.' | stop
check "it finishes again, without that line" "done null" "$(says '"\(.status) \(.turn)"')"
wait_now
event UserPromptSubmit '{"prompt": "Hello"}'
check "you write something" "working null" "$(says '"\(.status) \(.turn)"')"
wait_now
event PostToolUse '{"tool_name": "Bash"}'
check "Claude goes on" "working null" "$(says '"\(.status) \(.turn)"')"
wait_now
event PreToolUse '{"tool_name": "AskUserQuestion"}'
check "Claude asks you something" "waiting null" "$(says '"\(.status) \(.turn)"')"
wait_now
printf 'Ready.' | stop
check "it finishes without that line" "done null" "$(says '"\(.status) \(.turn)"')"
wait_now
event SessionEnd '{"reason": "other"}'
check "the chat ends: no note is left" "" "$(ls "$notes")"

echo "== how long the mascots believe it"
gjs -m "$repo/dev/test-turn.js" "$room" || fails=$((fails + 1))

echo
[ "$fails" = 0 ] && echo "all good" || echo "$fails failed"
exit $((fails > 0))
