# Cuts the V5 swing for both swords, writes their tables, bakes Graveoath's fire. Run from the repo root.
set -e
for s in v5:ulricOath v5-steel:ulric; do
  d=${s%%:*}
  python3 tools/rurik-poses/bake-poses.py $d assets/sprites/heroes-hd/rurik-${s##*:}-swingV5.png 5 $(python3 -c "
import json
for p in json.load(open('art/rurik-poses/$d/lines.json')): print(str(p['key'])+'@'+','.join(map(str,p['crop'])))") &
done
wait
# the starter sword's ready stance, on the 696x600 canvas his stance sheets use
python3 tools/rurik-poses/bake-poses.py v5-steel /tmp/idle.png 1 idle@124,-42,520
python3 -c "from PIL import Image; Image.open('/tmp/idle.png').crop((32, 40, 728, 640)).save('assets/sprites/heroes-hd/rurik-ulric-idleHD.png')"
python3 tools/rurik-poses/build-v5-data.py
python3 -I tools/greatsword/fire/bake-blade-fire.py --only swingV5
