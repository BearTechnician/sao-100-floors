// MIT · ai_assisted: true · human_reviewed: true
// Swept locks follow the hairline. The narrow side of each lock turns with
// the curve as it goes over the crown, and falls in the wake of the head.
import * as T from 'three';
const {PI,sin,cos,max,min,abs,exp}=Math;
const tau=2*PI;
const V=(...p)=>new T.Vector3(...p);
const clip=x=>min(1,max(0,x));
export function coiffure({grid,C}){
 const ribbon=hairPigment();
 const wine=[0x180f19,0x36232c,0x523139,0x955669],gold=[0x663317,0xbc6418,0xf4b645,0xffd477];

 // A fitted base under the fringe and the back sweep.
 grid(20,7,(u,v)=>{
  const a=(u-.5)*tau,x=sin(a),z=cos(a);
  const low=-.18+.40*max(0,z)**.82-.74*max(0,-z)**.86-.065*max(-z,0)*sin(17*a);
  const b=low+(1.57-low)*v;
  const r=1+.006*sin(21*a+3*v);
  return [x*cos(b)*96*r,133+117*sin(b),-8+z*cos(b)*(z>0?105:117)*r,C(0x412634).multiplyScalar(.54+.34*v+.22*sin(19*a-4*v))];
 },'Underhair',false,'Head',ribbon);
 // The cloth curves around the temples independently of the hair.
 grid(17,5,(u,v,i,j)=>{
   const a=(u-.5)*3.19,x=sin(a)*(92+2.2*v),
   y=147+32*v-6*abs(sin(a))+1.35*sin(2*a+v)-2*cos(3*a+v*4);
   const z=(99+2.5*v)*cos(a);
   return [x,y,z,C([0x51191c,0x972823,0xbe3a2d,0x9c221a,0xb23228,0x68211e][j]).multiplyScalar(1-.39*abs(x/100)+.07*sin(8*a+3*v))];
 },'Ribbon');
 let count=0;
 const tail=(x,y,z)=>{
  const f=clip((-.084-z)/.08);
  return {Head:1-f,KnightTail:f};
 };
 function lock(points,normal=[0,0,1],pal=wine,sections=10,res=8,hang=false){
   if(pal===wine){
     sections=Math.max(points.length+1,Math.round(sections*(res<=5?.78:hang?.84:.89)));
     if(res===6&&!hang&&normal[0]!==0)res=5;
   }
   const cc=new T.CatmullRomCurve3(points.map(p=>V(...p.slice(0,3))),false,'centripetal');
   const radii=new T.CatmullRomCurve3(points.map(p=>V(p[3],p[4]??p[3]*.48,0)),false,'catmullrom',.42);
   const dir=V(...normal).normalize(),line=[],s=count++,phase=.38+.12*sin(2.85*s);
   const br=pal===wine?1.01+.18*sin(s*5):1;
   // Carry the section's orientation along each bend. A fresh cross product
   // at every row causes flipped clumps where the tail curls toward the eye.
   let previous;
   for(let j=0;j<=sections;j++){
     const t=j/sections,P=cc.getPoint(t),D=cc.getTangent(t),R=radii.getPoint(t);
     const ideal=V().crossVectors(D,dir),len=ideal.length();
     if(len<.01)ideal.copy(previous?.X||V(1,0,0));
     ideal.normalize();
     const X=ideal.clone();
     if(previous){
       X.copy(previous.X).applyQuaternion(new T.Quaternion().setFromUnitVectors(previous.D,D));
       if(X.dot(ideal)<0)ideal.negate();
       X.lerp(ideal,.30*len).normalize();
     }
     const Z=V().crossVectors(X,D).normalize();
     line.push(previous={P,R,X,Z,D});
   }
   // Reduce tessellation inside the cap while keeping the outside curves.
   const sides=pal===gold?4:res;
   grid(sides,sections,(u,v,i,j)=>{
    const {P,R,X,Z}=line[j],a=(u-.5)*tau;
    const p=P.clone().addScaledVector(X,sin(a)*max(.05,R.x)).addScaledVector(Z,cos(a)*max(.06,R.y));
    const high=exp(-(((v-phase)/.167)**2))*clip(.48+.64*sin(3*a-.6+s));
    const satin=clip(.65+.42*cos(a)+.27*sin(2*a+.5)-.5*(v-.45)**2);
    const c=C(pal[0]).lerp(C(pal[1]),satin).lerp(C(pal[2]),clip(.57*cos(a)-.12+high*.55)).lerp(C(pal[3]),high*(pal===gold?.96:.75));
    c.multiplyScalar(br*(pal===gold?1:.63+.37*sin(v*PI)));
    return [p.x,p.y,p.z,c];
   },'Locks',false,hang?tail:'Head',pal!==gold?ribbon:null,.083*sin(s*6.898));
 }
 // The temporal fan follows the skull to the gathered knot. Its lower edge
 // leaves the helix exposed. The root of each strip is buried under the cap.
 for(const s of [1,-1]){
   const side=[s,.08,-.12],front=[s*.65,.06,.8];
   const sweep=(path,n=12,r=6,norm=side)=>lock(path.map(([x,...p])=>[s*x,...p]),norm,wine,n,r);
   sweep([[12,212,-83,4],[26,158,-115,19],[37,98,-111,26],[44,59,-85,23],[40,37,-62,16],[41,12,-53,7],[46,-5,-46,.12]],13,5,[s*.3,0,-1]);
   sweep([[27,224,-74,3],[57,191,-84,24],[74,142,-78,25],[75,97,-57,21],[66,60,-47,21],[55,37,-42,15],[55,18,-43,6],[62,7,-42,.12]]);
   sweep([[25,222,-74,5],[67,188,-51,23],[92,139,-35,21],[90,104,-29,15],[75,74,-24,11],[66,43,-33,3.5],[70,30,-31,.1]],14);
   sweep([[31,199,-85,2],[75,145,-81,18],[77,102,-63,11],[65,66,-52,8],[57,40,-45,5],[68,10,-53,.15]],12,5);
   sweep([[82,157,18,3],[95,128,9,9],[93,126,-24,14],[83,150,-61,16],[57,197,-86,15],[33,232,-73,2]]);
   sweep([[77,173,42,3],[94,148,29,15],[101,145,-9,16],[87,172,-46,16],[64,202,-73,15],[28,223,-78,4]],14);
   sweep([[74,180,48,3],[94,169,27,14],[97,169,-4,14],[85,197,-29,14],[58,219,-58,15],[25,225,-81,3]]);
   sweep([[48,204,48,4],[79,190,36,14],[93,191,3,16],[81,209,-20,13],[53,231,-51,12],[24,234,-73,1]],12,5,[s,.46,.12]);
   sweep([[30,222,47,3],[63,215,31,16],[72,220,-8,18],[47,240,-36,14],[20,237,-70,4]],10,6,[s,.72,.22]);
   sweep([[88,95,-26,2],[72,62,-30,5],[61,46,-27,4],[57,27,-20,2],[49,12,-24,.1]],9,4);
   // Cheek curls from the hairline, separated from the ear and jaw.
   sweep([[65,166,56,3],[86,135,44,13],[85,101,40,10],[73,73,56,8],[83,46,55,6],[91,22,45,4],[84,4,41,2],[76,-9,45,.13]],18,6,front);
   sweep([[70,155,49,2],[94,118,36,9],[85,86,31,6],[83,65,33,4],[99,41,34,2.7],[98,28,35,.1]],11,5,front);
   sweep([[74,135,55,1],[69,97,64,4],[71,78,71,2.5],[83,62,68,.12]],8,4,front);
   sweep([[68,189,37,2],[96,157,39,10],[105,136,31,9],[113,121,24,4],[117,95+s*4,25,1.7],[112,84,27,.1]],12,5,front);
   sweep([[39,212,-20,2],[63,231,-5,6],[86,222,11,5],[98,199,17,3],[106,174+s*9,6,.1]],10,4);
 }
 // The top layers overlap the tucked temple roots above the band.
 for(const s of [-1,1]){
   lock([[21*s,192,58,1],[53*s,210,68,23],[68*s,217,23,25],[53*s,235,-22,20],[33*s,225,-68,7]], [s,.62,.1],wine,12,6);
   lock([[22*s,198,76,1],[44*s,219,67,16],[47*s,244,28,13],[32*s,245,-26,12],[13*s,223,-61,3]], [s*.3,1,0],wine,11,5);
 }
 // An asymmetric sweep pulls away from the part on the wearer's left.
 lock([[-34,210,66,4],[-36,197,93,11],[-28,175,102,10],[-18,148,104,6],[-12,121,101,3],[-20,94,99,.1]],undefined,wine,15,8);
 lock([[-21,176,100,1],[-21,146,106,3],[-17,127,103,1.8],[-19,108,99,.1]],undefined,wine,9,4);
 lock([[20,178,86,1],[-4,202,98,17],[-42,196,95,23],[-76,167,72,22],[-99,143,27,16],[-115,143,-2,5],[-123,154,-27,.1]],[-.2,0,1],wine,18,8);
 lock([[19,181,84,1],[1,213,94,11],[-37,219,90,15],[-76,196,61,13],[-98,179,26,8],[-107,184,-9,.1]],undefined,wine,14,6);
 lock([[19,181,79,3],[18,207,97,4],[-6,229,99,4],[-43,230,84,3],[-66,216,79,.1]],undefined,wine,11,5);
 lock([[-19,181,94,3],[-53,162,93,17],[-78,133,78,15],[-94,120,46,8],[-100,111,38,4],[-105,86,35,.1]],[-.4,0,1],wine,14,7);
 lock([[-27,186,107,1],[-57,166,93,6],[-93,132,55,5],[-111,123,16,3],[-128,126,-18,.11]],undefined,wine,10,4);
 lock([[13,178,83,2],[10,212,75,9],[-11,236,61,19],[-42,238,19,16],[-42,222,-35,8],[-8,220,-69,.1]],[-.1,.72,1],wine,13,6);
 lock([[14,178,82,2],[35,208,96,14],[63,208,80,17],[94,190,58,14],[113,163,31,7],[116,138,24,.1]],[.32,.1,1],wine,15,7);
 lock([[18,178,90,1],[54,193,94,10],[86,172,73,11],[98,142,47,6],[111,129,32,.1]],[.26,.1,1],wine,12,6);
 lock([[17,181,92,1],[44,219,103,5],[75,214,86,5],[106,194,55,2],[117,160,32,.1]],undefined,wine,11,4);
 lock([[14,182,87,2],[37,221,66,12],[41,239,15,19],[24,236,-33,9],[7,221,-66,.1]],[0,.66,1],wine,12,6);
 lock([[20,204,91,3],[43,230,77,5],[41,249,42,3],[22,253,15,.1]],undefined,wine,10,4);
 lock([[10,177,91,2],[9,212,98,9],[-7,239,68,14],[-14,246,8,17],[-9,236,-51,12],[-6,210,-70,.1]],[.1,.8,1],wine,14,7);
 lock([[20,193,70,4],[46,225,62,12],[73,219,44,15],[88,205,12,9],[90,182,-7,.1]],[.42,1,.6],wine,11,6);
 // A high, gathered tail. The back mass swells below the knot and turns
 // back below the nape, with detached tips interleaved across both profiles.
 const spray=(path,normal,n=19,r=6)=>lock(path,normal,wine,n,r,true);
 spray([[0,205,-59,8],[4,238,-90,37,34],[4,251,-126,46,32],[1,221,-153,54,33],[4,185,-179,30],[9,111,-213,.1]],[0,.3,-1],10,7);
 spray([[-9,234,-96,3],[13,263,-148,13],[23,276,-187,15],[11,259,-217,17],[0,201,-239,14],[-6,150,-244,6],[-30,121,-243,.12]], [0,.27,-1],14,6);
 spray([[-2,249,-83,4],[-28,282,-128,14],[-53,291,-172,12],[-90,277,-198,7],[-108,252,-219,.12]],[0,0,1],14,5);
 spray([[-5,233,-74,4],[-10,274,-95,19],[-31,298,-117,14],[-63,304,-121,7],[-92,287,-108,.12]],[-.12,.36,1],17,6);
 for(let j=0;j<6;j++){
   const a=tau*(j+.5)/6,s=sin(a),c=cos(a),h=sin(2.7*j),bend=cos(1.73*j);
   const end=-12+42*h;
   spray([[s*15,221,-76,8],[s*32,257,-112,25,19],[s*50,262+18*c,-149+14*c,25,19],
     [s*67-5,230+25*c,-175+32*c,34,24],[s*69+4,176+25*c,-180+47*c,36,24],
     [s*63+8,122+21*c,-199+45*c,29,18],[s*57,79+end*.48,-190+49*c,24,15],
     [s*52-9,end+54,-188+39*c-22*bend,17,10],[s*43-4,end+16,-202+30*c-18*bend,9,5],
     [s*36+14,end-11,-195+35*c+2*bend,5],[s*35+23,end-24,-182+45*c+5*bend,.15]], [s,.18,c],23);
 }
 for(const s of [1,-1]){
   const tailSide=(path,n=15,r=5,normal=[s,.25,-.1])=>spray(path.map(([x,...p])=>[s*x,...p]),normal,n,r);
   tailSide([[12,228,-75,4],[36,280,-114,11],[63,296+s*12,-154,8],[94,281+s*12,-175,5],[109,252+s*13,-196,3],[101,234+s*9,-210,.1]],14,6,[0,.2,1]);
   tailSide([[7,229,-76,4],[30,270,-115,17],[73,268,-144,18],[98,248,-165,12],[117,230+s*6,-172,5],[131,226+s*8,-178,2.8],[139,235+s*8,-184,.1]],14,6,[0,.34,1]);
   tailSide([[19,243,-92,5],[54,278,-133,18],[80,246,-154,23],[95,198,-182,18],[109,168,-213,9],[102,134,-232,4],[115,111,-221,.1]],16,6);
   tailSide([[39,245,-116,3],[71,217,-178,18],[76,158,-205,16],[91,122+s*8,-208,13],[109,105+s*11,-224,7],[124,110+s*12,-241,3],[131,125+s*8,-248,.1]],14,6);
   tailSide([[22,277,-146,3],[48,268,-186,12],[69,215,-224,18],[75,174,-254,10],[66,132,-259,6],[59,98,-251,2],[65,75,-259,.1]],16,5,[s,0,-.8]);
   tailSide([[49,189,-222,4],[67,136,-227,16],[66,94,-238,14],[48,58,-240,11],[39,13,-228,5],[58,-2,-226,.1]],13,5,[s,0,-.8]);
   tailSide([[69,167,-164,3],[82,127,-170,11],[87,70,-180,15],[70,34,-174,9],[68,8,-159,4],[83,-9,-141,.1]],13);
 }
 // No strand sampler on the silk. Raised selvedges and cut-out tips are
 // real geometry, including the swallowtail visible from the rear.
 const silk=[0x55151e,0x942523,0xc43928,0xaa2824,0x7e1c1e,0xb42b23,0x7a151b];
 grid(22,6,(u,v,i,j)=>{
   const a=tau*u, r=52+4*sin(v*PI)+1.3*sin(3*a);
   const y=(v-.5)*31+2*cos(a*2+v*4);
   return [r*sin(a)-2,230+r*.61*cos(a)+.795*y,-80+r*.795*cos(a)-.61*y,
     C(silk[j]).multiplyScalar(.79+.17*cos(a)+.12*sin(5*a))];
 },'SilkKnot');
 function sash(path,normal,n,shade){
   const curve=new T.CatmullRomCurve3(path.map(p=>V(...p.slice(0,3))));
   const direction=V(...normal).normalize();
   grid(10,n,(u,v,i)=>{
     const notch=[3,0,8,5,13,20,14,7,6,1,4][i],t=v-notch/245*v**9;
     const P=curve.getPoint(t),D=curve.getTangent(t);
     const axis=V().crossVectors(D,direction).normalize(),Z=V().crossVectors(axis,D).normalize();
     const r=t*(path.length-1),k=min(path.length-2,Math.floor(r));
     const w=T.MathUtils.lerp(path[k][3],path[k+1][3],r-k);
     const crinkle=sin(10*u+4*t)*1.8+cos(5*u-5*t);
     P.addScaledVector(axis,w*(2*u-1)).addScaledVector(Z,crinkle);
     const shine=.69+.15*sin(9*u-4*t)+.17*sin(t*PI)+.07*cos(u*11+t*6)+.06*sin(42*u+4*t);
     return [P.x,P.y,P.z,C(i===0||i===10?0x601520:i===2||i===6?0xc43628:0xab2724).multiplyScalar(shade*shine)];
   },'SilkTail',false,tail);
 }
 sash([[-28,236,-74,10],[-62,211,-95,13],[-86,163,-129,14],[-100,111,-139,17],[-107,61,-142,16],[-117,25,-147,14],[-122,-10,-138,15]],[-1,.08,.93],13,1.15);
 sash([[9,228,-82,7],[11,234,-150,11],[9,235,-198,14],[7,211,-243,14],[8,162,-255,15],[8,109,-260,18],[-6,49,-245,16],[-10,-5,-228,15]],[.44,.24,-1],14,1.08);
 // Sculpted gold laurel, attached to the anatomical left temple.
 const leaf=(x,y,k)=>[x,y,100*Math.sqrt(1-(x/101)**2)+5,k,k*.39];
 lock([leaf(42,179,1),leaf(52,164,1.3),leaf(71,142,1.1)],[.55,0,1],gold,7,5);
 for(const [x,y,X,Y] of [[37,181,49,170],[39,169,57,162],[54,182,57,162],[46,157,65,152],[65,172,65,152],[56,148,72,143]]){
  lock([leaf(x,y,.05),leaf((x+X)/2,(y+Y)/2,4.5),leaf(X,Y,.22)],[.61,0,1],gold,4,6);
 }
}

// One continuous, painted pigment sheet. Each lock samples it longitudinally
// with a small offset. The inner and outer faces have different brush marks.
let pigment;
function hairPigment(){
 if(pigment)return pigment;
 const paper=document.createElement('canvas');paper.width=paper.height=512;
 const c=paper.getContext('2d');
 c.scale(1,2/3);c.fillStyle='#eadbd9';c.fillRect(0,0,512,768);
 let seed=54;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function sliver(x0,y0,x1,y1,bend,w,fill){
   const X=(x0+x1)*.5+bend,Y=(y0+y1)*.5;
   c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(X+w,Y,x1,y1);
   c.quadraticCurveTo(X-w,Y,x0,y0);c.closePath();c.fillStyle=fill;c.fill();
 }
 for(const u of [0,256,512]){
   const g=c.createLinearGradient(u-128,0,u+128,0);
   for(const [k,color] of [[0,'#372c34'],[.06,'#8e7b83'],[.25,'#dccace'],[.47,'#fff5ea'],[.78,'#d7bec7'],[.95,'#86707b'],[1,'#352c34']])g.addColorStop(k,color);
   c.fillStyle=g;c.fillRect(u-128,0,256,768);
   for(let i=-3;i<4;i++){
     const x=u+i*35+8*rnd();
     sliver(x-18,-15,x+24,797,-i*17-8,13+rnd()*10,'#311f2d50');
     sliver(x-15,21,x+43,749,-i*14,4+rnd()*3,'#32162077');
     const y=239+i*21+rnd()*42;
     sliver(x-12,y,x+15,y+157,4,29,'#fff3e475');
     sliver(x-8,y-35,x+12,y+131,3,11,'#fff9e5dd');
   }
   for(let i=0;i<13;i++){
     const q=(rnd()-.5)*243, x=u+q, y=rnd()*401-74;
     sliver(x,y,x+16,410+390*rnd(),-q*.3,1+rnd()*3,
       i%4===0?'#fff0df38':i%3===0?'#25132269':'#50233938');
   }
 }
 pigment=new T.CanvasTexture(paper);pigment.colorSpace=T.SRGBColorSpace;
 pigment.anisotropy=4;return pigment;
}
