# Codex's poses -> guides in the game's 696x600 frame, with the real Graveoath laid on the blade line
import math
from PIL import Image
R='';U=R+'art/rurik-poses/v5/'  # run from the repo root
S1,S2=[Image.open(U+f'codex-swing-{i}.png').convert('RGB') for i in (1,2)]
M=Image.open(R+'art/greatsword/master-sword3-full.png').convert('RGBA')
print(M.size,M.getbbox())
# sheet, cell box, sole y, guard, tip, scale, body centre x (midway between the boots)
P=[(S2,(50,0,450,440),428,(222,232),(77,135),1.04,222),
(S1,(425,60,860,424),417,(600,182),(430,175),.86,650),
(S2,(930,0,1240,440),428,(1103,184),(959,103),1.04,1110),
(S2,(1380,0,1700,440),428,(1557,168),(1553,8),1.04,1558),
(S2,(40,450,430,870),858,(262,608),(393,496),1.04,196),
(S2,(445,450,880,870),858,(702,682),(872,680),1.04,580),
(S2,(882,450,1330,870),858,(1157,762),(1322,835),1.04,1015),
(S2,(1345,450,1760,870),858,(1545,748),(1723,820),1.04,1470)]
CX,CY,CS=0,-60,696  # crop of the frame a guide shows
LEN=215; G=(405,170) # guard on the master
TIP=(M.getbbox()[2]-2,170)
k=1254/CS
from PIL import ImageDraw
sheet=Image.new('RGB',(4*420,2*420))
for n,(S,box,sole,g,t,s,cx) in enumerate(P):
  c=S.crop(box);z=s*k
  im=Image.new('RGB',(1254,1254),'white')
  ox=(348-CX)*k-(cx-box[0])*z; oy=(462-CY)*k-(sole-box[1])*z
  im.paste(c.resize((round(c.width*z),round(c.height*z)),3),(round(ox),round(oy)))
  q=lambda p:(ox+(p[0]-box[0])*z,oy+(p[1]-box[1])*z)
  a,b=q(g),q(t);ang=math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))
  f=LEN*k/(TIP[0]-G[0])
  blade=M.crop((G[0]-35,0,M.width,M.height));gx=35*f
  blade=blade.resize((round(blade.width*f),round(blade.height*f)),3)
  R2=1300;pad=Image.new('RGBA',(R2*2,R2*2));pad.alpha_composite(blade,(round(R2-gx),round(R2-G[1]*f)))
  pad=pad.rotate(-ang,resample=3)
  im.paste(pad,(round(a[0]-R2),round(a[1]-R2)),pad)
  im.save(f'/tmp/guide{n+1}.png');sheet.paste(im.resize((420,420)),(n%4*420,n//4*420))
sheet.save('/tmp/guides.png')
import json,numpy as np
D=R+'art/rurik-poses/v5/';import os;os.makedirs(D,exist_ok=True);crops=[]
W=520
for n in range(1,9):
  im=Image.open(f'/tmp/guide{n}.png');a=np.asarray(im).min(2)<200;ys,xs=np.nonzero(a)
  cx=(xs.min()+xs.max())/2/k+CX;X=round(cx-W/2);Y=round(478-W)
  if ys.min()/k+CY<Y+8: Y=round(ys.min()/k+CY-10)
  crops.append([X,Y,W]);assert Y+W>=470,(n,Y)
  big=Image.new('RGB',(1700,1254),'white');big.paste(im,(0,0));im=big
  g=im.crop((round((X-CX)*k),round((Y-CY)*k),round((X-CX+W)*k),round((Y-CY+W)*k))).resize((1254,1254),3)
  g.save(D+f'guide{n}.png')
json.dump(crops,open(D+'crops.json','w'));print(crops)
i=Image.open(R+'assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png').convert('RGBA');i=i.crop(i.getbbox());z=1254/W
i=i.resize((round(i.width*z),round(i.height*z)),3)
o=Image.new('RGBA',(1254,1254),'white');o.alpha_composite(i,(150,10));s=M.resize((1150,round(339*1150/1490)),3);o.alpha_composite(s,(50,975));o.convert('RGB').save(D+'look.png')
