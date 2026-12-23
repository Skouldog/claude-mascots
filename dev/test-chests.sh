#!/bin/bash
# Tests the chests (chests.js): the chances, the promise after bad luck, that
# epic and legendary looks do not come twice too early, what comes back, and
# that the coins add up and never run below zero. All of it in a throwaway
# folder: your own coins and settings are not touched.
#
#   dev/test-chests.sh
repo=$(dirname "$(dirname "$(readlink -f "$0")")")
room=$(mktemp -d "${TMPDIR:-/tmp}/test-chests.XXXXXX")
trap 'rm -rf "$room"' EXIT
glib-compile-schemas --targetdir="$room" "$repo/claude-mascots@tom.local/schemas" || exit 1
mkdir -p "$room/data/claude-mascots"
XDG_DATA_HOME="$room/data" gjs -m "$repo/dev/test-chests.js" "$room"
