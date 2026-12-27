import * as T from 'three'
import {mountRooms,roomBounds,inRoom} from './bitraf/rooms.mjs'
import {walkingPeer} from './driver.js'
import {angle,approach,flights} from './bitraf-access.mjs'
import {plans,rectangles,rise,stair,indoorWalker,windowBays} from './bitraf-plan.mjs'

// Eager imports keep room code in the offline HTML bundle.
const roomModules=import.meta.glob('./bitraf/*/index.mjs',{eager:true})
const steel=0x334453,galvanized=0x9bafbc,amber=0xffb129,teal=0x008c87
function batch(parent){
 const pieces=[],dummy=new T.Object3D()
 function box(x,y,z,w,h,d,color,tilt=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.z=tilt;dummy.updateMatrix()
  pieces.push([dummy.matrix.clone(),new T.Color(color)])
 }
 function finish(){
  const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length)
  pieces.forEach(([a,b],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,b)})
  m.castShadow=m.receiveShadow=true;parent.add(m)
  return m
 }
 return {box,finish}
}
function panel(parent,x,y,z,w,h,draw,rotation=0,width=512){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=Math.round(width*h/w)
 draw(canvas.getContext('2d'),width,canvas.height)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 m.position.set(x,y,z);m.rotation.y=rotation;parent.add(m)
 return m
}
function sign(parent,x,y,z,w,label,bg='#142936',rotation=0){
 panel(parent,x,y,z,w,w/4,(g,W,H)=>{
  g.fillStyle=bg;g.fillRect(0,0,W,H)
  g.fillStyle='#ffbc36';g.fillRect(0,0,13,H)
  g.font='bold 87px sans-serif';g.fillStyle='white';g.textAlign='center'
  g.fillText(label,W/2,H*.75,W-46)
 },rotation)
}
// Project plan coordinates onto the street wall. The facade is traced
// toward the stairs, opposite to the local X axis of the window wall.
function streetLab(wall,width){
 const room=roomBounds(217)
 const scale=width/(988-81)
 const along=x=>width/2-(x-81)*scale
 const panes=windowBays(room.level,true,106)
  .filter(x=>x>room.left&&x<room.right)
  .map(x=>({u:along(x),half:26*scale})).sort((a,b)=>a.u-b.u)
 const lab=new T.Group()
 lab.name='217 street interior'
 lab.rotation.y=Math.PI
 lab.scale.set(scale*32,1,20.25*32/(704-104))
 lab.position.set(along(0),rise,lab.scale.z*106/32)
 wall.add(lab)
 const switches=[]
 const path='./bitraf/217/index.mjs'
 mountRooms(lab,{[path]:roomModules[path]},switches)
 const {box,finish}=batch(lab)
 const left=room.left/32,right=room.right/32,back=room.bottom/32
 const mid=(left+right)/2,depth=(room.bottom-room.top)/32
 const center=back-depth/2
 // Clip the shared floor plan to the three walls behind the windows.
 for(const [l,t,r,b] of rectangles(plans[room.level])){
  if(t<room.top&&b<=room.top)continue
  const x0=Math.max(room.left-6,l),x1=Math.min(room.right+6,r)
  const z0=Math.max(room.top,t),z1=Math.min(room.bottom+6,b)
  if(x1<=x0||z1<=z0)continue
  const x=(x0+x1)/64,z=(z0+z1)/64,w=(x1-x0)/32,d=(z1-z0)/32
  box(x,1.72,z,w,3.44,d,0xe5e2d6)
  box(x,.46,z,w+.002,.92,d+.002,0x548482)
  box(x,.95,z,w+.003,.065,d+.003,teal)
 }
 // Recessed corridor surfaces behind the two operable doors.
 box(mid,1.72,back+1.6,right-left+3.2,3.44,.08,0xcecbbf)
 box(right+1.6,1.72,center+1,.08,3.44,depth+2,0xcecbbf)
 box(mid,-.045,center+1,right-left+3.2,.08,depth+2,0x90999d)
 box(mid,2.92,back+.09,right-left,1.04,.16,0xe5e2d6)
 box(right+.09,2.92,center,.16,1.04,depth,0xe5e2d6)
 box(mid,3.48,center,right-left,.08,depth,0xcccac4)
 const lining=finish()
 const peers=[walkingPeer(lab,false),walkingPeer(lab,true)]
 let lit=true
 const hinges=new Map()
 function update(off,doors,other,blue){
  for(const door of doors){
   if(!hinges.has(door.id))hinges.set(door.id,hingedDoor(lab,door))
   hinges.get(door.id).rotation.y=door.angle()
  }
  const on=!off.has('217')
  if(lit!==on){
   lit=on
   lining.material.color.setScalar(on?1:.16)
   for(const light of switches)light.setLight(on)
  }
  const visible=other?.area==='bitraf'&&other.y===0&&inRoom(217,{level:0,x:other.x*32,z:other.z*32})
  peers.forEach((peer,i)=>peer(visible&&i===Number(blue)?other:null))
 }
 function camera(view,close){
  const u=(panes[0].u+panes[1].u)/2
  const local=(x,y,z)=>wall.localToWorld(new T.Vector3(x,y,z))
  view.position.copy(close?local(panes[1].u+.44,5.35,1.45):local(u+.36,5.34,4.15))
  view.lookAt(close?local(panes[1].u-.23,4.96,-.86):local(u,4.94,0))
  view.fov=close?59:52
 }
 return {panes,update,camera}
}

export function buildBitraf(scene,p,polygon,mesh){
 const facade=new T.Group()
 facade.name='bitraf-facade'
 scene.add(facade)
 const roof=[]
 polygon(p,10.8,roof);mesh(roof,0x42505a,true)
 for(let i=0;i<p.length;i++){
  const [x,z]=p[i],[a,b]=p[(i+1)%p.length],w=Math.hypot(a-x,b-z)
  const wall=new T.Group()
  wall.position.set((a+x)/2,0,(b+z)/2);wall.rotation.y=-Math.atan2(b-z,a-x)
  facade.add(wall)
  const {box,finish}=batch(wall)
  const street=i===3?streetLab(wall,w):null
  if(street)facade.userData.streetLab=street
  const panes=street?.panes??[]
  const sill=rise+.88,head=rise+2.84
  let cursor=-w/2
  function brick(end){
   if(end>cursor)box((end+cursor)/2,7.2,0,end-cursor,7.2,.12,0x984b32)
  }
  for(const {u,half} of panes){
   brick(u-half)
   cursor=u+half
   box(u,(rise+sill)/2,0,2*half,sill-rise,.12,0x984b32)
   box(u,(head+10.8)/2,0,2*half,10.8-head,.12,0x984b32)
   for(const offset of [-1,-1/3,1/3,1])box(u+offset*half,rise+1.86,.09,.048,2.01,.15,steel)
   for(const h of [.88,1.57,2.18,2.84])box(u,rise+h,.09,2*half+.05,.048,.15,steel)
   box(u,sill-.065,.14,2*half+.19,.13,.39,0xcebca6)
   const glass=new T.Mesh(new T.PlaneGeometry(2*half,head-sill),
    new T.MeshBasicMaterial({color:0x9ad4eb,transparent:true,opacity:.068,depthWrite:false}))
   glass.position.set(u,(sill+head)/2,.074)
   wall.add(glass)
  }
  brick(w/2)
  box(0,10.82,0,w+.1,.22,.45,steel)
  if(w>2){
   const bricks=panel(wall,0,7.2,.065,w,7.2,(g,W,H)=>{
    g.fillStyle='#bd8b72';g.fillRect(0,0,W,H)
    const unit=H/60
    for(let j=0;j<60;j++)for(let k=-1;k<W/unit/2.6;k++){
     g.fillStyle=['#964731','#ae573b','#9e4e39','#ad5b45'][Math.abs(j*13+k*7+j*k)%4]
     g.fillRect((k*2.6+j%2*1.3)*unit,j*unit,unit*2.6-1,unit-1)
    }
    for(const {u,half} of panes)g.clearRect((.5+(u-half)/w)*W,(10.8-head)*H/7.2,2*half*W/w,(head-sill)*H/7.2)
   },0,Math.round(w*64))
   if(street)bricks.material.alphaTest=.5
   const n=Math.round(w/3.1)
   for(let j=0;j<n;j++){
    const u=w*((j+.5)/n-.5)
    box(u-w/n/2,7.2,.1,.32,7.2,.25,0x843924)
    for(let f=1;f<3;f++){
     if(f===1&&panes.some(pane=>Math.abs(u-pane.u)<w/n/2))continue
     // Leave clear bays for the street door and the upper landing.
     if((i===3&&f===1&&u>w/2-3)||(f===2&&((i===4&&u>w/2-2)||(i===5&&u<2-w/2))))continue
     const h=f*rise+1.84
     box(u,h,.1,2.04,2.34,.12,steel)
     box(u,h,.18,1.88,2.16,.06,(j+f)%4?0x50768b:0xffd48d)
     for(const k of [-1,1])box(u+k*.32,h,.23,.05,2.2,.06,steel)
     for(const k of [-1,1])box(u,h+k*.36,.23,1.9,.05,.06,steel)
     box(u,h-1.2,.18,2.25,.15,.42,0xcebca6)
    }
   }
  }
  finish()
 }
 // Exterior access, in metres from the street corner of Blå.
 const lane=new T.Group(),origin=approach(0,0)
 lane.position.set(origin.x,0,origin.z);lane.rotation.y=-angle;scene.add(lane)
 const {box,finish}=batch(lane)
 for(const {start,end,v,base} of flights){
  const run=end-start,n=base?22:19,depth=run/n
  for(let i=0;i<n;i++){
   const x=start+(i+.5)*run/n,y=base+(i+1)*rise/n
   for(let j=-2;j<=2;j++)box(x+j*depth/5,y-.04,v,depth*.16,.08,1.95,galvanized)
   box(x-depth/2,y-.04,v,.035,.08,1.96,amber)
   if(i%2===0)for(const z of [v-.95,v+.95])box(x,y+.46,z,.06,1.08,.06,steel)
  }
  for(const z of [v-.95,v+.95])for(const h of [-.09,.52,1.08])
   box((start+end)/2,base+rise/2+h,z,Math.hypot(run,rise),h<0?.23:.075,.095,h>1?amber:steel,Math.atan2(rise,run))
 }
 function deck(x1,x2,z1,z2,y){
  for(let z=z1+.05;z<z2;z+=.1)box((x1+x2)/2,y-.07,z,x2-x1,.14,.085,galvanized)
  for(const x of [x1,x2])box(x,y-.16,(z1+z2)/2,.09,.22,z2-z1,steel)
 }
 function rail(x,z,a,b,y){
  const count=Math.ceil(Math.hypot(x-a,z-b)/.55)
  for(let i=0;i<=count;i++)box(x+(a-x)*i/count,y+.54,z+(b-z)*i/count,.055,1.08,.055,steel)
  for(const h of [.54,1.08])box((a+x)/2,y+h,(b+z)/2,Math.abs(a-x)+.075,.075,Math.abs(b-z)+.075,h>1?amber:steel)
 }
 deck(-3.6,-1.6,-2.4,6.3,rise)
 deck(-1.6,0,-2.4,-.4,rise)
 deck(-1.6,2.4,2,4,rise)
 deck(8.8,10.8,0,4,2*rise)
 rail(-3.6,-2.4,-3.6,4.4,rise)
 rail(-3.6,6.3,-1.6,6.3,rise)
 rail(-1.6,4,-1.6,6.3,rise)
 rail(-1.6,-.4,-1.6,2,rise)
 rail(-3.6,-2.4,0,-2.4,rise)
 rail(-1.6,-.4,0,-.4,rise)
 for(const z of [2,4])rail(-1.6,z,2.4,z,rise)
 rail(8.8,0,8.8,2,2*rise)
 rail(10.8,0,10.8,4,2*rise)
 rail(8.8,4,10.8,4,2*rise)
 for(const x of [-3.55,-1.65,2.35])for(const z of x>0?[2,4]:[-2.35,6.25])
  box(x,rise/2,z,.13,rise,.13,steel)
 // Cantilever over the light fitting, with diagonal steel ties to the brickwork.
 for(const x of [8.8,10.8]){
  const tie=new T.Group();tie.position.set(x,8.85,1.95);tie.rotation.x=.70;lane.add(tie)
  const bar=batch(tie);bar.box(0,0,0,.09,.09,5.05,steel);bar.finish()
 }
 // The interior has its own door positions from the measured plans.
 const doors=new T.Group()
 doors.position.copy(lane.position);doors.rotation.copy(lane.rotation);facade.add(doors)
 function door(u,v,y,rotation,number){
  const frame=new T.Group();frame.position.set(u,y,v);frame.rotation.y=rotation;doors.add(frame)
  const d=batch(frame)
  d.box(0,1.37,.14,2.22,2.8,.22,steel)
  d.box(0,1.3,.27,1.68,2.6,.08,teal)
  d.box(0,1.68,.33,1.37,1.38,.08,0x183948)
  d.box(.65,1.05,.41,.055,.54,.08,amber)
  d.finish()
  sign(frame,0,3.09,.37,2.9,'BITRAF','#047970')
  sign(frame,0,1.68,.39,1.25,number,'#183948')
 }
 door(0,-1.4,rise,-Math.PI/2,'201')
 door(9.8,0,2*rise,0,'301')
 const facing=-Math.PI/2
 sign(lane,-1.69,4.9,5.3,1.55,'← BITRAF','#047970',facing)
 sign(lane,-1.7,5,1.1,1.52,'02 ↑   03 →')
 sign(lane,-2.6,4.98,-2.3,1.53,'02  →')
 sign(lane,10.7,8.51,3,1.55,'←  03','#047970',facing)
 box(flights[0].start-.15,1.15,6.33,.09,2.3,.09,steel)
 sign(lane,flights[0].start-.24,2.2,6.33,1.65,'BITRAF ↑','#047970',facing)
 finish()
}

function hingedDoor(scene,door){
 const hinge=new T.Group()
 hinge.position.set(door.x/32,0,door.z/32)
 scene.add(hinge)
 const {box,finish}=batch(hinge)
 const width=door.length/32
 box(0,1.18,width/2,.044,2.34,width,0xc59563)
 for(const side of [-1,1]){
  const face=side*.024
  // Oak rails around a recessed panel, kick plate and brushed lever.
  for(const edge of [.045,width-.045])box(face,1.18,edge,.009,2.34,.09,0xb48355)
  for(const y of [.21,1.1,2.3])box(face,y,width/2,.009,.09,width-.18,0xb48355)
  box(side*.026,.09,width/2,.012,.145,width-.02,galvanized)
  box(side*.031,1.02,width-.073,.017,.175,.055,steel)
  box(side*.062,1.065,width-.073,.07,.022,.022,galvanized)
  box(side*.094,1.065,width-.126,.026,.027,.132,galvanized)
  sign(hinge,side*.031,1.64,width/2,.48,door.labels[side<0?0:1],'#036d6b',side*Math.PI/2)
 }
 for(const y of [.24,1.18,2.12])box(0,y,0,.056,.12,.032,steel)
 finish()
 return hinge
}

export function bitrafInterior(canvas,world,blue,doors){
 // Fit the measured plan to the Blå footprint. The plan's left edge faces
 // the lane, and the top edge faces Brenneriveien.
 const facade=world.getObjectByName('bitraf-facade')
 const scene=new T.Group(),camera=new T.PerspectiveCamera(76,1,.025,240)
 const origin=approach(0,0)
 scene.rotation.y=Math.PI/2-angle
 scene.scale.set(29.1*32/(988-81),1,20.25*32/(704-104))
 scene.position.set(origin.x,rise,origin.z)
 scene.position.sub(new T.Vector3(81/32,0,104/32).multiply(scene.scale).applyQuaternion(scene.quaternion))
 scene.updateMatrixWorld()
 const {box,finish}=batch(scene)
 const walls=plans.map(rectangles)
 const switches=[]
 const hinges=doors.map(door=>hingedDoor(scene,door))
 const walker=indoorWalker(mountRooms(scene,roomModules,switches),doors)
 function nearbySwitch(){
  const position=walker.state()
  return switches.find(light=>light.reachable(position))?.number
 }
 const peer=walkingPeer(scene,!blue)
 const m=n=>n/32
 function slab(x,z,w,d,y,h,color){box(m(x),y,m(z),m(w),h,m(d),color)}
 slab(535,403,910,604,-.09,.18,0x90999d)
 slab(535,403,910,604,7.28,.16,0xd4d4cb)
 slab(563,403,854,604,3.52,.16,0x929b99)
 slab(108,178,56,154,3.52,.16,0x929b99)
 slab(108,523.5,56,361,3.52,.16,0x929b99)
 for(let f=0;f<2;f++){
  const base=rise*f,accent=f?0xe08727:teal
  const label=(x,z,y,w,text,rot=0)=>sign(scene,m(x),base+y,m(z),w,text,f?'#a54a18':'#036d6b',rot)
  for(const [a,b,r,d] of walls[f]){
   // Cut only the visible geometry. The walking boundary stays continuous.
   const horizontal=d-b===6,line=horizontal?(b+d)/2:(a+r)/2
   const windows=windowBays(f,horizontal,line)
   const from=horizontal?a:b,to=horizontal?r:d
   function strip(start,end,y,h,color,extra=0,depth=6+extra){
    const mid=(start+end)/2,len=end-start+extra
    if(horizontal)slab(mid,line,len,depth,base+y,h,color)
    else slab(line,mid,depth,len,base+y,h,color)
   }
   function solid(start,end){
    strip(start,end,1.76,3.52,0xe5e2d6)
    strip(start,end,.46,.92,f?0x65717c:0x548482,.3)
    strip(start,end,.95,.065,accent,.5)
    strip(start,end,.06,.12,steel,.6)
   }
   let cursor=from
   for(const x of windows){
    const left=x-26,right=x+26
    if(left<from||right>to)continue
    solid(cursor,left)
    strip(left,right,.44,.88,f?0x65717c:0x548482)
    strip(left,right,.06,.12,steel,.6)
    strip(left,right,3.18,.68,0xe5e2d6)
    strip(left-2,right+2,.87,.09,0xe1a868,0,12)
    for(const offset of [-25,-8.5,8.5,25])
     strip(x+offset-.8,x+offset+.8,1.86,1.96,steel,0,3)
    for(const h of [.93,1.57,2.18,2.81])strip(left,right,h,.055,steel,0,3)
    cursor=right
   }
   solid(cursor,to)
  }
  // Narrow transoms carry room numbers on both sides of each opening.
  for(const axis of ['horizontal','vertical'])for(const [line,...runs] of plans[f][axis]){
   for(let j=1;j<runs.length-1;j+=2){
    const mid=(runs[j]+runs[j+1])/2,gap=runs[j+1]-runs[j]
    const doors=plans[f].doors[axis]
    const labels=(doors[line+'/'+runs[0]]??doors[line])?.[(j-1)/2]
    if(!labels)continue
    const horizontal=axis==='horizontal'
    const frame=(a,b,w,h,y,color)=>slab(horizontal?a:line,horizontal?line:a,horizontal?w:b,horizontal?b:w,base+y,h,color)
    frame(mid,6,gap,1.14,2.97,0xe5e2d6)
    frame(mid,7,gap,.1,2.39,accent)
    for(const side of [-1,1]){
     frame(mid+side*gap/2,7,1.7,2.4,1.2,steel)
     const x=horizontal?mid:line+side*3.6,z=horizontal?line+side*3.6:mid
     const target=labels[side>0?1:0]
     label(x,z,2.62,.95,String(target),horizontal?(side>0?0:Math.PI):side*Math.PI/2)
    }
   }
  }
  for(let x=168;x<987;x+=132){
   slab(x,403,5,596,base+3.26,.12,steel)
   for(let z=162;z<700;z+=114){
    slab(x,z,9,61,base+3.17,.09,galvanized)
    slab(x,z,7,58,base+3.11,.035,0xffffff)
   }
  }
  for(let x=f?148:100;x<988;x+=48)slab(x,403,.35,596,base+.002,.003,0x747e81)
  for(let z=115;z<700;z+=48)slab(f?559:535,z,f?846:894,.35,base+.002,.003,0x747e81)
  if(!f){
   label(984,575,1.76,1.02,'NØDUTGANG',-Math.PI/2)
   label(310,234,1.98,2.6,'BITRAF   /   02')
   label(85,169,2.58,1.7,'UT   /   EXIT',Math.PI/2)
   slab(85,169,2,55,1.16,2.32,teal)
  }else{
   label(118,368,1.53,.31,'←  03',Math.PI)
   label(344,232,2,2.5,'BITRAF   /   03')
   label(350,503,2,2.3,'FINVERKSTED')
   label(180,464,2,1.65,'GROVVERKSTED')
   label(111,232,2,1.4,'02   ↓')
   slab(85,275,2,51,1.16,2.32,teal)
   label(87,275,2.58,1.5,'UT   /   03',Math.PI/2)
  }
 }
 const {left,right,start,end}=stair
 const pitch=(end-start)/18
 for(let i=1;i<=18;i++){
  const z=start+(i-.5)*pitch,h=rise*i/18
  slab(111,z,right-left,pitch,h-.07,.14,steel)
  slab(111,z-pitch/2,50,1,h,.025,amber)
  slab(right,z,1.4,1.4,h+.46,1,steel)
  slab(right,z,2,pitch,h+1,.07,amber)
 }
 // Guard the upper opening and close the space below the stair.
 slab(111,254,50,2,4.1,1,steel)
 slab(136,299,2,88,1.7,3.4,steel)
 slab(111,344,50,2,1.7,3.4,steel)
 const shell=finish()
 // The walls and ceiling are one instanced mesh. Shade only fragments inside
 // the switched room, even on walls that span several rooms.
 const zones=switches.map(({group,size})=>new T.Vector4(
  group.position.x,group.position.y,group.position.z,1))
 if(zones.length){
  shell.material.onBeforeCompile=shader=>{
   shader.uniforms.roomZones={value:zones}
   shader.vertexShader='varying vec3 buildingPoint;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n buildingPoint=(instanceMatrix*vec4(position,1.)).xyz;')
   const checks=switches.map(({size},i)=>`
    vec3 delta${i}=buildingPoint-roomZones[${i}].xyz;
    if(all(greaterThanEqual(delta${i},vec3(-.006))) &&
       all(lessThanEqual(delta${i},vec3(${size.width},${size.height},${size.depth})+.006)))
      outgoingLight*=mix(vec3(.12,.16,.22),vec3(1.),roomZones[${i}].w);`).join('')
   shader.fragmentShader=`varying vec3 buildingPoint;
    uniform vec4 roomZones[${zones.length}];
    `+shader.fragmentShader.replace('#include <opaque_fragment>',checks+'\n#include <opaque_fragment>')
  }
 }
 function updateLights(off){
  switches.forEach((light,i)=>{
   const on=!off.has(light.number)
   zones[i].w=on?1:0
   light.setLight(on)
  })
 }
 const ctx=canvas.getContext('2d')
 function render(renderer,aspect,tilt,other){
  const {x,z,y,yaw,level}=walker.state()
  doors.forEach((door,i)=>hinges[i].rotation.y=door.angle())
  camera.aspect=aspect;camera.updateProjectionMatrix()
  camera.position.set(m(x),y+1.55,m(z))
  const climbing=y>0&&y<rise
  camera.lookAt(m(x)+Math.sin(yaw),y+1.45-(climbing?.68*Math.cos(yaw):0),m(z)-Math.cos(yaw))
  camera.rotateX(tilt)
  const visitor=other?.area==='bitraf'?other:null
  peer(visitor,camera.position)
  camera.position.applyMatrix4(scene.matrixWorld)
  camera.quaternion.premultiply(scene.quaternion)
  // Swap the opaque street model for this player's interior for one viewport.
  // The other split-screen player may still be looking at the building outside.
  facade.visible=false
  world.add(scene)
  try{renderer.render(world,camera)}
  finally{world.remove(scene);facade.visible=true}
  ctx.clearRect(0,0,960,650)
  ctx.fillStyle='#101e2bea';ctx.fillRect(0,0,960,650)
  ctx.save();ctx.translate(-55,-78)
  ctx.fillStyle='#f0eee1'
  for(const [a,b,r,d] of walls[level])ctx.fillRect(a,b,r-a,d-b)
  if(level===0)for(const door of doors){
   ctx.save();ctx.translate(door.x,door.z);ctx.rotate(-door.angle())
   ctx.fillStyle='#e49a52';ctx.fillRect(-3,0,6,door.length)
   ctx.restore()
  }
  ctx.fillStyle='#ffbc36';ctx.fillRect(88,255,47,88)
  ctx.fillStyle='#acccd5';ctx.font='bold 23px sans-serif';ctx.textAlign='center'
  for(const [name,u,v] of plans[level].rooms)ctx.fillText(name,u,v+7)
  if(visitor&&Number(visitor.y>rise/2)===level){
   ctx.fillStyle=blue?'#ff4b22':'#39c4ff'
   ctx.beginPath();ctx.arc(visitor.x*32,visitor.z*32,14,0,Math.PI*2);ctx.fill()
   ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke()
  }
  ctx.translate(x,z);ctx.rotate(yaw)
  ctx.fillStyle='#bcff3c';ctx.beginPath();ctx.moveTo(0,-32);ctx.lineTo(20,18);ctx.lineTo(0,10);ctx.lineTo(-20,18);ctx.fill()
  ctx.restore()
  return climbing?'STAIRS   /   02 ↕ 03':'BITRAF   /   0'+(level+2)
 }
 function pose(){
  const {x,y,z,yaw}=walker.state()
  return {area:'bitraf',x:m(x),y,z:m(z),yaw}
 }
 return {...walker,render,pose,nearbySwitch,updateLights}
}
