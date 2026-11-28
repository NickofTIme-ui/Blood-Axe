#!/bin/sh
# crusher-kenney.sh — the Ore Crusher's own sounds (Nick, 2026-11-28: "they also needed metal
# clanking sound when getting hit and sounds for dying"; until now the machine grunted and
# screamed with a man's voice). Mixes Kenney's CC0 "Impact Sounds" metal samples
# (tools/sfx-gen/kenney-metal/, licence assets/audio/sfx/kenney-LICENSE.txt) into
# assets/audio/sfx/crusher-clank-{1,2,3,4}.mp3 (struck: a big iron hull ringing) and
# crusher-wreck-{1,2}.mp3 (wrecked: iron crashing down, bits raining off it, the boiler
# venting). Needs ffmpeg.
#   sh tools/sfx-gen/crusher-kenney.sh
set -e
cd "$(dirname "$0")/kenney-metal"
OUT=../../../assets/audio/sfx
mix() { # mix <out> <filter> <inputs...>
  out=$1; filt=$2; shift 2
  args=""; for f in "$@"; do args="$args -i $f"; done
  ffmpeg -hide_banner -loglevel error -y $args -filter_complex "$filt,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100,silenceremove=stop_periods=-1:stop_duration=0.3:stop_threshold=-55dB" -ac 1 -c:a libmp3lame -q:a 3 "$OUT/$out"
}
d() { echo "adelay=$1|$1"; } # (delay in ms, both channels)
p() { echo "asetrate=44100*$1,aresample=44100"; } # (pitch/speed)
# the hull ringing: a heavy strike pitched down (a great iron plate), a lighter ring on top,
# a short hollow echo inside the hull
ring="aecho=0.8:0.6:45|90:0.35|0.2"
mix crusher-clank-1.mp3 "[0]$(p 0.72)[a];[1]volume=0.55,$(p 0.85)[b];[a][b]amix=inputs=2:normalize=0,$ring" imp_Metal_heavy_000.ogg imp_Metal_light_001.ogg
mix crusher-clank-2.mp3 "[0]$(p 0.68)[a];[1]volume=0.5,$(p 0.8),$(d 15)[b];[a][b]amix=inputs=2:normalize=0,$ring" imp_Metal_heavy_001.ogg imp_Metal_light_003.ogg
mix crusher-clank-3.mp3 "[0]$(p 0.75)[a];[1]volume=0.55,$(p 0.9)[b];[a][b]amix=inputs=2:normalize=0,$ring" imp_Metal_heavy_003.ogg imp_Metal_light_000.ogg
mix crusher-clank-4.mp3 "[0]$(p 0.7)[a];[1]volume=0.5,$(p 0.82),$(d 10)[b];[a][b]amix=inputs=2:normalize=0,$ring" imp_Metal_heavy_004.ogg imp_Metal_light_004.ogg
# the wreck: a deep crunch (the Rogue's mine blast, Kenney, slowed right down), the hull
# crashing over in three heavy strikes, plates and bolts clattering off, and the boiler's
# steam venting (filtered noise) as it all settles
steam() { echo "anoisesrc=d=$1:c=pink:a=0.5:r=44100,highpass=f=1800,lowpass=f=7000,afade=t=in:d=0.08,afade=t=out:st=$2:d=$3"; }
mix crusher-wreck-1.mp3 "[0]volume=0.6,$(p 0.55),lowpass=f=2500[a];[1]$(p 0.6),$(d 60)[b];[2]$(p 0.55),$(d 330)[c];[3]volume=0.9,$(p 0.5),$(d 640)[e];[4]volume=0.45,$(p 0.9),$(d 470)[f];[5]volume=0.4,$(p 1.05),$(d 780)[g];[6]volume=0.35,$(p 0.95),$(d 980)[h];$(steam 1.9 0.9 1.0),volume=0.22,$(d 520)[s];[a][b][c][e][f][g][h][s]amix=inputs=8:normalize=0,aecho=0.8:0.5:70|140:0.3|0.15" ../../../assets/audio/sfx/mine-blast.wav imp_Metal_heavy_001.ogg imp_Metal_heavy_000.ogg imp_Metal_heavy_003.ogg imp_Metal_light_002.ogg imp_Metal_light_003.ogg imp_Metal_light_001.ogg
mix crusher-wreck-2.mp3 "[0]volume=0.6,$(p 0.5),lowpass=f=2200[a];[1]$(p 0.58),$(d 40)[b];[2]$(p 0.62),$(d 280)[c];[3]volume=0.9,$(p 0.52),$(d 560)[e];[4]volume=0.45,$(p 1.0),$(d 420)[f];[5]volume=0.4,$(p 0.9),$(d 700)[g];[6]volume=0.35,$(p 1.1),$(d 900)[h];$(steam 2.1 1.0 1.1),volume=0.22,$(d 450)[s];[a][b][c][e][f][g][h][s]amix=inputs=8:normalize=0,aecho=0.8:0.5:70|140:0.3|0.15" ../../../assets/audio/sfx/mine-blast.wav imp_Metal_heavy_004.ogg imp_Metal_heavy_002.ogg imp_Metal_heavy_001.ogg imp_Metal_light_000.ogg imp_Metal_light_004.ogg imp_Metal_light_002.ogg
