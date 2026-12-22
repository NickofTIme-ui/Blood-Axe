window.G=(()=>{
const RAW='https://raw.githubusercontent.com/NickofTIme-ui/Blood-Axe/main/';
const load=p=>new Promise((r,j)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>j('img '+p);i.src=(window.__base||RAW)+p});
const D=Math.PI/180;
const cap=(c,pts,w,col)=>{for(const[lw,s]of[[w+4,'#111'],[w,col]]){c.lineCap=c.lineJoin='round';c.strokeStyle=s;c.lineWidth=lw;c.beginPath();c.moveTo(...pts[0]);pts.slice(1).forEach(p=>c.lineTo(...p));c.stroke()}};
const knee=(h,a,l1,l2)=>{const dx=a[0]-h[0],dy=a[1]-h[1],d=Math.min(Math.hypot(dx,dy),l1+l2-.3),b=Math.atan2(dy,dx),k=Math.acos((l1*l1+d*d-l2*l2)/(2*l1*d));return[h[0]+l1*Math.cos(b-k),h[1]+l1*Math.sin(b-k)]};
// ankle path of a natural walk, phase t of its own cycle, ST = px travelled per cycle
const ip=(K,t)=>{t=((t%1)+1)%1;for(let i=0;i<K.length-1;i++)if(t<=K[i+1][0]){const u=(t-K[i][0])/(K[i+1][0]-K[i][0]),s=u*u*(3-2*u);return K[i].map((v,j)=>v+(K[i+1][j]-v)*(j?s:u))}};
function foot(t,ST){t=((t%1)+1)%1;const F0=ST*.27;
 const pit=ip([[0,-20],[.08,0],[.34,0],[.5,28],[.62,52],[.78,12],[.9,-12],[1,-20]],t)[1];
 let x,lift;
 if(t<.62){x=F0-ST*t;lift=0}else{const u=(t-.62)/.38,x1=F0-ST*.62,s=u*u*(3-2*u);x=x1+(F0-x1)*s;lift=Math.sin(Math.PI*Math.min(1,u*1.05))*13}
 return{x,lift,pit}}
function leg(c,hip,t,o,col){const f=foot(t,o.ST),g=o.ground-f.lift,p=f.pit*D; // foot: heel, ball; pivot on heel (toe up) or ball (toe down)
 const FL=34,AH=17;let ball,heel;
 if(f.pit<=0){heel=[hip[0]+o.ox+f.x-9,g-5];ball=[heel[0]+FL*Math.cos(p),heel[1]+FL*Math.sin(p)]}
 else{ball=[hip[0]+o.ox+f.x-9+FL,g-5];heel=[ball[0]-FL*Math.cos(p),ball[1]-FL*Math.sin(p)]}
 const an=[heel[0]+9*Math.cos(p)+AH*Math.sin(p),heel[1]+9*Math.sin(p)-AH*Math.cos(p)];
 const k=knee(hip,an,o.l1,o.l2);cap(c,[hip,k],27,col);cap(c,[k,an],20,col);cap(c,[an,heel,ball],11,col);return{an,k}}
async function walk(o){const im=await load(o.src);const cs=[];
 for(const k of o.poses){const t=k/12,c=document.createElement('canvas');c.width=696;c.height=600;const x=c.getContext('2d');
  const bob=5*Math.cos((t-.06)*4*Math.PI);const hip=[352,342+bob];
  const near='#d9b27a',far='#5b4636';
  leg(x,[hip[0]+3,hip[1]],t+.5,o,far);
  const b=document.createElement('canvas');b.width=696;b.height=600;const y=b.getContext('2d');
  const[fi,fx,fy]=o.torso[k];y.drawImage(im,fi%4*696,Math.floor(fi/4)*600,696,600,fx,fy+bob,696,600);
  y.globalCompositeOperation='destination-out';y.beginPath();o.cut.forEach(([px,py],i)=>y[i?'lineTo':'moveTo'](px,py+bob));y.fill();if(fi==2)y.clearRect(390,335+bob,120,60);
  if(k==2||k==10){y.beginPath();[[325,316],[343,316],[338,345],[331,367],[306,367],[311,340]].forEach(([px,py],i)=>y[i?'lineTo':'moveTo'](px,py+bob));y.fill();cap(x,[[372,300+bob],[384,328+bob],[398,352+bob]],15,far)}
  leg(x,hip,t,o,near);x.drawImage(b,0,0);cs.push(c)}
 return sheet(cs,o.crop)}
function sheet(cs,[X,Y,S],n=2,W=1254){const s=document.createElement('canvas');s.width=W;s.height=W*Math.ceil(cs.length/n)/n;const c=s.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,s.width,s.height);c.imageSmoothingQuality='high';const w=W/n;cs.forEach((m,i)=>c.drawImage(m,X,Y,S,S,i%n*w,Math.floor(i/n)*w,w,w));return s}
// swing mannequins: joints in 696x600 frame px, blade [guard x,y,angle]
async function swing(o){const sw=await load('art/greatsword/master-sword-hd.png');const cs=[];
 for(const p of o.poses){const c=document.createElement('canvas');c.width=696;c.height=600;const x=c.getContext('2d');const N='#d9b27a',F='#5b4636';
  cap(x,p.fl,25,F);cap(x,p.fa,19,F);
  x.fillStyle='#b01818';x.beginPath();p.cape.forEach((q,i)=>x[i?'lineTo':'moveTo'](...q));x.fill();
  cap(x,p.torso,56,'#9a8468');cap(x,p.nl,27,N);
  const h=p.head;x.fillStyle='#111';x.beginPath();x.arc(h[0],h[1],23,0,7);x.fill();x.fillStyle='#e8c9a0';x.beginPath();x.arc(h[0],h[1],21,0,7);x.fill();x.fillStyle='#111';x.beginPath();x.arc(h[0]+10*Math.cos(h[2]*D),h[1]+10*Math.sin(h[2]*D),3,0,7);x.fill();
  const[gx,gy,a]=p.blade;x.save();x.translate(gx,gy);x.rotate(a*D);const s=205/176;x.scale(s,s*1.3);x.drawImage(sw,-71,-38);x.restore();
  cap(x,p.na,20,N);cs.push(c)}
 return sheet(cs,o.crop)}
async function refs(L){const cs=[];for(const[f,i,cols]of L){const im=await load(f),c=document.createElement('canvas');c.width=696;c.height=600;c.getContext('2d').drawImage(im,i%cols*696,Math.floor(i/cols)*600,696,600,0,0,696,600);cs.push(c)}return sheet(cs,[88,0,520])}
return{walk,swing,refs,load,sheet}})();
window.HD='assets/sprites/heroes-hd/';
window.W=(poses,key='ulricOath')=>G.walk({src:HD+`rurik-${key}-walk8.png`,poses,ST:206,ground:462,ox:0,l1:52,l2:49,crop:[215,125,350],
 cut:[[332,352],[345,340],[388,342],[398,374],[490,380],[490,480],[215,480],[215,425],[275,405]],
 torso:{0:[0,0,0],1:[0,0,0],2:[2,0,0],3:[2,0,0],4:[2,0,0],5:[4,0,0],6:[4,0,0],7:[4,0,0],8:[4,0,0],9:[2,0,0],10:[2,0,0],11:[0,0,0]}});
window.S=()=>G.swing({crop:[110,0,560],poses:[
 // up-forward, elbows bent, hips starting to drop
 {torso:[[345,250],[338,325]],head:[372,212,10],na:[[352,243],[392,222],[402,184]],fa:[[362,245],[408,226],[410,176]],blade:[412,166,-48],nl:[[332,340],[292,392],[262,440],[258,456],[292,456]],fl:[[350,340],[405,382],[408,440],[404,456],[440,456]],cape:[[330,232],[240,300],[200,380],[262,352],[290,390],[325,320]]},
 // level, weight falling onto the front foot
 {torso:[[362,266],[342,338]],head:[396,234,25],na:[[368,262],[402,296],[440,286]],fa:[[380,262],[416,290],[452,284]],blade:[462,284,6],nl:[[334,350],[288,398],[250,444],[246,456],[280,456]],fl:[[354,350],[412,378],[416,440],[412,456],[448,456]],cape:[[345,248],[250,270],[195,320],[262,330],[270,372],[330,332]]},
 // impact: deep lunge, blade cleaved into the floor in front of him
 {torso:[[388,300],[342,356]],head:[428,284,45],na:[[392,298],[420,340],[452,350]],fa:[[402,300],[436,336],[462,344]],blade:[466,356,50],nl:[[334,366],[280,404],[232,446],[228,456],[262,456]],fl:[[356,366],[420,374],[426,438],[422,456],[458,456]],cape:[[368,280],[280,230],[210,240],[250,280],[225,320],[325,345]]},
 // rising cut's follow: torso ripped upright, blade up and in front
 {torso:[[340,240],[346,322]],head:[362,198,-15],na:[[346,238],[384,252],[398,220]],fa:[[356,240],[398,252],[408,214]],blade:[412,206,-60],nl:[[338,338],[310,394],[284,440],[290,452],[312,458]],fl:[[354,338],[392,390],[396,440],[392,456],[428,456]],cape:[[328,226],[262,300],[232,400],[280,378],[305,410],[325,320]]}]});
window.Q=()=>G.swing({crop:[60,0,560],poses:[
 // loaded: blade laid back over the rear shoulder, hips coiled, weight on the back leg
 {torso:[[326,254],[336,330]],head:[350,212,5],na:[[330,248],[322,286],[300,244]],fa:[[342,250],[336,272],[308,236]],blade:[296,232,-148],nl:[[330,345],[284,384],[262,440],[258,456],[292,456]],fl:[[346,345],[394,388],[408,440],[404,456],[440,456]],cape:[[312,240],[250,320],[215,400],[262,380],[285,405],[322,325]]},
 // raised: both fists over his head, about to come straight down
 {torso:[[338,256],[338,330]],head:[362,218,5],na:[[340,248],[372,222],[348,190]],fa:[[354,252],[388,220],[356,184]],blade:[344,184,-112],nl:[[332,345],[290,390],[266,440],[262,456],[296,456]],fl:[[350,345],[398,384],[408,440],[404,456],[440,456]],cape:[[318,240],[262,320],[222,404],[270,384],[295,410],[326,326]]},
 // dragged low behind him: twisted back, blade trailing along the floor
 {torso:[[340,270],[338,342]],head:[366,232,15],na:[[336,264],[308,304],[290,338]],fa:[[352,268],[326,310],[300,340]],blade:[280,350,158],nl:[[332,354],[282,392],[258,442],[254,456],[288,456]],fl:[[350,354],[402,384],[412,440],[408,456],[444,456]],cape:[[322,250],[246,280],[196,330],[250,340],[262,380],[322,336]]},
 // low in front: the blade drawn back up out of the floor, body rising behind it
 {torso:[[352,264],[338,340]],head:[384,232,20],na:[[356,260],[378,304],[404,326]],fa:[[368,262],[396,302],[416,322]],blade:[424,334,34],nl:[[332,350],[286,394],[258,442],[254,456],[288,456]],fl:[[350,350],[402,380],[412,440],[408,456],[444,456]],cape:[[334,246],[252,300],[208,370],[260,360],[282,396],[326,332]]}]});
