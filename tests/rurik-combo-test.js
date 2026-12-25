import assert from 'node:assert/strict';
import { BladeTrail,bladeWorldPoint } from '../src/view/BladeTrail.js';
import { CHARACTERS } from '../src/data/characters.js';
for(const face of [-1,1])for(const rotation of [-.3,0,.3]){
 const s={x:200,y:300,originX:.5,originY:.95,frame:{width:300,height:240},scaleX:.7*face,scaleY:.8,rotation};
 const p={x:220,y:60},a=bladeWorldPoint(s,p),x=70*.7*face,y=(60-228)*.8;
 assert.ok(Math.abs(a.x-(200+x*Math.cos(rotation)-y*Math.sin(rotation)))<1e-9);
 assert.ok(Math.abs(a.y-(300+x*Math.sin(rotation)+y*Math.cos(rotation)))<1e-9);
}
const moves=CHARACTERS.warrior.moves;
assert.deepEqual(['light1','light2','light3'].map(k=>[moves[k].startup,moves[k].active,moves[k].recovery,moves[k].hitstop]),[[8,3,14,7],[8,3,15,8],[12,6,22,13]]);
assert.deepEqual(moves.light1.chains.map(c=>[c.next,c.from,c.to]),[['light2',12,25],['heavy',12,25]]);
assert.deepEqual(moves.light2.chains.map(c=>[c.next,c.from,c.to]),[['light3',12,26],['launcher',12,26]]);
const trail=new BladeTrail(),fills=[],lines=[];
const g={fillStyle(){},fillPoints(p){fills.push(p);},lineStyle(){},lineBetween(...p){lines.push(p);}};
const sprite={x:0,y:0,originX:0,originY:0,frame:{width:300,height:240},scaleX:1,scaleY:1,rotation:0};
const fighter={state:'light1',fsm:{enterCount:1},facing:1,stats:{},move:moves.light1};
trail.draw(g,sprite,{hilt:{x:10,y:30},tip:{x:-50,y:30}},fighter,moves.light1.startup);
assert.equal(lines.length,0,'No active smear before the hit starts');
trail.draw(g,sprite,{hilt:{x:10,y:30},tip:{x:80,y:30}},fighter,moves.light1.startup+1);
assert.deepEqual(lines.at(-1).slice(2),[80,30],'Bright edge must finish on the actual sword tip');
assert.ok(fills.length>0);
fighter.fsm.enterCount++;trail.draw(g,sprite,{hilt:{x:10,y:30},tip:{x:80,y:30}},fighter,1);
assert.equal(trail.history.length,1,'A fresh swing cannot inherit a stray smear');
// the painted smear (view/PaintedSmear.js): the band's edge rides the blade tip, the inside toward the hilt
const { arcPath, bladePath } = await import('../src/view/PaintedSmear.js');
trail.draw(g,sprite,{hilt:{x:10,y:30},tip:{x:80,y:30}},fighter,moves.light1.startup);assert.equal(trail.path.length,1,'the blade path from the last wind-up frame is kept for the painted smear');
const bp=bladePath([{hilt:{x:0,y:0},tip:{x:0,y:-100}},{hilt:{x:0,y:0},tip:{x:100,y:0}}]);
const mid=bp(0.5);
assert.ok(Math.abs(Math.hypot(mid.x,mid.y)-100)<1e-6&&mid.x>0&&mid.y<0,'between two poses the tip swings round the hilt, not across the chord');
assert.ok(Math.abs(bp(1).x-100)<1e-6&&Math.abs(mid.ix+mid.x/100)<1e-6,'head on the tip, inner side toward the hilt');
const ap=arcPath({px:0,py:0,r:80,tail:-90,head:0,facing:-1,T:60});
assert.ok(ap(1).x<0&&Math.abs(ap(1).y)<1e-9,'mirrored when he faces left');
// heavier swings than the old flicks: a longer wind-up on every combo cut and the cleave
for(const [k,min] of [['light1',8],['light2',8],['light3',12],['heavy',20]])assert.ok(moves[k].startup>=min,`${k} wind-up ${moves[k].startup}`);
console.log('Rurik combo: preserved attack/chain timing and blade-locked trails, mirrored and rotated.');
