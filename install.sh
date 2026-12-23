#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Installs (or updates) Claude Mascots for the current user.
#
#   ./install.sh
#
# What it does:
#   1. copies the extension into ~/.local/share/gnome-shell/extensions/
#      and prepares its settings
#   2. adds the status hooks to Claude Code's settings.json (a backup of the
#      file is made first; your other settings and hooks are left alone)
#   3. copies a small helper into Claude Code's folder "skills" that says how
#      much of your usage limits is used up (for the title bar)
#   4. switches the extension on
#
# It never needs sudo. Run ./uninstall.sh to undo all of it.

set -euo pipefail

UUID=claude-mascots@tom.local
MARK="$UUID/hooks/mascot-hook.sh"

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
src="$here/$UUID"
data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
dest="$data_home/gnome-shell/extensions/$UUID"
claude_dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
settings="$claude_dir/settings.json"

say()  { printf '%s\n' "$*"; }
ok()   { printf '  \342\234\223 %s\n' "$*"; }
warn() { printf '  ! %s\n' "$*" >&2; }
die()  { printf '\nStopped: %s\nNothing was changed.\n' "$*" >&2; exit 1; }

# ---- checks, before anything is changed -----------------------------------

[ "$(id -u)" -ne 0 ] || die "please run this as your normal user, without sudo."
[ -f "$src/extension.js" ] || die "cannot find the folder $UUID next to this script."

command -v gnome-shell >/dev/null 2>&1 ||
    die "GNOME Shell was not found. Claude Mascots only works on the GNOME desktop (the standard Ubuntu desktop)."

command -v jq >/dev/null 2>&1 ||
    die "the small tool 'jq' is missing. Install it with:  sudo apt install jq   and run this script again."

command -v glib-compile-schemas >/dev/null 2>&1 ||
    die "the tool 'glib-compile-schemas' is missing. Install it with:  sudo apt install libglib2.0-bin   and run this script again."

shell_version=$(gnome-shell --version 2>/dev/null | grep -oE '[0-9]+' | head -n 1 || true)
supported=$(jq -r '."shell-version" | join(" ")' "$src/metadata.json")
oldest=${supported%% *}
newest=${supported##* }
untested=''
if [ -z "$shell_version" ]; then
    warn "could not find out your GNOME version; carrying on."
elif [ "$shell_version" -lt "$oldest" ]; then
    die "this is GNOME $shell_version, but Claude Mascots needs GNOME $oldest or newer (Ubuntu 24.04 or newer)."
elif [ "$shell_version" -gt "$newest" ]; then
    untested=yes
fi

# The settings file of Claude Code. If it is a link, change the real file.
if [ -e "$settings" ]; then
    settings=$(readlink -f "$settings")
    jq -e 'type == "object"' "$settings" >/dev/null 2>&1 ||
        die "$settings is not valid JSON. Please repair it first."
    jq -e '(.hooks == null) or ((.hooks | type) == "object" and ([.hooks[] | type == "array"] | all))' \
        "$settings" >/dev/null 2>&1 ||
        die "the \"hooks\" part of $settings has a form I do not know."
fi

say "Installing Claude Mascots"

# ---- 1. the extension -----------------------------------------------------

was_installed=''
[ -e "$dest" ] && was_installed=yes

mkdir -p "$(dirname "$dest")"
rm -rf "$dest.new"
cp -r "$src" "$dest.new"
chmod +x "$dest.new/hooks/mascot-hook.sh"
# The settings (sounds, unlocked looks) need a compiled description.
if ! glib-compile-schemas --strict "$dest.new/schemas"; then
    rm -rf "$dest.new"
    die "could not prepare the settings of the extension."
fi
rm -rf "$dest"
mv "$dest.new" "$dest"
ok "extension copied to $dest"

# ---- 2. the hooks in Claude Code ------------------------------------------

# The command Claude Code runs. Written with $HOME where possible, so the
# settings file stays valid if it is synced to another computer.
if [ "$data_home" = "$HOME/.local/share" ]; then
    hook_path="\$HOME/.local/share/gnome-shell/extensions/$MARK"
else
    hook_path="$dest/hooks/mascot-hook.sh"
fi
hook_cmd="\"$hook_path\" 2>/dev/null || true"

# When the mascots need to hear from Claude Code.
events='[
  {"event": "SessionStart"},
  {"event": "UserPromptSubmit"},
  {"event": "PreToolUse", "matcher": "AskUserQuestion|ExitPlanMode"},
  {"event": "PostToolUse"},
  {"event": "PostToolUseFailure"},
  {"event": "PermissionRequest"},
  {"event": "Notification"},
  {"event": "SubagentStart"},
  {"event": "SubagentStop"},
  {"event": "Stop"},
  {"event": "StopFailure"},
  {"event": "SessionEnd"}
]'

# First take out every hook of an earlier Claude Mascots install, then add
# the current ones. Everything else in the file stays as it is.
merge='
def ours: ((.command? // "") | tostring | contains($mark));

def strip_ours:
  if (.hooks | type) == "object" then
    .hooks |= with_entries(
      (.value | length) as $groups
      | .value |= map(
          if type == "object" and ((.hooks | type) == "array") then
            (.hooks | length) as $n
            | .hooks |= map(select(ours | not))
            | if $n > 0 and (.hooks | length) == 0 then empty else . end
          else . end)
      | if $groups > 0 and (.value | length) == 0 then empty else . end)
  else . end;

strip_ours
| .hooks = (.hooks // {})
| reduce $events[] as $e (.;
    .hooks[$e.event] = ((.hooks[$e.event] // []) + [
      (if $e.matcher then {matcher: $e.matcher} else {} end)
      + {hooks: [{type: "command", command: $cmd, timeout: 5}]}
    ]))
'

mkdir -p "$(dirname "$settings")"
before='{}'
[ -e "$settings" ] && before=$(cat "$settings")
after=$(printf '%s' "$before" |
    jq --arg mark "$MARK" --arg cmd "$hook_cmd" --argjson events "$events" "$merge")

if [ "$(printf '%s' "$before" | jq -S .)" = "$(printf '%s' "$after" | jq -S .)" ]; then
    ok "Claude Code hooks are already in place"
else
    if [ -e "$settings" ]; then
        backup="$settings.before-claude-mascots-$(date +%Y%m%d-%H%M%S)"
        cp -p "$settings" "$backup"
        ok "backup of your Claude settings: $backup"
    fi
    tmp="$settings.claude-mascots.tmp"
    printf '%s\n' "$after" > "$tmp"
    if [ -e "$settings" ]; then
        chmod --reference="$settings" "$tmp"
    else
        chmod 600 "$tmp"
    fi
    mv -f "$tmp" "$settings"
    ok "Claude Code hooks set up in $settings"
fi

# ---- 3. the usage helper ---------------------------------------------------

# A small plugin that tells the mascots how much of the usage limits is used
# up. Claude Code loads what is in this folder by itself. (A folder of that
# name that is not ours is left alone.)
helper="$claude_dir/skills/mascots-usage"
if [ -e "$helper" ] && ! grep -qs 'Claude Mascots' "$helper/.claude-plugin/plugin.json"; then
    warn "$helper is something else, so the usage helper was not installed."
else
    mkdir -p "$claude_dir/skills"
    rm -rf "$helper"
    cp -r "$src/hooks/usage-helper" "$helper"
    ok "usage helper copied to $helper"
fi

# ---- 4. switch the extension on -------------------------------------------

# Changes one of GNOME's lists of extensions. $1: the list, $2: what to do.
edit_list() {
    local current new
    current=$(gsettings get org.gnome.shell "$1" 2>/dev/null) || return 1
    current=$(printf '%s' "${current#@as }" | tr "'" '"' | jq -c .) || return 1
    new=$(printf '%s' "$current" | jq -c --arg u "$UUID" "$2") || return 1
    [ "$current" = "$new" ] || gsettings set org.gnome.shell "$1" "$new"
}

if edit_list disabled-extensions 'map(select(. != $u))' &&
    edit_list enabled-extensions 'if index($u) then . else . + [$u] end'; then
    ok "extension switched on"
else
    warn "could not switch the extension on. After logging in again, open the"
    warn "Extensions app and switch on \"Claude Mascots\" there."
fi

if [ "$(gsettings get org.gnome.shell disable-user-extensions 2>/dev/null || true)" = true ]; then
    warn "extensions are switched off on this computer as a whole. Open the"
    warn "Extensions app and turn on the switch at the top."
fi

# ---- done -----------------------------------------------------------------

say
if [ -n "$untested" ]; then
    say "Note: this is GNOME $shell_version, which is newer than the versions Claude"
    say "Mascots was made for ($oldest to $newest). GNOME may refuse to load it. Look for"
    say "an update at https://github.com/Skouldog/claude-mascots"
    say
fi
if [ -n "$was_installed" ]; then
    say "Updated. Log out and log in again to load the new version."
else
    say "Done. One step is left: log out and log in again, so GNOME finds the"
    say "new extension. Then start Claude Code in a terminal, and a mascot"
    say "appears in the top bar."
fi
