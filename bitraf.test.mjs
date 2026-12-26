import test from 'node:test'
import assert from 'node:assert/strict'
import {approach,landing,outside} from './bitraf-access.mjs'
import {plans,blocked,indoorWalker,rise,windowBays} from './bitraf-plan.mjs'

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
import {inRoom,mountRooms,roomPreview} from './bitraf/rooms.mjs'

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

test('room 217 renders within the floor plan and leaves the doors open',async t=>{
 const path='./bitraf/217/index.mjs'
 const {existsSync}=await import('node:fs')
 if(!existsSync(new URL(path,import.meta.url)))return t.skip('Room 217 is not installed')
 const model=await import(path)
 const parent=new Group()
 const obstacles=mountRooms(parent,{[path]:model})
 const bounds=new Box3().setFromObject(parent)
 assert.ok(!bounds.isEmpty())
 assert.ok(bounds.min.x>=280/32-1e-5&&bounds.max.x<=477/32+1e-5)
 assert.ok(bounds.min.z>=109/32-1e-5&&bounds.max.z<=227/32+1e-5)
 for(const [x,z] of [[455,218],[469,198]])
  assert.equal(blocked(0,x,z,obstacles),false)
})
