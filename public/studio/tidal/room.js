import * as T from '../build/three.module.min.js'
import {OrbitControls} from '../examples/jsm/controls/OrbitControls.js'
const $=k=>document.getElementById(k)
let cleanup=()=>{}
export function view({cases,config}){
 cleanup()
 const host=$('room'),slider=$('time'),button=$('play')
 let renderer
 try{renderer=new T.WebGLRenderer({antialias:true})}catch{
  host.textContent='Enable WebGL 2 to use the 3D room. The same trace is available in Results.'
  return
 }
 host.replaceChildren(renderer.domElement)
 renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.1,130)
 const controls=new OrbitControls(camera,renderer.domElement)
 controls.maxPolarAngle=1.45;controls.minDistance=5;controls.maxDistance=38
 function reset(){camera.position.set(9,10,host.clientWidth<500?22:12);controls.target.set(0,0,0);controls.update()}
 reset();$('home').onclick=reset
 scene.background=new T.Color(0xe8f4f6)
 scene.add(new T.HemisphereLight(0xf8ffff,0x458eaf,1.9))
 const sun=new T.DirectionalLight(0xe4faff,3);sun.position.set(3,8,5);scene.add(sun)
 const grid=new T.GridHelper(40,40,0x76abb8,0xc9e0e6);grid.position.y=-.28;scene.add(grid)
 function mesh(geometry,color,x,y,z){
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.4,metalness:.15}))
  m.position.set(x,y,z);scene.add(m);return m
 }
 const cube=(x,y,z,w,h,d,c)=>mesh(new T.BoxGeometry(w,h,d),c,x,y,z)
 const orb=(x,y,z,c,r)=>mesh(new T.SphereGeometry(r,18,12),c,x,y,z)
 cube(0,-.15,0,12,.25,7,0x185a81)
 const places=[[-4,-1.8],[0,-1.8],[4,-1.8],[4,1.8],[0,1.8]]
 const desks=config.nodes.map((name,i)=>{
  const [x,z]=places[i]
  const base=cube(x,.03,z,3.5,.14,2.9,0x438eb6)
  cube(x,.62,z-.32,2.4,.14,.8,0xb6e4ee)
  for(const dx of [-1,1])cube(x+dx,.33,z-.32,.1,.6,.6,0x218f98)
  cube(x,1.04,z-.46,1.08,.66,.09,0x102942)
  const screen=cube(x,1.04,z-.4,.96,.55,.04,0x73dcff)
  const body=mesh(new T.CapsuleGeometry(.24,.38,5,16),0x005caf,x,.59,z+.49)
  const head=orb(x,1.23,z+.49,0xddfaff,.32)
  cube(x+.08,1.23,z+.75,.42,.14,.1,0x14334f)
  const c=document.createElement('canvas');c.width=384;c.height=78
  const ctx=c.getContext('2d');ctx.fillStyle='#103d60';ctx.fillRect(0,0,384,78);ctx.fillStyle='#f8fcfc';ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.fillText(name,192,52)
  const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));label.scale.set(2.5,.52,1);label.position.set(x,2.2,z);scene.add(label)
  return {name,base,body,head,screen,x,z,label}
 })
 const queue=cases.slice(0,12).map((_,i)=>orb(-5+i%4*.48,.35,1.25+Math.floor(i/4)*.55,0x55e5db,.18))
 const marker=orb(0,0,0,0x009e94,.2)
 const trace=cases.flatMap((c,i)=>c.steps.map((step,j)=>({c,i,j,step})))
 let playing=false,t=0,last=0,selected=-1,frame
 slider.max=trace.length-1;slider.value=0;button.textContent='Play'
 slider.oninput=()=>{playing=false;button.textContent='Play';t=+slider.value}
 button.onclick=()=>{if(t>=trace.length-1)t=0;playing=!playing;button.textContent=playing?'Pause':'Play'}
 renderer.domElement.onclick=e=>{
  const rect=host.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),camera)
  selected=desks.findIndex(d=>ray.intersectObjects([d.base,d.head,d.screen,d.body,d.label]).length)
 }
 function render(now){
  frame=requestAnimationFrame(render)
  if(!host.clientWidth){last=now;playing=false;button.textContent="Play";return}
  if(playing){t=Math.min(trace.length-1,t+Math.min(620,now-last)/620);slider.value=Math.floor(t);if(t>=trace.length-1){playing=false;button.textContent='Play'}}
  last=now
  const {c,i,j,step}=trace[Math.floor(t)],target=desks[j],previous=desks[Math.max(j-1,0)]
  const f=Math.min(1,(t%1)*3)
  marker.position.set(previous.x+(target.x-previous.x)*f,1.65+.5*Math.sin(Math.PI*f),previous.z+(target.z-previous.z)*f)
  const failure=c.reason!=='Pass'
  desks.forEach((d,k)=>{
   d.screen.material.emissive.set(k===j?0x59efff:0x102942)
   d.base.material.color.set(k===selected?0x6ba8b2:k===j?0x006abc:0x396986)
   d.body.position.y=.59+(k===j?.04*Math.sin(t*6):0)
   d.head.material.color.set(failure&&k<=j&&(k>=config.nodes.indexOf('Execute')||c.reason==='Missed action'&&k>=config.nodes.indexOf('Decide'))?0xff7569:0xddfaff)
  })
  queue.forEach((q,k)=>q.visible=k<cases.length-i-1)
  $('caption').textContent=selected>=0?desks[selected].name+' · '+c.steps[selected][2]:'Case '+c.id+' · '+step[1]+' → '+step[2]+' · '+(cases.length-i-1)+' waiting'
  renderer.render(scene,camera)
 }
 const observer=new ResizeObserver(()=>{if(host.clientWidth){renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix()}})
 observer.observe(host);frame=requestAnimationFrame(render)
 cleanup=()=>{cancelAnimationFrame(frame);observer.disconnect();controls.dispose();scene.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()});renderer.dispose()}
}
