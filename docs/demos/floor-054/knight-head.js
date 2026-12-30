// MIT · ai_assisted: true · human_reviewed: true
// The front, chin and profile are independently lofted. Model units in this
// workshop are 0.94 mm from chin, with the front of the skull towards +Z.
import * as T from 'three';
import {gazeReach} from './actor-skin.js';
import {coiffure} from './knight-hair.js';
const {sin,cos,sqrt,PI,abs,exp,pow,max,min}=Math, tau=2*PI;
const lerp=(a,b,u)=>a+(b-a)*u,clamp=(u)=>max(0,min(1,u));
const bell=(x,w)=>exp(-((x/w)**2)), col=x=>new T.Color(x);
function at(rows,y){
 let j=1;while(j<rows.length-1&&y>rows[j][0])j++;
 const a=rows[j-1],b=rows[j],u=clamp((y-a[0])/(b[0]-a[0]));
 return b.map((t,k)=>lerp(a[k],t,u));
}
// y, face radius, cheek plane, temple plane, occiput, nose and lips
const skull=[[0,3,72,71,69,0],[3,12,77,68,62,0],[9,21,80,58,44,0],
[16,29,81,45,19,0],[24,40,81,30,1,.3],[30,49,81,17,-12,1.25],
[35,55,82.3,13,-22,3.15],[40,59,83,9,-32,3.25],[45,62,84,7,-45,3.1],
[52,66,84,7,-62,3.45],[59,70,85,6,-74,4.35],[64,72,86,5,-83,8.5],
[69,74,87,4,-90,16.9],[72,75,87,4,-93,18.4],[77,77,88,3,-96,15.9],
[85,80,89,2,-100,11],[97,83,89,2,-104,6],[108,84,88,1,-107,5],
[118,85,87,0,-108,4],[128,85,90,0,-109,3],[137,86,91,0,-110,1.7],
[150,87,91,0,-109,0],[167,87,89,0,-105,0],[180,84,83,0,-98,0],
[194,79,72,0,-89,0],[211,68,61,0,-76,0],[222,50,46,0,-55,0],[235,8,9,0,-6,0]];
function shaping(x,y,r){
 const width=lerp(9.7,15,clamp(abs(y-72)/22));
 return r[5]*bell(x,width)+2.15*bell(abs(x)-9,4)*bell(y-66,4.5)+1.65*bell(abs(x)-34,21)*bell(y-88,13)
    -2.2*bell(abs(x)-39,17)*bell(y-114,11)+2.03*bell(x,24)*bell(y-42,24);
}
function depth(x,y){
 const r=at(skull,y),c=sqrt(max(0,1-(x/r[1])**2));
 return r[3]+(r[2]-r[3])*pow(c,.75)+shaping(x,y,r);
}
export function portrait(add,ball){
 const scale=.00094,origin=1.462+(ball?-.006:0);
 const C=col;
 function grid(n,l,f,name='Face',morph=false,link='Head',map=null,phase=0){
  const p=[],c=[],uv=[],idx=[],bl=[],sm=[],gz=[];
  for(let j=0;j<=l;j++)for(let i=0;i<=n;i++){
   const [x,y,z,color,shut,smile,slide]=f(i/n,j/l,i,j);
   if(slide)gz.push(...slide.map(t=>t*scale));
   if(map)uv.push(i/n,1-(.09+phase+j/l*.82));
   p.push(x*scale,origin+y*scale,z*scale);
   c.push(...(color?.isColor?color:C(color)).toArray());
   if(morph)for(const [a,buf] of [[shut,bl],[smile,sm]])buf.push(...(a??[0,0,0]).map(t=>t*scale));
   const k=j*(n+1)+i;
   if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  if(morph){
   g.morphTargetsRelative=true;
   g.morphAttributes.position=[bl,sm].map(a=>new T.Float32BufferAttribute(a,3));
  }
  if(map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(gz.length)g.setAttribute('gaze',new T.Float32BufferAttribute(gz,3));
  g.setIndex(idx);
  add(g,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide}),link,name);
 }
 function ell(x,y,z,w,h,d,color,n=12,l=7){
  grid(n,l,(u,v)=>{
   const a=u*tau,b=(v-.5)*PI;
   return [x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b),typeof color==='function'?color(u,v):color];
  });
 }
 // The cheek and the pigment on it must move together.
 function cheek(x,y){
  const lift=bell(abs(x)-44,22)*bell(y-85,13);
  return [0,3.2*lift,.52*lift];
 }
 grid(46,skull.length-1,(u,v,i,j)=>{
  // A finer sampling around the nose keeps its profile at oblique angles.
  const t=2*u-1,a=PI*t*(.53+.47*abs(t));
  const r=skull[j],y=r[0],x=r[1]*sin(a),k=cos(a);
  const z=k>0?depth(x,y):r[3]+(r[3]-r[4])*k;
  const xx=abs(x);
  // Keep the scalp behind the band and cap in every rotated view.
  if(y>=167)return [x*.98,y,k>0?z*.98:z,0x291924];
  const shadow=clamp((y-111)/38)*.46+clamp((.59-k)*1.7)*.54+.32*bell(y-127,8)*bell(xx-36,28);
  const base=C(0xc47a51).lerp(C(0x783432),clamp(shadow));
  base.lerp(C(0xc44737),.49*bell(xx-46,22)*bell(y-86,16));
  base.lerp(C(0x8e3e2f),.46*bell(y-63,4)*bell(x,12));
  base.lerp(C(0xffb274),.61*bell(y-76,6)*bell(x+2,5));
  base.lerp(C(0xb45b40),.38*bell(y-31,4)*bell(x,11));
  base.lerp(C(0xaa4d33),.26*bell(y-108,18)*bell(xx-18,9));
  return [x,y,z,base,null,k>0?cheek(x,y):null];
 },'Face',true);
 // Small relief strokes, laid over the contour, also follow eyelid closure.
 function ink(s,pts,color,raise=1,n=14,end=null){
  const pick=(t,v,path)=>{
   const r=at(path,t),x=s*r[1],y=r[2]+(v-.5)*r[3];
   return [x,y,depth(x,y)+raise];
  };
  grid(n,1,(t,v)=>{
   const a=pick(t,v,pts),diff=arr=>arr?pick(t,v,arr).map((q,i)=>q-a[i]):[0,0,0];
   return [...a,typeof color==='function'?color(t,v):color,diff(end?.b),diff(end?.s)];
  },'Lines',!!end);
 }
 for(const s of [-1,1]){
  // Cross sections run from the deep concha over the rolled helix
  // and back into the temple. The top leans back, the lobe turns forward.
  const pinna=[
   [0,0,85,0x61221c],[.32,.31,86,0x803128],[.47,.5,91,0xd47a49],
   [.61,.66,88,0x803424],[.76,.79,94,0xe39461],[.95,.96,93,0xda8455],
   [1,1,90,0x6c2a23],[.93,.93,83,0x963f30],[.72,.78,70,0x6b3027]
  ];
  grid(22,pinna.length-1,(u,v,i,j)=>{
   const [w,h,r,color]=pinna[j],a=u*tau,t=h*cos(a),q=w*sin(a)*(1+.18*t);
   // Offset the ear canal and pinch the ridge under the tragus.
   const notch=bell(t-.1,.15)*clamp(q*4);
   const fold=bell(q+.05,.19)*clamp(t*4);
   const f=clamp((4-j)*.5);
   const x=r+3*t-5*q+f*(3.8*notch-1.6*fold);
   const z=9+16*q-4*t+f*(2.7-5.9*notch+1.8*fold);
   const lobe=clamp((-t-.18)*2.2);
   const tint=C(color).lerp(C(0x612623),clamp(f*(fold+.76*notch)));
   return [s*x,94+25*t-2*f,z,tint.lerp(C(j===6?0x703020:0xcf7950),lobe)];
  });
  // A domed gold stud seated in the lobe, with a dark bezel.
  grid(10,3,(u,v,i,j)=>{
   const a=u*tau,r=[0,2.7,3.6,4.2][j],d=[3.8,2.8,2,-.6][j];
   const c=C([0xffed9b,0xe69a38,0x8f491b,0x4a211c][j]);
   return [s*(90+d-.38*r*sin(a)),76+r*cos(a),13+r*sin(a)+.38*d,c.lerp(C(0xfff9c8),j===1?clamp(cos(a+.5))**3:0)];
  });
  // Ink freckles follow the actual curvature of the nose bridge and cheeks.
  for(let k=0;k<20;k++){
   const x=s*(4+((k*17+(s+2)*3)%55)),y=84+9*sin(k*4.71+k*k*3.3+s)+.075*abs(x);
   const w=.35+.54*(.5+.5*cos(k*1.53))*.85;
   grid(5,1,(u,v)=>{const xx=x+w*v*sin(u*tau),yy=y+w*v*cos(u*tau);return [xx,yy,depth(xx,yy)+.54,0x92432d,null,cheek(xx,yy)]},'Face',true);
  }
  // Almond-shaped cornea. The iris never scales. Skin sweeps over it.
  const top=[[0,107.5],[.17,112.5],[.34,115.6],[.54,117.3],[.74,117.4],[.9,117.2],[1,116]];
  const low=[[0,107.5],[.17,105.6],[.36,104.4],[.6,104.8],[.76,106.1],[.9,110.5],[1,116]];
  const h=(t,p)=>at(p,t)[1],xx=t=>s*(16+44*t),lid=t=>107.5+8.5*t-6*sin(PI*t);
  // Seat the canthi under the eyelids, including at grazing angles.
  grid(20,4,(t,v)=>{
   const x=xx(t),y=lerp(h(t,low),h(t,top),v);
   const inset=1.8*(bell(t,.062)+bell(1-t,.086));
   return [x,y,depth(x,y)+1.15+1.5*sin(PI*t)-inset,C(0xffefd8).lerp(C(0x9a675e),.65*v**5)];
  });
  // Layered iris rings, slit pupil, and warm lower reflection. Fixed even at half blink.
  const cx=37.6;
  const travel=gazeReach/scale,surface=(x,y)=>depth(x,y)+1.15+1.5*sin(PI*clamp((abs(x)-16)/44));
  function spot(cx,cy,rx,ry,bias,paint,n=20,rows=1){
   grid(n,rows,(u,v)=>{
    const a=tau*u,x=s*(cx+rx*v*sin(a)),y=cy+ry*v*cos(a);
    const t=clamp((abs(x)-16)/44),yh=max(h(t,low),min(y,h(t,top)));
    // Sideways along the cornea, so the iris neither sinks into it nor lifts off.
    return [x,yh,surface(x,yh)+bias,typeof paint==='function'?paint(a,v):paint,null,null,
      [travel,0,(surface(x+travel,yh)-surface(x-travel,yh))/2]];
   });
  }
  spot(cx,111.8,9.3,10.5,.36,(a,r)=>C(0x321418).lerp(C(0xdc7822),clamp(.32-.81*r*cos(a))).lerp(C(0x31161a),clamp(7*(r-.85))),22,5);
  spot(cx,113.5,4.6,6.4,.61,0x251217);
  spot(cx-4*s,114.3,1.42,1.14,.85,0xffedc3,10);
  spot(cx+4*s,106.6,1.46,.88,.82,0xffaf46,8);
  // Upper and lower eyelids move independently to the line of closure.
  for(const upper of [true,false]){
   const edge=t=>h(t,upper?top:low),outside=t=>edge(t)+(upper?1:-1)*(2.7+4*sin(PI*t));
   const joy=(t,x,y,v=0)=>{
    const dy=(1-v)*(upper?-.8:3.5)*sin(PI*t);
    return [0,dy,depth(x,y+dy)-depth(x,y)+.45*(1-v)];
   };
   // Wrap both corners into the face so the far eye stays covered in profile.
   grid(26,2,(u,v,i)=>{
    const t=clamp((i-1)/24),side=i===0?-1:i===26?1:0;
    const x=xx(t)+s*side*2.1,y=lerp(edge(t),outside(t),v);
    const z=depth(x,y)+(side?-1.7:1.9+2.35*sin(PI*t)-v*1.45);
    // Keep the middle row over the cornea and bury the rim at full blink.
    const dy=lerp(lid(t)+(upper?-.32:.32),outside(t),v===.5 ? .8 : v)-y;
    const dz=depth(x,y+dy)-depth(x,y)+(v===1 ? -4.2 : .58);
    return [x,y,z,upper?C(0x9e4429).lerp(C(0xc36946),v):C(0xbf7249),[0,dy,dz],joy(t,x,y,v)];
   },'Lids',true);
   grid(22,1,(t,v)=>{
    const x=xx(t),w=upper?.48+4.05*sin(t*2.36):.32+.93*sin(PI*t);
    const y=edge(t)+(v-.28)*w,cy=lid(t)+(v-.5)*(upper?3.35:1.2)*sin(PI*t);
    return [x,y,depth(x,y)+3.1+2.3*sin(PI*t),upper?0x201116:0x50211d,[0,cy-y,depth(x,cy)-depth(x,y)-(upper?0:.5)],joy(t,x,y)];
   },'Lash',true);
  }
  ink(s,[[0,50,117,2],[.55,58,118.2,4.6],[1,67,122,0]],0x211115,3.8,8,{
   b:[[0,50,110,.4],[.55,58,116,2],[1,66,119,0]],
   s:[[0,50,116.5,2],[.55,58,118,4.6],[1,67,124,0]]});
  // The short lower lashes follow the outside third of the lid.
  for(const t of [.71,.79,.86]){
   const x=abs(xx(t)),strokes=y=>[[0,x,y,1.6],[1,x+3.3,y-2,0]];
   ink(s,strokes(h(t,low)),0x351818,4.6,3,{b:strokes(lid(t)),s:strokes(h(t,low)+3.5*sin(PI*t))});
  }
  ink(s,[[0,16,108,.1],[.35,25,117.4,1.1],[.7,38,121.8,1.25],[1,53,122,0]],0x70301f,5.18,16,{
   b:[[0,16,108,.1],[.35,25,115,.7],[.7,38,117.8,.95],[1,53,120,0]]});
  ink(s,[[0,9,123,.12],[.1,13,126,6.4],[.25,22,129.4,8],[.56,38,135.4,8.2],[.72,47,137,6.4],[1,66,130,.1]],
    (u,v)=>C(v?0x341c1e:0x1d0f13),1.05,20,{s:[[0,9,129,.1],[.1,13,132,5.5],[.25,22,135,7],[.56,38,138.4,7],[.72,47,138,6],[1,66,131,.1]]});
  ink(s,[[0,3.1,65.1,0],[.28,5.5,66.2,1.2],[.49,7,66.5,1.35],[.74,8.7,66.1,.9],[1,10.3,64.5,0]],0x63281e,1.08,10);
 }
 ink(-1,[[0,0,73,0],[.5,2,73,1.45],[1,4,73,.3]],0xffbb80,.48,6);
 // Sample every strip on the same lip arc, including the teeth. The
 // smile opens more at the centre and lifts the right corner slightly.
 function lip(t,v,happy){
  const q=t*2-1,x=q*(happy?25:19.7),span=1-q*q;
  const line=happy?41.6+8*q*q+1.3*q:43-1.7*q*q+.28*q-.64*bell(q,.16);
  const y=line+(v-.5)*(happy?10.8:1.65)*span;
  // In profile the sides of the opening sit ahead of the incisors.
  const z=depth(x,y)+.62;
  const fold=happy?clamp((1-abs(q))/.36):0;
  return [x,y,lerp(z,depth(0,y)+.53+1.5*q*q,fold)];
 }
 function mouthStrip(n,rows,name,shape){
  grid(n,rows,(t,v,i,j)=>{
   const [a,b,c]=shape(t,v,j);
   return [...a,c,null,b.map((z,k)=>z-a[k])];
  },name,true);
 }
 mouthStrip(22,3,'Mouth',(t,v,j)=>[lip(t,v,false),lip(t,v,true),[0x451a1f,0x8d372e,0x351318,0x341619][j]]);
 mouthStrip(18,1,'Smile',(t,v)=>{
  const u=t*.63+.185,taper=clamp(5*min(t,1-t));
  const p=lip(u,.5,false),q=lip(u,.89-.36*(1-v)*taper,true);
  p[2]+=.24;
  q[2]+=.28;
  return [p,q,C(0xa96349).lerp(C(v?0xffefd2:0xffd9b5),taper)];
 });
 for(const upper of [true,false]){
  mouthStrip(22,2,'Mouth',(t,v)=>{
   const q=t*2-1;
   function edge(happy){
    const p=lip(t,upper?1:0,happy);
    const base=depth(p[0],p[1]),span=1-q*q;
    p[1]+=v*span*(upper?3.65-.55*bell(q,.14):-4.2);
    const roll=(upper?1.44:1.54)*span*sin(PI*v);
    p[2]=depth(p[0],p[1])+lerp(p[2]-base,.08,v)+roll;
    return p;
   }
   return [edge(false),edge(true),v===1?0xc57650:upper?(v?0xba6241:0x773222):(v?0xe69467:0xbb6249)];
  });
 }
 ink(1,[[0,-10,34,0],[.45,-2,33.6,2],[1,9,34,0]],0x984534,.26,10,{
  s:[[0,-12,29,0],[.45,-1,28.5,2.2],[1,11,29,0]]});
 coiffure({grid,ell,ink,depth,C,at,ball});
}
