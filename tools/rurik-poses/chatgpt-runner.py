# Prints the script that paints a set of pose guides in ChatGPT: paste it into a chatgpt.com page,
# then call __run(['crouch', ...]) (one new chat per pose; pictures land in Downloads as
# rk-<tag>-<pose>.png; progress in __st).
#   python3 tools/rurik-poses/chatgpt-runner.py <v5-air|v5-air-steel> <pushed commit> <image 2, from art/rurik-poses/> <its name in the prompt>
# Every guide goes up under its own file name: ChatGPT looks files up by name in its library, and
# with one name for all it painted another chat's pose, or another man.
import json, sys
d, sha, look, name = sys.argv[1:5]
text = open(f'art/rurik-poses/{d}/prompt.txt').read()
text = text[text.index('EDIT THE'):]; head, poses = text.split('THIS POSE:\n')
N = dict(l.split(': ', 1) for l in poses.strip().split('\n'))
B = f'https://raw.githubusercontent.com/NickofTIme-ui/Blood-Axe/{sha}/art/rurik-poses/'
print('window.__P=' + json.dumps(head + 'THIS POSE:') + ';window.__N=' + json.dumps(N) + ';window.__st={};' + '''
const sl=ms=>new Promise(r=>setTimeout(r,ms)),vis=e=>e.offsetWidth>0;
const load=async(u,n)=>{const i=await new Promise((r,j)=>{const m=new Image();m.crossOrigin='anonymous';m.onload=()=>r(m);m.onerror=j;m.src=u});const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return new File([await new Promise(r=>c.toBlob(r,'image/png'))],n,{type:'image/png'})};
const gen=()=>[...document.querySelectorAll('main img')].filter(x=>vis(x)&&(x.alt||'').startsWith('Generated image')&&x.naturalWidth>900);
const busy=()=>[...document.querySelectorAll('[data-testid="stop-button"]')].some(vis);
window.__run=async(q,tag='')=>{__st.fin=0;for(const k of q){try{__st[k]='start';
for(let i=0;i<5&&!(location.pathname==='/'&&!gen().length);i++){const nc=[...document.querySelectorAll('button,a')].find(e=>/^New chat/.test((e.getAttribute('aria-label')||e.innerText||'').trim())&&vis(e));if(nc)nc.click();await sl(4000)}
if(location.pathname!=='/')throw 'nonew';
const old=new Set(gen().map(x=>x.src)),dt=new DataTransfer();const nm1='pose-%TAG%-'+k+'-'+Date.now().toString(36)+'.png';dt.items.add(await load('%GUIDE%'+k+'.png',nm1));dt.items.add(await load('%LOOK%','%NAME%'));
const t=[...document.querySelectorAll('input[type=file]')].filter(x=>(x.accept||'').includes('image')&&x.multiple).pop();t.files=dt.files;t.dispatchEvent(new Event('change',{bubbles:true}));await sl(9000);
const ed=[...document.querySelectorAll('[contenteditable="true"]')].find(vis);ed.focus();document.execCommand('insertText',false,__P.replaceAll('image1-pose.png',nm1)+' Use only the two files attached to THIS message ('+nm1+' and %NAME%), never a file with a similar name from the library or another chat. '+__N[k]);await sl(2000);
const n=[...document.querySelectorAll('form img')].filter(vis).length;if(n<2)throw 'imgs'+n;
const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='Send'&&vis(x)&&!x.disabled);if(!b)throw 'nosend';b.click();await sl(8000);__st[k]='sent '+location.pathname;await sl(30000);
let idle=0,ok=0;for(let i=0;i<150;i++){idle=busy()?0:idle+1;const g=gen().filter(x=>!old.has(x.src));if(g.length&&idle>=4){const a=document.createElement('a');a.href=URL.createObjectURL(await(await fetch(g.pop().src)).blob());a.download='rk-%TAG%-'+k+tag+'.png';document.body.appendChild(a);a.click();a.remove();ok=1;break}if(!g.length&&idle>=25)break;await sl(4000)}
__st[k]=(ok?'done ':'noimg ')+location.pathname}catch(e){__st[k]='err '+e}}__st.fin=1};'ready '''.replace('%GUIDE%', f'{B}{d}/guide-').replace('%LOOK%', B + look).replace('%NAME%', name).replace('%TAG%', d) + "'")
