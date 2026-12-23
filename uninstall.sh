#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Removes Claude Mascots again: the hooks in Claude Code's settings.json
# (a backup of the file is made first), the usage helper, the extension, its status notes, its
# settings, and the coins with the looks they unlocked.
#
#   ./uninstall.sh

set -euo pipefail

UUID=claude-mascots@tom.local
MARK="$UUID/hooks/mascot-hook.sh"

data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
dest="$data_home/gnome-shell/extensions/$UUID"
claude_dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
settings="$claude_dir/settings.json"
notes="${XDG_CACHE_HOME:-$HOME/.cache}/claude-mascots"
coins="$data_home/claude-mascots"

say()  { printf '%s\n' "$*"; }
ok()   { printf '  \342\234\223 %s\n' "$*"; }
warn() { printf '  ! %s\n' "$*" >&2; }

[ "$(id -u)" -ne 0 ] || { say "Please run this as your normal user, without sudo." >&2; exit 1; }

say "Removing Claude Mascots"

# ---- the hooks in Claude Code ---------------------------------------------

strip='
def ours: ((.command? // "") | tostring | contains($mark));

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
  | if .hooks == {} then del(.hooks) else . end
else . end
'

if [ ! -e "$settings" ]; then
    ok "no Claude Code settings file, nothing to remove there"
elif ! command -v jq >/dev/null 2>&1; then
    warn "'jq' is missing, so the hooks stay in $settings."
    warn "They do nothing without the extension. To remove them, install jq"
    warn "(sudo apt install jq) and run this script again."
elif ! jq -e 'type == "object" and ((.hooks == null) or ((.hooks | type) == "object" and ([.hooks[] | type == "array"] | all)))' \
    "$settings" >/dev/null 2>&1; then
    warn "$settings has a form I do not know; I left it alone."
else
    settings=$(readlink -f "$settings")
    before=$(cat "$settings")
    after=$(printf '%s' "$before" | jq --arg mark "$MARK" "$strip")
    if [ "$(printf '%s' "$before" | jq -S .)" = "$(printf '%s' "$after" | jq -S .)" ]; then
        ok "no Claude Mascots hooks in $settings"
    else
        backup="$settings.before-claude-mascots-$(date +%Y%m%d-%H%M%S)"
        cp -p "$settings" "$backup"
        tmp="$settings.claude-mascots.tmp"
        printf '%s\n' "$after" > "$tmp"
        chmod --reference="$settings" "$tmp"
        mv -f "$tmp" "$settings"
        ok "hooks removed from $settings (backup: $backup)"
    fi
fi

# ---- the extension --------------------------------------------------------

# Take it off GNOME's list of switched-on extensions. GNOME switches it off
# right away.
if command -v jq >/dev/null 2>&1 &&
    current=$(gsettings get org.gnome.shell enabled-extensions 2>/dev/null) &&
    current=$(printf '%s' "${current#@as }" | tr "'" '"' | jq -c . 2>/dev/null); then
    new=$(printf '%s' "$current" | jq -c --arg u "$UUID" 'map(select(. != $u))')
    [ "$current" = "$new" ] || gsettings set org.gnome.shell enabled-extensions "$new"
    ok "extension switched off"
fi

helper="$claude_dir/skills/mascots-usage"
if grep -qs 'Claude Mascots' "$helper/.claude-plugin/plugin.json"; then
    rm -rf "$helper"
    ok "usage helper removed from $helper"
fi

if [ -e "$dest" ] || [ -L "$dest" ]; then
    rm -rf "$dest"
    ok "extension removed from $dest"
else
    ok "extension was not installed"
fi

rm -rf "$notes"
ok "status notes removed"

# The settings, the coins and the unlocked looks.
rm -rf "$coins"
if command -v dconf >/dev/null 2>&1; then
    dconf reset -f /org/gnome/shell/extensions/claude-mascots/ 2>/dev/null || true
fi
ok "settings and coins removed"

say
say "Done. Claude Mascots is gone. Any mascot still on screen disappears when"
say "you log out."
