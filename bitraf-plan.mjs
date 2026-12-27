// Traced from the BV9 measured plans at 1050 px page width.
// One drawing unit is 1/32 metre. Each run lists the solid spans on one line.
// For each gap, give the destinations facing down/right and up/left.
export const plans=[
 {
  doors:{
   horizontal:{318:[[220,219]],230:[['03 ↑',201],[203,202],[203,217]],403:[['204/205',203],['204/205',203],null,[212,203],[211,203],[210,203],[228,220]],557:[[206,209],[206,209]],600:[[230,220]]},
   vertical:{480:[['215/216',217],[214,203],[213,203]],432:[[203,218]],384:[[208,'204/205'],[206,'204/205']],825:[[220,229]],877:[[226,220],[221,220],[224,220],[225,220]]}
  },
  horizontal:[
   [106,81,988],[704,81,988],[375,81,155],[438,81,206],
   [230,81,99,155,205,234,441,470,584],[288,480,584],
   [344,382,432,480,584],[318,584,676,715,988],
   [403,205,218,247,265,304,318,384,405,434,475,503,538,567,712,750,825],
   [424,316,384],[489,384,584],[557,384,493,521,550,579,825],
   [600,825,920,950,988],[407,877,988],[449,877,988],[503,877,988],[553,877,988]
  ],
  vertical:[
   [81,106,375,438,704],[988,106,704],[181,106,230],[277,106,230],
   [480,106,184,213,246,275,300,328,344],[584,106,344],
   [382,230,344],[432,230,274,302,344],[155,375,438],[205,403,438],[316,403,424],
   [384,403,510,539,586,615,704],[454,403,489],[518,403,489],[480,489,557],
   [586,403,704],[825,403,561,598,600],[881,600,704],[877,318,364,392,415,443,464,492,514,543,553],[976,407,449]
  ],
  rooms:[[201,129,166],[202,228,165],[217,365,165],['215/216',532,168],[214,530,260],[213,530,317],[219,774,210],[203,271,310],[218,407,290],[220,729,362],[212,420,449],[211,486,449],[210,552,449],[208,430,522],[209,532,522],[228,705,482],[226,930,360],[221,925,427],[224,930,476],[225,930,529],['204/205',228,570],[206,485,630],[229,737,632],[230,935,650]]
 },
 {
  doors:{
   horizontal:{228:[[301,303]],460:[[309,301]],403:[[308,301]],335:[[301,'311–316']],250:[[307,305]],315:[[307,306]]},
   vertical:{153:[[303,302]],392:[[304,303]],'392/403':[[308,310]],507:[[307,301]]}
  },
  horizontal:[
   [102,81,988],[704,81,988],[228,81,193,219,584],[372,81,151],[439,81,151],
   [460,151,230,272,287],[403,287,392,438,501],[499,287,392],
   [335,451,471,498,507],[344,507,584],[154,588,629],[250,584,589,622,629],
   [268,744,784],[315,784,915,942,988]
  ],
  vertical:[
   [81,102,372,439,704],[988,102,704],[153,102,172,198,228],[392,102,170,196,228],
   [490,102,228],[451,228,335],[507,335,344,394,403],[584,228,344],[588,102,154],
   [629,154,306],[744,102,268],[784,268,315],[151,372,460],[287,403,704],
   [392,403,456,482,499],[482,403,704]
  ],
  rooms:[[302,118,158],[303,265,158],[304,439,158],[305,537,162],[306,862,185],[301,257,309],['311–316',521,284],[307,740,492],[310,341,449],[309,184,569],[308,386,591]]
 }
]
// Window centres in drawing units, kept clear of partitions and entrances.
export function windowBays(level,horizontal,line){
 if(horizontal){
  if(line===plans[level].horizontal[0][0])return level?
   [117,208,281,354,440,538,682,800,876,950]:
   [129,229,333,421,531,646,744,842,940]
  if(line===704)return level?
   [129,235,334,432,541,633,725,817,929]:
   [129,230,332,439,531,642,734,826,935]
 }else{
  // The opposite end (x=988) shares a wall with the adjoining building.
  if(line===81)return level?[327,488,577,664]:[488,577,664]
 }
 return []
}
export const rise=3.6
export const stair={left:86,right:136,start:255,end:343}
export function rectangles(plan){
 const out=[]
 for(const axis of ['horizontal','vertical'])for(const [line,...runs] of plan[axis]){
  for(let i=0;i<runs.length;i+=2){
   const a=runs[i],b=runs[i+1]
   out.push(axis==='horizontal'?[a,line-3,b,line+3]:[line-3,a,line+3,b])
  }
 }
 return out
}
const blockers=plans.map(rectangles)
export function blocked(level,a,b,obstacles){
 const overlaps=([l,t,r,d])=>a>l-6&&a<r+6&&b>t-6&&b<d+6
 return blockers[level].some(overlaps)||!!obstacles?.[level].some(overlaps)
}
// The door leaf runs along local +Z when closed. Rotate the entrance
// a quarter turn so its hinge is on the opposite jamb from the switch.
export function officeDoors(){
 return [
  officeDoor('side',480,185,0,['215/216','217']),
  officeDoor('entrance',442,230,Math.PI/2,['217','203'])
 ]
}

// The two UT signs are on the west wall of the entrance halls.
// Exclude the stairs and the rooms behind the hall walls.
export function atBitrafExit({level,x,z,y}){
 if(level===0)return y===0&&x<172&&z>109&&z<227
 return y===rise&&x<250&&z>231&&z<319
}

export function nearbyDoor(doors,position){
 const {x,z,yaw,level}=position
 if(level!==0)return null
 let best=null,score=Infinity
 for(const door of doors){
  // Do not reach around the corner through the other wall.
  if(door.id==='entrance'?x>480:z>230)continue
  const dx=door.midX-x,dz=door.midZ-z
  const distance=Math.hypot(dx,dz)
  if(distance>35)continue
  // Prefer the door in front when both are within reach.
  const facing=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/Math.max(distance,1)
  const rank=distance-16*facing
  if(rank<score){
   score=rank
   best=door
  }
 }
 return best
}

function officeDoor(id,x,z,closed,labels){
 const length=27
 const midX=x+Math.sin(closed)*length/2,midZ=z+Math.cos(closed)*length/2
 let swing=0,target=0
 const angle=()=>closed+Math.PI/2*Math.sin(swing*Math.PI/2)
 function touches(level,a,b,rotation=angle()){
  if(level!==0||Math.abs(a-x)>length+7||Math.abs(b-z)>length+7)return false
  const dx=Math.sin(rotation),dz=Math.cos(rotation)
  const along=Math.max(0,Math.min(length,(a-x)*dx+(b-z)*dz))
  return Math.hypot(a-x-dx*along,b-z-dz*along)<7
 }
 function action(position){
  const side=(position.x-x)*Math.cos(closed)-(position.z-z)*Math.sin(closed)
  return target?0:side<0?1:-1
 }
 function step(dt,players){
  if(swing===target)return
  const before=swing
  swing+=Math.sign(target-swing)*Math.min(Math.abs(target-swing),dt/.55)
  const rotation=angle()
  if(players.some(player=>{
   const p=player.indoorPose()
   return p?.area==='bitraf'&&p.y===0&&touches(0,p.x*32,p.z*32,rotation)
  }))swing=before
 }
 return {id,x,z,midX,midZ,labels,length,angle,action,step,touches,
  setTarget(direction){target=direction},
  reset(){target=swing=0}
 }
}

export function indoorWalker(obstacles,doors=[]){
 let x,z,yaw,y
 function reset(floor=2,blue=false,preview){
  if(preview&&!blocked(preview.level,preview.x,preview.z,obstacles)){
   x=preview.x;z=preview.z;yaw=preview.yaw;y=preview.level*rise
   return
  }
  if(floor===3){x=blue?218:163;z=272;yaw=blue?-Math.PI/2:Math.PI/2;y=rise}
  else{x=118;z=blue?209:155;yaw=blue?0:Math.PI;y=0}
 }
 reset()
 function move(a,b){
  const {left,right,start,end}=stair
  const inFlight=a>=left&&a<=right&&b>=start&&b<=end
  const height=inFlight?rise*(b-start)/(end-start):y>rise/2?rise:0
  if(Math.abs(height-y)>.32)return
  if(b>start&&b<end&&a<right+6&&a>right-6)return
  if(!inFlight&&a<right&&b>=end&&b<372&&height===0)return
  if(!inFlight&&a<right&&b<=start&&b>228&&height===rise)return
  const level=height>rise/2?1:0
  if(blocked(level,a,b,obstacles)||doors.some(door=>door.touches(level,a,b)))return
  x=a;z=b;y=height
 }
 function step(dt,forward,turn,run){
  yaw+=turn*dt*2.4
  const dist=forward*dt*(run?138:80)
  move(x+Math.sin(yaw)*dist,z)
  move(x,z-Math.cos(yaw)*dist)
 }
 return {reset,step,state:()=>({x,z,yaw,y,level:y>rise/2?1:0})}
}
