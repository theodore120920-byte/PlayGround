import * as THREE from 'three';

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8a9b9e');
scene.fog = new THREE.FogExp2('#859598', 0.012);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, .1, 180);
const clock = new THREE.Clock();
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const rand = (a,b) => a + Math.random()*(b-a);
let state = 'intro', timeLeft = 110, wind = 100, windHeld = false, collected = 0, elapsed = 0;
let audioContext = null, soundOn = true, toastTimeout;
const keys = new Set(), touch = new Set();
const player = { x: 0, z: 8, vx: 0, vz: 0, yaw: Math.PI, step: 0 };
const wisps = [], trees = [], decor = [], clouds = [];

scene.add(new THREE.HemisphereLight('#e7e4d4','#354b4a',2.1));
const moonLight = new THREE.DirectionalLight('#f0e2bd',2.5);
moonLight.position.set(-18,30,-15); moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024,1024); moonLight.shadow.camera.left=-35;moonLight.shadow.camera.right=35;moonLight.shadow.camera.top=35;moonLight.shadow.camera.bottom=-35;moonLight.shadow.bias=-.0002;scene.add(moonLight);
const fill = new THREE.DirectionalLight('#9cc3c9',.85);fill.position.set(16,12,16);scene.add(fill);

function material(color, roughness=.9, opts={}) { return new THREE.MeshStandardMaterial({color,roughness,...opts}); }
const groundMat = material('#52665a');
const landGeo = new THREE.PlaneGeometry(108,108,110,110); landGeo.rotateX(-Math.PI/2);
// Subdivided ground gives the moor gentle, believable rolling slopes instead of broad fan facets.
const pos = landGeo.attributes.position;
for(let i=0;i<pos.count;i++) { const x=pos.getX(i),z=pos.getZ(i),r=Math.hypot(x,z),edge=Math.max(0,r-41);pos.setY(i, .32*Math.sin(x*.17+z*.13)+.20*Math.cos(z*.27-x*.09)-edge*edge*.045); }
landGeo.computeVertexNormals();
const land = new THREE.Mesh(landGeo,groundMat);land.receiveShadow=true;scene.add(land);
const water = new THREE.Mesh(new THREE.CircleGeometry(77,100),new THREE.MeshStandardMaterial({color:'#3c5962',roughness:.34,metalness:.1}));water.rotation.x=-Math.PI/2;water.position.y=-4.6;scene.add(water);
function groundY(x,z){return .42*Math.sin(x*.17+z*.13)+.23*Math.cos(z*.27-x*.09)-Math.max(0,Math.hypot(x,z)-38)*.16;}

// Distant, overlapping hills make a soft horizon around the moor.
for(let i=0;i<26;i++){
 const a=i/26*TAU,r=69+rand(-2,4),h=rand(8,21),w=rand(10,20);
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),material(i%3?'#607477':'#718487'));
 mesh.scale.set(w,h,w*.66);mesh.position.set(Math.cos(a)*r,h*.28-2,Math.sin(a)*r);scene.add(mesh);
}
// Moon, far above the ridge.
const moon=new THREE.Mesh(new THREE.SphereGeometry(3.2,32,24),new THREE.MeshBasicMaterial({color:'#eee3c5'}));moon.position.set(-25,29,-54);scene.add(moon);
const moonGlow=new THREE.PointLight('#d9d4b8',32,65,2);moonGlow.position.copy(moon.position);scene.add(moonGlow);

// Star scatter.
const starGeo=new THREE.BufferGeometry(), starPoints=[];
for(let i=0;i<500;i++){const a=rand(0,TAU),e=rand(.14,1.43),r=rand(62,95);starPoints.push(Math.cos(a)*Math.sin(e)*r,Math.cos(e)*r+17,Math.sin(a)*Math.sin(e)*r);}
starGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPoints,3));
scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:'#efe7cf',size:.13,transparent:true,opacity:.75})));

// Grass tufts, tiny flowers and weathered stepping stones.
const grassMat=material('#849477'), grassDark=material('#607960'), flowerMat=material('#cbbd91',.7,{emissive:'#6d5934',emissiveIntensity:.13});
const bladeGeo=new THREE.ConeGeometry(.10,1,4); bladeGeo.translate(0,.5,0);
for(let i=0;i<680;i++){
 const a=rand(0,TAU),r=Math.sqrt(Math.random())*39,x=Math.cos(a)*r,z=Math.sin(a)*r;
 if(Math.hypot(x,z)<4.4) continue;
 const tuft=new THREE.Group(), n=2+Math.floor(Math.random()*3);
 for(let j=0;j<n;j++){const b=new THREE.Mesh(bladeGeo,Math.random()<.3?grassDark:grassMat);b.position.set(rand(-.18,.18),0,rand(-.18,.18));b.rotation.z=rand(-.32,.32);b.rotation.x=rand(-.2,.2);b.scale.setScalar(rand(.45,1.2));tuft.add(b);}
 tuft.position.set(x,groundY(x,z),z);tuft.rotation.y=rand(0,TAU);scene.add(tuft);decor.push({obj:tuft,phase:rand(0,TAU),amp:rand(.02,.1)});
 if(i%5===0){const f=new THREE.Mesh(new THREE.SphereGeometry(.055,6,6),flowerMat);f.position.set(x+rand(-.2,.2),groundY(x,z)+.25,z+rand(-.2,.2));scene.add(f);}
}
const rockMat=material('#737d71');
for(let i=0;i<58;i++){
 const a=rand(0,TAU),r=rand(8,42),x=Math.cos(a)*r,z=Math.sin(a)*r;
 const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(rand(.18,.62),0),rockMat);rock.position.set(x,groundY(x,z)+.07,z);rock.scale.y=rand(.45,.9);rock.rotation.set(rand(0,.4),rand(0,TAU),rand(0,.4));rock.castShadow=true;scene.add(rock);
}

// Shape-based low-poly trees frame the edges of the walkable moor.
const trunkMat=material('#554c3c'),leafMat=material('#465d54'),leafLight=material('#617664');
for(let i=0;i<42;i++){
 const a=rand(0,TAU),r=rand(28,43),x=Math.cos(a)*r,z=Math.sin(a)*r;
 if(Math.hypot(x,z)<27)continue;
 const g=new THREE.Group(),h=rand(2.4,4.4);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.25,h,7),trunkMat);trunk.position.y=h/2;trunk.castShadow=true;g.add(trunk);
 for(let j=0;j<3;j++){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.05,1.65),1),j===1?leafLight:leafMat);crown.position.set(rand(-.3,.3),h*.65+j*.57,rand(-.25,.25));crown.castShadow=true;g.add(crown);}
 g.position.set(x,groundY(x,z),z);g.rotation.y=rand(0,TAU);scene.add(g);trees.push({g,phase:rand(0,TAU)});
}

// Bell and its lantern mark the one safe return point.
const bell = new THREE.Group();bell.position.set(0,groundY(0,0),-27);scene.add(bell);
const postMat=material('#574a3b'),brass=material('#c3a36a',.42,{metalness:.48,emissive:'#4b351a',emissiveIntensity:.14});
const post=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,4.3,9),postMat);post.position.y=2.15;post.castShadow=true;bell.add(post);
const cross=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,2.1,8),postMat);cross.rotation.z=Math.PI/2;cross.position.set(0,3.8,0);bell.add(cross);
const bellShape=new THREE.Mesh(new THREE.CylinderGeometry(.39,.66,.68,18,1,true),brass);bellShape.position.set(0,3.36,0);bellShape.castShadow=true;bell.add(bellShape);
const lip=new THREE.Mesh(new THREE.TorusGeometry(.61,.07,8,20),brass);lip.rotation.x=Math.PI/2;lip.position.y=3.03;bell.add(lip);
const clapper=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),brass);clapper.position.y=2.78;bell.add(clapper);
const lantern=new THREE.Mesh(new THREE.OctahedronGeometry(.28,0),new THREE.MeshStandardMaterial({color:'#f7dda4',emissive:'#ffd786',emissiveIntensity:2}));lantern.position.set(0,4.35,0);bell.add(lantern);
const lamp=new THREE.PointLight('#ffd990',7,12,2);lamp.position.set(0,4,0);bell.add(lamp);
const bellRing=new THREE.Mesh(new THREE.TorusGeometry(3.2,.035,6,64),new THREE.MeshBasicMaterial({color:'#e4d0a1',transparent:true,opacity:.25}));bellRing.rotation.x=Math.PI/2;bellRing.position.y=.12;bell.add(bellRing);

// A small wool-capped wanderer, built from simple shapes.
const avatar=new THREE.Group();avatar.visible=false;scene.add(avatar);
const coatMat=material('#7c806b'),cloakMat=material('#a29a7d'),skinMat=material('#d5b999'),woolMat=material('#eee4cb'),bootMat=material('#50483f'),scarfMat=material('#b78364');
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.76,4,8),coatMat);torso.position.y=1.02;torso.castShadow=true;avatar.add(torso);
const cloak=new THREE.Mesh(new THREE.ConeGeometry(.72,.92,9),cloakMat);cloak.position.set(0,.79,-.08);cloak.rotation.x=Math.PI;cloak.scale.y=.8;cloak.castShadow=true;avatar.add(cloak);
const head=new THREE.Mesh(new THREE.SphereGeometry(.39,16,12),skinMat);head.position.set(0,1.83,.08);head.castShadow=true;avatar.add(head);
const cap=new THREE.Mesh(new THREE.SphereGeometry(.43,14,9,0,TAU,0,Math.PI*.57),woolMat);cap.position.set(0,2.05,.06);cap.scale.set(1.14,.86,1.13);cap.castShadow=true;avatar.add(cap);
const capPom=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),woolMat);capPom.position.set(0,2.38,.06);avatar.add(capPom);
const scarf=new THREE.Mesh(new THREE.TorusGeometry(.32,.11,7,16),scarfMat);scarf.position.set(0,1.55,.08);avatar.add(scarf);
for(const side of [-1,1]){const boot=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),bootMat);boot.scale.set(1,.62,1.4);boot.position.set(side*.23,.18,.15);boot.castShadow=true;avatar.add(boot);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.115,.48,3,7),coatMat);arm.position.set(side*.47,1.05,.04);arm.rotation.z=side*-.22;avatar.add(arm);}
const lanternHandle=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,6,12,Math.PI),brass);lanternHandle.position.set(-.56,.98,.12);lanternHandle.rotation.z=Math.PI;avatar.add(lanternHandle);
const heldLantern=new THREE.Mesh(new THREE.OctahedronGeometry(.14),new THREE.MeshStandardMaterial({color:'#f2d394',emissive:'#f7ca78',emissiveIntensity:1.6}));heldLantern.position.set(-.56,.77,.12);avatar.add(heldLantern);
const playerLamp=new THREE.PointLight('#e9c987',1.6,4,2);playerLamp.position.set(-.56,.9,.12);avatar.add(playerLamp);

// Five drifting wool wisps with recognizable, soft volumetric halos.
const wispColors=['#e9dfbf','#d9e7ce','#d7dff0','#efcfac','#e9d8e9'];
for(let i=0;i<5;i++){
 const a=-Math.PI/2+i/5*TAU+rand(-.28,.28),r=rand(13,25),x=Math.cos(a)*r,z=Math.sin(a)*r;
 const group=new THREE.Group(),color=new THREE.Color(wispColors[i]);
 const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.47,2),new THREE.MeshBasicMaterial({color}));group.add(core);
 for(let j=0;j<5;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),new THREE.MeshBasicMaterial({color}));const q=j/5*TAU;puff.position.set(Math.cos(q)*.35,Math.sin(q*2)*.13,Math.sin(q)*.35);group.add(puff);}
 const halo=new THREE.Mesh(new THREE.SphereGeometry(.93,16,12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.105,depthWrite:false}));group.add(halo);
 const light=new THREE.PointLight(color,2.3,7,2);group.add(light);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.65,.018,5,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.55}));ring.rotation.x=Math.PI/2;group.add(ring);
 group.position.set(x,groundY(x,z)+2.2,z);scene.add(group);
 wisps.push({group,core,ring,home:new THREE.Vector3(x,groundY(x,z)+2.2,z),phase:rand(0,TAU),collected:false,charge:0});
}

// Moving cloud wisps at ground level hint at periodic wind shear.
const cloudMat=new THREE.MeshBasicMaterial({color:'#c6cbb8',transparent:true,opacity:.12,depthWrite:false});
for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(2.8,14,9),cloudMat);m.scale.set(1.6,.18,.72);m.position.set(rand(-27,27),.35,rand(-29,29));scene.add(m);clouds.push({m,dir:Math.random()<.5?1:-1,speed:rand(.6,1.05)});}

// The windloom's visible spiral is attached to the player and only appears while drawing a breeze.
const loom=new THREE.Group();avatar.add(loom);loom.position.set(0,.1,0);
const loomMat=new THREE.MeshBasicMaterial({color:'#e5d6a9',transparent:true,opacity:.38});
for(let j=0;j<3;j++){const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2+j*.4,.018,5,48),loomMat.clone());ring.rotation.x=Math.PI/2;ring.position.y=.18+j*.16;loom.add(ring);}
loom.visible=false;

function showToast(text){const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.classList.remove('show'),2100);}
function startAudio(){if(!audioContext){audioContext=new (window.AudioContext||window.webkitAudioContext)();}if(audioContext.state==='suspended')audioContext.resume();}
function chime(freq=660){if(!soundOn||!audioContext)return;const now=audioContext.currentTime;for(let i=0;i<3;i++){const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.value=freq*(1+i*.5);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.08/(i+1),now+.025);g.gain.exponentialRampToValueAtTime(.0001,now+1.25+i*.12);o.connect(g);g.connect(audioContext.destination);o.start(now);o.stop(now+1.4);}}
function setCount(){document.querySelector('#count').textContent=collected;document.querySelectorAll('#dots i').forEach((d,i)=>d.classList.toggle('on',i<collected));}
function finish(win){state='end';windHeld=false;loom.visible=false;document.querySelector('#endScreen').hidden=false;document.querySelector('#endSymbol').textContent=win?'✳':'☾';document.querySelector('#endPretitle').textContent=win?'THE MOOR REMEMBERS':'THE MOON HAS SET';document.querySelector('#endTitle').textContent=win?'A song for the moon':'The moor will wait';document.querySelector('#endText').textContent=win?'You gathered all five wool wisps and carried their little lights home. The bell remembers its song again.':'The moon slipped beneath the hills before every wisp found its way home. The old bell is still waiting for you.';if(win)chime(520);}
function begin(){startAudio();state='playing';avatar.visible=true;document.querySelector('#intro').classList.add('hide');document.querySelector('#hud').hidden=false;document.querySelector('#compass').hidden=false;document.querySelector('#footnote').hidden=false;document.querySelector('#mobileControls').hidden=false;showToast('The bell is home. The breeze is yours to borrow.');}
function reset(){collected=0;timeLeft=110;wind=100;state='intro';avatar.visible=false;player.x=0;player.z=8;player.vx=player.vz=0;wisps.forEach(w=>{w.collected=false;w.group.visible=true;w.group.position.copy(w.home);});setCount();document.querySelector('#timer').textContent='01:50';document.querySelector('#objective').textContent='Gather the lost wool';document.querySelector('#intro').classList.remove('hide');document.querySelector('#endScreen').hidden=true;document.querySelector('#hud').hidden=true;document.querySelector('#compass').hidden=true;document.querySelector('#footnote').hidden=true;document.querySelector('#mobileControls').hidden=true;}

document.querySelector('#startButton').addEventListener('click',begin);
document.querySelector('#againButton').addEventListener('click',reset);
document.querySelector('#soundButton').addEventListener('click',()=>{soundOn=!soundOn;document.querySelector('#soundButton').innerHTML=`♫ <span>Sound ${soundOn?'on':'off'}</span>`;if(soundOn)startAudio();});
document.querySelector('#resumeButton').addEventListener('click',()=>{state='playing';document.querySelector('#pauseScreen').hidden=true;});
document.querySelector('#gustButton').addEventListener('pointerdown',e=>{e.preventDefault();windHeld=true;});
for(const b of document.querySelectorAll('.dpad button')){const dir=b.dataset.dir;b.addEventListener('pointerdown',e=>{e.preventDefault();touch.add(dir);b.setPointerCapture(e.pointerId);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>touch.delete(dir));}
window.addEventListener('pointerup',()=>windHeld=false);
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys.add(k);if(k==='e'&&state==='playing')windHeld=true;if(k==='escape'&&state==='playing'){state='paused';windHeld=false;document.querySelector('#pauseScreen').hidden=false;}else if(k==='escape'&&state==='paused'){state='playing';document.querySelector('#pauseScreen').hidden=true;}});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();keys.delete(k);if(k==='e')windHeld=false;});
window.addEventListener('blur',()=>{keys.clear();touch.clear();windHeld=false;});

function movePlayer(dt){
 let x=(keys.has('d')||keys.has('arrowright')||touch.has('right')?1:0)-(keys.has('a')||keys.has('arrowleft')||touch.has('left')?1:0);
 let z=(keys.has('s')||keys.has('arrowdown')||touch.has('back')?1:0)-(keys.has('w')||keys.has('arrowup')||touch.has('forward')?1:0);
 const len=Math.hypot(x,z);if(len){x/=len;z/=len;}
 const speed=6.3;player.vx=lerp(player.vx,x*speed,1-Math.exp(-9*dt));player.vz=lerp(player.vz,z*speed,1-Math.exp(-9*dt));
 player.x+=player.vx*dt;player.z+=player.vz*dt;
 const r=Math.hypot(player.x,player.z),maxR=40;if(r>maxR){player.x*=maxR/r;player.z*=maxR/r;}
 if(len>.1){player.yaw=lerpAngle(player.yaw,Math.atan2(player.vx,player.vz),1-Math.exp(-12*dt));player.step+=dt*10;}
 avatar.position.set(player.x,groundY(player.x,player.z)+.03+Math.abs(Math.sin(player.step))*.045,player.z);avatar.rotation.y=player.yaw;
 const moving=len>.1;avatar.children[0].rotation.z=moving?Math.sin(player.step)*.035:0;
}
function lerpAngle(a,b,t){let d=((b-a+Math.PI*3)%TAU)-Math.PI;return a+d*t;}
function updateWisps(dt){
 let nearest=null,nearestD=Infinity;
 wisps.forEach(w=>{if(w.collected)return;const d=Math.hypot(w.group.position.x-player.x,w.group.position.z-player.z);if(d<nearestD){nearestD=d;nearest=w;}});
 const canPull=windHeld&&wind>0;
 if(canPull)wind=Math.max(0,wind-dt*33);else wind=Math.min(100,wind+dt*19);
 loom.visible=canPull;loom.rotation.y+=dt*1.8;
 document.querySelector('#meterFill').style.width=`${wind}%`;
 document.querySelector('#windState').textContent=canPull?'WEAVING':wind<25?'GATHERING':'READY';
 document.querySelector('#windState').style.color=canPull?'#e4d2a4':wind<25?'#d8a687':'#b8c5a5';
 if(wind<2)windHeld=false;
 const breeze=document.querySelector('#soundWave');
 if(canPull&&Math.random()<dt*2){breeze.classList.remove('pulse');void breeze.offsetWidth;breeze.classList.add('pulse');}
 wisps.forEach(w=>{
  if(w.collected)return;
  const p=w.group.position,dx=player.x-p.x,dz=player.z-p.z,dist=Math.hypot(dx,dz);
  if(canPull&&dist<13){const power=(1-dist/15)*4.8;p.x+=dx*power*dt;p.z+=dz*power*dt;p.y+=((groundY(p.x,p.z)+1.4)-p.y)*dt*.6;w.charge=Math.min(1,w.charge+dt*.6);}
  else{w.charge=Math.max(0,w.charge-dt*.3);const targetX=w.home.x+Math.sin(elapsed*.55+w.phase)*2.1,targetZ=w.home.z+Math.cos(elapsed*.42+w.phase)*2.1;p.x+=(targetX-p.x)*dt*.19;p.z+=(targetZ-p.z)*dt*.19;p.y+=(w.home.y+Math.sin(elapsed*1.8+w.phase)*.4-p.y)*dt*.8;}
  const bob=1+Math.sin(elapsed*2.7+w.phase)*.055;w.group.scale.setScalar(bob+w.charge*.12);w.core.scale.setScalar(1+w.charge*.27);w.ring.rotation.z+=dt*(.35+w.charge*2.8);w.ring.material.opacity=.35+w.charge*.5;
  if(dist<1.12){w.collected=true;w.group.visible=false;collected++;setCount();chime(500+collected*95);showToast(collected<5?'A little light found its way to you.':'Five little lights. Now find the bell.');if(collected===5){document.querySelector('#objective').textContent='Bring the lights home';}}
 });
 if(collected===5&&Math.hypot(player.x,player.z+27)<3.7)finish(true);
}
function updateTimer(dt){timeLeft-=dt;const s=Math.max(0,Math.ceil(timeLeft));document.querySelector('#timer').textContent=`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;if(timeLeft<=0)finish(false);}
function updateCamera(dt){const target=new THREE.Vector3(player.x,groundY(player.x,player.z)+1.35,player.z);const behind=new THREE.Vector3(-Math.sin(player.yaw)*11,7.8,-Math.cos(player.yaw)*11);const desired=target.clone().add(behind);camera.position.lerp(desired,1-Math.exp(-3.3*dt));camera.lookAt(player.x,groundY(player.x,player.z)+1.15,player.z-1.6);}
function updateCompass(){const home=new THREE.Vector3(0,0,-27),dir=home.sub(new THREE.Vector3(player.x,0,player.z));const angle=Math.atan2(dir.x,-dir.z)-camera.rotation.y;document.querySelector('#compass i').style.transform=`rotate(${angle}rad)`;document.querySelector('#compass i').style.transformOrigin='left center';document.querySelector('#compass i').style.width=`${Math.max(22,Math.abs(Math.cos(angle))*52)}px`;}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;
 if(state==='playing'){movePlayer(dt);updateWisps(dt);if(state==='playing'){updateTimer(dt);updateCamera(dt);updateCompass();}}
 else if(state==='intro'){camera.position.lerp(new THREE.Vector3(13,12,22),.008);camera.lookAt(0,1,0);}
 decor.forEach(d=>{d.obj.rotation.z=Math.sin(elapsed*1.4+d.phase)*d.amp;});trees.forEach(t=>{t.g.rotation.z=Math.sin(elapsed*.65+t.phase)*.008;});clouds.forEach(c=>{c.m.position.x+=c.dir*c.speed*dt;if(c.m.position.x>36)c.m.position.x=-36;if(c.m.position.x< -36)c.m.position.x=36;});
 if(state!=='playing'&&state!=='paused'){wisps.forEach(w=>{if(!w.collected){w.group.position.y=w.home.y+Math.sin(elapsed*1.8+w.phase)*.4;w.ring.rotation.z+=dt*.35;}});}
 bell.rotation.y=Math.sin(elapsed*.35)*.025;lantern.material.emissiveIntensity=1.6+Math.sin(elapsed*3)*.25;
 renderer.render(scene,camera);
}
updateCamera(1);animate();
window.addEventListener('resize',()=>{camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setSize(window.innerWidth,window.innerHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));});
