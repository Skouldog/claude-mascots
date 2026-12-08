#!/bin/bash
# Makes the sound a mascot makes when it bursts:
#   claude-mascots@tom.local/sounds/explosion.oga
#
# It is cut from "head explosion" from Voicemod's sound library
# (head-explosion-made-with-Voicemod.mp3): only the bang, without the voice
# before and after it, 1.5 times slower so that it lasts about as long as
# the blood flies, and just under full loudness.
#
#   dev/make-burst-sound.sh ~/Downloads/head-explosion-made-with-Voicemod.mp3
#
# Needs ffmpeg (with rubberband, as Ubuntu's ffmpeg has).
set -euo pipefail

src=${1:?"which file? See the top of this script."}
out="$(dirname "$(readlink -f "$0")")/../claude-mascots@tom.local/sounds/explosion.oga"

# 0.445 s to 0.815 s is the bang; the voice starts at about 0.82 s.
cut='atrim=start=0.445:end=0.815,asetpts=PTS-STARTPTS'
cut+=',afade=t=in:d=0.004,afade=t=out:st=0.29:d=0.08:curve=qsin'
cut+=',rubberband=tempo=0.667:transients=crisp:detector=percussive:window=short'

# As loud as it may be: the loudest moment at -2 dB.
peak=$(ffmpeg -hide_banner -nostats -i "$src" -af "$cut,volumedetect" -f null - 2>&1 |
    awk '/max_volume/ {print $5}')
gain=$(awk -v peak="$peak" 'BEGIN {printf "%.2f", -2 - peak}')

mkdir -p "$(dirname "$out")"
ffmpeg -hide_banner -loglevel error -y -i "$src" \
    -af "$cut,volume=${gain}dB,aresample=48000" \
    -c:a libvorbis -q:a 6 -map_metadata -1 "$out"
readlink -f "$out"
