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
      if(scene.textures.exists('lvl-ascent-scene_strip_0')||!scene.textures.exists(key))continue;
      blendedFloor(scene,key,x0-120,x1+120,top,h,180);
    }
    if(!scene.textures.exists('lvl-ascent-scene_strip_0'))roadApron(scene,stage.data.width);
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
    if(scene.textures.exists(bridge))scene.add.image(4940-APRON,225,softBridgeEnds(scene,bridge)).setOrigin(0).setDisplaySize(720+APRON*2,440).setDepth(DEPTH.floor+4.3);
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
// (Nick, 2026-12-04: "how can these transition better"; 2026-12-25: broken up inside its own
// last 60 px it was still nearly a straight line). Its paving now runs on past the bridge's own
// ends, APRON px out over solid ground, thinning from whole paving to a few last flags trodden
// into the dirt, and the road's brown is walked well in over the deck. The deck over the gorge
// (5000-5600), the front coping and the piers stay whole.
const APRON=130;
function softBridgeEnds(scene,key) {
  const out=key+'-soft-ends',T=scene.textures;
  if(T.exists(out))return out;
  const img=T.get(key).getSourceImage(),iw=img.width,H=img.height;
  const k=iw/720,pad=Math.round(APRON*k),W=iw+pad*2; // (px of paint to one of the 720 drawn)
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const cope=Math.round(H*.535),blend=Math.round(H*.03); // (the coping's top)
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,pad,0);
  // (past each end, more of the deck's own paving, from its middle, laid in softly over the cut
  // flags at the end; not the end turned over, which made little roofs of them)
  const lap=Math.round(34*k),sw=pad+lap,y0=Math.round(H*.28),sh=cope-y0,strip=document.createElement('canvas');strip.width=sw;strip.height=sh;
  const st=strip.getContext('2d');
  for(const side of[0,1]){
    st.globalCompositeOperation='copy';st.drawImage(img,side?150*k:iw-150*k-sw,y0,sw,sh,0,0,sw,sh);
    st.globalCompositeOperation='destination-in';
    const across=st.createLinearGradient(side?0:sw,0,side?lap:pad,0);across.addColorStop(0,'transparent');across.addColorStop(1,'#000');st.fillStyle=across;st.fillRect(0,0,sw,sh);
    const down=st.createLinearGradient(0,0,0,sh*.12);down.addColorStop(0,'transparent');down.addColorStop(1,'#000');st.fillStyle=down;st.fillRect(0,0,sw,sh);
    ctx.drawImage(strip,side?pad+iw-lap:0,y0);
  }
  const d=ctx.getImageData(0,0,W,H),px=d.data;
  // clumpy value noise, so whole cobbles go rather than a fine dither
  const cell=22,gw=Math.ceil(W/cell)+2,gh=Math.ceil(H/cell)+2;let seed=9173;
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const grid=Array.from({length:gw*gh},rnd);
  const noise=(x,y)=>{const gx=x/cell,gy=y/cell,ix=gx|0,iy=gy|0,fx=gx-ix,fy=gy-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const G=(u,v)=>grid[(v%gh)*gw+(u%gw)],a=G(ix,iy),b=G(ix+1,iy),e=G(ix,iy+1),f=G(ix+1,iy+1);
    return a+(b-a)*sx+(e-a+(f-e-b+a)*sx)*sy;};
  const whole=pad+58*k,mud=pad+230*k; // (from here in: whole paving; no more road dirt on it)
  for(let y=0;y<cope+blend;y++){
    const rowW=y<cope?1:1-(y-cope)/blend; // (eased off into the coping)
    for(const side of[0,1])for(let i=0;i<mud;i++){
      const x=side?W-1-i:i,o=(y*W+x)*4;if(!px[o+3])continue;
      const n=noise(x*.8,y*1.6)*.7+noise(x*2.7+511,y*2.7+97)*.3,far=noise(x*.17+300*side,y*.3+40); // (far: the paving reaches out in tongues)
      // the road's own brown over the grey stone, light and dark of it kept
      const m=Math.min(1,Math.pow(1-i/mud,1.2)*(.75+n*.6))*rowW,L=(px[o]*.3+px[o+1]*.59+px[o+2]*.11)/74;
      const stone=Math.max(px[o],px[o+1],px[o+2])-Math.min(px[o],px[o+1],px[o+2])<16; // (a flag, not the mud between)
      px[o]+=(94*L-px[o])*m;px[o+1]+=(72*L-px[o+1])*m;px[o+2]+=(56*L-px[o+2])*m;
      if(i>=whole)continue;
      const v=i/whole+(n-.5)*.7+(far-.5)*.75;
      const keep=Math.max(0,Math.min(1,(v-(stone?.3:.52))/.2));
      const rim=y<y0+sh*.12?Math.max(0,Math.min(1,(i-pad-(n*18)*k)/(16*k))):1; // (the rubble above the laid-on paving ends of itself)
      px[o+3]=Math.round(px[o+3]*(1-rowW*(1-keep*rim)));
    }
  }
  ctx.putImageData(d,0,0);
  T.addCanvas(out,c);
  return out;
}
