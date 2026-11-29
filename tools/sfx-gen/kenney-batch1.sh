#!/bin/sh
# kenney-batch1.sh — first batch of the sound-gap fill (2026-11-29, thread "Find and fill missing
# sound effects"): prop breaks, the challenge bell, pickups, digging, grass steps and the grab.
# Mixes Kenney's CC0 "Impact Sounds" and "RPG Audio" takes (copies in tools/sfx-gen/kenney-batch1/,
# licence assets/audio/sfx/kenney-LICENSE.txt) into assets/audio/sfx/*.mp3.
#   sh tools/sfx-gen/kenney-batch1.sh
set -e
cd "$(dirname "$0")/kenney-batch1"
OUT=../../../assets/audio/sfx
enc() { ffmpeg -v error -y "$@" -ac 1 -ar 44100 -codec:a libmp3lame -q:a 4; }
# pitch a take by factor $2 (lower = bigger) keeping it at 44.1k
pt() { echo "asetrate=44100*$1,aresample=44100"; }

# wood breaking: a heavy knock with a plank's splintering under it
i=1; for p in "000 001" "002 003" "004 000"; do set -- $p
  enc -i impact_plank_medium_$1.ogg -i impact_wood_heavy_$2.ogg \
    -filter_complex "[0]$(pt 0.85),volume=0.9[a];[1]$(pt 0.8),volume=1.0[b];[a][b]amix=inputs=2:normalize=0,alimiter=limit=0.95" "$OUT/wood-break-$i.mp3"
  i=$((i+1)); done
# wood knocked (a prop struck but not broken)
for n in 1 2 3; do enc -i impact_wood_medium_00$n.ogg -af "$(pt 0.8),volume=1.2,alimiter=limit=0.95" "$OUT/wood-knock-$n.mp3"; done
# pottery: glass taken down and dulled so it reads as fired clay, a knock of wood under it
for n in 1 2 3; do
  enc -i impact_glass_heavy_00$n.ogg -i impact_wood_medium_00$n.ogg \
    -filter_complex "[0]$(pt 0.62),lowpass=f=3800,volume=1.3[a];[1]$(pt 1.1),volume=0.5[b];[a][b]amix=inputs=2:normalize=0,alimiter=limit=0.95" "$OUT/pot-break-$n.mp3"; done
# glass (the lamp's panes)
for n in 1 2; do
  enc -i impact_glass_medium_00$n.ogg -i impact_glass_heavy_00$((n+2)).ogg \
    -filter_complex "[0]volume=0.9[a];[1]volume=0.8[b];[a][b]amix=inputs=2:normalize=0,alimiter=limit=0.95" "$OUT/glass-break-$n.mp3"; done
# the challenge bell: a big bronze bell, taken down and given a long ring
for n in 0 1; do
  enc -i impact_bell_heavy_00$n.ogg -af "$(pt 0.6),apad=pad_dur=3,aecho=0.8:0.7:180|420|760:0.45|0.3|0.2,lowpass=f=6000,volume=2.2,afade=t=out:st=3.2:d=1.2,alimiter=limit=0.95" -t 4.4 "$OUT/bell-toll-$((n+1)).mp3"; done
# ...and struck in a fight: a shorter clang
for n in 2 3 4; do
  enc -i impact_bell_heavy_00$n.ogg -af "$(pt 0.72),apad=pad_dur=1,aecho=0.7:0.6:140|330:0.35|0.2,volume=2.4,afade=t=out:st=1.2:d=0.6,alimiter=limit=0.95" -t 1.8 "$OUT/bell-strike-$((n-1)).mp3"; done
# pickups: coin and treasure; a glass jar
enc -i handle_coins.ogg -af "volume=1.2,alimiter=limit=0.95" "$OUT/coins-1.mp3"
enc -i handle_coins_2.ogg -af "volume=1.2,alimiter=limit=0.95" "$OUT/coins-2.mp3"
for n in 1 2 3; do enc -i impact_glass_light_00$n.ogg -af "$(pt 0.9),volume=1.1" "$OUT/jar-$n.mp3"; done
# digging on the other side of the rock: picks, dulled and echoing
for n in 0 1 2 3; do enc -i impact_mining_00$n.ogg -af "lowpass=f=1400,apad=pad_dur=0.6,aecho=0.8:0.6:120|260:0.4|0.25,volume=1.6,alimiter=limit=0.95" "$OUT/dig-$((n+1)).mp3"; done
# steps on grass (Gallows Wood)
for n in 0 1 2 3 4; do enc -i footstep_grass_00$n.ogg -af "volume=0.33" "$OUT/grass-step-$((n+1)).mp3"; done
# the grab: a fist closing on cloth
for n in 1 2 3 4; do enc -i cloth_$n.ogg -af "volume=1.3,alimiter=limit=0.95" "$OUT/grab-cloth-$n.mp3"; done
