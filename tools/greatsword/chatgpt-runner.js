window.__st=window.__st||{};
window.__run=async()=>{
 const sl=ms=>new Promise(r=>setTimeout(r,ms));
 const busy=()=>!!document.querySelector('[data-testid="stop-button"]')||/Running command|Finishing up|Thinking/.test((document.querySelector('main')||document.body).innerText.slice(-600));
 for(const k of window.__q){
  if(window.__st[k]==='done') continue;
  try{
   window.__st[k]='start';
   for(let tries=0;tries<5;tries++){const nc=[...document.querySelectorAll('button,a')].find(e=>(e.getAttribute('aria-label')||e.innerText||'').trim()==='New chat'); if(nc) nc.click(); await sl(3500); if(location.pathname==='/'&&![...document.querySelectorAll('main img')].length) break;}
   if(location.pathname!=='/') throw 'nonew';
   const seen=new Set([...document.querySelectorAll('main img')].map(x=>x.src));
   const i=await new Promise((r,j)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>r(im);im.onerror=j;im.src='https://raw.githubusercontent.com/NickofTIme-ui/Blood-Axe/claude/project-thread-9rx1ir/art/greatsword/s3-in/'+k+'.png?v=1'});
   const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);
   const b=await new Promise(r=>c.toBlob(r,'image/png'));
   const ins=[...document.querySelectorAll('input[type=file]')].filter(x=>(x.accept||'').includes('image')&&x.multiple);const t=ins[ins.length-1];
   const dt=new DataTransfer();dt.items.add(new File([b],'frame.png',{type:'image/png'}));t.files=dt.files;t.dispatchEvent(new Event('change',{bubbles:true}));
   await sl(7000);
   const ed=document.querySelector('[contenteditable="true"]');ed.focus();document.execCommand('insertText',false,localStorage.getItem('__gsP3'));
   await sl(1500);
   const sb=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='Send'); if(!sb) throw 'nosend'; sb.click();
   window.__st[k]='sent'; await sl(4000); if(location.pathname==='/') await sl(3000); window.__st[k]='sent '+location.pathname; await sl(26000);
   let ok=false, idle=0;
   for(let n=0;n<80;n++){
     if(busy()) idle=0; else idle++;
     const ims=[...document.querySelectorAll('main img')].filter(x=>!seen.has(x.src)&&(x.alt||'').startsWith('Generated image')&&x.naturalWidth>900&&Math.abs(x.naturalWidth-x.naturalHeight)<60);
     if(ims.length&&idle>=3){const im=ims[ims.length-1];const bb=await (await fetch(im.src)).blob();const a=document.createElement('a');a.href=URL.createObjectURL(bb);a.download='s3b-'+k+'.png';document.body.appendChild(a);a.click();a.remove();ok=true;break}
     await sl(5000)}
   window.__st[k]=ok?'done':'timeout';
  }catch(e){window.__st[k]='err:'+e}
 }
 window.__st.__finished=true;
};
window.__run(); 'started '+window.__q.length
