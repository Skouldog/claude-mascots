#!/bin/bash
# Makes all the films of the mascots again from the sprite sheets of pixelfx
# (https://pixelfx.io, MIT). How one sheet becomes a film is in make-film.py;
# this is the list of what is cut out of which sheet.
#
#   dev/make-films.sh FOLDER [NAME...]
#
#   FOLDER   where the sheets are: for every effect NAME.json ("Download
#            JSON" on its page) and NAME.png ("Download PNG"), named like the
#            effect (arcane-orb.json, arcane-orb.png, ...)
#   NAME     only these films (default: all of them)
#
# Needs Pillow (sudo apt install python3-pil).

here=$(dirname "$(readlink -f "$0")")
sheets=${1:?where are the sheets?}
shift
only=" $* "

film() {    # film NAME SHEET [options of make-film.py]
    local name=$1 sheet=$2
    shift 2
    [ "$only" != "  " ] && [[ "$only" != *" $name "* ]] && return
    python3 -I "$here/make-film.py" "$name" "$sheets/$sheet.png" "$sheets/$sheet.json" "$@" \
        ${PREVIEWS:+--preview "$PREVIEWS/$name.png"} || exit 1
}

# ---- what a mascot wears ---------------------------------------------------

# (The magic orb was made with the first make-film.py and is left as it is:
#  film orb arcane-orb --window 36 28 64 48 --fade 4 --haze 0.14)

# The halo: the ring with its glow and its sparks, without what falls on the
# head below it.
film halo halo --window 12 18 32 15 --shrink 0.6667 --hue 50 --anchor 28 27 --haze 0.14

# ---- coming ----------------------------------------------------------------

# The portal a new mascot comes out of, made wider: it is too narrow for a
# mascot. The anchor is on the ground under it.
film portal portal --window 34 24 84 86 --shrink 1.5 --stretch 1.5 --hue 270 \
    --anchor 76 106 --fade 6 --haze 0.1

# ---- the menu --------------------------------------------------------------

film coin coin-spin --window 14 16 32 28 --shrink 1 --keep-hue --anchor 28 30 --haze 0.1

# ---- shots from afar: what flies -------------------------------------------
# (The anchor is the head of the thing. They all fly to the right.)

film arrow arrow --keep-hue --anchor 92 16
film bullet bullet-tracer --keep-hue --anchor 184 18 --haze 0.06
film laser laser-bolt --hue 350 --anchor 108 16 --haze 0.06
film plasma plasma-shot --hue 140 --anchor 108 30 --haze 0.08
film fireball fireball-throw --frames 29 42 --every 2 --track 84 36 14 --hue 35 --haze 0.1

# ---- shots from afar: where they start -------------------------------------
# (The anchor is the hand.)

film firecharge fireball-throw --frames 4 27 --window 36 136 92 76 --anchor 80 178 \
    --hue 35 --haze 0.1 --once
film muzzle pistol-shots --frames 5 66 --window 104 0 96 76 --anchor 150 38 \
    --keep-hue --fade-x 12 --haze 0.05 --once

# ---- shots from afar: where they hit ---------------------------------------
# (The anchor is the spot that is hit.)

film spark arrow-shot --frames 25 39 --every 2 --window 176 0 110 74 --anchor 218 36 \
    --hue 45 --haze 0.06 --once
film bullethit pistol-shots --frames 8 40 --window 236 0 110 76 --anchor 291 40 \
    --keep-hue --haze 0.05 --once
film crack whip-crack --frames 6 20 --every 2 --window 92 4 96 76 --anchor 124 48 \
    --keep-hue --haze 0.06 --once
film explosion fireball-throw --frames 43 102 --window 180 94 150 112 --anchor 254 198 \
    --hue 35 --haze 0.08 --once

# The two that come down from the sky in pixelfx are turned on their side:
# the top bar is low, so they cross it from the one that shoots instead. The
# anchor is where they hit; their beam is repeated to make them long enough.
film smite holy-smite --frames 3 62 --window 100 8 120 176 --turn --anchor 160 152 \
    --repeat 72 --hue 50 --haze 0.08 --fade-y 4 --once
film lightning lightning-call --frames 3 77 --window 112 12 120 240 --turn --anchor 172 232 \
    --repeat 176 --hue 215 --haze 0.1 --drop-dark 0.2 --fade-y 4 --once

# ---- the weather over the graves -------------------------------------------
# (Fog and rain are no films any more: weather.js draws them, so that they
#  can be moved without being painted again. This is how they were made:
#  film fog fog --window 0 92 320 88 --shrink 4 --every 9 --keep-hue
#  film storm storm --frames 0 59 --shrink 3 --keep-hue --drop-dark 0.3)

# The light that falls on a new grave. It is painted twice as big as it is
# here, so that it is as wide as half a top bar (see weather.js). The bar is
# low, so only the foot of the sheet is left of it: the 13 rows of the rays
# just above the ground, and the light that lies on the ground under them,
# squeezed into 2 rows. All of its pictures, so it goes round without a jump.
# The anchor is where the widest ray falls on the ground.
film rays god-rays --every 6 --window 0 153 320 27 --squeeze 13 2 --shrink 0.5 --plain \
    --keep-hue --drop-dark 0.25 --soft --fade-x 14 --anchor 184 180
