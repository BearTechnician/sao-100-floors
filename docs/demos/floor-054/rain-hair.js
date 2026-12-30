// MIT · ai_assisted: true · human_reviewed: true
// Separate editable guides in portrait millimetres. Every lock is a closed
// sweep except the final wisps. Fourth value is half-width, fifth is relief.
import * as T from 'three';
const V=(...a)=>new T.Vector3(...a), Y=V(0,1,0), Z=V(0,0,1);
const {sin,cos,PI,max,min,pow}=Math,turn=2*PI;
const mix=(a,b,t)=>a*(1-t)+b*t;
const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const curve=points=>new T.CatmullRomCurve3(points.map(p=>V(p[0],p[1],p[2])));

let copper;
function glaze(){
 if(copper)return copper;
 const paper=document.createElement('canvas');paper.width=paper.height=512;
 const g=paper.getContext('2d');
 // The two sides of a coil each receive a wash, broken bands of light,
 // a dark contour at the fold and a second, fine edge of reflected light.
 const stem=(x,y,dx,dy,bow,w,col)=>{
  const mid=x+dx*.5+bow;
  g.beginPath();g.moveTo(x,y);
  g.quadraticCurveTo(mid-w,y+dy*.42,x+dx,y+dy);
  g.quadraticCurveTo(mid+w,y+dy*.48,x,y);g.closePath();
  g.fillStyle=col;g.fill();
 };
 for(const x of [0,256,512]){
  const wash=g.createLinearGradient(x-128,0,x+128,0);
  for(const [p,c] of [[0,'#4d1e12'],[.018,'#68241b'],[.028,'#a14622'],[.12,'#913318'],[.32,'#c04d26'],[.53,'#d87036'],[.75,'#c1592c'],[.95,'#913c20'],[.975,'#b9552a'],[1,'#4d1e12']])wash.addColorStop(p,c);
  g.fillStyle=wash;g.fillRect(x-128,0,256,512);
  g.save();g.beginPath();g.rect(x-128,0,256,512);g.clip();
  for(let i=0;i<11;i++){
   const a=x-108+21*i+7*sin(i*2),bend=13*sin(i*3+.1);
   stem(a-16,-42,27,622,bend,8+i%3*4,i%2?'#77251142':'#f18a4346');
   stem(a-10,-22,16,570,bend,1.6+i%3,'#591b1450');
   if(i%4===1)stem(a+6,-46,10,592,bend+4,2,'#52190ab2');
   const y=190+18*cos(i*1.4)+11*i;
   stem(a,y,13,67+25*sin(i),-18,28,'#ffb96767');
   stem(a+4,y+9,10,31+7*(i%4),-10,9,'#ffd49375');
   stem(a+2,385+7*i,-23,114,17,8,'#ff945637');
  }
  g.restore();
 }
 copper=new T.CanvasTexture(paper);copper.name='RainCopper';
 copper.colorSpace=T.SRGBColorSpace;copper.anisotropy=4;return copper;
}
export function coiffure({grid,C,ball}){
 const pigment=glaze();
 const scale=.00094,base=1.462-(ball?.006:0);
 // The same knot carries both the loose rear ends and the over-shoulder
 // lengths. A gradual handoff to Chest prevents sweeping through the chin.
 function over(x,y,z){
  const u=(base-y)/scale;
  const c=smooth(u,-21,122),p=.085*smooth(u,36,289);
  return {Head:(1-c)*(1-p),Chest:c*(1-p),Ponytail:p};
 }
 function trail(x,y,z){
  const p=smooth((base-y)/scale,-52,100);
  return {Head:1-p,Ponytail:.64*p,Chest:.36*p};
 }
 let serial=0;
 function strand(name,P,normal=Z,n=6,l=10,light=1,link='Head'){
  serial++;
  // Round the guides at broad turns before sweeping the geometric
  // cross sections. Two corner-cutting passes retain the root and tip.
  if(link===over||name==='Short tail 2'||name==='Bangs 0'){
   for(let pass=0;pass<2;pass++){
    const next=[P[0]];
    for(let i=0;i<P.length-1;i++)for(const t of [.25,.75]){
     next.push(P[i].map((x,k)=>mix(x,P[i+1][k],t)));
    }
    next.push(P[P.length-1]);P=next;
   }
  }
  const spine=curve(P),width=curve(P.map((p,i)=>[max(.09,p[3]),p[4]??p[3]*.52,i*10]));
  let tangent,across,front,point,rad,depth,gloss;
  let limits;
  grid(n,l,(u,v,i,j)=>{
   if(!i){
    tangent=spine.getTangent(v);
    point=spine.getPoint(v);
    // On a tight bend taper only the inside edge. Keep the section
    // between its neighbours' tangent planes to avoid folding the strip.
    limits=[];
    for(const step of [-1,1]){
     if(j+step<0||j+step>l)continue;
     const t=(j+step)/l,plane=spine.getTangent(t).multiplyScalar(step);
     const distance=spine.getPoint(t).sub(point).dot(plane);
     limits.push([plane,max(.02,.74*distance)]);
    }
    const aim=(typeof normal==='function'?normal(point,v):normal);
    const w=aim.clone().cross(tangent);
    if(across){
     across.addScaledVector(tangent,-across.dot(tangent)).normalize();
     if(w.dot(across)<0)w.negate();
     across.lerp(w,.61).normalize();
    }else across=w.normalize();
    front=tangent.clone().cross(across).normalize();
    const r=width.getPoint(v);
    rad=max(.06,r.x);depth=max(.06,r.y);
    const b=.56+.5*sin(PI*pow(v,.71))+.17*v;
    gloss=light*(b+.11*cos(2*turn*v+serial*3.7));
   }
   const a=(u-.5)*turn;
   const q=across.clone().multiplyScalar(rad*sin(a)).addScaledVector(front,depth*cos(a));
   for(const [plane,d] of limits){
    const crossing=plane.dot(q);
    if(crossing>d)q.multiplyScalar(d/crossing);
   }
   q.add(point);
   return [q.x,q.y,q.z,C(0xffffff).multiplyScalar(gloss*(.85+.16*cos(a)))];
  },'Hair / '+name,false,link,pigment,.077*sin(serial*5.1));
 }
 const brow=V(0,.28,1), browR=V(-.65,.16,.75),browL=V(.65,.16,.75);
 // Fitted hairline. Its lower edge passes through the temples, behind the
 // earrings and up to the nape. Outlying pieces branch from this foundation.
 grid(32,9,(u,v)=>{
  const a=(u-.5)*turn,t=cos(a),s=sin(a);
  const edge=t>0?-.38+.86*pow(t,1.18)+.054*sin(3*a)+.045*pow(t,6):-.34+.91*t;
  const b=mix(edge,PI*.5-.012,v);
  const r=cos(b)*(1+.018*sin(9*a-4*v));
  return [99*s*r,130+118*sin(b),-7+(t>0?104:116)*t*r,C(0x8f341d).multiplyScalar(.51+.28*v+.21*sin(15*a-4*v))];
 },'Hair / Base crown');
 const scalp=p=>V(p.x,p.y-130,p.z+7).normalize();
 // Locks wrap from the part around the crown into a single low side tie.
 const occipital=[
 [[6,211,66,9],[-15,245,20,24],[-35,243,-39,32],[-54,202,-93,31],[-45,140,-116,39],[-63,78,-92,31],[-91,42,-60,15]],
 [[4,232,52,9],[27,249,5,29],[31,232,-60,35],[19,194,-106,39],[-6,123,-123,40],[-56,70,-97,24],[-90,41,-60,12]],
 [[2,223,40,8],[43,237,11,27],[68,198,-55,34],[57,159,-99,41],[11,104,-119,31],[-37,62,-100,26],[-88,37,-61,12]],
 [[3,226,44,9],[66,218,28,23],[94,166,-33,31],[76,115,-84,33],[39,86,-105,29],[-15,60,-108,20],[-85,42,-65,13]],
 [[71,186,15,14],[99,140,-10,21],[86,94,-49,24],[62,64,-75,20],[11,39,-88,19],[-54,33,-82,18],[-90,40,-60,9]],
 [[65,106,-31,8],[73,66,-24,20],[53,28,-51,21],[4,19,-67,18],[-54,24,-75,17],[-93,43,-59,7]],
 [[2,222,57,7],[-56,230,22,23],[-90,183,-30,27],[-93,124,-56,34],[-95,73,-54,27],[-90,38,-61,8]],
 [[-32,212,35,6],[-81,194,29,21],[-98,147,5,32],[-98,102,-18,22],[-87,65,-25,14],[-88,38,-55,8]],
 [[-37,215,-50,8],[-60,187,-101,13],[-52,140,-110,20],[-66,104,-104,20],[-94,48,-63,10]]
 ];
 occipital.forEach((p,i)=>strand('Wrap '+i,p,scalp,6,12,[.97,.86,.77,1,.78,.61,.91,.76,.87][i]));
 // A lifted part, a cascade along the right brow and a shorter outward
 // flick on the other temple. The last few guides echo the largest curls.
 const fringe=[
 [[10,171,80,4],[9,206,94,11],[-19,211,107,17],[-25,174,109,23],[-18,141,105,13],[-7,115,106,5],[9,102,102,.16]],
 [[5,176,88,4],[-9,191,107,12],[-8,168,116,7],[-7,139,112,3],[-21,119,101,.3]],
 [[1,184,78,5],[-7,222,85,18],[-34,221,91,26],[-65,185,80,29],[-82,148,78,21],[-112,129,56,12],[-134,135,42,4],[-138,154,30,.15]],
 [[-13,219,83,8],[-41,207,104,12],[-58,168,105,14],[-82,134,94,7],[-113,118,83,.2]],
 [[-10,214,80,4],[-32,204,106,8],[-39,178,122,9],[-33,152,125,5],[-15,139,116,2.2],[4,134,104,.25]],
 [[4,184,79,6],[18,214,89,17],[41,213,95,25],[64,176,88,25],[80,138,79,19],[101,111,58,14],[115,81,51,8],[106,60,54,.2]],
 [[8,175,88,3],[19,203,100,10],[43,182,112,11],[50,151,103,6],[37,124,96,.2]],
 [[5,212,71,6],[33,233,63,23],[73,210,57,31],[95,174,42,25],[106,124,22,15],[101,92,15,.4]],
 [[-1,215,79,5],[-39,248,56,22],[-76,222,48,27],[-103,185,49,17],[-119,174,48,5.7],[-137,202,41,.15]],
 [[11,196,80,4],[35,208,101,7],[62,179,105,8],[77,148,91,5],[111,119,72,4],[128,88,52,.2]],
 [[7,222,31,4],[0,253,59,9],[-32,270,65,8],[-85,264,47,3.2],[-121,233,42,2],[-108,210,58,4],[-75,214,73,.15]]
 ];
 fringe.forEach((p,i)=>strand('Bangs '+i,p,[2,8].includes(i)?browR:[5,7].includes(i)?browL:brow,[8,4,8,5,6,8,5,6,6,4,5][i],i===10?21:p.length*2+3,.96+.13*sin(i*7)));
 for(const s of [-1,1]){
  const name=s>0?'Left':'Right',face=V(s*.58,.1,.81);
  const wisp=(part,p,n=5,l=10,gloss=.88)=>strand(name+' '+part,p.map(([x,...rest])=>[x*s,...rest]),face,n,l,gloss);
  wisp('temple',[[62,149,62,12],[84,134,62,18],[82,103,58,19],[70,76,64,7],[54,69,76,.16]],6,11);
  wisp('jaw',[[81,135,52,5],[88,109,39,11],[77,81,38,8],[69,59,51,4],[74,39,46,.25]],5,12,.66);
  wisp('whorl',[[78,175,31,9],[102,144,44,14],[117,102,29,14],[109,66,20,9],[94,51,6,4],[85,61,1,.15]],6,13);
  wisp('strand',[[90,168,12,1],[116,141,6,3],[127,90,7,4],[114,77,23,.17]],4,9,1.24);
  wisp('wisps',[[42,75,-53,3],[59,44,-31,7],[66,25,0,4],[64,15,7,2],[54,13,15,.14]],4,10,.64);
 }
 strand('Left curl behind ear',[[85,113,-20,4],[95,74,-25,10],[94,46,0,7],[103,14,14,5],[100,-10,27,3],[83,-21,38,.12]],browL,5,12,.94);

 // Gentle secondary planes under the part and a soft undercurl.
 strand('Right part line',[[5,171,89,1],[-4,193,97,9],[-23,184,101,11],[-48,153,92,10],[-67,119,80,3],[-86,112,75,.12]],Z,5,11,.66);
 strand('Left part line',[[4,172,87,1],[17,184,93,9],[34,170,91,10],[51,143,86,.1]],Z,5,9,.82);
 strand('Right fan',[[-34,213,94,2],[-62,191,104,7],[-82,165,115,4],[-107,162,99,2.7],[-118,171,76,.15]],Z,5,12,1.04);
 strand('Right arc',[[-90,165,26,3],[-115,131,45,5],[-123,95,45,4],[-113,85,55,.23]],browR,4,9,1.05);
 strand('Left arc',[[13,234,44,3],[52,235,61,3.4],[98,198,58,2],[110,150,44,.23]],browL,4,10,1.02);

 // One knot, loose short curls behind and a long S in front.
 // Z increases as the front passes over the upper edge of the mantle.
 const right=V(-.72,.05,.7);
 const sweep=p=>V(-.83+.77*smooth(-p.y,-20,120),.21, .55+.45*smooth(-p.y,0,100));
 const main=[
 [[-88,48,-60,16],[-111,-6,-11,37],[-137,-44,68,41],[-128,-61,131,41],[-93,-96,171,36],[-112,-146,172,33],[-157,-188,163,32],[-143,-227,158,30],[-103,-272,145,26],[-96,-320,142,16],[-119,-344,135,7],[-143,-331,135,.16]],
 [[-91,44,-55,12],[-124,-18,8,20],[-151,-46,86,26],[-131,-77,164,24],[-100,-110,193,20],[-134,-156,194,17],[-160,-196,176,20],[-120,-243,176,14],[-90,-276,159,12],[-84,-311,143,7],[-107,-330,132,.1]],
 [[-91,42,-62,11],[-115,-4,-14,16],[-106,-37,47,18],[-99,-60,100,25],[-76,-76,146,14],[-77,-111,171,16],[-101,-157,180,20],[-115,-204,170,15],[-78,-261,151,8],[-85,-293,151,.25]],
 [[-99,40,-52,9],[-138,-14,16,22],[-159,-58,75,24],[-159,-93,127,21],[-135,-116,154,22],[-161,-169,150,18],[-168,-213,140,16],[-139,-271,143,13],[-125,-311,123,8],[-154,-300,121,.18]]
 ];
 main.forEach((p,i)=>strand('Chest wave '+i,p,sweep,i===0?8:6,i===0?35:26,[.76,1.11,.96,.82][i],over));
 strand('Face of curl',[[-113,-16,12,3],[-139,-45,80,9],[-142,-72,155,11],[-116,-86,183,11],[-78,-118,198,9],[-81,-164,186,4],[-106,-194,178,.12]],sweep,5,18,1.2,over);
 strand('Return',[[-151,-148,172,5],[-174,-177,166,9],[-167,-218,166,10],[-146,-247,172,8],[-122,-271,169,4],[-118,-311,158,.25]],Z,5,12,1.2,over);
 strand('Lower tip',[[-157,-229,146,5],[-154,-261,147,7],[-135,-298,151,7],[-134,-326,140,4],[-151,-331,137,.15]],Z,5,12,.96,over);
 strand('Loop',[[-146,-52,113,5],[-151,-85,162,9],[-194,-121,162,7],[-216,-159,165,5],[-202,-192,164,3],[-166,-182,167,.14]],Z,5,18,1.01,over);
 strand('Wisp',[[-108,0,40,2],[-159,-30,81,4],[-186,-72,125,3],[-174,-106,147,2],[-146,-116,170,.17]],right,4,11,1.09,over);
 strand('Teardrop',[[-114,-126,180,2],[-164,-150,167,4],[-190,-196,155,3],[-177,-245,157,2],[-150,-252,172,.2]],Z,4,12,1.04,over);
 strand('Drop over sleeve',[[-126,-30,54,2],[-161,-49,104,9],[-167,-86,157,7],[-145,-112,191,4],[-116,-136,192,.12]],right,5,14,.73,over);
 strand('Lower hook',[[-119,-235,166,2],[-117,-265,170,7],[-117,-297,161,5],[-143,-312,155,3],[-164,-294,139,.1]],Z,5,11,1.15,over);
 strand('Narrow cascade',[[-111,-66,152,1],[-81,-86,176,5],[-57,-107,186,4],[-59,-136,191,3],[-84,-173,183,1.75],[-86,-203,174,.1]],Z,4,15,1.01,over);
 strand('Right temple streak',[[-47,216,61,3],[-84,173,76,17],[-92,135,66,14],[-98,98,58,4],[-89,84,56,.14]],browR,5,11,.69);
 const short=[
 [[-93,51,-50,11],[-101,16,-80,28],[-137,-38,-75,31],[-152,-73,-85,29],[-141,-118,-117,21],[-161,-151,-115,10],[-179,-142,-109,.2]],
 [[-97,47,-55,7],[-112,12,-69,17],[-147,-26,-83,25],[-163,-81,-94,19],[-137,-109,-109,8],[-127,-135,-117,.16]],
 [[-94,42,-54,6],[-123,7,-72,12],[-151,-38,-69,15],[-170,-71,-67,12],[-193,-118,-63,7],[-181,-145,-77,.14]],
 [[-102,38,-55,4],[-139,9,-78,7],[-175,-48,-80,5],[-181,-100,-80,3],[-168,-119,-72,.22]]
 ];
 short.forEach((p,i)=>strand('Short tail '+i,p.map(([x,y,z,w])=>[x-8*smooth(-y,0,52),y,z-(ball?136:51)*smooth(-y,27,117),w]),V(-.41,0,-.92),6,15,.82+.13*i,trail));

 // Silk accessories and laurel pin.
 decorations({grid,C,trail,ball});
}
function decorations({grid,C,trail,ball}){
 const pin=V(-116,39,-76);
 const linen=0xffeacd,peach=0xb37550,cream=0xfff5e3;
 function bead(name,center,radii,colour,n=8,m=5,axis=Z){
  const width=Y.clone().cross(axis).normalize();
  grid(n,m,(u,v,i,j)=>{
   const a=u*turn,b=(v-.5)*3.12;
   const p=center.clone().addScaledVector(width,radii[0]*sin(a)*cos(b)).addScaledVector(Y,radii[1]*sin(b)).addScaledVector(axis,radii[2]*cos(a)*cos(b));
   return [...p.toArray(),C(typeof colour==='function'?colour(i,j):colour).multiplyScalar(.73+v*.37)];
  },name);
 }
 // Loop cross sections turn over on themselves to show the return fabric.
 const silk=[linen,0xfff8e3,0xfff4da,0xd1a587,0xbb8768,peach,0xd1a283,cream,0xe8c4a2];
 function loop(name,span,rise){
  const out=span.clone().normalize().cross(Y);
  grid(8,7,(u,v,i,j)=>{
   const a=(u-.5)*turn, r=11+v*32-8*pow(v,7),d=(7+v*23)*(.99-.97*pow(v,10));
   const p=pin.clone().addScaledVector(span,v-.06*sin(a*2)*sin(v*PI)-.11*pow(sin(a),4)*v);
   p.addScaledVector(Y,r*sin(a)+rise*v+v*v*4);
   p.addScaledVector(out,d*cos(a)+sin(v*PI)*6*sin(3*a)+7*v*sin(a));
   const colour=C(silk[i]).multiplyScalar((.74+v*.29)*(1-.44*pow(1-v,10))*(i===3?.79+.21*v:1));
   return [...p.toArray(),colour];
  },'Bow / '+name);
 }
 loop('outer silk',V(-72,0,-80),12);
 loop('inner silk',V(62,0,-78),7);
 // Gather the forward lip where the hair passes over her shoulder.
 loop('rolled edge',V(-32,0,67),-24);
 bead('Bow / tie',pin,[21,20,23],(i,j)=>[peach,linen,cream,0xe9c3a2,cream][i%5],10,5);
 function ribbon(s){
  const span=ball?234:298;
  grid(4,12,(u,v,i,j)=>{
   const edge=2*u-1;
   const x=pin.x+(s>0?48:0)*smooth(v,0,.71)+(s>0?18:11)*sin(5*v)+edge*(10+8*smooth(v,0,.6));
   const z=pin.z-(ball?152:88)*sin(min(1,v*1.75)*PI*.5)+9*sin(7*v+.7*s)+edge*(4+3*sin(v*PI));
   const y=pin.y-(span-s*11)*v+(j===12&&i===2?15:0);
   return [x,y,z,C([0xe1b99d,0xffefdb,0xfffbec,linen,0xe4b590][i]).multiplyScalar(.82+.17*sin(8*v))];
  },s===1?'Bow / left ribbon':'Bow / right ribbon',false,trail);
 }
 ribbon(-1);ribbon(1);
 // The left temple carries three enamel blossoms, each laid over a
 // separately modelled, chased brass stem and a small hanging cabochon.
 const axis=V(.74,.11,.66).normalize(),h=Y.clone().cross(axis).normalize();
 const place=(p,x,y,d)=>p.clone().addScaledVector(h,x).addScaledVector(Y,y).addScaledVector(axis,d);
 const pinC=V(89,161,84);
 function blade(name,p,angle,len,w,col,turns=3){
  const x=cos(angle),y=sin(angle);
  grid(2,turns,(u,v,i,j)=>{
   const edge=2*u-1,r=w*pow(sin(v*3.11+.01),.56);
   const s=len*v;
   const pt=place(p,x*s-y*edge*r,y*s+x*edge*r,(i===1?1.75:.35)*sin(v*PI)+.21*s);
   return [...pt.toArray(),C(col[i]).multiplyScalar(.74+.26*v)];
  },'Pin / '+name);
 }
 const gilt=[0xb3611c,0xffda6e,0xe18a29];
 for(const [n,x,y,a,l,w] of [[0,5,-7,.21,43,1.7],[1,8,-5,1.15,32,4],[2,15,-7,.84,28,4.7],[3,20,-4,.37,30,5.2],[4,20,-4,-.44,26,4.8],[5,14,-5,-.78,29,4],[6,-7,8,2.26,25,5],[7,-9,5,2.67,18,4.3],[8,3,14,1.75,17,3]]){
  blade('leaf '+n,place(pinC,x,y,-4),a,l,w,gilt,4);
 }
 function daisy(id,x,y,d,size){
  const p=place(pinC,x,y,d);
  for(let j=0;j<5;j++)blade('petal '+id+'-'+j,p,j*turn/5+.17*id,size,size*.38,[0xefc999,0xfffced,cream],4);
  bead('Pin / gold '+id,place(p,0,0,2),[3.6,3.6,3.3],0xffb737,6,3,axis);
 }
 daisy(0,-4,12,1,11);daisy(1,-12,-5,1,13);daisy(2,7,-12,1,12);
 bead('Pin / bezel',place(pinC,13,-23,3),[4,5,4],0xffc34b,6,3,axis);
 bead('Pin / glass',place(pinC,14,-31,5),[5.5,8,5],(i,j)=>j===3&&i===6?cream:[0x183a32,0x12b5a2,0x007b7a,0x1d5050,0x284722][j],7,4,axis);
}
