// MIT · ai_assisted: true · human_reviewed: true
// Floor 054 owns the visual layer only. The original controller still owns
// movement, interaction, quest gear, the strike window and the sword trail.
import * as T from 'three';

let source=null;
export function swordsmanSource(){return source}
export async function prepareSwordsman(choice){
  if(choice==='classic'){source=null;return}
  if(source)return;
  const cancel=new AbortController();
  const timer=setTimeout(()=>cancel.abort(),12000);
  try{
    const [{GLTFLoader},{MeshoptDecoder},bytes]=await Promise.all([
      import('../floor-041/vendor/loaders/GLTFLoader.js'),
      import('../floor-041/vendor/libs/meshopt_decoder.module.js'),
      fetch(new URL('./models/swordsman-v4.glb',import.meta.url),{signal:cancel.signal})
        .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer()})
    ]);
    const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'');
    const meshes=[];
    gltf.scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});
    gltf.scene.updateMatrixWorld(true);
    const [body,back]=meshes,groups=gltf.parser.json.asset.extras.groups;
    const clips=Object.fromEntries(gltf.animations.map(c=>[c.name,c]));
    if(!body?.material.map||body.skeleton.bones.length!==46||!back||!clips.Run||!clips.Idle||
       body.geometry.index.count!==29021*3||back.geometry.index.count!==936*3||
       groups[0].length!==body.geometry.attributes.position.count)throw Error('unexpected V4 layout');
    source={body,back,parts:groups[0].pieces,gear:groups[1].pieces,clips};
  }catch(e){
    source=null;
    console.warn('054: using original player',e.message);
  }finally{clearTimeout(timer)}
}

// Group labels refer to the bind pose in the 054 game asset. The same
// expression clock drives the photo double, conversations and travel.
function expressionMesh(g,parts){
  const p=g.attributes.position;
  const channel=()=>new T.BufferAttribute(new Float32Array(3*p.count),3);
  const left=channel(),right=channel(),gaze=channel(),smile=channel(),talk=channel();
  let at=0;
  for(const [part,n] of parts){
    for(let i=at;i<at+n;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(y>1.506&&y<1.548&&z>.027&&(part==='iris'||part==='eyes')&&Math.abs(x)>.009){
        (x<0?left:right).setY(i,(1.528-y)*.94);
        if(part==='iris'&&n!==55&&n!==25)gaze.setX(i,.005);
      }
      if(part==='eyes'&&n===50&&y<1.485){
        smile.setXYZ(i,x*.12,Math.abs(x)*.17,.0007);
        talk.setY(i,(y-1.466)*1.65-.002);
      }
    }
    at+=n;
  }
  g.morphAttributes.position=[left,right,gaze,smile,talk];
  g.morphTargetsRelative=true;
}

// Do not share an AnimationMixer, live skeleton, material or morph slider
// with any other visit. The immutable atlas stays with the page.
function instance(root){
  const {body,back,clips,parts}=source;
  const original=body.skeleton, rig=original.bones[0].clone(true);
  const bones=original.bones.map(b=>rig.getObjectByName(b.name));
  const joints=Object.fromEntries(bones.map(b=>[b.name,b]));
  const skeleton=new T.Skeleton(bones,original.boneInverses.map(m=>m.clone()));
  const mesh=(src,name)=>{
    const g=src.geometry.clone();
    if(src===body)expressionMesh(g,parts);
    const part=new T.SkinnedMesh(g,src.material.clone());
    part.name=name;
    part.castShadow=part.receiveShadow=true;
    part.bind(skeleton,src.bindMatrix);
    part.boundingSphere=new T.Sphere(new T.Vector3(0,.94,0),1.55);
    return part;
  };
  const skin=mesh(body,'SwordsmanV4'),mount=mesh(back,'SwordsmanV4_Back');
  root.add(rig,skin,mount);
  const mixer=new T.AnimationMixer(rig);
  const idle=mixer.clipAction(clips.Idle).play(),run=mixer.clipAction(clips.Run).play();
  function sample(time,phase,walk){
    idle.time=time%clips.Idle.duration;
    run.time=(phase%1)*clips.Run.duration;
    idle.setEffectiveWeight(1-walk);
    run.setEffectiveWeight(walk);
    mixer.update(0);
  }
  function dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(rig);
    for(const m of [skin,mount]){m.geometry.dispose();m.material.dispose()}
    skeleton.dispose();
  }
  return {rig,skin,mount,joints,sample,dispose};
}

// In selected poses the sleeve follows a 054 controller. A pose is expressed
// in character space, never in camera space or in the player's travel frame.
function relative(b,root,out){
  out.identity();
  for(let p=b;p!==root;p=p.parent)out.premultiply(p.quaternion);
  return out;
}
const unitZ=new T.Vector3(0,0,1);
function bridge(root,joints){
  const scratch=new T.Quaternion(),aim=new T.Quaternion();
  const inverse=new T.Matrix4();
  const offsets=new Map();
  for(const [key,b] of Object.entries(joints)){
    const angle=key.startsWith('Arm')?.35:key.startsWith('Forearm')||key.startsWith('Hand')?.38:0;
    const offset=new T.Quaternion().setFromAxisAngle(unitZ,key.endsWith('R')?angle:-angle);
    offsets.set(b,offset.multiply(relative(b,root,scratch)));
  }
  function follow(key,driver,weight){
    if(weight<=0)return;
    const b=joints[key];
    relative(driver,root,aim).multiply(offsets.get(b));
    relative(b.parent,root,scratch).invert();
    b.quaternion.slerp(aim.premultiply(scratch),weight);
  }
  // The fitted glove is about 4 cm inboard of the original hand pivot.
  const grip=new T.Vector3(-.345,.802,.034);
  const wrist=joints.HandR;
  const pivot=grip.applyMatrix4(inverse.copy(wrist.matrixWorld).invert());
  function align(sword){
    wrist.updateWorldMatrix(true,false);
    sword.parent.updateWorldMatrix(true,false);
    sword.position.copy(pivot).applyMatrix4(wrist.matrixWorld)
      .applyMatrix4(inverse.copy(sword.parent.matrixWorld).invert());
  }
  return {follow,align};
}

// The two stage flowers keep their dawn/dusk colours. A low-profile circlet
// replaces the ornate back-mount fasteners while worn, within 30k triangles.
function wardrobe({skin,mount,joints}){
  const points=[],colors=[],groups=[];
  function vertex(x,y,z,k){points.push(x,y,z);groups.push(k);colors.push(1,1,1)}
  const {sin,cos,PI}=Math;
  for(let i=0;i<24;i++){
    const a=i*PI/12,b=a+PI/12;
    const ring=(u,t)=>vertex(.137*sin(u),1.626+.009*cos(u*2)+t,.144*cos(u)-.009,0);
    ring(a,0);ring(a,.016);ring(b,0);ring(b,0);ring(a,.016);ring(b,.016);
    if(i%3)continue;
    const petal=(p,r,k)=>vertex(.145*sin(a)+r*sin(p)*cos(a),
      1.64+.009*cos(a*2)+r*cos(p),.15*cos(a)-.009-r*sin(p)*sin(a),k);
    for(let j=0;j<12;j++){
      petal(0,0,2);petal(j*PI/6,j%2?.011:.028,1);
      petal((j+1)*PI/6,j%2?.028:.011,1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const wreath=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
  wreath.name='V4_Laurel';wreath.visible=false;
  joints.Head.add(wreath);
  wreath.applyMatrix4(joints.Head.matrixWorld.clone().invert());
  const original=mount.geometry.index;
  const simple=[],keep=new Set([0,1,2,3,8,9,10,12,13,15,16,17,25,26]);
  let stop=0;
  source.gear.forEach(([,n],part)=>{
    const end=stop+n;
    if(keep.has(part))for(const i of original.array)if(i>=stop&&i<end)simple.push(i);
    stop=end;
  });
  const lightIndex=new T.Uint16BufferAttribute(simple,1);
  const attr=skin.geometry.attributes,plain=source.body.geometry.attributes.color;
  const edge=[];
  let start=0;
  for(const [label,n] of source.parts){
    if(label==='sleeves')for(let i=start;i<start+n;i++){
      const y=attr.position.getY(i);
      if(y<.915)edge.push(i);
    }
    start+=n;
  }
  function equip(cuffs,crown){
    if(cuffs!==undefined){
      for(const i of edge){
        if(!cuffs)attr.color.copyAt(i,plain,i);
        else if(plain.getX(i)>.4)attr.color.setXYZ(i,.98,.57,.09);
        else attr.color.setXYZ(i,.018,.48,.45);
      }
      attr.color.needsUpdate=true;
    }
    if(crown===undefined)return;
    wreath.visible=crown==='dawn'||crown==='dusk';
    const index=wreath.visible?lightIndex:original;
    if(mount.geometry.index!==index){
      // Release the previous GPU index buffer before switching attachments.
      mount.geometry.dispose();
      mount.geometry.setIndex(index);
    }
    if(!wreath.visible)return;
    const palette=[0x185840,crown==='dawn'?0xff9935:0x9987ff,0xffefad].map(c=>new T.Color(c));
    groups.forEach((k,i)=>g.attributes.color.setXYZ(i,...palette[k].toArray()));
    g.attributes.color.needsUpdate=true;
  }
  return {equip,dispose(){g.dispose();wreath.material.dispose()}};
}

export function wearSwordsman(actor){
  if(!source)return null;
  const {root,body,blade,sword,head,spine,chest,limbs,eyes,wink,pupils}=actor;
  const model=instance(root),{skin,mount,joints}=model;
  root.updateMatrixWorld(true);
  const {follow,align}=bridge(root,joints),gear=wardrobe(model);
  root.userData.swordsman='v4';
  body.visible=false;
  const sliders=skin.morphTargetInfluences;
  function face(state){
    sliders[0]=1-eyes.scale.y;
    sliders[1]=1-eyes.scale.y*wink.scale.y;
    sliders[2]=pupils[0].position.x/.0068;
    sliders[3]=state.smile||0;
    sliders[4]=state.speech||0;
    return state;
  }
  function arms(strength){
    for(const limb of limbs){
      const suffix=limb.s<0?'R':'L';
      follow('Arm'+suffix,limb.arm,strength);
      follow('Forearm'+suffix,limb.elbow,strength);
      follow('Hand'+suffix,limb.hand,strength);
    }
  }
  // Restore the sampled transforms before the next mixer evaluation: Three
  // skips identical track values when a photo freezes the same instant.
  const drivers=['Spine','Chest','Head','ArmL','ArmR','ForearmL','ForearmR','HandL','HandR'];
  const sampled=drivers.map(n=>joints[n].quaternion.clone());
  function update(time,dt,gait,walk,state,wave,weights){
    drivers.forEach((n,i)=>joints[n].quaternion.copy(sampled[i]));
    model.sample(time,gait/(2*Math.PI),T.MathUtils.clamp(walk,0,1));
    drivers.forEach((n,i)=>sampled[i].copy(joints[n].quaternion));
    const combat=!!(state.guard||state.hit||state.dodge||state.attack);
    const motion=combat?1:wave;
    follow('Spine',spine,motion*.8);
    follow('Chest',chest,motion*.84);
    follow('Head',head,Math.max(motion,.65*(1-walk)));
    arms(blade.visible?1:wave);
    mount.visible=!blade.visible;
    if(blade.visible)align(sword);
    face(weights);
  }
  function pose(){
    mount.visible=true;
    follow('Chest',chest,1);
    follow('Head',head,1);
    arms(1);
  }
  return {update,pose,face,equip:gear.equip,dispose(){gear.dispose();model.dispose()}};
}
