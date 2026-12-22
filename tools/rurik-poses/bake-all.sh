#!/bin/bash
# Bakes Rurik's four pose sheets (combo and walk, both swords) from art/rurik-poses/.
cd "$(dirname "$0")/../.."
A=art/rurik-poses; H=assets/sprites/heroes-hd; R=$H/rurik-ulricOath-idleHD.png; T=tools/rurik-poses
D="--dip 1,4,2,0,0,0,1,4,2,0,0,0"; C=@175,25,455
python3 $T/match-blade.py
python3 $T/glove-hand.py $A/gs-walk-a.png $A/gs-walk-a-m.png
python3 $T/glove-hand.py $A/steel-walk-a-m.png $A/steel-walk-a-m.png
python3 $T/bake-grid.py $H/rurik-ulricOath-swingV4.png 4 $R $A/gs-swing-a.png@60,0,560 $A/gs-swing-b.png@110,0,560 &
python3 $T/bake-grid.py $H/rurik-ulric-swingV4.png 4 $R $A/steel-swing-a.png@60,0,560 $A/steel-swing-b.png@110,0,560 &
python3 $T/bake-grid.py $H/rurik-ulricOath-walk12.png 4 $R $D $A/gs-walk-a-m.png$C $A/gs-walk-b.png$C $A/gs-walk-c.png$C &
python3 $T/bake-grid.py $H/rurik-ulric-walk12.png 4 $R $D $A/steel-walk-a-m.png$C $A/steel-walk-b-m.png$C $A/steel-walk-c-m.png$C &
wait
python3 tools/greatsword/fire/bake-blade-fire.py --only swingV4,walk12
