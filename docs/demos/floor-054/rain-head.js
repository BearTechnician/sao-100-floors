// MIT · ai_assisted: true · human_reviewed: true
// Rain • New portrait. Reference measurements use the chin as the origin.
// Impression of the artwork at scale; no art pixels are used as geometry.
// Eye and lip apertures have shared boundary loops. Lids and vermilion
// travel towards each other, the irises stay still behind the moving mesh.
import * as T from 'three';
import {gazeReach} from './actor-skin.js';
import {coiffure} from './rain-hair.js';
const {abs,cos,sin,exp,PI,max,min,pow}=Math, tau=PI*2;
const clip=x=>max(0,min(1,x)),bell=(x,w)=>exp(-(x*x)/(w*w));
const C=v=>v?.isColor?v:new T.Color(v);
const mix=(a,b,w)=>a*(1-w)+b*w;
const delta=(p,q)=>[q[0]-p[0],q[1]-p[1],q[2]-p[2]];
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const arch=t=>sin(PI*clip(t));
let enamel;
function jewel(){
 if(enamel)return enamel;
 // Two eyes: different glints in a common light field, iris pigment fixed to the dome.
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256;
 const pen=canvas.getContext('2d');
 function gradient(y,h,stops){
   const g=pen.createLinearGradient(0,y,0,y+h);
   for(const [p,color] of stops)g.addColorStop(p,color);
   return g;
 }
 function oval(x,y,w,h,color,turn=0){
   pen.beginPath();pen.ellipse(x,y,w,h,turn,0,tau);
   pen.fillStyle=color;pen.fill();
 }
 for(const s of [-1,1]){
   pen.save();pen.translate(s===1?576:192,128);pen.scale(6,6);
   pen.fillStyle=gradient(-14,26,[[0,'#845047'],[.24,'#b08175'],[.464,'#ffe2ce'],[.72,'#fff6dc'],[1,'#f7b999']]);
   pen.fillRect(-32,-22,64,44);
   oval(0,-1,12.17,13.14,'#211615');
   oval(0,-1,11.27,12.2,gradient(-12,23,[[0,'#17181a'],[.26,'#0d2825'],[.53,'#215441'],[.71,'#76a250'],[1,'#c9d768']]));
   for(let i=0;i<25;i++){
     const a=(i-12)*.086,r=8.6+sin(i*2.41);
     oval(r*sin(a),r*cos(a)-.52,.23+(i%4)*.026,1.4+.51*cos(i*2.1),i%2?'#fff3755d':'#34562865',-a);
   }
   oval(0,-2.45,5.1,5.69,'#172b22');
   oval(0,-2.1,4.42,4.86,'#0a1716');
   oval(-.7,3.03,2.1,.57,'#76a541',.06);
   oval(3,-6.35,5.5,3.3,'#88cf9922',-.38);
   oval(-4.38,-4.4,2.18,2.34,'#fffdec',.29);
   oval(-6.68,-2.14,.51,.78,'#fffbe8');
   oval(5.52,5.24,1.22,1.16,'#f3ffc5');
   oval(7.53,3.8,.47,.53,'#ffdd6d');
   pen.restore();
 }
 enamel=new T.CanvasTexture(canvas);enamel.colorSpace=T.SRGBColorSpace;
 enamel.anisotropy=4;enamel.name='RainFace';
 return enamel;
}

// y, temple radius, sagittal section, back, side, nose bridge
const profile=[
 [0,3,76,73,74,0],[2.2,11,79,63,72,0],[6,18,81.3,49,61,0],
 [13,31.2,82.3,22,41,0],[22,44,82,-1,19,0],[31,53,81.1,-14,10,0],
 [38,60.7,82.7,-29,9,0],[45,67,83.3,-43,8,0],[51,71,84,-59,8,0],
 [58,74,84.3,-71,7,1.4],[63,76,85.5,-84,6,4.1],[68,78,86,-91,5,10.17],
 [73,80,86.5,-96,4,15.84],[77,81.5,86.7,-99,3,13.8],[84,84,87.2,-101,3,8.9],
 [90,85.2,87.5,-103,3,5.8],[100,86.4,88,-105,2,3.1],[109,87,88.7,-106,2,2],
 [120,87.5,89.4,-107,1,1.1],[131,88,90,-107,0,.54],
 [143,88.5,91,-106,-1,.19],[158,89,90,-105,-2,0],[177,86,85,-102,-3,0],
 [195,79,74,-95,-5,0],[211,67,59,-80,-7,0],[226,44,38,-51,-8,0],[235,1,-5,-9,-7,0]
];
function shape(y){
 let i=1;while(i<profile.length-1&&profile[i][0]<y)i++;
 const a=profile[i-1],b=profile[i];return blend(a,b,clip((y-a[0])/(b[0]-a[0])));
}
function depth(x,y,r=shape(y)){
 const u=abs(x),side=max(0,1-(u/r[1])**2);
 const nasal=r[5]*bell(x,6.95+clip((y-72)/29)*6)+1.45*bell(u-8,4.7)*bell(y-65,4.2);
 return r[4]+(r[2]-r[4])*side**.385+nasal+1.8*bell(x,21)*bell(y-45,7)+
    2.4*bell(u-41,24)*bell(y-85,14)-3.6*bell(u-40,25)*bell(y-110,16)+1.3*bell(u-43,19)*bell(y-128,10);
}
function skin(x,y){
 const u=abs(x);
 return C(0xffd2ae).lerp(C(0xf5784f),.67*bell(u-50,19)*bell(y-87,10))
   .lerp(C(0xfd9856),.28*bell(u-6,15)*bell(y-74,16))
   .lerp(C(0xe28a6a),.55*bell(u-48,27)*bell(y-121,17))
   .lerp(C(0xc35b39),.41*clip((u-57)/31)+.28*clip((y-137)/39))
   .lerp(C(0xef9772),.52*bell(y-32,3)*bell(x,12));
}

export function portrait(add,ball=false){
 const origin=ball?1.456:1.462,unit=.00094;
 function batch(name,morph=false,joint='Head',texture=null){
   const pos=[],rgb=[],uv=[],ib=[],closed=[],happy=[],slide=[];
   function point([x,y,z,color,shut,smile],s=0,t=0,gaze=null){
     const index=pos.length/3;
     pos.push(unit*x,origin+unit*y,unit*z);
     rgb.push(...C(color).toArray());
     if(texture)uv.push(s,t);
     slide.push(...(gaze||[0,0,0]).map(a=>a*unit));
     if(morph)for(const [dst,v] of [[closed,shut],[happy,smile]])dst.push(...(v||[0,0,0]).map(a=>a*unit));
     return index;
   }
   function quad(a,b,c,d,reverse=false){
     if(reverse)[b,d]=[d,b];
     if(a!==b&&b!==c&&c!==a)ib.push(a,b,c);
     if(a!==c&&c!==d&&d!==a)ib.push(a,c,d);
   }
   function done(){
     const g=new T.BufferGeometry(),attr=(a,n=3)=>new T.Float32BufferAttribute(a,n);
     g.setAttribute('position',attr(pos));g.setAttribute('color',attr(rgb));
     if(texture)g.setAttribute('uv',attr(uv,2));
     if(slide.some(Boolean))g.setAttribute('gaze',attr(slide));
     if(morph){g.morphTargetsRelative=true;g.morphAttributes.position=[attr(closed),attr(happy)]}
     g.setIndex(ib);
     add(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:texture}),joint,name);
   }
   return {point,quad,done};
 }
 function grid(n,m,func,name='Face',morph=false,joint='Head',map=null,phase=0){
   const mesh=batch(name,morph,joint,map);
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const u=i/n,v=j/m;
     const k=mesh.point(func(u,v,i,j),u,1-(.09+phase+v*.82));
     if(i&&j)mesh.quad(k-n-2,k-n-1,k,k-1);
   }
   mesh.done();
 }
 const face=batch('Face',true);
 const across=[0,.047,.102,.169,.232,.298,.362,.425,.49,.554,.613,.674,.737,.796,.84,.903,.95,.985,1];
 const X=across.length-1;
 // Apertures remove actual faces. The innermost edge loops share the same
 // control points at the corners, including after simultaneous smile/blink.
 const rows=[];
 for(let j=0;j<profile.length;j++){
   const r=profile[j],y=r[0],row={};rows.push(row);
   for(let i=-X;i<=X;i++){
     const x=r[1]*across[abs(i)]*Math.sign(i);
     if(j>15&&j<19&&abs(i)>2&&abs(i)<14)continue;
     if(j>5&&j<9&&abs(i)<8)continue;
     row[i]={x,y,id:face.point([x,y,depth(x,y,r),skin(x,y)])};
   }
   if(!j)continue;
   for(let i=-X;i<X;i++){
     if(j>15&&j<=19&&((i>=2&&i<14)||(i>=-14&&i< -2)))continue;
     if(j>5&&j<=9&&i>=-8&&i<8)continue;
     face.quad(rows[j-1][i].id,rows[j-1][i+1].id,row[i+1].id,row[i].id);
   }
 }
 // Share the temple vertices with the back of the skull so that there is
 // no unlit seam at the jaw, even when the head turns against the collar.
 let previous;
 for(let j=0;j<profile.length;j++){
   const [y,w,,back,side]=profile[j],arc=[rows[j][X].id];
   for(let i=1;i<11;i++){
     const angle=PI*i/11;
     const shade=C(0xffbe95).lerp(C(0xcd6849),.72*sin(angle));
     arc.push(face.point([w*cos(angle),y,mix(side,back,sin(angle)),shade]));
   }
   arc.push(rows[j][-X].id);
   if(previous)for(let i=0;i<11;i++)face.quad(previous[i],previous[i+1],arc[i+1],arc[i]);
   if(!j||j===profile.length-1){
     const center=face.point([0,y+(j?.3:-.35),side,j?0xc8763c:0xfca477]);
     const rim=[...Array.from({length:2*X},(_,i)=>rows[j][i-X].id),...arc.slice(0,-1)];
     for(let i=0;i<rim.length;i++)face.quad(center,rim[i],rim[(i+1)%rim.length],center,!!j);
   }
   previous=arc;
 }
 // Profile controls for each orbit.
 const orbit=t=>16.1+t*47.7;
 const canthus=t=>102.2+5.55*t;
 const lid=(t,top)=>canthus(t)+(top?11.43:-8.46)*pow(arch(t),top?.71:.642)*(1+.424*(t-.46));
 const seam=t=>canthus(t)-4.55*arch(t);
 const lift=t=>3.16*arch(t);
 const dome=x=>depth(x,109)+1.65+1.45*bell(abs(x)-41,17);
 const shell=(x,y)=>dome(x)-.0057*(y-108)**2;
 const edge=(t,y)=>shell(orbit(t),y)+1.54;
 const close=(t,y)=>[0,seam(t)-y,edge(t,seam(t))-edge(t,y)+.66];
 const joy=t=>[0,lift(t),.21*arch(t)];
 function bridge(side,top,i,last,mid,from){
   const y=mid+(top?1:-1)*(i<2?i:i>last-2?last-i:2);
   const x=from+min(last-4,max(i-2,0));
   return rows[y][x*side];
 }
 for(const s of [-1,1]){
   const eye=batch('Cornea',false,'Head',jewel());
   const line=[];
   for(let j=0;j<=5;j++)for(let i=0;i<=20;i++){
     const t=i/20,x=s*orbit(t),y=mix(lid(t,false)-.9*arch(t),lid(t,true)+4.17*arch(t),j/5);
     const u=(s>0?.75:.25)+(x-s*38.97)/128;
     // The rim stays under the lids while the iris follows the gaze.
     const d=gazeReach/unit*sin(PI*t)**.5;
     const k=eye.point([x,y,shell(x,y),0xffffff],u,.5+(y-106.5)*6/256,[d,0,(shell(x+d,y)-shell(x-d,y))/2]);
     if(i&&j)eye.quad(k-22,k-21,k,k-1,s===-1);
   }
   eye.done();
   for(const top of [false,true]){
     const sign=top?1:-1,ring=[];
     for(let j=0;j<=5;j++)for(let i=0;i<=16;i++){
       const outer=bridge(s,top,i,16,17,2);
       const t=i/16,x=s*orbit(t),y=lid(t,top),z=edge(t,y);
       let k;
       if(j===5)k=outer.id;
       else if((i===0||i===16)&&top)k=line[2*j+Number(i===16)];
       else{
         const f=[0,.105,.25,.5,.76][j],xx=mix(x,outer.x,f),yy=mix(y,outer.y,f);
         const protrude=[0,.38,.14,-.12,-.1][j];
         const zz=depth(xx,yy)+(1-f)*(z-depth(x,y))+protrude;
         const c=skin(xx,yy).lerp(C(top?0xa34c37:0xd76147),[.78,.36,.09,.014,0][j]*pow(arch(t),.4));
         const b=close(t,y).map((d,a)=>(1-f)*(d+(a===2?.53*arch(t):0)));
         k=face.point([xx,yy,zz,c,b,joy(t).map(d=>d*(1-f))]);
         if(i===0||i===16)line[2*j+Number(i===16)]=k;
       }
       ring.push(k);
       if(i&&j){const n=ring.length-1;face.quad(ring[n-18],ring[n-17],ring[n],ring[n-1],s*sign<0)}
     }
     // The eyeliner follows the moving aperture. Give it a bevel along the ink.
     grid(20,2,(t,v,i,j)=>{
       const x=s*orbit(t),y=lid(t,top);
       const sweep=pow(arch(t),.51);
       const w=top?(.62+6.06*t**.74)*(.52+.64*sweep):.32+.91*t*sweep;
       const tint=top?[0x160d0d,0x29110f,0x55231c][j]:[0xb8644d,0x824025,0x9c563f][j];
       const off=sign*(v-.21)*w;
       return [x,y+off,edge(t,y)+.49+.43*sin(v*PI),tint,[0,seam(t)-y-.38*off,edge(t,seam(t))-edge(t,y)+.78],joy(t)];
     },'Lashes',true);
   }
   // Swept tips. A long triangular wing with shorter split hairs along it.
   for(const [t,dx,dy,w,top] of [[.83,13.85,2.65,6.2,1],[.72,6.89,7.2,2.7,1],[.82,4.72,7.58,2.8,1],[.91,8.3,5.87,3,1],[.91,5.8,-2.15,1.5,0],[.81,4.2,-3.16,1.4,0],[.7,3.5,-3.2,1.08,0],[.62,2.65,-2.56,.82,0]]){
     grid(5,1,(u,v)=>{
       const x=orbit(t)+dx*u;
       const shift=(1-u)*w*(v-.16),rise=dy*u*u+(top?1:-1)*shift;
       const y=lid(t,top)+rise,z=edge(t,lid(t,top))+1.2+(dome(x)-dome(orbit(t)))*.58;
       return [s*x,y,z,top?0x2c110e:0x672b20,[0,seam(t)-lid(t,top)-dy*u*.74,1.05],joy(t)];
     },'Lashes',true);
   }
   // Crease and eyebrow, with the amber hairs turning finer past the arch.
   for(const brow of [false,true]){
     grid(19,2,(u,v,i,j)=>{
       const x=17+(brow?48:38)*u;
       const y=brow?130.44+7.36*arch(u)**.8+2.38*u+(v-.4)*(5.36-2.28*u)*pow(arch(u),.31):
         105.9+12.36*u+11.73*pow(arch(u),.82)+(v-.5)*1.09*pow(arch(u),.62);
       const z=brow?depth(x,y)+1.24:max(depth(x,y)+1.9,dome(x)+2.46);
       return [s*x,y,z,brow?[0x542518,0x873c21,0xb6602e][j]:0xae5332,brow?null:[0,-5*arch(u),.6],[0,(brow?3.2:1.2)*arch(u),.06]];
     },'Ink',true);
   }
 }
 // Smiling lifts the corners and the lower lid together. The pink inner lip,
 // teeth, tongue, and shadows live within a continuous opening in the cheeks.
 const curve=(u,happy,upper)=>{
   const q=2*u-1,w=1-q*q,x=q*(happy?25:22.4);
   const y=44.35+(happy?8.25:3.6)*q*q+1.43*q+.26*sin(q*PI*2.2)-.21*bell(q,.16)+(upper?1:-1)*w*(happy?5.67:.41);
   return [x,y,depth(x,y)+1.24*w];
 };
 // Neutral ink stays thin over the lip seam even at long viewing distances.
 for(const top of [0,1]){
   grid(20,1,(t,v)=>{
     const a=curve(t,false,top),b=curve(t,true,top);
     a[1]+=(v-.561)*(top?.774:-.77)*pow(arch(t),.42);
     b[1]+=v*(top?.42:-.35)*pow(arch(t),.42);
     a[2]+=.81;b[2]+=.81;
     return [...a,top?0x6c281a:0x732615,null,delta(a,b)];
   },'Lip',true);
 }
 const outerLip=[];
 for(const top of [false,true]){
   const ring=[];
   for(let j=0;j<=5;j++)for(let i=0;i<=20;i++){
     const u=i/20,outer=bridge(1,top,i,20,7,-8),q=2*u-1;
     let k;
     if(j===5)k=outer.id;
     else if((i===0||i===20)&&top)k=outerLip[2*j+Number(i===20)];
     else{
       const f=[0,.067,.164,.3,.61][j];
       function corner(happy){
         const p=curve(u,happy,top),x=mix(p[0],outer.x,f);
         const y=mix(p[1],outer.y,f)+(top?1:-1)*[0,.23,.94,1.35,.7][j]*(1-q*q)+(top?.8:0)*bell(abs(q)-.254,.12)*bell(j-2,.84);
         return [x,y,depth(x,y)+[1.24,1.81,1.6,.62,.12][j]*(1-q*q)];
       }
       const a=corner(false),b=corner(true);
       const dye=top?[0xc06145,0xfa956a,0xffa276,0xffc09b,0xffcfab]:[0xb34727,0xed8156,0xff996c,0xffb58c,0xffcba9];
       const blush=C(dye[j]).lerp(skin(a[0],a[1]),j===0?0:clip((abs(q)-.48)*2.1));
       k=face.point([...a,blush,null,delta(a,b)]);
       if(i===0||i===20)outerLip[2*j+Number(i===20)]=k;
     }
     ring.push(k);
     if(i&&j){const n=ring.length-1;face.quad(ring[n-22],ring[n-21],ring[n],ring[n-1],!top)}
   }
 }
 grid(20,5,(u,v,i,j)=>{
   const field=[0,.26,.42,.62,.86,1][j];
   function inside(happy){
     const p=blend(curve(u,happy,false),curve(u,happy,true),field);
     p[2]-=3.1*arch(u)*arch(field)*(happy?1:.12);return p;
   }
   const p=inside(false);
   return [...p,C([0x88312a,0xef785a,0xd95748,0x9a251a,0x60231a,0x4d1911][j]),null,delta(p,inside(true))];
 },'Mouth',true);
 grid(20,1,(u,v)=>{
   const t=.163+.674*u;
   const a=curve(t,false,true);
   a[2]-=.1;
   const b=blend(curve(t,true,true),curve(t,true,false),.03+(1-v)*.346*clip(9*min(u,1-u)));
   b[2]-=.23;
   return [...a,C(v?0xffe3cc:0xfff2dd).lerp(C(0x9e503c),1-clip(5*min(u,1-u))),null,delta(a,b)];
 },'Smile',true);
 face.done();

 // A pair of reflected flecks on the bottom lip.
 for(const side of [-1,1])grid(6,1,(t,v)=>{
   const q=.5+side*.059+.039*(2*t-1),w=(v-.43)*arch(t);
   const p=curve(q,false,false),b=curve(q,true,false);
   p[2]+=1;p[1]+=-3.16+.69*w;b[2]+=1;b[1]+=-2.56+.53*w;
   return [...p,0xfff3ce,null,delta(p,b)];
 },'Gloss',true);
 // Nose, sun freckles, ears and the chased gold frame around the drop.
 for(const s of [-1,1]){
   for(let i=0;i<15;i++){
     const x=s*(7+((i*13+19*(s+2))%51)),y=83.2+5.94*sin(i*6.89+i*i*2.6+s)+abs(x)*.091;
     const r=.42+.18*sin(i*1.98+s)+.05*(i%3);
     const spot=batch('Freckles');
     const mid=spot.point([x,y,depth(x,y)+.55,0xe67951]);
     for(let j=0;j<6;j++){
       const a=tau*j/6,l=x+r*cos(a),b=y+r*1.27*sin(a);
       spot.point([l,b,depth(l,b)+.56,0xe9895e]);
     }
     for(let j=0;j<6;j++)spot.quad(mid,j+1,1+(j+1)%6,mid);
     spot.done();
   }
   grid(6,1,(t,v)=>{
     const x=5.55+t*3.61,y=65.24+arch(t)*(.76+v*.58);
     return [s*x,y,depth(x,y)+.93,0xdd875f];
   },'Nose');
   // The concha is pressed back into the helix, with a raised antihelix.
   grid(15,7,(t,v,i,j)=>{
     const angle=t*tau,a=cos(angle),b=sin(angle),w=[.05,.43,.57,.71,.76,.87,1,1.04][j];
     const x=85+3.3*b*w+12.8*a*w;
     const z=17.4-6.84*a*w-1.4*b*w+[0,1.3,6.8,3.6,8.9,9,5,-7][j];
     return [s*x,96.8+23.6*b*w-1.6*a*w,z,[0x8c3e25,0xb55437,0xfca976,0xcf6741,0xffac80,0xffcf99,0xe29066,0xac583b][j]];
   },'Ear');
   grid(8,3,(t,v,i,j)=>{
     const r=[.06,2.8,3.48,3.1][j];
     return [s*(89+r*cos(t*tau)),76.9+r*sin(t*tau),[27.1,26.7,25.12,17.4][j],[0xffffc0,0xffb531,0xa34a15,0x5d1d16][j]];
   },'Stud');
   grid(6,2,(t,v)=>[s*(89.4+v*1.1+1.24*cos(t*tau)),75.6-v*11,24.4+1.21*sin(t*tau),0xffb834],'Link');
   const stone=(t,v,i,j)=>{
     const r=[.14,3.3,6.53,5.45,3.78,.1][j],h=[66.3,61.4,50.1,44.6,42,38.7][j];
     const ang=t*tau,c=C([0x03282e,0x064749,0x027874,0x0ebea3,0x166b68,0x084141][j]);
     if(i===(s===1?3:2)&&j===2)c.set(0xfff9db);
     return [s*(90.5+r*cos(ang)),h,24+r*.86*sin(ang),c];
   };
   grid(10,5,stone,'Gem');
   for(const e of [-1,1])grid(5,5,(t,v,i,j)=>{
     const [x,y]=stone(e===1?0:.5,v,i,j),a=t*tau;
     return [x+s*e*(.37+1.12*cos(a)),y+(1-2*v)*.85,24+1.22*sin(a),C(0xf3a22c).lerp(C(0x752b0b),clip(-sin(a)+.2))];
   },'Bezel');
 }
 // Painted shadow and highlight stay on the nose profile as the viewer
 // rotates. A narrow band marks the shadow edge as in the design.
 grid(8,2,(t,v)=>{
   const y=65.3+17.1*t,x=.6-.61*t+arch(t)*v*4.64;
   return [x,y,depth(x,y)+1,C(0xffb281).lerp(C(0xf8a078),v*.34*arch(t))];
 },'Nose');
 grid(7,1,(t,v)=>{const x=-4.39+2.23*t,y=76.7-(4.61*t)+v*2.42*arch(t);return [x,y,depth(x,y)+.95,0xfff0ce]},'Nose');
 coiffure({grid,C,ball});
}
