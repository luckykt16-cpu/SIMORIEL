import * as T from '../studio/build/three.module.min.js'
import {OrbitControls} from '../studio/examples/jsm/controls/OrbitControls.js'
const {sin,cos,PI,sqrt}=Math,tau=2*PI,V=T.Vector3
export function engine(host){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 host.append(renderer.domElement)
 const camera=new T.PerspectiveCamera(38,1,.1,180),control=new OrbitControls(camera,renderer.domElement)
 control.enableDamping=true;control.enablePan=false;control.minDistance=4;control.maxDistance=32;control.enableZoom=false
 let scene,root,kind,seed,animate,dist
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function reset(){
  const [x,y,z]=[[0,1.6,12],[9,8,11],[1,1,13],[9,8,11]][kind]
  camera.position.set(x,y,z).multiplyScalar(Math.max(1,1/camera.aspect)*(.97))
  control.target.set(0,0,0);control.update()
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  if(scene)reset()
 }
 new ResizeObserver(resize).observe(host);resize()
 const tex=document.createElement('canvas');tex.width=tex.height=96
 const ctx=tex.getContext('2d'),gradient=ctx.createRadialGradient(48,48,0,48,48,48)
 for(const [pos,alpha] of [[0,1],[.12,.76],[.32,.24],[.68,.055],[1,0]])gradient.addColorStop(pos,'rgba(255,255,255,'+alpha+')')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96)
 const glowMap=new T.CanvasTexture(tex)
 function glow(p,size,color,opacity=1,parent=root){
  const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
  s.position.copy(p);s.scale.setScalar(size);parent.add(s);return s
 }
 function line(points,color,alpha=1,parent=root){
  const m=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false}))
  parent.add(m);return m
 }
 function cloud(points,colors,size,parent=root){
  const g=new T.BufferGeometry().setFromPoints(points)
  g.setAttribute('color',new T.Float32BufferAttribute(colors.flatMap(c=>new T.Color(c).toArray()),3))
  const m=new T.Points(g,new T.PointsMaterial({size,vertexColors:true,transparent:true,depthWrite:false,blending:kind===3?T.NormalBlending:T.AdditiveBlending}))
  parent.add(m);return m
 }
 function mesh(g,m,p=new V(),parent=root){
  const obj=new T.Mesh(g,m);obj.position.copy(p);parent.add(obj);return obj
 }
 const ring=(r,thick,color,parent=root)=>mesh(new T.TorusGeometry(r,thick,6,140),new T.MeshBasicMaterial({color}),new V(),parent)
 function light(x,y,z,color,power){
  const sun=new T.DirectionalLight(color,power);sun.position.set(x,y,z);scene.add(sun)
 }
 function select(n,data){
  scene?.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
  seed=214;kind=n;scene=new T.Scene();root=new T.Group();scene.add(root);reset()
  scene.add(new T.AmbientLight(0xffffff,.65))
  light(5,8,4,0xeeeeff,2.6);light(-6,2,-5,kind===2?0xff9900:0x6fbaff,3)
  if(n!==3){
   const stars=Array.from({length:1450},()=>new V(rand()-.5,rand()-.5,rand()-.5).normalize().multiplyScalar(24))
   cloud(stars,stars.map(()=>n===2?0xd39355:0x918cca),.038,scene)
  }
  animate=[nova,city,reactor,city][n](data)
 }
 function nova(){
  const ribbons=[],sparks=[],paths=[]
  function knot(u,v){
   const a=2*u,b=3*u,r=2.06+.78*cos(b)+.26*cos(v)
   return new V(r*cos(a),r*sin(a),1.14*sin(b)+.28*sin(v))
  }
  for(let i=0;i<60;i++){
   const pts=[]
   for(let j=0;j<=340;j++)pts.push(knot(tau*j/340,tau*i/60+tau*j/170))
   const color=new T.Color().setHSL(.72+.20*i/60,.95,.68)
   ribbons.push(line(pts,color,.32))
   sparks.push(glow(new V(),i%4===0?.62:.29,i%2?0xff91ed:0xb19aff,1.2))
   paths.push(pts)
  }
  const pts=Array.from({length:4200},()=>knot(rand()*tau,rand()*tau).multiplyScalar(1+(rand()-.5)*.13))
  cloud(pts,pts.map(()=>rand()>.35?0xd39bff:0xffcba5),.022)
  for(let i=0;i<3;i++){
   const orbit=ring(3.48+i*.18,.005,0x7853bb);orbit.rotation.x=.78+i*.48;orbit.rotation.y=-.5+i*.3
  }
  const sun=glow(new V(),2.7,0xff7ec8)
  const dots=Array.from({length:1300},()=>new V(rand()-.5,rand()-.5,rand()-.5).normalize().multiplyScalar(.76))
  const heart=cloud(dots,dots.map(()=>0xff9bc0),.034)
  return (t,e)=>{
   root.rotation.set(.36+.33*sin(t*.35),.62*sin(t*.29),t*.14)
   heart.scale.setScalar(.94+.11*sin(t*2)+e*.21);heart.rotation.y=t
   sun.material.opacity=.68+.28*cos(t*2)+e*.35
   sparks.forEach((s,i)=>{s.position.copy(paths[i][Math.floor((t*(39+i%10)+i*43)%340)]);ribbons[i].material.opacity=.27+.12*sin(i*.3+t)})
  }
 }
 function city(){
  const day=kind===3
  root.position.y=day?-.38:-.76
  if(day)root.scale.setScalar(.92)
  const base=mesh(new T.BoxGeometry(8.4,.28,8.4),new T.MeshStandardMaterial({color:(day?0xa4d7e4:0x113337),metalness:.4,roughness:.4}))
  root.add(new T.LineSegments(new T.EdgesGeometry(base.geometry),new T.LineBasicMaterial({color:(day?0x4686aa:0x42e8cf)})))
  const towers=[],beacons=[],cars=[],windows=[],colors=[]
  const box=new T.BoxGeometry(1,1,1)
  for(let x=-4;x<=4;x++)for(let v of [-.08,.08])for(let axis of [0,1]){
   const d=x+v
   line([-4.1,4.1].map(z=>new V(axis?z:d,.15,axis?d:z)),(day?0x458eaf:0x43eacd),.55)
  }
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   const x=i-3.5,z=j-3.5,h=.25+rand()**2*1.4+3.3*Math.exp(-.39*(x*x+z*z))
   const w=.56+rand()*.19
   const tower=mesh(box,new T.MeshStandardMaterial({color:(day?0x438eb6:0x123f48),metalness:.45,roughness:.28}),new V(x,h/2+.15,z))
   tower.scale.set(w,h,w)
   const roof=mesh(box,new T.MeshBasicMaterial({color:h>2?0x7cfff1:0x2b9590}),new V(x,h+.17,z));roof.scale.set(w,.04,w)
   towers.push(roof)
   for(let y=.26;y<h+.1;y+=.125)for(let k=-2;k<=2;k++)for(let d of [-1,1]){
    if(rand()>.2){windows.push(new V(x+k*w/6,y,z+d*w*.505));colors.push(rand()>.92?0xffbe65:0x75e8ff)}
    if(rand()>.25){windows.push(new V(x+d*w*.505,y,z+k*w/6));colors.push((day?0xd2fffa:0x45ffc4))}
   }
   if(h>1.6){beacons.push(glow(new V(x,h+.2,z),.8,0x4ffff2));line([new V(x,h,z),new V(x,h+.72,z)],(day?0x156cb1:0x71fff9))}
  }
  cloud(windows,colors,.048)
  for(let j=0;j<15;j++){
   const a=towers[j*3].position,b=towers[(j*7+23)%64].position
   const arc=new T.QuadraticBezierCurve3(a,new V((a.x+b.x)/2,Math.max(a.y,b.y)+2.7,(a.z+b.z)/2),b)
   line(arc.getPoints(50),day?(j%3?0x145cd6:0x008780):(j%3?0x76ffd9:0xffbd69),day?.86:.47)
   cars.push([arc,day?mesh(new T.SphereGeometry(.18,12,8),new T.MeshBasicMaterial({color:j%3?0x103fbb:0x00776e})):glow(new V(),.52,j%3?0x52ffed:0xff9b33,1.4)])
  }
  return (t,e,f)=>{
   root.rotation.y=.36*sin(t*.24)
   beacons.forEach((s,i)=>s.material.opacity=.6+.35*sin(i+t*3))
   cars.forEach(([a,s],i)=>{s.position.copy(a.getPoint((t*.28+i*.31)%1));s.scale.setScalar(.44+e*.32)})
   towers.forEach((m,i)=>m.material.color.set(i===f%64?0xff9132:day?(m.position.y>2?0x55efda:0x93d9ee):m.position.y>2?0x87fff1:0x318d87))
  }
 }
 function reactor(){
  const groups=[]
  for(let j=0;j<5;j++){
   const g=new T.Group();root.add(g);groups.push(g)
   const r=1.1+.49*j
   const metal=new T.MeshStandardMaterial({color:j%2?0xaa7252:0x716057,metalness:.75,roughness:.29})
   ring(r,.048,0x815238,g)
   for(let i=0;i<12;i++){
    const a=tau*i/12
    const part=mesh(new T.TorusGeometry(r,.154,6,18,.465),metal,new V(),g)
    part.rotation.z=a
    const stripe=mesh(new T.TorusGeometry(r,.032,5,14,.38),new T.MeshBasicMaterial({color:i%3===0?0xfff8bc:0xf57b24}),new V(0,0,.15),g)
    stripe.rotation.z=a+.04
    glow(new V(r*cos(a),r*sin(a),.18),.42,0xff8427,.75,g)
   }
   for(let k=0;k<96;k++){
    const a=tau*k/96
    line([r+.17,r+(k%8?.24:.37)].map(l=>new V(l*cos(a),l*sin(a),.04)),0xffc674,.72,g)
   }
  }
  mesh(new T.IcosahedronGeometry(.78,1),new T.MeshStandardMaterial({color:0xf67f31,metalness:.75,roughness:.28,emissive:0x9c2704}))
  mesh(new T.IcosahedronGeometry(.86,1),new T.MeshBasicMaterial({wireframe:true,color:0xffdc86}))
  const core=glow(new V(0,0,.9),3,0xff7c1c)
  const embers=Array.from({length:1300},()=>{let a=rand()*tau,r=3.4+rand()**3*2;return new V(cos(a)*r,sin(a)*r,rand()*2-1)})
  cloud(embers,embers.map(()=>0xffb670),.026)
  return(t,e)=>{
   root.rotation.y=.36+.45*sin(t*.46);root.rotation.x=.14*cos(t*.65)
   groups.forEach((g,j)=>{g.rotation.z=t*(j%2?-1:1)*(.12+j*.12);g.rotation.x=.37*sin(t*.7+j);g.position.z=(j-2)*(.34+.28*cos(t))})
   core.material.opacity=.55+.23*sin(t*4)+e*.34
  }
 }
 return {select,reset,zoom:f=>{camera.position.multiplyScalar(f);control.update()},frame(t,e,f){animate(t,e,f);control.update();renderer.render(scene,camera)}}
}
