import assert from 'node:assert/strict';
import { Gore } from '../src/effects/Gore.js';
const made=[];
const scene={add:{image(...args){const img={args};for(const n of ['setTint','setScale','setDisplaySize','setRotation','setFlipX'])img[n]=(...v)=>{img[n+'Args']=v;return img;};made.push(img);return img;}}};
const gore={scene,drops:[],bloodArt:true,shapeDrop:Gore.prototype.shapeDrop};
Gore.prototype.spawn.call(gore,{x:0,z:400,h:60,vx:600,vz:0,vh:40,tint:0x880000,scale:1});
assert.equal(made[0].args[2],'blood-ink-sheet');assert.equal(made[0].args[3],'ink-drop','Fast blood is the painted teardrop');
{const [w,h]=made[0].setDisplaySizeArgs;assert.ok(w/h>=2.4&&w/h<=4.4,'A fast drop keeps the teardrop\'s own shape (never squashed into a rod)');}
assert.ok(made[0].setFlipXArgs[0],'The round head leads, the tail trails');
Gore.prototype.spawn.call(gore,{x:0,z:400,h:60,vx:0,vz:0,vh:40,tint:0xffffff,scale:1,decal:false});
assert.equal(made[1].args[2],'dot','Sparks must remain sparks');
Gore.prototype.spawn.call(gore,{x:0,z:400,h:60,vx:40,vz:0,vh:40,tint:0x880000,scale:1});
assert.equal(made[2].args[3],'ink-bead');
{const [w,h]=made[2].setDisplaySizeArgs;assert.ok(w/h>=1.1&&w/h<=2.2&&h<=12,'Slow drops are small round beads');}
assert.ok(Object.getOwnPropertyDescriptor(Gore.prototype,'amount').get.call({level:2})>1.5);
console.log('Blood art checks passed: painted droplets at their own shape, increased full gore, unaffected sparks.');
