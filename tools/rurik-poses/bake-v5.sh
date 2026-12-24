# Cuts Graveoath's V5 swing, writes its table, bakes its fire. Run from the repo root.
set -e
python3 tools/rurik-poses/bake-poses.py assets/sprites/heroes-hd/rurik-ulricOath-swingV5.png 5 $(python3 -c "
import json
for p in json.load(open('art/rurik-poses/v5/lines.json')): print(str(p['key'])+'@'+','.join(map(str,p['crop'])))")
python3 tools/rurik-poses/build-v5-data.py
python3 -I tools/greatsword/fire/bake-blade-fire.py --only swingV5
