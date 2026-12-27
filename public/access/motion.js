import * as T from '/studio/build/three.module.min.js'
const $=id=>document.getElementById(id),host=$('stage')
const V=T.Vector3,tau=Math.PI*2,{sin,cos}=Math
let renderer,scene,root,animate,stamp=0,t=0,dirty=true,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
let yaw=0,target=0,pitch=0,drag=null,pulse=0
const camera=new T.PerspectiveCamera(38,1,.1,120)
try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.append(renderer.domElement)}
catch{host.textContent='Enable WebGL 2 to see this sculpture.'}
function mesh(g,m,parent=root){const o=new T.Mesh(g,m);parent.add(o);return o}
const solid=(color,metalness=.24,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness})
const flat=color=>new T.MeshBasicMaterial({color})
function lamp(color,power,x,y,z){const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)}
function points(list,color,size,parent=root){
 const o=new T.Points(new T.BufferGeometry().setFromPoints(list),new T.PointsMaterial({color,size,transparent:true,opacity:.84,depthWrite:false}))
 parent.add(o);return o
}
function line(list,color,opacity=1,parent=root){
 const l=new T.Line(new T.BufferGeometry().setFromPoints(list),new T.LineBasicMaterial({transparent:true,color,opacity}))
 parent.add(l);return l
}
function orbit(r,y=0){return Array.from({length:161},(_,i)=>new V(r*cos(tau*i/160),y,r*sin(tau*i/160)))}
function atlas(){
 const globe=new T.Group();root.add(globe)
 mesh(new T.SphereGeometry(2.28,64,40),solid(0x052955,.2,.62),globe)
 const land=[],water=[]
 for(let i=0;i<16000;i++){
  const y=2*i/16000-1,r=Math.sqrt(1-y*y),a=i*2.39996,x=r*cos(a),z=r*sin(a)
  const v=new V(x,y,z).multiplyScalar(2.31)
  if(sin(x*11+sin(8*z))+cos(11*y+2*x)+.75*sin(8*z+4*y)+.46*cos(x*25-19*y)>.35)land.push(v)
  else if(i%3===0)water.push(v)
 }
 points(land,0x70f8ff,.062,globe);points(water,0x2474ba,.04,globe)
 for(let i=-4;i<=4;i++)line(orbit(Math.sqrt(2.32**2-(i*.46)**2),i*.46),0x43bbeb,.15,globe)
 for(let i=0;i<9;i++){const l=line(orbit(2.33),0x48d5ff,.15,globe);l.rotation.order='YXZ';l.rotation.x=Math.PI/2;l.rotation.y=i*Math.PI/9}
 const lanes=[]
 for(let i=0;i<32;i++){
  const a=land[(13+127*i)%land.length],b=land[(1180+301*i)%land.length]
  const mid=a.clone().add(b).normalize().multiplyScalar(3.8+i%3*.45)
  const path=new T.QuadraticBezierCurve3(a,mid,b)
  line(path.getPoints(64),i%3?0x3bf5d7:0xffc488,.78,globe)
  mesh(new T.SphereGeometry(.066,10,8),flat(0x8affff),globe).position.copy(a)
  lanes.push([path,mesh(new T.SphereGeometry(.043,10,8),flat(0xffffff),globe)])
 }
 const band=mesh(new T.TorusGeometry(3.21,.009,5,180),flat(0x4cb5e0));band.rotation.x=1.29;band.rotation.y=.39
 const aura=mesh(new T.SphereGeometry(2.42,60,36),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying float f;void main(){vec4 v=modelViewMatrix*vec4(position,1.);f=pow(1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz))),3.);gl_Position=projectionMatrix*v;}',fragmentShader:'varying float f;void main(){gl_FragColor=vec4(.09,.68,1.,f*.95);}'}))
 return time=>{globe.rotation.set(.14,.85+time*.16,-.25);band.rotation.z=time*.2;lanes.forEach(([path,o],i)=>o.position.copy(path.getPoint((time*.32+i*.19)%1)))}
}
function resize(){
 if(!renderer)return
 const w=host.clientWidth,h=host.clientHeight
 renderer.setSize(w,h,false);camera.aspect=w/h
 camera.position.z=10.95*Math.max(1,1/camera.aspect)
 camera.updateProjectionMatrix();dirty=true
}
new ResizeObserver(resize).observe(host)
function start(){
 if(!renderer){$('pause').hidden=true;return}
 scene=new T.Scene();root=new T.Group();scene.add(root)
 scene.add(new T.HemisphereLight(0xffffff,0x4988ac,1.5));lamp(0xfffcf4,2.3,5,7,4);lamp(0x98f9ff,1.7,-6,2,2)
 points(Array.from({length:950},()=>new V(Math.random()*23-11.5,Math.random()*14-7,-Math.random()*6-2)),0x67bad3,.024,scene)
 animate=atlas();resize()
}
start()
host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);drag=e.clientX}
host.onpointerup=host.onpointercancel=()=>drag=null
host.onpointermove=e=>{if(drag!==null){target+=(e.clientX-drag)*.009;drag=e.clientX;yaw=target;dirty=true}}
window.addEventListener('pointermove',e=>{if(!paused)pitch=(e.clientY/innerHeight-.5)*.23})
function pauseText(){$('pause').textContent=paused?'▷　Play':'Ⅱ　Pause'}
$('pause').onclick=()=>{paused=!paused;pauseText()};pauseText()
function draw(now){
 requestAnimationFrame(draw)
 if(!renderer||document.hidden||(!dirty&&(paused||now-stamp<32)))return
 const dt=Math.min((now-stamp)*.001,.075);stamp=now
 if(!paused){t+=dt;pulse=Math.max(0,pulse-dt*.8)}
 root.rotation.set(pitch,yaw,0);root.scale.setScalar(1+.1*sin(pulse*Math.PI))
 animate(t);renderer.render(scene,camera);dirty=false
}
requestAnimationFrame(draw)
