#!/bin/sh
# crusher-v2.sh — the Ore Crusher's second set of sounds (Nick, 2026-12-27: "The sounds are bad
# too hes a rusty metal huge enemy"). Everything is mixed from Kenney's CC0 packs ("Impact
# Sounds", "RPG Audio", "Sci-Fi Sounds"; tools/sfx-gen/kenney-crusher/, licence
# assets/audio/sfx/kenney-LICENSE.txt) pitched right down so the machine sounds huge, with the
# steam made from filtered noise. Writes assets/audio/sfx/crusher-*.mp3:
#   crusher-hit-1..3    struck: a thick rusted plate booming, a hollow hull, grit rattling
#   crusher-creak-1..2  rolling: the rusted frame groaning under its own weight
#   crusher-chug-1..2   rolling: a piston's steam chuff and thump
#   crusher-hiss-1      the charge building: steam pressure rising to a shriek, frame straining
#   crusher-charge-1    the charge let go: a blast of steam and the engine roaring off
#   crusher-raise-1     the bucket hauled up: the boom groaning, a ratchet catching
#   crusher-slam-1..2   the bucket smashed down: iron on rock, a deep boom, stones
#   crusher-grind-1     the drum shoved out spinning: iron teeth screaming on stone
#   crusher-wreck-1..2  wrecked: the frame tearing, the boiler bursting, plates falling
# Needs ffmpeg.   sh tools/sfx-gen/crusher-v2.sh
set -e
cd "$(dirname "$0")/kenney-crusher"
OUT=../../../assets/audio/sfx
mix() { # mix <out> <filter> <inputs...>   (cut to $LEN s with a fade, per sound below)
  out=$1; filt="$2,atrim=0:$LEN,afade=t=out:st=$(printf "%.2f" $(echo "$LEN*0.7" | bc -l)):d=$(printf "%.2f" $(echo "$LEN*0.3" | bc -l))"; shift 2
  args=""; for f in "$@"; do args="$args -i $f"; done
  ffmpeg -hide_banner -loglevel error -y $args -filter_complex "$filt,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=44100,silenceremove=stop_periods=-1:stop_duration=0.35:stop_threshold=-55dB" -ac 1 -c:a libmp3lame -q:a 3 "$OUT/$out"
}
d() { echo "adelay=$1|$1"; }                       # delay, ms
p() { echo "asetrate=44100*$1,aresample=44100"; }  # pitch + speed
noise() { echo "anoisesrc=d=$1:c=$2:a=0.6:r=44100"; }
hull="aecho=0.8:0.55:38|83:0.4|0.22"                # inside a big iron box
rust="aecho=0.7:0.4:11|19:0.3|0.2"                  # a short metallic flutter (loose rusted plates)

# --- struck
LEN=1.3 mix crusher-hit-1.mp3 "[0]aformat=channel_layouts=mono,$(p 0.58)[a];[1]aformat=channel_layouts=mono,volume=0.35,$(p 0.45),lowpass=f=1800[b];[2]aformat=channel_layouts=mono,volume=0.4,$(p 0.7),$(d 25)[c];[3]aformat=channel_layouts=mono,volume=0.22,$(p 0.6),$(d 90)[e];[a][b][c][e]amix=inputs=4:normalize=0,$rust,$hull" impact_plate_heavy_000.ogg impact_bell_heavy_002.ogg impact_metal_heavy_001.ogg creak_3.ogg
LEN=1.3 mix crusher-hit-2.mp3 "[0]aformat=channel_layouts=mono,$(p 0.55)[a];[1]aformat=channel_layouts=mono,volume=0.3,$(p 0.42),lowpass=f=1600[b];[2]aformat=channel_layouts=mono,volume=0.45,$(p 0.68),$(d 15)[c];[3]aformat=channel_layouts=mono,volume=0.3,$(p 0.8),$(d 60)[e];[a][b][c][e]amix=inputs=4:normalize=0,$rust,$hull" impact_plate_heavy_002.ogg impact_bell_heavy_000.ogg impact_metal_heavy_003.ogg impact_metal_light_001.ogg
LEN=1.3 mix crusher-hit-3.mp3 "[0]aformat=channel_layouts=mono,$(p 0.6)[a];[1]aformat=channel_layouts=mono,volume=0.32,$(p 0.4),lowpass=f=1500[b];[2]aformat=channel_layouts=mono,volume=0.5,$(p 0.62),$(d 20)[c];[3]aformat=channel_layouts=mono,volume=0.2,$(p 0.55),$(d 110)[e];[a][b][c][e]amix=inputs=4:normalize=0,$rust,$hull" impact_plate_heavy_004.ogg impact_bell_heavy_001.ogg impact_mining_002.ogg creak_1.ogg

# --- rolling
LEN=1.6 mix crusher-creak-1.mp3 "[0]aformat=channel_layouts=mono,$(p 0.42),lowpass=f=2600,highpass=f=70[a];[1]aformat=channel_layouts=mono,volume=0.25,$(p 0.6),$(d 380)[b];[a][b]amix=inputs=2:normalize=0,$rust,$hull" creak_2.ogg impact_metal_light_002.ogg
LEN=1.6 mix crusher-creak-2.mp3 "[0]aformat=channel_layouts=mono,$(p 0.38),lowpass=f=2400,highpass=f=70[a];[1]aformat=channel_layouts=mono,volume=0.6,$(p 0.5),lowpass=f=2400,$(d 300)[b];[a][b]amix=inputs=2:normalize=0,$rust,$hull" creak_1.ogg creak_3.ogg
chuff() { echo "$(noise $1 pink),highpass=f=700,lowpass=f=6000,afade=t=in:d=0.01,afade=t=out:st=0.02:d=$2"; }
LEN=0.7 mix crusher-chug-1.mp3 "[0]aformat=channel_layouts=mono,volume=0.9,$(p 0.45),lowpass=f=500[a];$(chuff 0.3 0.26),volume=0.5[s];[1]aformat=channel_layouts=mono,volume=0.18,$(p 0.7),$(d 40)[c];[a][s][c]amix=inputs=3:normalize=0,$hull" impact_mining_000.ogg metal_click.ogg
LEN=0.7 mix crusher-chug-2.mp3 "[0]aformat=channel_layouts=mono,volume=0.9,$(p 0.42),lowpass=f=450[a];$(chuff 0.34 0.3),volume=0.5[s];[1]aformat=channel_layouts=mono,volume=0.18,$(p 0.6),$(d 30)[c];[a][s][c]amix=inputs=3:normalize=0,$hull" impact_mining_003.ogg metal_latch.ogg

# --- the steam charge: pressure building (1.7 s), then let go
LEN=1.9 mix crusher-hiss-1.mp3 "$(noise 1.8 pink),highpass=f=1200,lowpass=f=9000,afade=t=in:d=1.5:curve=exp,afade=t=out:st=1.65:d=0.12[s];aevalsrc='0.10*sin(2*PI*(500*t+260*t*t)+3*sin(2*PI*7*t))*min(1\,t/1.2)':d=1.8:s=44100,afade=t=out:st=1.65:d=0.12[w];[0]aformat=channel_layouts=mono,atrim=0:1.8,volume=0.7,$(p 0.5),lowpass=f=1400,afade=t=in:d=0.6[e];[1]aformat=channel_layouts=mono,volume=0.8,$(p 0.36),lowpass=f=2400,$(d 250)[c];[2]aformat=channel_layouts=mono,volume=0.7,$(p 0.4),lowpass=f=2400,$(d 950)[c2];[s][w][e][c][c2]amix=inputs=5:normalize=0,$hull" engine_circular_000.ogg creak_2.ogg creak_1.ogg
LEN=1.8 mix crusher-charge-1.mp3 "$(noise 1.6 white),highpass=f=900,lowpass=f=8000,afade=t=in:d=0.02,afade=t=out:st=0.15:d=1.3[s];[0]aformat=channel_layouts=mono,atrim=0:1.6,volume=0.8,$(p 0.7),afade=t=out:st=0.4:d=1.1[t];[1]aformat=channel_layouts=mono,volume=0.7,$(p 0.7)[b];[2]aformat=channel_layouts=mono,atrim=0:1.8,volume=0.9,$(p 0.75),afade=t=in:d=0.1,afade=t=out:st=0.8:d=1.0[e];[s][t][b][e]amix=inputs=4:normalize=0,$hull" thruster_fire_000.ogg low_frequency_explosion_001.ogg space_engine_low_000.ogg

# --- the bucket
LEN=1.5 mix crusher-raise-1.mp3 "[0]aformat=channel_layouts=mono,$(p 0.4),lowpass=f=2200[a];[1]aformat=channel_layouts=mono,volume=0.5,$(p 0.55),$(d 180)[b];[1]aformat=channel_layouts=mono,volume=0.45,$(p 0.5),$(d 420)[b2];[2]aformat=channel_layouts=mono,volume=0.6,$(p 0.55),$(d 820)[c];[a][b][b2][c]amix=inputs=4:normalize=0,$rust,$hull" creak_2.ogg metal_click.ogg metal_latch.ogg
LEN=2.0 mix crusher-slam-1.mp3 "[0]aformat=channel_layouts=mono,$(p 0.45)[a];[1]aformat=channel_layouts=mono,$(p 0.55)[b];[2]aformat=channel_layouts=mono,volume=0.9[c];[3]aformat=channel_layouts=mono,volume=0.7,$(p 0.7),$(d 30)[e];[4]aformat=channel_layouts=mono,volume=0.35,$(p 0.9),$(d 240)[f];[5]aformat=channel_layouts=mono,volume=0.3,$(p 1.1),$(d 420)[g];[a][b][c][e][f][g]amix=inputs=6:normalize=0,$hull" impact_plate_heavy_001.ogg impact_mining_001.ogg low_frequency_explosion_000.ogg explosion_crunch_000.ogg impact_mining_004.ogg impact_metal_light_000.ogg
LEN=2.0 mix crusher-slam-2.mp3 "[0]aformat=channel_layouts=mono,$(p 0.42)[a];[1]aformat=channel_layouts=mono,$(p 0.5)[b];[2]aformat=channel_layouts=mono,volume=0.9,$(p 0.9)[c];[3]aformat=channel_layouts=mono,volume=0.7,$(p 0.65),$(d 25)[e];[4]aformat=channel_layouts=mono,volume=0.35,$(p 0.85),$(d 200)[f];[5]aformat=channel_layouts=mono,volume=0.3,$(p 1.2),$(d 380)[g];[a][b][c][e][f][g]amix=inputs=6:normalize=0,$hull" impact_plate_heavy_003.ogg impact_mining_002.ogg low_frequency_explosion_000.ogg explosion_crunch_002.ogg impact_mining_000.ogg impact_metal_light_002.ogg

# --- the drum
LEN=1.3 mix crusher-grind-1.mp3 "[0]aformat=channel_layouts=mono,atrim=0:1.1,volume=0.8,$(p 0.6),tremolo=f=22:d=0.6,afade=t=in:d=0.08,afade=t=out:st=0.7:d=0.4[e];$(noise 1.1 white),bandpass=f=3200:w=1800,tremolo=f=31:d=0.8,volume=0.5,afade=t=in:d=0.05,afade=t=out:st=0.6:d=0.5[n];[1]aformat=channel_layouts=mono,volume=0.5,$(p 0.6),$(d 120)[a];[2]aformat=channel_layouts=mono,volume=0.4,$(p 0.7),$(d 380)[b];[e][n][a][b]amix=inputs=4:normalize=0,$rust,$hull" engine_circular_001.ogg impact_mining_003.ogg impact_metal_heavy_000.ogg

# --- wrecked: the frame groans and tears, the boiler bursts, plates and bolts rain off
LEN=3.0 mix crusher-wreck-1.mp3 "[0]aformat=channel_layouts=mono,$(p 0.32),lowpass=f=2000[g];[1]aformat=channel_layouts=mono,$(p 0.7),$(d 300)[x];[2]aformat=channel_layouts=mono,$(d 300)[l];$(noise 1.6 white),highpass=f=1000,afade=t=in:d=0.02,afade=t=out:st=0.2:d=1.4,volume=0.5,$(d 330)[s];[3]aformat=channel_layouts=mono,volume=0.8,$(p 0.5),$(d 700)[a];[4]aformat=channel_layouts=mono,volume=0.6,$(p 0.6),$(d 1050)[b];[5]aformat=channel_layouts=mono,volume=0.35,$(p 0.9),$(d 900)[c];[6]aformat=channel_layouts=mono,volume=0.3,$(p 1.15),$(d 1300)[e];[g][x][l][s][a][b][c][e]amix=inputs=8:normalize=0,$hull" creak_2.ogg explosion_crunch_003.ogg low_frequency_explosion_000.ogg impact_plate_heavy_000.ogg impact_plate_heavy_004.ogg impact_metal_light_001.ogg impact_metal_heavy_004.ogg
LEN=3.0 mix crusher-wreck-2.mp3 "[0]aformat=channel_layouts=mono,$(p 0.3),lowpass=f=1800[g];[1]aformat=channel_layouts=mono,$(p 0.65),$(d 260)[x];[2]aformat=channel_layouts=mono,$(d 260)[l];$(noise 1.8 white),highpass=f=1000,afade=t=in:d=0.02,afade=t=out:st=0.2:d=1.6,volume=0.5,$(d 290)[s];[3]aformat=channel_layouts=mono,volume=0.8,$(p 0.48),$(d 640)[a];[4]aformat=channel_layouts=mono,volume=0.6,$(p 0.55),$(d 980)[b];[5]aformat=channel_layouts=mono,volume=0.35,$(p 1.0),$(d 820)[c];[6]aformat=channel_layouts=mono,volume=0.3,$(p 1.2),$(d 1200)[e];[g][x][l][s][a][b][c][e]amix=inputs=8:normalize=0,$hull" creak_1.ogg explosion_crunch_004.ogg low_frequency_explosion_000.ogg impact_plate_heavy_002.ogg impact_plate_heavy_003.ogg impact_metal_light_000.ogg impact_metal_heavy_002.ogg
echo done
