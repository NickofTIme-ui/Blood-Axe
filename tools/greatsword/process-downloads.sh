#!/bin/bash
# copy staged downloads and register each new frame
cd /tmp/sw
mkdir -p /home/user/Blood-Axe/art/greatsword/s3-out
for f in /mnt/user-data/uploads/Downloads/s3b-*.png; do
  b=$(basename "$f" .png); k=${b#s3b-}
  cp "$f" /tmp/sw/s3/dl-$k.png
done
for f in /tmp/sw/s3/dl-*.png; do
  k=$(basename $f .png); k=${k#dl-}
  out=/home/user/Blood-Axe/art/greatsword/s3-out/$k.png
  [ -f $out ] && continue
  read W H X0 Y0 SZ <<< $(python3 -c "import json;d=json.load(open('/home/user/Blood-Axe/art/greatsword/s3-in/plan.json'))['$k'];print(*d['size'],*d['crop'])")
  python3 -I proc_gen.py s3_$k 0 $f $W $H $X0 $Y0 $SZ /tmp/sw/s3/${k}_orig.png && cp /tmp/sw/s3_${k}_new_0.png $out && echo "ok $k"
done
