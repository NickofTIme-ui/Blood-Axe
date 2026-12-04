// Level 4's route dressing follows the collision geometry and each section's role.
import {SETTINGS} from '../config/settings.js';
import {DEPTH} from './depths.js';
import {blendedFloor,roadApron} from './AscentFinish.js';
export class AscentRouteView {
  constructor(scene,stage) {
    this.scene=scene;this.stage=stage;this.retreat=[];
    const top=SETTINGS.world.floorTop-50,h=SETTINGS.height-top+40;
    for(const [x0,x1,name] of [[3000,4500,'refuge_floor'],[6200,9000,'siege_floor']]) {
      const key=`lvl-ascent-tile-${name}`;
      if(scene.textures.exists('lvl-ascent-scene_road')||!scene.textures.exists(key))continue;
      blendedFloor(scene,key,x0-120,x1+120,top,h,180);
    }
    if(!scene.textures.exists('lvl-ascent-scene_road'))roadApron(scene,stage.data.width);
    const back=scene.add.graphics().setDepth(DEPTH.floor-0.7);
    // The opening is a ruined road checkpoint, not another wilderness camp.
    const timber='lvl-ascent-surf-plank';
    if(scene.textures.exists(timber)) {
      for(let x=995;x<1370;x+=32){const ht=42+(x%5)*4;scene.add.tileSprite(x,232-ht,10,ht,timber).setOrigin(0).setTileScale(.12,.12).setTint(0x7b8076).setDepth(DEPTH.floor-.7);}
      scene.add.tileSprite(995,210,378,6,timber).setOrigin(0).setTileScale(.12,.12).setTint(0x8c9286).setDepth(DEPTH.floor-.69).setRotation(-.01);
    }
    // Timber props up the refuge mouth; its protected floor remains clear.
    // The painted overhang supplies its own structural timbers.
    // One constructed stone arch and one continuous deck, anchored into both banks.
    const bridge='lvl-ascent-causeway';
    if(scene.textures.exists(bridge))scene.add.image(4940,225,softBridgeEnds(scene,bridge)).setOrigin(0).setDisplaySize(720,440).setDepth(DEPTH.floor+4.3);
    // Small route cairns mark the real road, with rubble outside the combat lane.
    for(const x of[420,1460,3040,4580,6260,9070]){back.fillStyle(0x434b50,1).fillEllipse(x,236,40,12);back.fillStyle(0x727a7d,1).fillEllipse(x+3,227,27,11);back.fillStyle(0x939b98,1).fillEllipse(x,220,16,9);}
    const sheet=scene.registry.get('enemySprites')?.grunt;
    if(sheet)for(let i=0;i<5;i++){
      const img=scene.add.image(9140+i*96,180+i%2*15,'enemy-grunt-walk','f0').setOrigin(sheet.ax/sheet.fw,sheet.ay/sheet.fh).setScale(0.32/sheet.res).setTint(0x77828a).setDepth(DEPTH.floor-0.8).setVisible(false);
      this.retreat.push({img,start:9140+i*96,offset:i*17});
    }
  }
  update() {
    const t=this.stage.world.frame;
    for(const r of this.retreat){const show=this.stage.index===6;r.img.setVisible(show);if(!show)continue;const u=(t+r.offset)%440;r.img.setPosition(r.start+u*0.65,180+r.offset%2*15).setFrame(`f${Math.floor((t+r.offset)/7)%8}`).setAlpha(u>360?(440-u)/80:0.75);}
  }
}

// The bridge's deck ran out to a ruled vertical cut where it met the dirt road at both ends
// (Nick, 2026-12-04: "how can these transition better"). Its paving now breaks up into loose
// stones over its last stretch on solid ground (4940-5000 and 5600-5660, never over the
// gorge), so the road runs on into the cobbles. The front coping and piers stay whole.
function softBridgeEnds(scene,key) {
  const out=key+'-soft-ends',T=scene.textures;
  if(T.exists(out))return out;
  const img=T.get(key).getSourceImage(),W=img.width,H=img.height;
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
  const d=ctx.getImageData(0,0,W,H),px=d.data;
  const span=Math.round(W*60/720),cope=Math.round(H*.535),blend=Math.round(H*.03); // (60 of the 720 drawn; the coping's top)
  // clumpy value noise, so whole cobbles go rather than a fine dither
  const cell=22,gw=Math.ceil(W/cell)+2,gh=Math.ceil(H/cell)+2;let seed=9173;
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const grid=Array.from({length:gw*gh},rnd);
  const noise=(x,y)=>{const gx=x/cell,gy=y/cell,ix=gx|0,iy=gy|0,fx=gx-ix,fy=gy-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const G=(u,v)=>grid[(v%gh)*gw+(u%gw)],a=G(ix,iy),b=G(ix+1,iy),e=G(ix,iy+1),f=G(ix+1,iy+1);
    return a+(b-a)*sx+(e-a+(f-e-b+a)*sx)*sy;};
  const fine=(x,y)=>noise(x*2.7+511,y*2.7+97);
  for(let y=0;y<Math.min(H,cope+blend);y++){
    const rowW=y<cope?1:1-(y-cope)/blend; // (eased off into the coping)
    for(const side of[0,1])for(let i=0;i<span*1.8;i++){
      const x=side?W-1-i:i,o=(y*W+x)*4;if(!px[o+3])continue;
      const t=Math.min(1,i/span); // 0 at the cut, 1 where the paving is whole
      const n=noise(x,y)*.65+fine(x,y)*.35;
      // road mud trodden onto the last cobbles, thinning out along the deck
      const m=Math.pow(1-i/(span*1.8),1.4)*(.35+n*.5)*rowW;
      px[o]+= (92-px[o])*m; px[o+1]+=(76-px[o+1])*m; px[o+2]+=(60-px[o+2])*m;
      if(i>=span)continue;
      const v=t*1.15+(n-.5)*1.4-.1;
      const keep=Math.max(0,Math.min(1,(v-.25)/.3));
      px[o+3]=Math.round(px[o+3]*(1-rowW*(1-keep)));
    }
  }
  ctx.putImageData(d,0,0);
  T.addCanvas(out,c);
  return out;
}
