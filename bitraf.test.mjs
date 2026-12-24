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

for(const [level,plan] of plans.entries())test('floor '+(level+2)+' has a route to every room and a closed perimeter',()=>{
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
  assert.ok(visited.has(a*1000+b),'unreachable room '+name)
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
