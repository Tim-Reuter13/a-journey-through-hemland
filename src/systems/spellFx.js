import * as THREE from 'three';
import { block, boxGeometry } from '../art/blocks.js';
import { NO_FLAMES } from '../world/flame/volumes.js';
import { pixelMaterial, pixelTexture, registerPixelTexture, TEXTURE_NAMES } from '../art/pixelTextures.js';

export const SPELL_PARTICLES=112,SCORCH_CAP=40;
/** Funken's fire: a flame block's colour by how much of its life is left (1 = just born, 0 = burnt out). */
export const FLAME_RAMP=[[1,0xfff3c8],[.78,0xffd060],[.55,0xff8a24],[.32,0xe0451a],[0,0x5a1608]];
const TEXEL=1/16,UP=new THREE.Vector3(0,1,0);
if(!TEXTURE_NAMES().includes('scorch'))registerPixelTexture('scorch',p=>{
  p.clear();
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const noise=(x*17+y*31+x*y*7)%23,dx=x-7.5,dy=y-7.5;
    if(dx*dx+dy*dy<39+noise*.8&&!(noise<3&&dx*dx+dy*dy>26))
      p.set(x,y,['#161719','#202023','#29272a','#343032'][noise%4]);
  }
},{cutout:true});

/** Stable marks persist until capacity pressure; the oldest four retire over fade seconds. */
export function createDecalLedger(cap=SCORCH_CAP,fade=.8){
  const items=[];
  return {items,add(value){
    const evicted=items.length>=cap?items.shift():null;
    if(items.length>=Math.max(1,cap-Math.min(4,Math.ceil(cap*.1)))){
      const oldest=items.find(e=>e.fade===null);if(oldest)oldest.fade=fade;
    }
    const entry={value,fade:null,opacity:1};items.push(entry);return evicted?.value??null;
  },update(dt){
    for(let i=items.length-1;i>=0;i--){const e=items[i];if(e.fade===null)continue;
      e.fade=Math.max(0,e.fade-Math.max(0,dt));e.opacity=e.fade/fade;
      if(e.fade<=0)items.splice(i,1);
    }
  },reset(){items.length=0;}};
}

/** Writes a one-unit (16 pixel) decal into a reusable four-corner buffer. */
export function decalCorners(point,normal,heightAt,angle=0,out=new Float32Array(12)){
  const ground=normal.y>.55,horizontal=Math.abs(normal.y)>.999,c=Math.cos(angle),s=Math.sin(angle);
  const length=Math.hypot(normal.x,normal.z)||1;
  const ux=ground||horizontal?1:normal.z/length,uz=ground||horizontal?0:-normal.x/length;
  const vx=ground||horizontal?0:normal.y*normal.x/length,vy=ground||horizontal?0:-length,vz=ground||horizontal?1:normal.y*normal.z/length;
  for(let i=0;i<4;i++){
    const a=(i===1||i===2)?.5:-.5,b=i>=2?.5:-.5,u=a*c-b*s,v=a*s+b*c;
    const x=point.x+ux*u+vx*v,z=point.z+uz*u+vz*v;
    out[i*3]=x+normal.x*.018;out[i*3+1]=ground?heightAt(x,z)+.018:point.y+vy*v+normal.y*.018;
    out[i*3+2]=z+normal.z*.018;
  }
  return out;
}

export function createBurnState(damage=12,duration=2,interval=.5){
  return {elapsed:0,ticks:0,damage,duration,interval,done:false};
}
export function advanceBurn(burn,dt){
  if(burn.done)return 0;
  burn.elapsed=Math.min(burn.duration,burn.elapsed+Math.max(0,dt));
  const count=Math.floor((burn.elapsed+1e-9)/burn.interval),total=Math.ceil(burn.duration/burn.interval);
  const ticks=burn.elapsed>=burn.duration?total:Math.min(total,count),damage=(ticks-burn.ticks)*burn.damage/total;
  burn.ticks=ticks;burn.done=burn.elapsed>=burn.duration;return damage;
}

/** First world contact, without overshooting thin walls or a rising floor. Reuses out. */
export function traceSpellSurface(world,a,b,out={point:new THREE.Vector3(),normal:new THREE.Vector3()}){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.1));
  const point=out.point;let lo=0,hi=0,ground=false,found=false;
  for(let i=1;i<=steps;i++){
    hi=i/steps;point.set(a.x+dx*hi,a.y+dy*hi,a.z+dz*hi);
    ground=point.y<=world.heightAt(point.x,point.z)+.02;
    if(ground||world.segmentBlocked(a,point,0)){found=true;break;}lo=hi;
  }
  if(!found)return null;
  for(let i=0;i<10;i++){
    const mid=(lo+hi)*.5;point.set(a.x+dx*mid,a.y+dy*mid,a.z+dz*mid);
    if(point.y<=world.heightAt(point.x,point.z)+.02||world.segmentBlocked(a,point,0))hi=mid;else lo=mid;
  }
  point.set(a.x+dx*hi,a.y+dy*hi,a.z+dz*hi);out.t=hi;
  ground=point.y<=world.heightAt(point.x,point.z)+.025;out.ground=ground;
  if(ground){
    out.normal.set(world.heightAt(point.x-.0625,point.z)-world.heightAt(point.x+.0625,point.z),.125,
      world.heightAt(point.x,point.z-.0625)-world.heightAt(point.x,point.z+.0625)).normalize();
    point.y=world.heightAt(point.x,point.z);
  }else{
    // Probe the last free position one axis at a time to identify the crossed face.
    const x=point.x,y=point.y,z=point.z;
    out.normal.set(0,0,0);
    point.set(x,a.y+dy*lo,a.z+dz*lo);
    if(world.segmentBlocked(a,point,0))out.normal.x=-Math.sign(dx);
    point.set(a.x+dx*lo,y,a.z+dz*lo);
    if(world.segmentBlocked(a,point,0))out.normal.y=-Math.sign(dy);
    point.set(a.x+dx*lo,a.y+dy*lo,z);
    if(world.segmentBlocked(a,point,0))out.normal.z=-Math.sign(dz);
    if(out.normal.lengthSq()===0){
      if(Math.abs(dx)>Math.abs(dz)&&Math.abs(dx)>Math.abs(dy))out.normal.x=-Math.sign(dx);
      else if(Math.abs(dy)>Math.abs(dz))out.normal.y=-Math.sign(dy);else out.normal.z=-Math.sign(dz)||1;
    }
    out.normal.normalize();point.set(x,y,z);
  }
  return out;
}

/** Owns pooled spell visuals. onBurnDamage(enemy, amount) applies timed damage;
 * onImpact(point, direction, radius) receives borrowed world vectors synchronously.
 * Combat drives update/setCharge/updateBall and reset; no extra main-loop wiring. */
export function createSpellFx(scene,world,{onImpact,onBurnDamage,foes=()=>[],sound=()=>{}}={}){
  const group=new THREE.Group();group.name='Funken effects';scene.add(group);
  const ember=pixelMaterial('ember',{emissive:1}),shellMaterial=pixelMaterial('ember',{tint:0xff713b,emissive:1});
  const emberMap=pixelTexture('ember'),smokeMap=pixelTexture('stone');
  // Each particle owns a glowing material (fire, ember) and a smoke material and swaps between them. Toggling
  // map/blending on one material and flagging needsUpdate made three.js rebuild shader programs mid-fight.
  const particles=Array.from({length:SPELL_PARTICLES},()=>{
    const glow=new THREE.MeshBasicMaterial({color:0xffad54,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    const haze=new THREE.MeshBasicMaterial({map:pixelTexture('stone'),color:0x4a4648,transparent:true,depthWrite:false});
    const mesh=new THREE.Mesh(boxGeometry(TEXEL,TEXEL,TEXEL),glow);mesh.visible=false;group.add(mesh);
    return {mesh,glow,haze,material:glow,velocity:new THREE.Vector3(),life:0,duration:0,type:'',bounce:false,size:1};
  });
  function fireball(){
    // A white-hot coal in the middle; the fire round it is a voxel volume (world/flame) that trails behind the flight.
    const root=new THREE.Group();root.visible=false;group.add(root);
    const shell=block(root,.1875,.1875,.1875,shellMaterial,0,0,0,0,Math.PI/4,0,{shadow:false});
    const core=block(root,.125,.125,.125,pixelMaterial('ember',{tint:0xfff0bd,emissive:2}),0,0,0,0,0,0,{shadow:false});
    return {root,shell,core,active:false,release:null,trail:0,age:0,last:new THREE.Vector3(),tail:new THREE.Vector3(0,1,0),phase:Math.random()};
  }
  const balls=Array.from({length:8},fireball),charge=fireball();
  const flashes=Array.from({length:8},()=>{const root=new THREE.Object3D();group.add(root);return {root,life:0,release:null};});
  const ledger=createDecalLedger(),decals=Array.from({length:SCORCH_CAP},()=>{
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(12),3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geometry.setIndex([0,2,1,0,3,2]);
    const material=new THREE.MeshBasicMaterial({map:pixelTexture('scorch'),transparent:true,alphaTest:.05,depthWrite:false,
      side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    const mesh=new THREE.Mesh(geometry,material);mesh.visible=false;mesh.name='Charred pixel scorch';group.add(mesh);return mesh;
  });
  const patches=Array.from({length:12},()=>({point:new THREE.Vector3(),life:0,emit:0,phase:0,flip:0})),burns=new Map();
  // Everything that burns longer than a spark is a baked fluid fire: balls, impacts, patches, burning foes; the hands apart.
  const flames=world.flames??NO_FLAMES,fires=flames.channel(),chargeFire=flames.channel(),handFire=flames.channel();
  const blasts=Array.from({length:6},()=>({point:new THREE.Vector3(),up:new THREE.Vector3(0,1,0),age:9,flip:0,voxel:.1}));
  const BLAST=1.4;
  const emitPoint=new THREE.Vector3(),emitDirection=new THREE.Vector3(),local=new THREE.Vector3();
  let time=0,chargeEmit=0;
  // Fire (HUMANITY polish): flames are glowing blocks that rise on their own heat, swirl, swell and burn
  // down from white-yellow through orange to a dull red; sparks shoot out and arc down; smoke rolls up grey.
  const FLAME=FLAME_RAMP,flameColor=new THREE.Color(),flameNext=new THREE.Color();
  function rampColor(f){for(let i=1;i<FLAME.length;i++)if(f>=FLAME[i][0]){const [a,ca]=FLAME[i-1],[b,cb]=FLAME[i];return flameColor.setHex(cb).lerp(flameNext.setHex(ca),(f-b)/(a-b));}return flameColor.setHex(FLAME.at(-1)[1]);}
  function emit(point,direction,type,count,burst=false,scale=1){
    // Reserve forty slots for a readable impact even after a long flight.
    const limit=burst?particles.length:particles.length-40;
    for(let i=0;i<limit&&count>0;i++){
      const p=particles[i];
      if(p.life>0)continue;count--;
      const smoke=type==='smoke',fire=type==='fire';p.type=type;p.bounce=false;
      p.duration=p.life=smoke?1.2+Math.random()*.9:fire?.3+Math.random()*.28:.35+Math.random()*.45;
      p.size=(smoke?3+Math.random()*2.5:fire?1.6+Math.random()*1.8:1)*scale;
      p.mesh.visible=true;p.mesh.position.copy(point);p.mesh.scale.setScalar(p.size);
      p.mesh.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3);
      p.material=smoke?p.haze:p.glow;p.mesh.material=p.material;
      p.material.color.setHex(smoke?0x4a4648:fire?0xfff3c8:0xffc860);
      p.material.opacity=smoke?.4:1;
      if(fire){p.velocity.copy(direction).multiplyScalar(.6*scale);p.velocity.x+=(Math.random()-.5)*.9*scale;p.velocity.z+=(Math.random()-.5)*.9*scale;p.velocity.y+=1+Math.random()*1.2*scale;}
      else if(smoke){p.velocity.copy(direction).multiplyScalar(.3);p.velocity.x+=(Math.random()-.5)*.5;p.velocity.z+=(Math.random()-.5)*.5;p.velocity.y+=.5;}
      else{p.velocity.copy(direction).multiplyScalar(1.5+Math.random()*2);p.velocity.x+=(Math.random()-.5)*3.2;p.velocity.z+=(Math.random()-.5)*3.2;p.velocity.y+=1.2+Math.random()*2.2;}
      p.swirl=Math.random()*6.28;
    }
  }
  /** A flame held in a hand (third person): small flames and sparks at a steady rate, a warm light. */
  let handTimer=0,handLight=null;const handPoint=new THREE.Object3D();group.add(handPoint);
  function handFlame(point,dt){
    handFire.begin();
    if(!point){handLight?.();handLight=null;return;}
    handPoint.position.copy(point);handLight??=world.lights?.follow(handPoint,{color:0xff8a3a,intensity:1.4,distance:3.2});
    handTimer+=dt;while(handTimer>.25){handTimer-=.25;emit(point,UP,'ember',1,false,.6);}
    handFire.put('blaze',point.x,point.y-.03,point.z,.026,{power:.8,rate:1.15,glow:.5});
  }
  function releaseBall(ball){ball.release?.();ball.release=null;ball.active=false;ball.root.visible=false;}
  function startBall(point){
    const ball=balls.find(b=>!b.active);if(!ball)return null;
    ball.active=true;ball.root.visible=true;ball.root.position.copy(point);ball.root.scale.setScalar(1);ball.age=ball.trail=0;ball.last.copy(point);ball.tail.set(0,1,0);
    ball.release=world.lights?.follow(ball.root,{color:0xff8b35,intensity:4,distance:5});return ball;
  }
  function updateBall(ball,dt){
    ball.age+=dt;ball.trail+=dt;ball.shell.rotation.y+=dt*7;ball.shell.rotation.z=Math.sin(ball.age*13)*.35;
    ball.core.scale.setScalar(1+Math.sin(ball.age*77)*.2);
    if(ball.trail>=.06){ball.trail%=.06;emitDirection.set(0,.1,0);emit(ball.root.position,emitDirection,'ember',1);if(Math.random()<.5)emit(ball.root.position,emitDirection,'smoke',1);}
    // The flames stream back along the way it came.
    local.subVectors(ball.last,ball.root.position);if(local.lengthSq()>1e-6)ball.tail.lerp(local.normalize(),Math.min(1,dt*18)).normalize();ball.last.copy(ball.root.position);
  }
  function setCharge(point,progress,dt){
    chargeFire.begin();if(progress===null){releaseBall(charge);chargeEmit=0;return;}
    if(!charge.active){charge.active=true;charge.root.visible=true;charge.release=world.lights?.follow(charge.root,{color:0xff9c45,intensity:1.6,distance:3});}
    charge.root.position.copy(point);charge.root.scale.setScalar(.3+progress*.65);charge.core.scale.setScalar(1+Math.sin(time*85)*.2);
    charge.shell.rotation.set(time*4,time*9,0);chargeEmit+=dt;
    const voxel=.008+progress*.014;chargeFire.put('blaze',point.x,point.y-voxel*3,point.z,voxel,{power:.55+progress*.45,rate:1.3,glow:.6});
    if(chargeEmit>.065){chargeEmit%=.065;emitDirection.set(0,.4,0);emit(point,emitDirection,'ember',1,false,.35);sound('crackle');}
  }
  function scorch(point,normal,object=null){
    let mesh=decals.find(m=>!ledger.items.some(e=>e.value===m));if(!mesh)mesh=ledger.items[0].value;
    mesh.removeFromParent();group.add(mesh);mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.setScalar(1);
    const attribute=mesh.geometry.attributes.position;
    const heightAt=object?(x,z)=>point.y-(normal.x*(x-point.x)+normal.z*(z-point.z))/normal.y:(x,z)=>world.heightAt(x,z);
    decalCorners(point,normal,heightAt,(Math.random()-.5)*.3,attribute.array);
    if(object){
      object.updateWorldMatrix(true,false);
      for(let i=0;i<4;i++){local.fromBufferAttribute(attribute,i);object.worldToLocal(local);attribute.setXYZ(i,local.x,local.y,local.z);}
      object.add(mesh);
    }
    attribute.needsUpdate=true;mesh.geometry.computeBoundingSphere();mesh.material.opacity=1;mesh.visible=true;ledger.add(mesh);
  }
  /** `crown`: it went off among the leaves of a tree, so there is no surface to char. */
  function impact(point,direction,normal=UP,{enemy=false,object=null,crown=false}={}){
    emitDirection.copy(normal).multiplyScalar(.7).addScaledVector(direction,-.2);
    emit(point,emitDirection,'ember',26,true);emit(point,normal,'smoke',6,true,1.4);
    // The fireball going off: a burst of the fluid simulation, pushed away from what it hit.
    const blast=blasts.reduce((a,b)=>b.age>a.age?b:a);blast.age=0;blast.flip=Math.floor(Math.random()*8);blast.voxel=enemy?.105:.14;
    blast.up.copy(UP).addScaledVector(normal,normal.y<-.5?0:.35).normalize();blast.point.copy(point).addScaledVector(normal,blast.voxel*4).addScaledVector(blast.up,-blast.voxel*5.5);
    let flash=flashes.find(f=>f.life<=0);if(!flash)flash=flashes[0];flash.release?.();flash.root.position.copy(point).addScaledVector(normal,.22);flash.life=.13;
    flash.release=world.lights?.follow(flash.root,{color:0xffbd6b,intensity:12,distance:7});
    if(crown);else if(enemy){emitPoint.set(point.x,world.heightAt(point.x,point.z),point.z);scorch(emitPoint,UP);}
    else scorch(point,normal,object);
    if(!object&&!crown&&!enemy&&normal.y>.55){
      const patch=patches.find(p=>p.life<=0)||patches[0];patch.point.set(point.x,world.heightAt(point.x,point.z)+.04,point.z);patch.life=2.4;patch.emit=0;
      patch.phase=Math.random();patch.flip=Math.floor(Math.random()*8);
    }
    sound('fireImpact');onImpact?.(point,direction,2.5);
    // The fire catches in the world (systems/wildfire.js): on the ground, grass and trees; on a wall only what is below it.
    // A body that is hit burns itself; the ground under it does not.
    if(!enemy&&(normal.y>.3||!object))api.onIgnite?.(point,normal);
  }
  const AFLAME=8; // seconds: as long as the mark "Brennend" stands over a head (systems/elements.js)
  function douse(enemy){burns.get(enemy)?.release?.();burns.delete(enemy);if(enemy.auras)delete enemy.auras.feuer;}
  function ignite(enemy,damage=12){
    if(enemy.dead||enemy.auras?.nass>0)return;
    (enemy.auras??={}).feuer=Math.max(enemy.auras.feuer||0,1);
    const previous=burns.get(enemy);
    // Repeated hits refresh duration, without stacking separate damage streams.
    if(previous){previous.burn=createBurnState(damage*1.6,AFLAME,1);return;}
    burns.set(enemy,{enemy,burn:createBurnState(damage*1.6,AFLAME,1),emit:0,seed:Math.random(),last:enemy.model.position.clone(),lean:new THREE.Vector3()});
  }
  /** Fire that wraps a body: one volume in the shape of a man or a beast, turned with it and blown back by its own running. */
  const embers=[],bodyAt=new THREE.Vector3();
  function wrapBody(enemy,seed,power,lean){
    const root=enemy.model,beast=enemy.kind==='wolf'||enemy.prey,scale=root.scale.y||1;
    fires.put(beast?'beast':'man',root.position.x,root.position.y-.04,root.position.z,(beast?.062:.07)*scale,
      {phase:seed,flip:seed>.5?1:0,power,rate:1.1,yaw:root.rotation.y,leanX:lean.x,leanZ:lean.z,glow:.9*power});
  }
  function burnBody(state,dt){
    const {enemy,burn}=state,at=enemy.model.position,left=Math.max((enemy.auras?.feuer||0)*AFLAME,0),power=Math.min(1,.35+burn.elapsed*2.6,left*.5+.3);
    if(dt>0){local.subVectors(state.last,at).multiplyScalar(.2/dt);local.y=0;local.clampLength(0,.8);state.lean.lerp(local,Math.min(1,dt*7));state.last.copy(at);}
    state.release??=world.lights?.follow(enemy.model,{color:0xff8a35,intensity:0,distance:7});
    if(state.release?.light)state.release.light.intensity=7*power*(.85+.15*Math.sin(time*19+state.seed*9));
    wrapBody(enemy,state.seed,power,state.lean);
  }
  /** Whoever dies burning burns on where he lies, lower and lower. */
  function smoulder(state){state.release?.();burns.delete(state.enemy);if(embers.length>8)embers.shift();embers.push({enemy:state.enemy,life:6,seed:state.seed});}
  function burnDead(dt){
    for(let i=embers.length-1;i>=0;i--){
      const e=embers[i],model=e.enemy.model;e.life-=dt;if(e.life<=0||!model.parent){embers.splice(i,1);continue;}
      const chest=model.userData?.rig?.chest;if(chest)chest.getWorldPosition(bodyAt);else bodyAt.copy(model.position);
      const left=Math.min(1,e.life/4);bodyAt.y=Math.max(world.heightAt(bodyAt.x,bodyAt.z),bodyAt.y-.45);
      fires.put('pyre',bodyAt.x,bodyAt.y-.04,bodyAt.z,.062,{phase:e.seed,flip:Math.floor(e.seed*8),power:.2+left*.55,glow:.6*left});
    }
  }
  function update(dt){
    time+=dt;
    for(const p of particles){if(p.life<=0)continue;
      p.life=Math.max(0,p.life-dt);if(p.life<=0){p.mesh.visible=false;continue;}
      const smoke=p.type==='smoke',fire=p.type==='fire',fade=p.life/p.duration;
      if(fire){p.velocity.y+=dt*3.2;p.velocity.multiplyScalar(Math.exp(-dt*2.2));p.swirl+=dt*9;p.velocity.x+=Math.cos(p.swirl)*dt*1.4;p.velocity.z+=Math.sin(p.swirl)*dt*1.4;}
      else p.velocity.y+=dt*(smoke?.45:-6);
      p.mesh.position.addScaledVector(p.velocity,dt);
      p.mesh.rotation.x+=dt*2;p.mesh.rotation.z+=dt*3;
      const ground=world.heightAt(p.mesh.position.x,p.mesh.position.z)+TEXEL/2;
      if(!smoke&&!fire&&p.mesh.position.y<ground){
        p.mesh.position.y=ground;
        if(!p.bounce&&p.type==='ember'){p.bounce=true;p.velocity.y=Math.abs(p.velocity.y)*.36;p.velocity.x*=.55;p.velocity.z*=.55;}
        else {p.life=0;p.mesh.visible=false;continue;}
      }
      if(fire){p.material.color.copy(rampColor(fade));p.material.opacity=Math.min(1,fade*2.2);p.mesh.scale.setScalar(p.size*(fade>.7?.7+(1-fade)*1.6:Math.max(.25,fade*1.5)));}
      else{p.material.opacity=smoke?fade*.4:Math.min(1,fade*3);if(!smoke)p.material.color.setHex(fade>.5?0xffe39a:0xff7a2a);
        p.mesh.scale.setScalar(p.size*(smoke?1+(1-fade)*1.8:Math.max(.2,fade)));}
    }
    for(const f of flashes)if(f.life>0){f.life-=dt;if(f.life<=0){f.release?.();f.release=null;}}
    fires.begin();
    for(const ball of balls)if(ball.active)fires.put('blaze',ball.root.position.x-ball.tail.x*.14,ball.root.position.y-ball.tail.y*.14,ball.root.position.z-ball.tail.z*.14,.05,{up:ball.tail,phase:ball.phase,rate:1.6,glow:.9});
    for(const b of blasts)if(b.age<BLAST){b.age+=dt;fires.put('burst',b.point.x,b.point.y,b.point.z,b.voxel,{up:b.up,age:b.age,flip:b.flip,glow:Math.max(0,1-b.age*2.2)*2});}
    for(const p of patches)if(p.life>0){
      p.life-=dt;p.emit+=dt;const left=Math.max(0,Math.min(1,p.life/2.2));
      fires.put('pyre',p.point.x,p.point.y-.06,p.point.z,.072,{phase:p.phase,flip:p.flip,power:.2+left*.6,glow:.6*left});
      if(p.emit>.3){p.emit%=.3;emitPoint.copy(p.point);emitPoint.x+=(Math.random()-.5)*.65;emitPoint.z+=(Math.random()-.5)*.65;
        emitDirection.set(0,.15,0);emit(emitPoint,emitDirection,'ember',1);emit(emitPoint,UP,'smoke',1);}
    }
    // Whoever carries the mark burns, whatever lit it (a swirl, a brand, burning ground).
    for(const enemy of foes())if(!enemy.dead&&!enemy.prey&&enemy.auras?.feuer>.05&&!burns.has(enemy))burns.set(enemy,{enemy,burn:createBurnState(8,AFLAME,1),emit:0,seed:Math.random(),last:enemy.model.position.clone(),lean:new THREE.Vector3()});
    for(const state of burns.values()){
      const enemy=state.enemy;
      if(enemy.dead){smoulder(state);continue;}
      // Wading into water puts a burning man out in a cloud of steam; a burning man sets dry grass alight.
      const wet=world.water?.at(enemy.model.position.x,enemy.model.position.z);
      if(wet&&wet.depth>.35){douse(enemy);api.onSteam?.(enemy.model.position.x,enemy.model.position.z,5);continue;}
      state.spread=(state.spread||0)+dt;if(state.spread>2.6){state.spread=0;if(Math.random()<.35)api.onIgnite?.(enemy.model.position,UP,false,{power:.6,radius:0,energy:1});}
      const damage=advanceBurn(state.burn,dt);if(damage>0)onBurnDamage?.(enemy,damage);
      if(enemy.dead){smoulder(state);continue;}
      // The flames last exactly as long as the mark: put out by a reaction, they are gone; fed by another spell, they stay.
      if(!(enemy.auras?.feuer>0)){douse(enemy);continue;}
      burnBody(state,dt);
      state.emit+=dt;if(state.emit>.2){state.emit%=.2;emitPoint.copy(enemy.model.position);
        emitPoint.x+=(Math.random()-.5)*.55;emitPoint.z+=(Math.random()-.5)*.5;emitPoint.y+=(enemy.kind==='wolf'?.6:1)+Math.random()*.8;
        emit(emitPoint,UP,'ember',1);emit(emitPoint,UP,'smoke',1);}
    }
    burnDead(dt);
    ledger.update(dt);for(const mesh of decals)mesh.visible=false;
    for(const entry of ledger.items){entry.value.visible=true;entry.value.material.opacity=entry.opacity;}
  }
  function reset(){
    for(const ball of balls)releaseBall(ball);releaseBall(charge);chargeEmit=0;
    for(const f of flashes){f.release?.();f.release=null;f.life=0;}
    for(const p of particles){p.life=0;p.mesh.visible=false;}
    fires.begin();chargeFire.begin();handFire.begin();for(const b of blasts)b.age=9;
    embers.length=0;for(const p of patches)p.life=0;for(const enemy of [...burns.keys()])douse(enemy);ledger.reset();
    for(const mesh of decals){mesh.visible=false;mesh.removeFromParent();group.add(mesh);}
  }
  const api={startBall,updateBall,releaseBall,setCharge,impact,ignite,update,reset,handFlame,onIgnite:null,treeAt:null,onSteam:null,
    /** Puts out a burning foe (frost, water). */
    douse,burning:enemy=>burns.has(enemy),
    state:()=>({spellParticles:particles.reduce((n,p)=>n+(p.life>0),0),scorches:ledger.items.length,burning:burns.size,smoulders:patches.filter(p=>p.life>0).length}),
    /** Shows every pooled material for one shader-compile pass (see graphics.compile), then hides them again. */
    warm(on){for(const p of particles){p.mesh.visible=on;}for(const m of decals)m.visible=on;},
    dispose(){reset();group.removeFromParent();for(const p of particles){p.glow.dispose();p.haze.dispose();}for(const m of decals){m.geometry.dispose();m.material.dispose();}},
  };
  return api;
}
