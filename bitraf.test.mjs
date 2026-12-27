import test from 'node:test'
import assert from 'node:assert/strict'
import {approach,landing,outside,bitrafParking} from './bitraf-access.mjs'
import {plans,blocked,indoorWalker,officeDoors,nearbyDoor,atBitrafExit,rise,windowBays} from './bitraf-plan.mjs'

test('walk up from 201, stop at the lift wall, and descend to the entrance',()=>{
 const walker=indoorWalker()
 for(let i=0;i<300;i++)walker.step(1/90,1,0,false)
 const top=walker.state()
 assert.equal(top.y,rise)
 assert.ok(top.z>343&&top.z<372)
 for(let i=0;i<300;i++)walker.step(1/90,-1,0,false)
 assert.equal(walker.state().y,0)
 assert.ok(walker.state().z>106&&walker.state().z<155)
})

for(const [level,plan] of plans.entries())test('floor '+(level+2)+' has the expected room access and a closed perimeter',()=>{
 const start=level?[118,354]:[118,154]
 const visited=new Set(),queue=[start]
 for(const [x,z] of queue){
  const key=x*1000+z
  if(visited.has(key)||blocked(level,x,z))continue
  if(x<142&&z>254&&z<344)continue
  assert.ok(x>80&&x<988&&z>100&&z<704,'escaped plan at '+[x,z])
  visited.add(key)
  queue.push([x+4,z],[x-4,z],[x,z+4],[x,z-4])
 }
 for(const [name,x,z] of plan.rooms){
  const a=Math.round((x-2)/4)*4+2,b=Math.round((z-2)/4)*4+2
  assert.ok(visited.has(a*1000+b),'cannot reach room '+name)
 }
})

test('Bitraf parking leaves the approach clear and both cars can drive straight out',()=>{
 const red=bitrafParking(),blue=bitrafParking(1)
 const foot=approach(-7.75,5.35)
 assert.ok(Math.hypot(red.x-blue.x,red.z-blue.z)>3)
 for(const car of [red,blue]){
  const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
  assert.ok(Math.hypot(car.x-foot.x,car.z-foot.z)<6)
  for(let u=-12.6;u<=-7.75;u+=.05){
   const p=approach(u,5.35)
   const dx=p.x-car.x,dz=p.z-car.z
   assert.ok(Math.abs(dx*c+dz*s)>1.23||Math.abs(dx*s-dz*c)>2.53)
  }
  for(const distance of [0,10,25]){
   const x=car.x+distance*s,z=car.z-distance*c
   assert.ok(Math.abs((x+427.5)*c+(z-429.9)*s)<3.52)
   assert.equal(outside(x,z).height,0)
  }
 }
})

test('bridge splits to the street door and the flight above the chandelier',()=>{
 function trace(points){
  let h=0
  for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[u,v]=points[i]
   for(let j=0;j<=200;j++){
    const {x,z}=approach(a+(u-a)*j/200,b+(v-b)*j/200)
    const surface=outside(x,z)
    assert.ok(Math.abs(surface.height-h)<.06)
    h=surface.height
    if(i===points.length-1&&j===200)return surface
   }
  }
 }
 const common=[[-9,5.35],[-2.6,5.35],[-2.6,3]]
 const street=trace([...common,[-2.6,-1.4],[-.7,-1.4]])
 const upper=trace([...common,[9.8,3],[9.8,.7]])
 for(const [floor,door] of [[2,street],[3,upper]]){
  assert.equal(door.door,floor)
  assert.ok(door.enter)
  const exit=landing(floor)
  assert.equal(outside(exit.x,exit.z).height,door.height)
  assert.ok(!outside(exit.x,exit.z).door)
  const walker=indoorWalker()
  walker.reset(floor)
  const {level,x,z}=walker.state()
  assert.equal(level,floor-2)
  assert.ok(!blocked(level,x,z))
 }
})

test('each window fits the exterior wall and retains a solid walking boundary',()=>{
 for(const [level,plan] of plans.entries()){
  for(const [horizontal,line] of [[true,plan.horizontal[0][0]],[true,704],[false,81]]){
   const bays=windowBays(level,horizontal,line)
   assert.ok(bays.length)
   const [, ...runs]=plan[horizontal?'horizontal':'vertical'].find(row=>row[0]===line)
   for(const [index,mid] of bays.entries()){
    if(index)assert.ok(mid-bays[index-1]>52)
    assert.ok(runs.some((start,i)=>i%2===0&&mid-26>start&&mid+26<runs[i+1]))
    assert.ok(horizontal?blocked(level,mid,line):blocked(level,line,mid))
   }
  }
 }
})

test('two Bitraf arrivals have distinct positions facing each other on either floor',()=>{
 const walker=indoorWalker()
 for(const floor of [2,3]){
  walker.reset(floor)
  const red=walker.state()
  walker.reset(floor,true)
  const blue=walker.state()
  const dx=blue.x-red.x,dz=blue.z-red.z
  assert.ok(Math.hypot(dx,dz)>32)
  assert.ok(dx*Math.sin(red.yaw)-dz*Math.cos(red.yaw)>0)
  assert.ok(dx*Math.sin(blue.yaw)-dz*Math.cos(blue.yaw)<0)
  for(let i=0;i<=32;i++)assert.ok(!blocked(red.level,red.x+dx*i/32,red.z+dz*i/32))
 }
})

import {Group, Box3} from 'three'
import {inRoom,mountRooms,roomPreview,roomStart} from './bitraf/rooms.mjs'

test('room source links follow the walker across doors and floors',()=>{
 const start=roomPreview(217)
 assert.ok(inRoom('217',start))
 for(const outside of [{x:478},{x:279},{z:228},{z:108},{level:1}]){
  assert.equal(inRoom('217',{...start,...outside}),false)
 }
 assert.equal(inRoom('217',null),false)
 assert.equal(inRoom('unknown',start),false)
})

test('optional room modules place local geometry and collisions once per view',()=>{
 const parent=new Group()
 const path='./bitraf/217/index.mjs'
 const empty=mountRooms(parent,{})
 assert.equal(parent.children.length,0)
 const model={size:{width:197/32,depth:118/32,height:3.44},build({block}){
  block(1,1,2,2)
 }}
 const obstacles=mountRooms(parent,{[path]:model})
 assert.equal(blocked(0,328,157,empty),false)
 assert.equal(blocked(0,328,157,obstacles),true)
 assert.equal(blocked(1,328,157,obstacles),false)
 const walker=indoorWalker(obstacles)
 walker.reset(2,false,{x:328,z:157,yaw:0,level:0})
 assert.equal(walker.state().x,118)
 walker.reset(2,false,roomPreview(217))
 assert.equal(walker.state().x,455)
 assert.throws(()=>mountRooms(parent,{[path]:{...model,build({block}){block(-1,0,1,1)}}}),RangeError)
})

test('room 217 connects to merged 215/216 through one door and still opens to 203',()=>{
 for(let z=125;z<=154;z++)assert.equal(blocked(0,480,z),true)
 for(let x=455;x<=532;x++)assert.equal(blocked(0,x,198),false)
 for(let z=139;z<=198;z++)assert.equal(blocked(0,532,z),false)
 for(let x=495;x<=569;x++)assert.equal(blocked(0,x,172),false)
 assert.equal(blocked(0,455,230),false)
 assert.deepEqual(plans[0].doors.vertical[480][0],['215/216',217])
})

test('the 215/216 door blocks a closed passage and swings away from either side',()=>{
 for(const side of [-1,1]){
  const doors=officeDoors(),door=doors[0]
  const walker=indoorWalker(undefined,doors)
  walker.reset(2,false,{level:0,x:480+side*25,z:198,yaw:-side*Math.PI/2})
  const advance=()=>{for(let i=0;i<36;i++)walker.step(1/90,1,0,false)}
  advance()
  assert.ok((walker.state().x-480)*side>=7)
  assert.equal(door.action(walker.state()),-side)
  assert.equal(nearbyDoor(doors,{...walker.state(),level:1}),null)
  assert.equal(nearbyDoor(doors,{...walker.state(),x:530}),null)
  door.setTarget(door.action(walker.state()))
  for(let i=0;i<60;i++)door.step(1/90,[])
  assert.equal(door.angle(),-side*Math.PI/2)
  assert.ok(door.touches(0,480-side*15,185))
  advance()
  assert.ok((walker.state().x-480)*side<-15)
  assert.equal(door.action(walker.state()),0)
  door.setTarget(0)
  const occupant={indoorPose:()=>({area:'bitraf',x:480/32,z:198/32,y:0})}
  for(let i=0;i<60;i++)door.step(1/90,[occupant])
  assert.notEqual(door.angle(),0)
  assert.equal(door.touches(0,480,198),false)
  for(let i=0;i<60;i++)door.step(1/90,[])
  assert.equal(door.angle(),0)
  assert.ok(door.touches(0,480,198))
  assert.ok(!door.touches(1,480,198))
 }
})

test('only the two entrance halls offer an exit to the bridge',()=>{
 const walker=indoorWalker()
 for(const floor of [2,3])for(const blue of [true,false]){
  walker.reset(floor,blue)
  assert.ok(atBitrafExit(walker.state()))
 }
 for(const z of [204,222,230,240,262]){
  assert.equal(atBitrafExit({level:0,x:455,z,y:0}),false)
 }
 assert.equal(atBitrafExit({level:1,x:118,z:176,y:rise}),false)
 assert.equal(atBitrafExit({level:1,x:118,z:310,y:2.5}),false)
})

test('217 entrance opens independently from either side and closes again',()=>{
 for(const side of [-1,1]){
  const doors=officeDoors()
  const walker=indoorWalker(undefined,doors)
  walker.reset(2,false,{level:0,x:455,z:230+side*24,yaw:side===1?0:Math.PI})
  const walk=()=>{for(let i=0;i<36;i++)walker.step(1/90,1,0,false)}
  walk()
  assert.ok((walker.state().z-230)*side>=7)
  const entrance=nearbyDoor(doors,walker.state())
  assert.equal(entrance.id,'entrance')
  entrance.setTarget(entrance.action(walker.state()))
  for(let i=0;i<60;i++)entrance.step(1/90,[])
  assert.ok(entrance.touches(0,442,230-side*15))
  assert.ok(doors[0].touches(0,480,198))
  walk()
  assert.ok((walker.state().z-230)*side<-15)
  entrance.setTarget(0)
  for(let i=0;i<60;i++)entrance.step(1/90,[])
  assert.ok(entrance.touches(0,455,230))
 }
})

test('turning selects either door without reaching through the corner',()=>{
 const doors=officeDoors(),position=roomPreview(217)
 const selected=(yaw,x=position.x,z=position.z)=>nearbyDoor(doors,{...position,yaw,x,z})?.id
 assert.equal(selected(Math.PI),'entrance')
 assert.equal(selected(1.1),'side')
 assert.equal(selected(Math.PI,486,216),'side')
 assert.equal(selected(0,471,237),'entrance')
})

test('solo and both multiplayer seats start in 217 with a clear line of sight',async()=>{
 const path='./bitraf/217/index.mjs'
 const {existsSync}=await import('node:fs')
 const modules=existsSync(new URL(path,import.meta.url))?{[path]:await import(path)}:{}
 const obstacles=mountRooms(new Group(),modules)
 const doors=officeDoors()
 const positions=[roomStart(0,false),roomStart(0,true),roomStart(1,true)]
 for(const position of positions){
  const walker=indoorWalker(obstacles,doors)
  walker.reset(2,false,position)
  assert.ok(inRoom(217,walker.state()))
  assert.deepEqual(walker.state(),{...position,y:0})
 }
 const [,red,blue]=positions
 assert.ok(Math.hypot(red.x-blue.x,red.z-blue.z)>32)
 for(const [a,b] of [[red,blue],[blue,red]]){
  assert.equal(a.yaw,Math.atan2(b.x-a.x,a.z-b.z))
  for(let t=0;t<=100;t++)assert.ok(!blocked(0,a.x+(b.x-a.x)*t/100,a.z+(b.z-a.z)*t/100,obstacles))
 }
})

test('room 217 renders within the floor plan and leaves the doorways clear',async t=>{
 const path='./bitraf/217/index.mjs'
 const {existsSync}=await import('node:fs')
 if(!existsSync(new URL(path,import.meta.url)))return t.skip('Room 217 is not installed')
 const model=await import(path)
 const parent=new Group()
 const switches=[]
 const obstacles=mountRooms(parent,{[path]:model},switches)
 if(switches.length){
  const light=switches.find(s=>s.number==='217')
  assert.ok(light.reachable(roomPreview(217)))
  assert.ok(!light.reachable({...roomPreview(217),level:1}))
  assert.ok(!light.reachable({...roomPreview(217),z:231}))
  assert.ok(!light.reachable({...roomPreview(217),x:370}))
 }
 const bounds=new Box3().setFromObject(parent)
 assert.ok(!bounds.isEmpty())
 assert.ok(bounds.min.x>=280/32-1e-5&&bounds.max.x<=477/32+1e-5)
 assert.ok(bounds.min.z>=109/32-1e-5&&bounds.max.z<=227/32+1e-5)
 for(const [x,z] of [[455,218],[469,198]])
  assert.equal(blocked(0,x,z,obstacles),false)
})
