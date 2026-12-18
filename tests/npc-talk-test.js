import assert from 'node:assert/strict';
import { Story } from '../src/stage/Story.js';
import { World } from '../src/core/World.js';
import { Controller } from '../src/core/Controller.js';
import { STAGE_VILLAGE } from '../src/data/stageVillage.js';
const world=new World(),controller=new Controller();
const hero={alive:true,x:960,z:296,h:0,controller};
const stage={world,data:STAGE_VILLAGE,opts:{},players:[hero],sections:STAGE_VILLAGE.sections,livingFoes:()=>[],props:[]};
const story=new Story(stage,STAGE_VILLAGE);stage.story=story;
// Isolate the conversation from the staged opening.
story.started=true;for(const b of story.beats)if(b.id!=='mira')b.fired=true;
// Hale the smith no longer waits on the road (Nick, 2026-12-17): he's met at the church
assert(!story.beats.some(b=>b.id==='hale'),'no road talk with Hale');
const hale=story.npc('hale');assert.equal(hale.state,'gathered');assert(hale.x>8000,'Hale starts at the church');
for(let i=0;i<100;i++)story.update();
assert.equal(story.current,null,'Nobody talks at the road start');
const mira=story.npc('mira');mira.state='free';story.trigger('rescued:mira');story.update();
assert.equal(story.current,null,'Rescue never opens a dialogue automatically');
assert.equal(story.talkBeat(mira)?.id,'mira','Rescued NPC offers a conversation');
hero.x=mira.x;hero.z=mira.z;
for(let i=0;i<5;i++)story.update();
assert.equal(story.current,null,'Walking close never opens dialogue');
assert(story.prompts.some(p=>p.kind==='talk'),'a talk prompt shows near her');
hero.z=mira.z+110;controller.registerPress('padUp');story.update();
assert.equal(story.current,null,'Wrong street depth cannot start conversation');
controller.consume('padUp',99);hero.z=mira.z;controller.registerPress('padUp');story.update();
assert.equal(story.current.beat.id,'mira');assert.equal(story.current.beat.lines.length,1,'one brief box');
assert.equal(STAGE_VILLAGE.story.find(b=>b.id==='mira').lines.length,2,'Runtime edits do not mutate shared level data');
console.log('NPC dialogue checks passed: voluntary interaction, range, one box and optional rescue conversation; Hale off the road.');
