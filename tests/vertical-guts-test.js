import assert from 'node:assert/strict';
import {Gore} from '../src/effects/Gore.js';
for(const type of ['halfV','halfH']){
const bits=[],ropes=[],bursts=[],upper={},lower={};
const gore={scene:{cuts:{split:()=>({upper,lower}),launch(){},attachSplit(){}}},dismemberer:{bits(...x){bits.push(x)},rope(...x){ropes.push(x)}},amount:2.7,burst(...x){bursts.push(x)},chunkKill:()=>false}; // (the halves: only if the picture can't be torn to chunks)
const view={sheet:{},sprite:{visible:true,scaleX:1},f:{x:100,z:350,h:0,facing:1,stats:{body:{h:90,w:40},look:{skin:0x998877}}},hideAll(){}};
assert(Gore.prototype.cutSprite.call(gore,type,view,{dir:1,move:{cut:'chop'}}));
assert.equal(bits.length,type==='halfV'?1:0);assert.equal(ropes.length,type==='halfV'?2:0,'a gut rope trails each half');
if(type==='halfV'){assert.deepEqual(bits[0][3],['organ','gut']);assert.equal(bits[0][4],2);assert.equal(ropes[0][2].chunk,upper);assert.equal(ropes[0][2].copies,1);assert(ropes[0][2].lenU<=45);}
assert.equal(bursts.length,1);assert.equal(bursts[0][4],162,'Blood spray unchanged');
}
console.log('Vertical splits spill painted organs and a short gut rope from each half; other cuts and blood unchanged.');
import {Dismember} from '../src/effects/Dismember.js';
let shardKinds;
Dismember.prototype.shards.call({bits(x,y,z,kinds){shardKinds=kinds;}},0,0,300,[0xff0000],12);
assert.deepEqual(shardKinds,['skullBit','bone','meat2'],'Skull debris uses painted shapes instead of square pixels');
const goreSource=(await import('node:fs')).readFileSync('src/effects/Gore.js','utf8');
assert(!goreSource.includes("texture: 'px'"),'Kill and maim debris no longer emits solid squares');

// Cut through (2026-12-06, Nick: "chunks that have physics", not long clean slices):
// halfH / limbs tear into chunks when the cutter can; the rope hangs off a chunk.
// halfV does NOT (Nick 2026-12-27: wants to see him split down the middle): two halves.
for(const type of ['halfH','limbs']){
const bits=[],ropes=[],chunked=[];let split=0,hidden=0;
const parts=[{x:100,z:350,h:40},{x:110,z:350,h:60},{x:90,z:350,h:10}];
const gore={scene:{cuts:{split:()=>{split++;return{upper:{},lower:{}};},chunk:(v,t,d)=>{chunked.push([t,d]);return parts;},launch(){},attachSplit(){}}},
  dismemberer:{bits(...x){bits.push(x)},rope(...x){ropes.push(x)}},amount:1,burst(){},mist(){},chunkKill:Gore.prototype.chunkKill};
const view={sheet:{},sprite:{visible:true,scaleX:1},f:{x:100,z:350,h:0,facing:1,stats:{body:{h:90,w:40},look:{skin:0x998877}}},hideAll(){hidden++;}};
assert(Gore.prototype.cutSprite.call(gore,type,view,{dir:-1,move:{cut:'slash'}}));
assert.equal(split,0,`${type}: no two-half slice`);assert.deepEqual(chunked,[[type,-1]]);assert.equal(hidden,1);assert(view.cutAway);
assert.equal(ropes.length,type==='limbs'?0:1);if(ropes.length)assert(parts.includes(ropes[0][2].chunk),'rope hangs off a chunk');
}
console.log('Cut-through kills tear into chunks with physics (no two-half slices).');
{
let split=0,chunked=0;
const gore={scene:{cuts:{split:()=>{split++;return{upper:{},lower:{}};},chunk:()=>{chunked++;return[{}];},launch(){},attachSplit(){}}},
  dismemberer:{bits(){},rope(){}},amount:1,burst(){},mist(){},chunkKill:Gore.prototype.chunkKill};
const view={sheet:{},sprite:{visible:true,scaleX:1},f:{x:100,z:350,h:0,facing:1,stats:{body:{h:90,w:40},look:{skin:0x998877}}},hideAll(){}};
assert(Gore.prototype.cutSprite.call(gore,'halfV',view,{dir:1,move:{cut:'chop'}}));
assert.equal(split,1,'head to groin: two halves');assert.equal(chunked,0,'head to groin: not torn to chunks');
}
import {cutPlane,tornDistance,cutDistance} from '../src/effects/CutGeometry.js';
{
const plane=cutPlane({cut:'vertical',bounds:{x0:40,x1:120,y0:20,y1:220},ax:80,ay:220,bodyHeight:200});
let off=0;for(let y=20;y<220;y++)off=Math.max(off,Math.abs(tornDistance(plane,80,y,1)-cutDistance(plane,80,y)));
assert(off>2&&off<6,`torn line wanders 2-6px off the rule (${off.toFixed(2)})`);
assert.equal(tornDistance(plane,80,100,1),tornDistance(plane,80,100,1),'same tear for both halves');
}
console.log('Head-to-groin split stays two halves along a torn line.');
