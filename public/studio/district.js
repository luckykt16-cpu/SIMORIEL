import * as T from './build/three.module.min.js'
import {OrbitControls} from './examples/jsm/controls/OrbitControls.js'
export function district(host,pick){
 const w=new T.WebGLRenderer({antialias:true,alpha:true})
 host.append(w.domElement);w.setPixelRatio(Math.min(1.5,devicePixelRatio))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.1,100)
 const control=new OrbitControls(cam,w.domElement)
 control.enablePan=false;control.maxPolarAngle=1.36;control.minDistance=7;control.maxDistance=32;control.enableZoom=false
 const V=T.Vector3
 scene.add(new T.HemisphereLight(0xffffff,0x84bfd7,2.1))
 const sun=new T.DirectionalLight(0xffffff,2.6);sun.position.set(4,9,2);scene.add(sun)
 const cube=new T.BoxGeometry(1,1,1)
 const mat=color=>new T.MeshStandardMaterial({color})
 function box(x,y,z,a,b,c,color,parent=scene){
  const obj=new T.Mesh(cube,mat(color));obj.scale.set(a,b,c);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 box(0,-.29,0,11.1,.4,7.2,0x82b9d4);box(0,-.05,0,11,.12,7.1,0xbce2e8)
 for(let i=-5;i<=5;i++)box(i,.02,0,.015,.018,7,0x86bdcf)
 for(let i=-3;i<=3;i++)box(0,.02,i,11,.018,.015,0x86bdcf)
 box(0,.04,0,11,.03,1.1,0x5488a6)
 for(let i=-10;i<=10;i++)box(i/2,.065,0,.24,.02,.04,0xffffff)
 const targets=[],buildings=[],paths=[]
 const coords=[[-3.6,1.8,1.1],[0,1.8,1.6],[3.6,1.8,1.3],[-3.6,-1.9,2.1],[0,-1.9,2.7],[3.6,-1.9,1.9]]
 const names=['Intake','Agent','Review','Policy','Service','Audit']
 for(const [i,[x,z,h]] of coords.entries()){
  const tower=box(x,h/2,z,1.94,h,1.52,i===4?0x154e84:0x2678a5)
  const top=box(x,h+.06,z,2.06,.15,1.65,0x60e6d1)
  for(let j=1;j<h/.32;j++){
   box(x,.31*j,z+.766,1.68,.09,.02,0xb9f4ff)
   box(x+.975,.31*j,z,.015,.09,1.35,0x97e2ef)
  }
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=90
  const ctx=canvas.getContext('2d');ctx.fillStyle='#103550';ctx.beginPath();ctx.roundRect(0,0,384,90,25);ctx.fill()
  ctx.fillStyle='white';ctx.font='bold 49px system-ui';ctx.textAlign='center';ctx.fillText(names[i],192,62)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const label=new T.Sprite(new T.SpriteMaterial({map,depthTest:false}));label.scale.set(1.98,.46,1)
  label.position.set(x,h+.72,z);label.renderOrder=9;scene.add(label)
  for(const target of [tower,top,label]){target.userData.index=i;targets.push(target)}
  buildings.push(top)
 }
 const route=[0,1,3,2,4,5,0]
 for(let i=0;i<6;i++){
  const pos=j=>{const [x,z,h]=coords[route[j]];return new V(x,h+.18,z)}
  const a=pos(i),b=pos(i+1)
  const path=new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(new V(0,1.8,0)),b)
  scene.add(new T.Line(new T.BufferGeometry().setFromPoints(path.getPoints(30)),new T.LineBasicMaterial({color:0x178baf,transparent:true,opacity:.52})))
  paths.push(path)
 }
 const packet=new T.Mesh(new T.SphereGeometry(.14,12,8),mat(0x0043ce));scene.add(packet)
 function person(color){
  const g=new T.Group();scene.add(g)
  const head=new T.Mesh(new T.SphereGeometry(.12,12,8),mat(0xf0c6a3));head.position.y=.64;g.add(head)
  box(0,.38,0,.24,.29,.17,color,g)
  const limbs=[]
  for(const d of [-1,1]){
   limbs.push(box(.067*d,.18,0,.085,.28,.1,0x11314c,g))
   limbs.push(box(.17*d,.395,0,.07,.23,.08,color,g))
  }
  return {g,limbs}
 }
 const people=Array.from({length:7},(_,i)=>person(i%2?0x0857c2:0x008477))
 const staff=coords.map(([x,z])=>{const a=person(0xf09a34);a.g.position.set(x,.06,z-Math.sign(z)*1.07);return a})
 let state={},phase=0,prev=0,start,dirty=true
 const ray=new T.Raycaster()
 w.domElement.onpointerdown=e=>start=[e.clientX,e.clientY]
 w.domElement.onpointerup=e=>{
  if(!start||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>6)return
  const b=w.domElement.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam)
  const hit=ray.intersectObjects(targets)[0];if(hit)pick(hit.object.userData.index)
 }
 new ResizeObserver(()=>{
  const x=host.clientWidth,y=host.clientHeight
  if(!x||!y)return
  w.setSize(x,y,false);cam.aspect=x/y;cam.updateProjectionMatrix()
  cam.position.set(7,10,13).multiplyScalar(Math.max(.95,1.22/cam.aspect));control.target.set(0,.8,0);control.update();dirty=true
 }).observe(host)
 control.addEventListener('change',()=>dirty=true)
 function frame(now){
  requestAnimationFrame(frame)
  const dt=Math.min(.1,(now-prev)/1000)
  if(now-prev<32||document.hidden)return
  prev=now
  if(!state.playing&&!dirty)return
  dirty=false
  if(state.playing)phase+=dt
  const t=state.progress||0,k=Math.min(5,Math.floor(t*6))
  packet.position.copy(paths[k].getPoint(t*6-k));packet.material.color.set(state.error?0xeb3e23:0x003aef)
  for(const [i,b] of buildings.entries()){
   const active=i===route[k+1]
   b.material.color.set(active?(state.error?0xff4526:0xffb42b):0x60e6d1)
   b.material.emissive.set(active&&state.error?0xaa1700:0)
   b.material.emissiveIntensity=.7+.3*Math.sin(phase*8)
   staff[i].limbs[1].rotation.x=active?-1.6+.3*Math.sin(phase*6):0
  }
  people.forEach(({g,limbs},i)=>{
   const f=(phase*.14+i/7)%1
   g.position.set(-5.35+Math.min(f/.72,1)*1.75,.07+.018*Math.sin(phase*15+i),.21+Math.max(0,f-.72)*4.3)
   g.rotation.y=f<.72?Math.PI/2:0
   g.visible=f<.91
   limbs.forEach((l,j)=>l.rotation.x=Math.sin(phase*8+i)*([1,-1,-1,1][j])*.45)
  })
  w.render(scene,cam)
 }
 requestAnimationFrame(frame)
 return s=>{if(state.playing!==s.playing||state.progress!==s.progress||state.error!==s.error)dirty=true;state=s}
}
