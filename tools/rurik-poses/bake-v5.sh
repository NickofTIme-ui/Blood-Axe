# Cuts the V5 swing for both swords, writes their tables, bakes Graveoath's fire. Run from the repo root.
set -e
for s in v5:ulricOath v5-steel:ulric; do
  d=${s%%:*}
  python3 tools/rurik-poses/bake-poses.py $d assets/sprites/heroes-hd/rurik-${s##*:}-swingV5.png 5 $(python3 -c "
import json
for p in json.load(open('art/rurik-poses/$d/lines.json')): print(str(p['key'])+'@'+','.join(map(str,p['crop'])))") &
done
wait
python3 tools/rurik-poses/build-v5-data.py
python3 -I tools/greatsword/fire/bake-blade-fire.py --only swingV5
