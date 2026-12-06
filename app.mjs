import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $=id=>document.getElementById(id),status=$('status');
const scene=new THREE.Scene();scene.background=new THREE.Color('#e9e6df');
const renderer=new THREE.WebGLRenderer({canvas:$('canvas'),antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const env=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(env,.04).texture;scene.environmentIntensity=.75;env.dispose();pmrem.dispose();
const camera=new THREE.PerspectiveCamera(32,1,.01,100);camera.position.set(0,.1,4.7);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=.65;controls.maxDistance=8;controls.autoRotateSpeed=.8;controls.maxPolarAngle=Math.PI*.88;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const light=new THREE.DirectionalLight(0xffffff,1.5);light.position.set(3,4,5);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.radius=5;light.shadow.camera.left=-3;light.shadow.camera.right=3;light.shadow.camera.top=3;light.shadow.camera.bottom=-3;light.shadow.bias=-.0002;scene.add(light);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.12}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.04;floor.receiveShadow=true;scene.add(floor);
const ray=new THREE.Raycaster(),loader=new GLTFLoader(),textureLoader=new THREE.TextureLoader();
const LOGOS=await (await fetch('logos/logos.json')).json();let actual=LOGOS.find(l=>l.id==='sobre_las_olas')||LOGOS[0];
const REF_ASPECT=1.19;
const tex={front:await textureLoader.loadAsync(actual.archivo),back:await textureLoader.loadAsync('logo_evento.png')};
Object.values(tex).forEach(t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());});
let garment=null,meshes=[],decals=[],place=null,loading=false;
const layout={front:{x:.19,y:.50,width:.26},back:{x:0,y:.17,width:.80}};
let garmentWidth=3;
const originalMaterials=new Map();
function clearDecals(){decals.forEach(d=>{scene.remove(d);d.geometry.dispose();d.material.dispose();});decals=[];}
const SIN_LOGOS=new URLSearchParams(location.search).has('sinlogos');
function project(side){
  if(SIN_LOGOS)return false;
  const p=layout[side],sign=side==='front'?1:-1;
  ray.set(new THREE.Vector3(p.x,p.y,sign*4),new THREE.Vector3(0,0,-sign));
  const hits=ray.intersectObjects(meshes,false).filter(h=>h.face.normal.clone().transformDirection(h.object.matrixWorld).z*sign>.25);
  if(!hits.length)return false;
  const hit=hits[0],aspect=tex[side].image.width/tex[side].image.height;
  const euler=new THREE.Euler(0,side==='front'?0:Math.PI,0);
  const geom=new DecalGeometry(hit.object,hit.point,euler,new THREE.Vector3(p.width,p.width/aspect,.36));
  if(!geom.attributes.position.count){geom.dispose();return false;}
  const mat=new THREE.MeshStandardMaterial({map:tex[side],transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,roughness:.92,metalness:0,side:THREE.FrontSide});
  const decal=new THREE.Mesh(geom,mat);decal.renderOrder=2;scene.add(decal);decals.push(decal);return true;
}
function updateLogos(){if(!garment)return;garment.updateMatrixWorld(true);clearDecals();const front=project('front'),back=project('back');status.textContent=front&&back?'Arrastra para girar la camisa.':'Arrastra para girar la camisa.';}
function disposeGarment(){clearDecals();if(!garment)return;scene.remove(garment);garment.traverse(o=>{if(o.isMesh){o.geometry.dispose();const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.dispose());}});originalMaterials.forEach(m=>(Array.isArray(m)?m:[m]).forEach(v=>v.dispose()));originalMaterials.clear();garment=null;meshes=[];}
async function load(buffer){
 if(loading)return;loading=true;status.textContent='Cargando la camisa…';
 try{
  const gltf=await loader.parseAsync(buffer,'');disposeGarment();
  const model=gltf.scene;model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(!Number.isFinite(size.y)||size.y<=0)throw new Error('El archivo no tiene una malla utilizable.');
  const normalizer=new THREE.Group();model.position.sub(center);normalizer.add(model);normalizer.scale.setScalar(2/size.y);garment=new THREE.Group();garment.add(normalizer);scene.add(garment);
  garment.traverse(o=>{if(o.isMesh){if(o.isSkinnedMesh)throw new Error('Esta versión necesita una camisa estática sin animación.');o.castShadow=true;o.receiveShadow=true;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();meshes.push(o);originalMaterials.set(o,Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone());}});
  if(!meshes.length)throw new Error('No se encontraron superficies.');
  garment.updateMatrixWorld(true);garmentWidth=new THREE.Box3().setFromObject(garment).getSize(new THREE.Vector3()).x;
  $('empty').hidden=true;document.querySelectorAll('button,input:not([type=file])').forEach(el=>el.disabled=false);$('yaw').value=0;$('white').checked=true;setFabric();view('front');updateLogos();
 }catch(e){disposeGarment();$('empty').hidden=false;document.querySelectorAll('button,input:not([type=file])').forEach(el=>el.disabled=true);status.textContent='No se pudo abrir la camisa. Elige un GLB estático con sus texturas incluidas.';console.error(e);}finally{loading=false;}
}
function view(name,close=false){controls.autoRotate=false;$('spin').setAttribute('aria-pressed','false');const back=name==='back';const target=close?new THREE.Vector3(back?0:layout.front.x,back?layout.back.y:layout.front.y,0):new THREE.Vector3();controls.target.copy(target);const fit=Math.max(4.2,garmentWidth/(2*Math.tan(THREE.MathUtils.degToRad(16))*camera.aspect)*1.12);controls.maxDistance=Math.max(8,fit*1.5);const v=name==='three'?new THREE.Vector3(.6,.04,1).normalize().multiplyScalar(fit):new THREE.Vector3(0,.02,back?-1:1).multiplyScalar(close?(back?2.8:1.65):fit);camera.position.copy(target).add(v);controls.update();}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
$('spin').onclick=()=>{controls.autoRotate=!controls.autoRotate;$('spin').setAttribute('aria-pressed',String(controls.autoRotate));};
$('chest').onclick=()=>view('front',true);$('back').onclick=()=>view('back',true);
$('file').onchange=async e=>{if(e.target.files[0])await load(await e.target.files[0].arrayBuffer());};
$('yaw').oninput=()=>{garment.rotation.y=THREE.MathUtils.degToRad(+$('yaw').value);updateLogos();};
for(const side of ['front','back'])$(side+'Size').oninput=()=>{layout[side].width=+$(side+'Size').value;updateLogos();};
for(const side of ['front','back'])$('place'+(side==='front'?'Front':'Back')).onclick=()=>{place=side;view(side);status.textContent='Toca la tela donde debe quedar el centro del logo.';};
let down=null;renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{
 if(!place||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;
 const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hit=ray.intersectObjects(meshes,false)[0];if(!hit)return;layout[place].x=hit.point.x;layout[place].y=hit.point.y;place=null;updateLogos();
});
function setFabric(){for(const m of meshes){const originals=originalMaterials.get(m),arr=Array.isArray(m.material)?m.material:[m.material],src=Array.isArray(originals)?originals:[originals];arr.forEach((mat,i)=>{const white=$('white').checked;mat.map=white?null:src[i].map;mat.metalness=white?0:src[i].metalness;mat.roughness=white?.88:src[i].roughness;mat.normalScale.copy(src[i].normalScale).multiplyScalar(white?.45:1);mat.color.copy(white?new THREE.Color('#f4f1e9'):src[i].color);mat.needsUpdate=true;});}}
$('white').onchange=setFabric;
$('save').onclick=()=>{const blob=new Blob([JSON.stringify({layout,orientation:+$('yaw').value,white:$('white').checked},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ajustes_camisa_'+actual.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
new ResizeObserver(()=>{const r=$('stage').getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}).observe($('stage'));
let last=0;renderer.setAnimationLoop(t=>{controls.update(Math.min((t-last)/1000,.1));last=t;renderer.render(scene,camera);});
if(reduced.matches)controls.autoRotate=false;
try{const res=await fetch('camisa.glb');if(!res.ok)throw new Error('sin modelo');const total=+res.headers.get('content-length')||0,reader=res.body.getReader(),partes=[];let llevo=0;for(;;){const {done,value}=await reader.read();if(done)break;partes.push(value);llevo+=value.length;if(total){const t='Cargando la camisa en 3D… '+Math.round(llevo/total*100)+' %';status.textContent=t;const e=document.getElementById('emptyMsg');if(e)e.textContent=t;}}const buf=new Uint8Array(llevo);let o=0;for(const p of partes){buf.set(p,o);o+=p.length;}await load(buf.buffer);}catch(e){console.warn(e);status.textContent='La vista 3D no está disponible en este dispositivo. Se muestra la camisa de referencia.';const m=document.getElementById('emptyMsg');if(m)m.textContent='Camisa de referencia (sin logos). La vista 3D no cargó en este dispositivo.';}

// ---- Selector del logo del pecho (v4) ----
let onLogo=null;
const picker=document.getElementById('logoPicker'),eyebrow=document.getElementById('eyebrow');
async function elegir(logo){
 if(!logo)return;actual=logo;
 picker.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===logo.id)));
 eyebrow.textContent='MERCH OFICIAL / '+logo.nombre.toUpperCase();
 const t=await textureLoader.loadAsync(logo.archivo);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const old=tex.front;tex.front=t;if(onLogo)onLogo(t);else updateLogos();old.dispose();
 history.replaceState(null,'','#'+logo.id);
}
LOGOS.forEach(l=>{const b=document.createElement('button');b.type='button';b.dataset.id=l.id;b.title=l.nombre;
 b.innerHTML=`<img src="${l.archivo}" alt=""><span>${l.nombre}</span>`;b.onclick=()=>elegir(l);picker.appendChild(b);});
elegir(LOGOS.find(l=>l.id===location.hash.slice(1))||actual);

// ---- Medidas para producción (v5) ----
const {iniciarMedidas}=await import('./medidas.mjs');
await iniciarMedidas({THREE,layout,updateLogos,view,renderer,scene,camera,controls,getTex:()=>tex,getLogo:()=>actual,setOnLogo:f=>{onLogo=f;}});
if(garment){document.querySelector('.picker-wrap').hidden=false;document.querySelector('.prod').hidden=false;document.getElementById('espera').hidden=true;}
else{const e=document.getElementById('espera');if(e)e.textContent='La vista 3D no cargó en este dispositivo. Abre esta página en otro navegador o en una computadora para elegir tu logo y medidas.';}
window.__camisa={THREE,scene,camera,controls,ray,layout,get garment(){return garment},get meshes(){return meshes},get tex(){return tex},updateLogos,view};
