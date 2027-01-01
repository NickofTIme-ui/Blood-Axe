#!/bin/sh
# ironbound.sh — THE IRONBOUND's own sounds (Nick, 2026-12-31: heavy boots, a subtle chain,
# muffled breathing, metallic armour, restrained pain behind the mask; nothing demonic, nothing
# that grates with several of them about). All from CC0 takes already in the game's kit: Kenney's
# impacts and belt buckles (tools/sfx-gen/kenney-batch1, kenney-metal) and the men's grunts by
# thebardofblasphemy (man-pain-9..13, man-death-4..8), put behind iron: the top cut off, a small
# hollow ring added. The breathing is filtered noise. Writes assets/audio/sfx/iron-*.mp3.
#   sh tools/sfx-gen/ironbound.sh      (needs ffmpeg)
set -e
cd "$(dirname "$0")"
OUT=../../assets/audio/sfx; W=kenney-batch1; M=kenney-metal
end="aresample=44100"
save() { echo "-ac 1 -ar 44100 -c:a libmp3lame -q:a 4 $OUT/$1"; }
ff() { ffmpeg -hide_banner -loglevel error -y "$@"; }
p() { echo "asetrate=44100*$1,aresample=44100"; }
# behind the mask: a man's voice with no top to it, and the iron's hollow answer
mask="highpass=f=110,lowpass=f=950,lowpass=f=1400,aecho=0.8:0.55:9|17:0.45|0.3,equalizer=f=520:t=q:w=2.5:g=5"
i=1; for n in 9 10 11 13; do
  ff -i $OUT/man-pain-$n.mp3 -af "$(p 0.93),$mask,loudnorm=I=-20:TP=-3,$end" $(save iron-pain-$i.mp3); i=$((i+1)); done
i=1; for n in 4 6 7; do
  ff -i $OUT/man-death-$n.mp3 -af "$(p 0.9),$mask,atrim=0:1.5,afade=t=out:st=0.9:d=0.6,loudnorm=I=-20:TP=-3,$end" $(save iron-death-$i.mp3); i=$((i+1)); done
# a boot coming down, and the broken chain at his wrist stirring after it
i=1; for t in "000 cloth_belt 000 1.35" "001 cloth_belt_2 002 1.5" "003 cloth_belt 003 1.45" "004 cloth_belt_2 001 1.6"; do
  set -- $t
  ff -i $W/impact_wood_heavy_$1.ogg -i $W/$2.ogg -i $M/imp_Metal_light_$3.ogg -filter_complex \
    "[0]$(p 0.62),lowpass=f=420,volume=1.6[b];[1]$(p $4),highpass=f=1500,adelay=45|45,volume=0.5[c];[2]$(p 1.9),highpass=f=2200,atrim=0:0.12,adelay=70|70,volume=0.10[d];[b][c][d]amix=inputs=3:normalize=0,atrim=0:0.5,afade=t=out:st=0.3:d=0.2,loudnorm=I=-22:TP=-3,$end" $(save iron-step-$i.mp3); i=$((i+1)); done
# struck: a dull plate, not a bell
i=1; for t in "000 0.95" "002 0.88" "004 1.02"; do
  set -- $t
  ff -i $M/imp_Metal_heavy_$1.ogg -af "$(p $2),lowpass=f=3200,atrim=0:0.4,afade=t=out:st=0.08:d=0.3,loudnorm=I=-20:TP=-3,$end" $(save iron-plate-$i.mp3); i=$((i+1)); done
# one slow breath: in, a catch, out, inside a small iron box
i=1; for t in "0.75 1.05 480" "0.85 1.2 430"; do
  set -- $t
  ff -filter_complex "anoisesrc=d=$1:c=pink:a=0.5:r=44100:s=$((i*7)),bandpass=f=900:w=700,afade=t=in:d=0.45,afade=t=out:st=0.55:d=0.2,volume=0.55[i];anoisesrc=d=$2:c=pink:a=0.6:r=44100:s=$((i*11)),bandpass=f=$3:w=420,afade=t=in:d=0.12,afade=t=out:st=0.3:d=0.75,adelay=980|980[o];[i][o]amix=inputs=2:normalize=0,lowpass=f=1300,aecho=0.8:0.6:8|15:0.5|0.35,loudnorm=I=-24:TP=-4,$end" $(save iron-breath-$i.mp3); i=$((i+1)); done
