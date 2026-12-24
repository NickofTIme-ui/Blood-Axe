// Fixed-step presentation physics for a severed piece's remaining joints.
// No springs across the cut: the two pieces are completely independent.
import { longAxis, tiltOf, FLAT_TILT } from './Physics.js';

export class FleshChain {
  constructor(points){
    this.points=points.map(p=>({...p,px:p.x,py:p.y}));
    this.lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
    this.pose0=points.map(p=>({x:p.x,y:p.y})); // (the pose it was cut in: laid down whole, see layPlan)
    this.asleep=false;this.quiet=0;this.age=0;
  }
  launch(vx,vy,spin=0){
    const pts=this.points,cx=pts.reduce((s,p)=>s+p.x,0)/pts.length,cy=pts.reduce((s,p)=>s+p.y,0)/pts.length;
    const w=Math.max(-3,Math.min(3,spin));
    for(const p of pts){p.px=p.x-(vx-(p.y-cy)*w)/60;p.py=p.y-(vy+(p.x-cx)*w)/60;}
    this.asleep=false;this.quiet=0;this.age=0;this.foot=null;this.felled=0;this.lay=undefined;
  }
  // How much of a fall a point keeps as it strikes the floor (vy px/frame): flails and
  // chains a little; a severed piece (skid set) bounces off a hard landing, lower and
  // lower, and not at all off a soft one.
  rebound(vy){
    if(!this.skid)return .16;
    return Math.max(0,Math.min(1,(vy*60-200)/650))*(this.bounce??.28);
  }
  step(floor,bounds,radius=4){
    if(this.asleep)return;
    this.age=(this.age??0)+1;this.bounced=false;
    const r=i=>Array.isArray(radius)?radius[i]:radius;
    let impact=0;
    let touching=false;
    for(const p of this.points){const vx=(p.x-p.px)*.985,vy=(p.y-p.py)*.985;p.px=p.x;p.py=p.y;p.x+=vx;p.y+=vy+1700/3600;}
    for(let pass=0;pass<10;pass++){
      for(let i=0;i<this.lengths.length;i++){
        const a=this.points[i],b=this.points[i+1],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,e=(d-this.lengths[i])/d*.5;
        a.x+=dx*e;a.y+=dy*e;b.x-=dx*e;b.y-=dy*e;
      }
      // Stop retained joints folding completely through themselves into an
      // accordion. They stay loose, with a finite anatomical bend range.
      for(let i=0;this.limitBend!==false&&i<this.lengths.length-1;i++){
        const a=this.points[i],b=this.points[i+2],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,min=(this.lengths[i]+this.lengths[i+1])*.45;
        if(d<min){const e=(d-min)/d*.5;a.x+=dx*e;a.y+=dy*e;b.x-=dx*e;b.y-=dy*e;}
      }
      for(const [i,p] of this.points.entries()){
        const bottom=floor(p.x)-r(i);
        if(p.y>bottom){
          const vx=p.x-p.px,vy=p.y-p.py;p.y=bottom;
          if(pass===0){impact=Math.max(impact,vy*60);p.px=p.x-vx*(this.skid&&vy*60>200?.82:.68);p.py=p.y+Math.max(0,vy)*this.rebound(vy);if(this.skid&&this.rebound(vy)>0)this.bounced=true;}
        }
        // the room's walls stop a piece flying into them; one already past a wall (the
        // room moved on without it: the heroes walked into the next section) stays put
        if(bounds&&p.px>=bounds.minX+r(i)&&p.px<=bounds.maxX-r(i))p.x=Math.max(bounds.minX+r(i),Math.min(bounds.maxX-r(i),p.x));
      }
      if(this.contacts)touching=this.contacts(this.points,pass)||touching;
    }
    // Bleed away energy after contact; a corpse must settle, not wriggle forever.
    const resting=touching||this.points.every((p,i)=>floor(p.x)-r(i)-p.y<1.5);
    // A severed piece can't stay stood up on its end (legs on their feet, a half on its
    // cut): its weight takes it over the way it leans until it lies along the floor.
    const standing=this.skid&&(this.lay?.t<1||!(this.felled>=Math.PI/2)&&(touching||this.points.some((p,i)=>floor(p.x)-r(i)-p.y<1.5))&&this.standing());
    // (it turns about the foot it stands on, slowly off the vertical and faster as it goes,
    // like a felled post: a nudge alone can't shift a wide cut face or a pair of feet. The
    // foot and the way it falls are chosen once, and it turns a quarter turn at most:
    // turning on whatever end is lowest each time would cartwheel it along the floor.)
    if(standing){
      if(!this.foot){
        const low=this.points.reduce((a,p)=>p.y>a.y?p:a),top=this.points.reduce((a,p)=>p.y<a.y?p:a);
        this.foot=low;this.lean=Math.sign(top.x-low.x)||this.lean||1;this.felled=0;
      }
      if(this.lay){if(this.lay.t<1)this.layDown();if(this.lay.t>=1){this.asleep=true;for(const p of this.points){p.px=p.x;p.py=p.y;}}return impact;}
      const low=this.foot,lean=this.lean;
      this.tip=Math.min(.07,(this.tip??0)+.003);this.felled+=this.tip;
      const c=Math.cos(lean*this.tip),s=Math.sin(lean*this.tip),ox=low.x,oy=low.y;
      for(const p of this.points)for(const [k,j] of [['x','y'],['px','py']]){
        const dx=p[k]-ox,dy=p[j]-oy;p[k]=ox+dx*c-dy*s;p[j]=oy+dx*s+dy*c;
      }
      this.points.forEach((p,i)=>{const bottom=floor(p.x)-r(i);if(p.y>bottom){p.py+=bottom-p.y;p.y=bottom;}}); // (never through the floor)
    }else this.tip=0;
    // (a piece that skids keeps its slide a moment, and a frame it bounced keeps its
    // bounce; once it has been down a while it is calmed as before)
    this.down=resting?(this.down??0)+1:0;
    const calm=this.skid&&this.down<40?.9:.6;
    let speed=0;
    for(const p of this.points){
      if(resting&&!this.bounced&&!standing){p.px=p.x-(p.x-p.px)*calm;p.py=p.y-(p.y-p.py)*.6;}
      speed=Math.max(speed,Math.hypot(p.x-p.px,p.y-p.py));
    }
    this.quiet=resting&&(!standing||this.age>900)&&speed<(this.age>120?.38:.12)?this.quiet+1:0;
    if(this.quiet>24){this.asleep=true;for(const p of this.points){p.px=p.x;p.py=p.y;}}
    return impact;
  }
  // Nick 2026-12-23: halves came to rest propped up, a hunched top half on its head with
  // its cut end up in the air (the guts hanging straight down from it), legs kneeling on
  // a bent knee. Its weight is in its joints, so the floor holds it up on a broad back
  // or a cloak. Once it has landed: if it could lie much flatter, either turned over as
  // it is or straightened back to the pose it was cut in, it slumps down that way.
  //   flat = its outline least tall, and both its ends (the cut, and the head or the
  //   feet) down by the floor
  layPlan(){
    const L=this.lengths,cur=this.points.map(p=>({x:p.x,y:p.y}));
    const angs=pts=>L.map((_,i)=>Math.atan2(pts[i+1].y-pts[i].y,pts[i+1].x-pts[i].x));
    const score=pts=>{
      const o=this.shape(pts);let lo=Infinity,hi=-Infinity;
      for(const q of o){lo=Math.min(lo,q.y);hi=Math.max(hi,q.y);}
      return hi-lo+this.ends(pts).reduce((t,q)=>t+hi-q.y,0);
    };
    const now=score(cur);let best=null,low=now;
    for(const [base,range,cost] of [[angs(cur),90,0],[angs(this.pose0),180,12]]){
      for(let d=-range;d<=range;d+=6){
        const a=d*Math.PI/180,to=base.map(v=>v+a),t=score(this.build(to))+Math.abs(a)*6+cost;
        if(t<low){low=t;best=to;}
      }
    }
    if(!best||now-low<Math.max(10,now*.2))return null;
    const o=this.shape(cur);
    return{from:angs(cur),to:best,t:0,mid:o.reduce((t,q)=>t+q.x,0)/o.length,low:o.reduce((m,q)=>Math.max(m,q.y),-Infinity)};
  }
  // The chain from its segments' angles, laid from 0,0.
  build(angs){
    const pts=[{x:0,y:0}];
    angs.forEach((a,i)=>{const p=pts[i];pts.push({x:p.x+Math.cos(a)*this.lengths[i],y:p.y+Math.sin(a)*this.lengths[i]});});
    return pts;
  }
  // One frame of the slump: each segment turns its shortest way round toward the lying
  // pose, gathering speed as it goes over, kept on the floor where it lay.
  layDown(){
    const L=this.lay;L.t=Math.min(1,L.t+1/26);
    const e=L.t*L.t,turn=v=>Math.atan2(Math.sin(v),Math.cos(v));
    const pts=this.build(L.from.map((a,i)=>a+turn(L.to[i]-a)*e)),o=this.shape(pts);
    const dx=L.mid-o.reduce((t,q)=>t+q.x,0)/o.length,dy=L.low-o.reduce((m,q)=>Math.max(m,q.y),-Infinity);
    this.points.forEach((p,i)=>{p.x=p.px=pts[i].x+dx;p.y=p.py=pts[i].y+dy;});
  }
  // its length is standing off the floor (further from flat than FLAT_TILT), or, for a
  // piece that knows its drawn outline (shape/ends: view/FlexibleCut.js), it has come to
  // rest propped up and could lie much flatter (layPlan)
  standing(){
    if(this.shape){
      if(this.lay===undefined){
        if((this.down??0)<10)return false; // (let it land and skid first)
        this.lay=this.layPlan();
      }
      return !!this.lay;
    }
    const L=longAxis(this.points);
    return L.ratio>1.3&&Math.abs(tiltOf(L.ang))>FLAT_TILT;
  }
}
