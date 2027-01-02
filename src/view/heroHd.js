import {HERO_HD} from '../data/heroHdAssets.js';
import {ANIM_OVERRIDES} from '../data/spriteStrips.js';
import {HERO_ANIMS} from '../data/heroStrips.js';
import {GRAB_SHEETS} from '../data/grabArt.js';
import {VEXA_SHEETS} from '../data/vexaArt.js';
import {THROAT_SHEETS} from '../data/throatArt.js';
import {ORYN_SHEETS} from '../data/orynArt.js';
import {RURIK_COMBO_SHEETS} from '../data/rurikCombo.js';
import {RURIK_IDLE_SHEETS} from '../data/rurikIdle.js';
import {packTexture,MARGIN} from './packedFrames.js';
const CLOTH_ROOM=18; // (Oryn's robe ripples out past its painted edge: effects/MageHover.js)
const SHEETS=[...HERO_HD.sheets,...GRAB_SHEETS,...VEXA_SHEETS,...THROAT_SHEETS,...ORYN_SHEETS,...RURIK_COMBO_SHEETS,...RURIK_IDLE_SHEETS]; // (the grab and throw: data/grabArt.js; Vexa's second set: data/vexaArt.js; Oryn's: data/orynArt.js)

const textureKey=s=>['ulric','ulricOath'].includes(s.key)?`${s.key}-${s.name}`:`hero-${s.key}-${s.name}`;
export function preloadHeroHd(scene){for(const s of SHEETS)if(s.baseFirst==null)scene.load.image(textureKey(s),s.file);}
export function installHeroHd(scene){
 const have={ulric:new Set(),ulricOath:new Set(),mage:new Set(),rogue:new Set()};
 for(const s of SHEETS){
  if(s.baseFirst!=null)continue;const key=textureKey(s);if(!scene.textures.exists(key))continue; // (only some of his strips are in: data/levelPacks.js)
  const tex=packTexture(scene.textures,key,s,s.key==='mage'?CLOTH_ROOM:MARGIN); // (the empty space round every pose cut away)
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);have[s.key].add(s.name);
  if(s.key==='ulric'||s.key==='ulricOath'){
   const meta=scene.cache.json.get(`${s.key}-data`);meta.visualRes=HERO_HD.res;
   (meta.stripOrigin??={})[s.name]=s.originX;(meta.stripOriginY??={})[s.name]=s.originY;
   (meta.stripSwords??={})[s.name]=s.swords;
  }
 }
 for(const key of ['ulric','ulricOath']){const meta=scene.cache.json.get(`${key}-data`);for(const [name,a]of Object.entries(ANIM_OVERRIDES[key]))if((a.needs??[]).every(n=>have[key].has(n)))meta.anims[name]=a;}
 const heroes={};for(const key of ['mage','rogue']){
  if(!have[key].size)continue;
  const anims={};for(const[name,a]of Object.entries(HERO_ANIMS[key]))if((a.needs??[]).every(n=>have[key].has(n)))anims[name]=a;
  if(anims.idleStrip){anims.idle=anims.idleStrip;delete anims.idleStrip;}
  for(const k of Object.keys(anims))if(k.endsWith('Smash')){anims[k.slice(0,-5)]=anims[k];delete anims[k];} // Oryn's warhammer swings (data/heroStrips.js)
  heroes[key]={key:`hero-${key}`,anims,res:2,fw:416,fh:480,ax:208,ay:460};
 }
 return heroes;
}
