// The playground: loads character.glb + rig.json and lets the engine move him.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {World,Character,sub,add,mul,mad,dot,len,norm,clamp,lerp,qmul} from './engine.js';
import {fit} from './body.js';
const $=s=>document.querySelector(s),canvas=$('canvas'),msg=t=>{$('#msg').textContent=t};
const base=new URLSearchParams(location.search).get('character')||'.';       // ?character=folder
let rig,glb;try{[rig,glb]=await Promise.all([fetch(base+'/rig.json').then(r=>{if(!r.ok)throw 0;return r.json()}),new GLTFLoader().loadAsync(base+'/character.glb')])}catch(e){msg('The character did not load. Put character.glb and rig.json next to index.html and open the folder through a small web server: python3 -m http.server');throw e}

const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,.05,90);scene.background=new THREE.Color('#cfd6d8');scene.fog=new THREE.Fog('#cfd6d8',14,38);
scene.add(new THREE.HemisphereLight('#eef6ff','#c9bca9',2.3));const sun=new THREE.DirectionalLight('#fff1dc',2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:20});scene.add(sun,sun.target);
{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#b9b2a6';g.fillRect(0,0,256,256);g.fillStyle='#b1aa9d';g.fillRect(0,0,128,128);g.fillRect(128,128,128,128);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(60,60);t.anisotropy=8;t.colorSpace=THREE.SRGBColorSpace;const f=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.MeshStandardMaterial({map:t,roughness:.95}));f.rotation.x=-Math.PI/2;f.receiveShadow=true;scene.add(f)}

/* the character: his bones follow the engine's body parts */
const F=fit(rig),world=new World(),man=new Character(world,F.rig,F.opt);world.beforeStep=h=>man.forces(h);
const bones=rig.bones.map(b=>{const o=new THREE.Bone();o.name=b.name;scene.add(o);return o}),index=Object.fromEntries(rig.bones.map((b,i)=>[b.name,i])),inverse=rig.bones.map(b=>new THREE.Matrix4().makeTranslation(-b.p[0],-b.p[1],-b.p[2])),skeleton=new THREE.Skeleton(bones,inverse);
glb.scene.updateMatrixWorld(true);const parts=[];glb.scene.traverse(o=>{if(o.isSkinnedMesh)parts.push(o)});
for(const o of parts){const g=o.geometry,si=g.attributes.skinIndex,map=o.skeleton.bones.map(b=>index[b.name]??0),s2=new Uint16Array(si.count*4);for(let i=0;i<si.count;i++)for(let k=0;k<4;k++)s2[i*4+k]=map[si.getComponent(i,k)];g.setAttribute('skinIndex',new THREE.BufferAttribute(s2,4));
  const m=new THREE.SkinnedMesh(g,o.material);if(o.material.map)o.material.map.anisotropy=8;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.bind(skeleton,new THREE.Matrix4());scene.add(m)}
const follow=()=>rig.bones.forEach((b,i)=>{const s=man.bone(b.name);bones[i].position.set(...s.x);bones[i].quaternion.set(...(F.turn[b.name]?qmul(s.q,F.turn[b.name]):s.q));bones[i].scale.setScalar(F.k)});

/* things to throw */
const balls=[],ballG=new THREE.SphereGeometry(1,32,20),ballM=new THREE.MeshStandardMaterial({color:'#b5472f',roughness:.5});
function ball(from,v,r=.16,m=9){const b=world.addBall(from,r,m,{v});b.mesh=new THREE.Mesh(ballG,ballM);b.mesh.scale.setScalar(r);b.mesh.castShadow=true;scene.add(b.mesh);balls.push(b);if(balls.length>12){const o=balls.shift();scene.remove(o.mesh);world.remove(o)}}

/* camera and hands */
const tall=rig.height*F.k,cam={a:.35,e:.12,d:tall*2.5,t:[0,tall*.5,0]},ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let tool='push',slow=1,drag=null;
const aim=(x,y)=>{ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,camera);return{o:ray.ray.origin.toArray(),d:ray.ray.direction.toArray()}};
function use(x,y){const{o,d}=aim(x,y);let t=1e9,best=null;for(const b of man.list)for(const s of b.shapes){const m=sub(o,b.wp(s.o)),k=dot(m,d),q=k*k-(dot(m,m)-(s.r+.03)**2);if(q>0&&-k-Math.sqrt(q)<t){t=-k-Math.sqrt(q);best=b}}
  if(tool==='ball'){const to=best?mad(o,d,t):mad(o,d,9),from=mad(o,d,.6),s=sub(to,from),T=len(s)/15;ball(from,add(mul(s,1/T),[0,.5*world.g*T,0]))}
  else if(best)man.push(best.name,mad(o,d,t),mul(norm([d[0],Math.max(-.1,d[1]*.3)+.04,d[2]]),tool==='hard'?350:130))}
canvas.addEventListener('pointerdown',e=>{canvas.focus();canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,m:0}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;if(drag.m>6){cam.a-=dx*.006;cam.e=clamp(cam.e+dy*.005,-.03,1.3)}});
canvas.addEventListener('pointerup',e=>{if(drag&&drag.m<=6)use(e.clientX,e.clientY);drag=null});canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.d=clamp(cam.d*Math.exp(e.deltaY*.0012),tall*.8,tall*6)},{passive:false});
const press=(b,on)=>b.setAttribute('aria-pressed',on);document.querySelectorAll('[data-t]').forEach(b=>b.addEventListener('click',()=>{tool=b.dataset.t;document.querySelectorAll('[data-t]').forEach(c=>press(c,c===b))}));
$('#slow').addEventListener('click',e=>{slow=slow===1?.2:1;press(e.currentTarget,slow<1)});const reset=()=>{for(const b of balls.splice(0)){scene.remove(b.mesh);world.remove(b)}man.reset([0,0],0)};$('#reset').addEventListener('click',reset);
const keys=new Set();addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(e.target.closest('button')&&/Space|Enter/.test(e.code))return;if(/Space|Arrow/.test(e.code))e.preventDefault();keys.add(e.code)});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
const k=(...c)=>c.some(x=>keys.has(x))?1:0;
function read(){let x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),z=k('KeyS','ArrowDown')-k('KeyW','ArrowUp');const l=Math.hypot(x,z)||1,c=Math.cos(cam.a),s=Math.sin(cam.a);x/=l;z/=l;man.input={move:[x*c+z*s,-x*s+z*c],run:!!k('ShiftLeft','ShiftRight'),crouch:!!k('KeyC'),jump:!!k('Space')}}

function tick(dt){if(dt>0){world.steps=Math.max(2,Math.ceil(dt*600));man.look=man.input.move[0]||man.input.move[1]?null:camera.position.toArray();man.think(dt);world.frame(dt)}follow();for(const b of balls){b.mesh.position.set(...b.x);b.mesh.quaternion.set(...b.q)}}
function look(dt){const p=man.B.pelvis.x,f=1-Math.exp(-dt*4);cam.t=[lerp(cam.t[0],p[0],f),lerp(cam.t[1],clamp(p[1]*.4+tall*.3,.4,tall*.6),f),lerp(cam.t[2],p[2],f)];const w=innerWidth/innerHeight,D=cam.d*(w<.8?1.5:1);camera.position.set(cam.t[0]+Math.sin(cam.a)*Math.cos(cam.e)*D,Math.max(.1,cam.t[1]+Math.sin(cam.e)*D),cam.t[2]+Math.cos(cam.a)*Math.cos(cam.e)*D);camera.lookAt(...cam.t);sun.target.position.set(...cam.t);sun.position.set(cam.t[0]+3.5,cam.t[1]+5,cam.t[2]+5.5)}
const size=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};addEventListener('resize',size);size();look(9);tick(0);$('#msg').remove();
let last=0;function loop(t){requestAnimationFrame(loop);const dt=Math.min(1/30,(t-last)/1000||0);last=t;read();tick(dt*slow);look(dt);renderer.render(scene,camera)}
window.play={man,world,cam,camera,scene,renderer,tick,look,ball,use,tool:t=>tool=t,draw:()=>renderer.render(scene,camera)};if(!location.hash.includes('still'))requestAnimationFrame(loop);
