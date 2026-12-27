const theme=document.createElement("style")
theme.textContent=`
helix-core{display:block;position:relative;box-sizing:border-box}
helix-core>canvas{width:100%;height:100%;cursor:grab;touch-action:pan-y}
helix-core>button{position:absolute;top:12px;bottom:auto;right:12px;z-index:1;font-size:11px;padding:6px 9px;border-radius:20px}
body .hero:has(helix-core){display:grid;grid-template-columns:1fr 42%;padding:10px 24px 10px 30px;position:relative}
.hero helix-core{width:100%;height:282px}
.hero:has(helix-core)>button{position:absolute;bottom:24px;left:30px}
.hero:has(helix-core)>div{padding-bottom:48px}
@media(max-width:760px){body .hero:has(helix-core){display:flex;flex-direction:column;padding:17px;gap:5px}.hero:has(helix-core)>button{position:static;width:100%}.hero:has(helix-core)>div{padding:0}.hero helix-core{height:228px}}
`
document.head.append(theme)
customElements.define('helix-core',class extends HTMLElement{
 connectedCallback(){
 const card=this,col='#005caf', {PI,sin,cos,sqrt}=Math,T=2*PI
 this.innerHTML='<canvas aria-label="Nova animation. Drag to rotate"></canvas><button type="button"></button>'
 let seed=17;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
 let canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d'),btn=card.querySelector('button'),yaw=0,pitch=0,last
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY]}
canvas.onpointermove=e=>{if(!canvas.hasPointerCapture(e.pointerId))return;yaw+=(e.clientX-last[0])*.012;pitch=Math.min(.65,Math.max(-.45,pitch+(e.clientY-last[1])*.01));last=[e.clientX,e.clientY]}
let stars=Array.from({length:170},()=>[rand()*480-240,rand()*420-210,rand()])
let points=Array.from({length:2300},(_,j)=>{let y=1-2*j/2300,r=sqrt(1-y*y),a=j*2.39996;return [r*cos(a),y,r*sin(a)]})
function dot([x,y],radius,color,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,radius,0,T);ctx.fill()}
function glow(p,r,c){let g=ctx.createRadialGradient(...p.slice(0,2),0,...p.slice(0,2),r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');dot(p,r,g)}
function line(arr,c,w=.7,a=1,fill){ctx.globalAlpha=a;ctx.beginPath();arr.forEach(([x,y])=>ctx.lineTo(x,y));if(fill){ctx.fillStyle=fill;ctx.closePath();ctx.fill()}ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
function paint(time){
let w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2)
if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=w*d;canvas.height=h*d}
let s=Math.min(w,h)*d/350
ctx.setTransform(s,0,0,s,w*d/2,h*d*.50);ctx.clearRect(-3000,-3000,6000,6000)
let a=time*.17+yaw+.68,b=pitch+(.32),C=cos(a),S=sin(a),D=cos(b),E=sin(b)
function P(x,y,z){let u=z*C+x*S;return [x*C-z*S,y*D+u*E,u*D-y*E]}
for(let [x,y,l] of stars)dot([x,y],l+.2,col,.18+l*.35)
ctx.globalCompositeOperation='source-over'

 // Pulsing shell, displaced along its normals
 glow([0,0],155,'#43bacc45')
 for(let j=0;j<points.length;j++){
  const [x,y,z]=points[j]
  let wave=sin(x*6+time)*cos(y*6-time*.75)+.6*sin(z*9+time*1.2)
  let r=108+wave*23,p=P(x*r,y*r,z*r)
  let hue=wave>.4?'#00847d':wave<-.4?'#004da9':'#008acc'
  dot(p,1.5+p[2]/165,hue,.58+p[2]/350)
  if(j%33===0)glow(p,14,hue+'70')
  if(j+55<points.length){
   let [u,v,w]=points[j+55],d=108+23*(sin(u*6+time)*cos(v*6-time*.75)+.6*sin(w*9+time*1.2))
   line([p,P(u*d,v*d,w*d)],hue,.6,.28)
  }
 }
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
 }
 let frame,visible=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,time=1,prev=0
 function tick(now){
 if(now-prev>32){
 if(!paused)time+=Math.min(60,now-prev)/1000
 paint(time);prev=now
 }
 if(visible&&!paused)frame=requestAnimationFrame(tick)
 }
 function update(){
 cancelAnimationFrame(frame)
 btn.textContent=paused?'▷  Play':'II  Pause'
 paint(time)
 if(visible&&!paused)frame=requestAnimationFrame(tick)
 }
 btn.onclick=()=>{paused=!paused;update()}
 canvas.addEventListener('pointermove',()=>{if(paused)paint(time)})
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;update()})
 observer.observe(card)
 const size=new ResizeObserver(()=>paint(time));size.observe(canvas)
 this.stop=()=>{observer.disconnect();size.disconnect();cancelAnimationFrame(frame)}
 }
 disconnectedCallback(){this.stop()}
})
