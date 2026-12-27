import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {attachRooms} from './rooms.mjs'

test('race for two, finish, rematch, and disconnect',{timeout:10000},async t=>{
 const server=createServer()
 attachRooms(server)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 const clients=[]
 t.after(()=>{
  for(const ws of clients)ws.terminate()
  server.close()
 })
 async function connect(){
  const ws=new WebSocket('ws://'+host+'/race',{origin:'http://'+host})
  clients.push(ws)
  await once(ws,'open')
  return ws
 }
 function send(ws,m){ws.send(JSON.stringify(m))}
 async function receive(ws,type){
  return new Promise(resolve=>{
   function match(raw){
    const msg=JSON.parse(raw)
    if(msg.type!==type)return
    ws.off('message',match)
    resolve(msg)
   }
   ws.on('message',match)
  })
 }
 const red=await connect()
 send(red,{type:'host'})
 const {id,links}=await receive(red,'invite')
 assert.match(id,/^[A-HJKMNP-Z]{6}$/)
 assert.ok(links.every(link=>new URL(link).hash==='#join='+id))
 const blue=await connect()
 const both=type=>Promise.all([receive(red,type),receive(blue,type)])
 send(blue,{type:'join',id:id.toLowerCase()})
 assert.deepEqual((await both('paired')).map(m=>m.seat),[0,1])
 const third=await connect()
 send(third,{type:'join',id})
 assert.equal((await once(third,'close'))[0],4001)
 send(red,{type:'start'})
 assert.equal((await both('start'))[0].round,1)
 await new Promise(resolve=>setTimeout(resolve,3050))
 const parked={x:-149.5,z:108,yaw:0}
 send(red,{type:'move',round:1,index:0,x:-151,z:102,yaw:0,parked,inside:true})
 const walk=await receive(blue,'move')
 assert.deepEqual(walk.parked,parked)
 assert.equal(walk.inside,true)
 assert.equal(walk.indoor,null)
 async function relay(indoor,inside=true){
  const message={type:'move',round:1,index:0,x:-408,z:439,yaw:1,parked,inside,indoor}
  const reply=receive(red,'move')
  send(blue,message)
  const move=await reply
  assert.equal(move.x,message.x)
  assert.equal(move.z,message.z)
  return move.indoor
 }
 const bitraf={area:'bitraf',x:4,y:3.6,z:6,yaw:1,run:true}
 for(const id of ['side','entrance'])for(const [player,direction] of [[blue,1],[red,0],[red,-1]]){
  const door={type:'door',round:1,id,direction}
  const echoes=both('door')
  send(player,{...door,round:0})
  send(player,{...door,direction:2})
  send(player,{...door,id:"unknown"})
  send(player,door)
  assert.deepEqual(await echoes,[door,door])
 }
 const light={type:'light',round:1,number:'217'}
 for(const player of [red,blue]){
  const updates=both('light')
  send(player,{...light,round:0})
  send(player,{...light,number:'invalid'})
  send(player,light)
  assert.deepEqual(await updates,[light,light])
 }
 assert.deepEqual(await relay({...bitraf,extra:'ignored'}),bitraf)
 assert.deepEqual(await relay({...bitraf,y:1.8}),{...bitraf,y:1.8})
 for(const bad of [{area:'unknown'},{x:null},{z:100},{y:-3},{yaw:'bad'}])
  assert.equal(await relay({...bitraf,...bad}),null)
 assert.equal(await relay(bitraf,false),null)
 const hall={area:'stairs',x:0,y:2,z:20,yaw:0,dab:1,crawl:false,flying:false}
 assert.deepEqual(await relay(hall),hall)
 const ice={area:'ice',x:0,y:.11,z:-4,yaw:0,speed:3}
 assert.deepEqual(await relay(ice),ice)
 send(red,{type:'move',round:1,index:0,x:-151,z:102,yaw:0,parked,altitude:24,crawl:true})
 const rooftop=await receive(blue,'move')
 assert.equal(rooftop.altitude,24)
 assert.equal(rooftop.crawl,true)
 send(red,{type:'move',round:1,index:0,x:-151,z:102,yaw:0,parked,dabTime:1.2})
 assert.equal((await receive(blue,'move')).dabTime,1.2)
 assert.equal(walk.z,102)
 send(red,{type:'move',round:1,index:0,...parked,parked:null,altitude:32})
 const airborne=await receive(blue,'move')
 assert.equal(airborne.parked,null)
 assert.equal(airborne.altitude,32)
 for(const [i,car] of [blue,red].entries()){
  const moved=receive(i?blue:red,'move')
  const results=both('results')
  send(car,{type:'move',x:-427.5,z:429.9,yaw:0,index:10,round:1})
  assert.equal((await moved).index,10)
  const [a,b]=await results
  assert.deepEqual(a.times,b.times)
  assert.equal(a.times.filter(Number.isFinite).length,i+1)
 }
 send(red,{type:'start'})
 assert.equal((await both('start'))[1].round,2)
 blue.close()
 assert.equal((await once(red,'close'))[0],4002)
})

test('continuous drive to Blå via Nordre gate and Brenneriveien',async()=>{
 const {inMap}=await import('./bounds.mjs')
 const {readFileSync}=await import('node:fs')
 const data=JSON.parse(readFileSync(new URL('./map.json',import.meta.url)))
 const paths=data.roads.filter(([name])=>['Nordre gate','Brenneriveien','Markveien'].includes(name))
 const seen=new Set(['-148.4,172.9'])
 for(let i=0;i<paths.length;i++)for(const [,path] of paths){
  if(path.some(p=>seen.has(String(p))))for(const p of path)if(inMap(...p))seen.add(String(p))
 }
 assert.ok(seen.has('-427.5,429.9'))
 assert.ok(seen.has('-480.4,494.1'))
 assert.ok(!inMap(-600,429))
})
